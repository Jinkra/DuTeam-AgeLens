<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { toast } from '../lib/toast'
import { ArrowRight, Search, FolderKanban, MessageCircleMore, Pencil, Plus, Trash2, X } from 'lucide-vue-next'
import { api } from '../api'
import { loadAccountProjects, refreshWorkspaceProjects, saveAccountProjects, setActiveWorkspace } from '../projectStorage'
const props = defineProps({ user: Object, requestedTool: String })
const emit = defineEmits(['navigate'])
const projects = ref(loadAccountProjects('workspace', props.user))
const query = ref('')
const filter = ref('')
const shown = computed(()=>recentProjects.value.filter(item=>
  (!filter.value || item.status===filter.value) &&
  [item.name,item.category,item.targetUrl].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())
))
const editing = ref(null)
const saving = ref(false)
const recentProjects = computed(() => [...projects.value].sort((a, b) => new Date(b.lastOpenedAt || b.updatedAt) - new Date(a.lastOpenedAt || a.updatedAt)))
function persist() { saveAccountProjects('workspace', props.user, projects.value) }
const toolNames = { workflow: '工作流', review: '适老化评审', analysis: '迭代分析', coach: '长者模拟走查', remediate: '一键整改', site: '多页巡检', assistant: 'Duts适老化助手' }
async function openProject(project) {
  try {
    const updated = await api(`/projects/${project.id}`, { method: 'PUT', body: JSON.stringify({ lastOpenedAt: new Date().toISOString() }) })
    projects.value = projects.value.map((item) => item.id === updated.id ? updated : item)
    setActiveWorkspace(props.user, updated); persist(); emit('navigate', props.requestedTool || 'workflow')
  } catch (error) { toast.error('打开项目失败', error.message) }
}
function openEditor(project = null) { editing.value = project ? { ...project } : { id: `project-${Date.now()}`, name: '', description: '', category: '政务服务', targetUrl: '', status: '草稿' } }
async function saveProject() {
  if (!editing.value?.name.trim() || saving.value) return
  saving.value = true
  try {
    const exists = projects.value.some((project) => project.id === editing.value.id)
    const saved = await api(exists ? `/projects/${editing.value.id}` : '/projects', { method: exists ? 'PUT' : 'POST', body: JSON.stringify({ name: editing.value.name, description: editing.value.description || '暂无项目简介', category: editing.value.category, targetUrl: editing.value.targetUrl || '', status: editing.value.status }) })
    projects.value = exists ? projects.value.map((project) => project.id === saved.id ? saved : project) : [saved, ...projects.value]
    persist(); editing.value = null; query.value = filter.value = ''
  } catch (error) { toast.error('保存项目失败', error.message) } finally { saving.value = false }
}
async function removeProject(project) {
  if (!window.confirm(`确定删除「${project.name}」吗？`)) return
  try { await api(`/projects/${project.id}`, { method: 'DELETE' }); projects.value = projects.value.filter((item) => item.id !== project.id); persist() } catch (error) { toast.error('删除项目失败', error.message) }
}
function timeText(value) { if (!value) return '刚刚'; const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000); return days <= 0 ? '今天' : days === 1 ? '昨天' : `${days}天前` }
const onCommand = (event) => { if (event.detail === 'new-project') openEditor() }
onMounted(() => window.addEventListener('projectlens:command', onCommand))
onBeforeUnmount(() => window.removeEventListener('projectlens:command', onCommand))
onMounted(async () => { try { projects.value = await refreshWorkspaceProjects(props.user) } catch (error) { toast.error('项目加载失败', error.message) } })
</script>
<template>
  <main class="files">
    <header>
      <div>
        <h2>{{ requestedTool ? '选择项目' : '项目空间' }}</h2>
        <p>{{ requestedTool ? '打开项目后进入' + toolNames[requestedTool] : '每个网站都有独立的评审记录、整改方案和工作流。' }}</p>
      </div>
      <button class="button button-primary" @click="openEditor()"><Plus :size="17"/>创建项目</button>
    </header>
    <section v-if="recentProjects.length">
      <div class="files-find">
        <label><Search :size="17"/><input v-model="query" type="search" aria-label="查找项目" placeholder="搜索名称、类型或网址"/></label>
        <select v-model="filter" aria-label="按状态筛选">
          <option value="">全部状态</option><option>草稿</option><option>进行中</option><option>已完成</option>
        </select>
        <small>共 {{ shown.length }} 个项目</small>
      </div>
      <div class="files-row files-label"><span>被测网站</span><span>网站类型</span><span>项目状态</span><span>最近打开</span><span>操作</span></div>
      <article v-for="project in shown" :key="project.id" class="files-row">
        <button class="files-open" @click="openProject(project)">
          <i><FolderKanban :size="21"/></i>
          <div><strong>{{ project.name }}</strong><small :title="project.description">{{ project.targetUrl || project.description }}</small></div>
        </button>
        <span>{{ project.category }}</span><span><em :class="project.status">{{ project.status }}</em></span><time>{{ timeText(project.lastOpenedAt || project.updatedAt) }}</time>
        <div class="files-actions">
          <button title="编辑项目" @click="openEditor(project)"><Pencil :size="16"/></button>
          <button title="删除项目" @click="removeProject(project)"><Trash2 :size="16"/></button>
          <button :title="'进入'+(toolNames[requestedTool]||'工作流')" @click="openProject(project)"><ArrowRight :size="18"/></button>
        </div>
      </article>
      <div v-if="!shown.length" class="files-empty"><p>没有匹配的项目</p><button class="button button-ghost" @click="query=filter=''">清除筛选</button></div>
    </section>
    <section v-else class="files-empty">
      <FolderKanban :size="42"/><h3>添加第一个被测网站</h3><p>填写网站名称和页面地址，再开始{{ toolNames[requestedTool] || '适老化评审' }}。</p>
      <button class="button button-primary" @click="openEditor()"><Plus :size="16"/>创建项目</button>
    </section>
    <button class="files-chat" @click="$emit('navigate',{page:'assistant',selectProject:true})"><MessageCircleMore :size="17"/>咨询 Duts 适老化助手</button>
  </main>
  <div v-if="editing" class="project-modal-backdrop" @click.self="editing = null"><form class="project-modal" role="dialog" aria-modal="true" aria-label="项目信息" @keydown.esc="editing=null" @submit.prevent="saveProject"><button type="button" class="icon-button project-modal-close" title="关闭" @click="editing = null"><X :size="17" /></button><h2>{{ projects.some((project) => project.id === editing.id) ? '修改项目信息' : '创建项目' }}</h2><label>项目名称<input v-model="editing.name" required maxlength="50" placeholder="例如：某市社保服务网" /></label><label>网站类型<select v-model="editing.category"><option>政务服务</option><option>医疗健康</option><option>社保民生</option><option>生活缴费</option><option>金融服务</option><option>新闻资讯</option><option>其他</option></select></label><label>被测页面地址<input v-model="editing.targetUrl" type="url" placeholder="https://… 需要做适老化评测的页面" /></label><label>项目简介<textarea v-model="editing.description" rows="4" maxlength="200" placeholder="说明网站面向的人群和主要服务"></textarea></label><label>项目状态<select v-model="editing.status"><option>草稿</option><option>进行中</option><option>已完成</option></select></label><div class="project-modal-actions"><button type="button" class="button button-ghost" @click="editing = null">取消</button><button class="button button-primary" :disabled="saving">{{ saving ? '保存中...' : '保存项目' }}</button></div></form></div>
</template>
<style scoped>
.files{max-width:1300px;margin:auto;padding:clamp(18px,3.4vw,55px)}
.files header,.files-find,.files-actions,.files-find label{display:flex;gap:12px;align-items:center}
.files header{justify-content:space-between;margin-bottom:26px;flex-wrap:wrap}
.files h2{font-size:28px;margin:0}
.files p{color:var(--muted);margin:6px 0}
.files section{background:#fff;border:1px solid var(--line);border-radius:17px;overflow:hidden;box-shadow:var(--shadow-sm)}
.files-find{padding:20px}
.files-find label{flex:1;max-width:365px;position:relative;min-width:0}
.files-find label svg{position:absolute;left:12px;color:var(--muted)}
.files-find input{width:100%;min-width:0;padding-left:36px}
.files-find select{width:auto}
.files-find small{margin-left:auto}
.files-row{display:grid;align-items:center;grid-template-columns:minmax(0,1fr) 14% 13% 12% 119px;gap:10px;padding:16px 22px;border-top:1px solid var(--line);color:var(--muted);font-size:13px;animation:bench-in .24s ease both}
.files-row:hover,.files-label{background:var(--canvas)}
.files-label{padding-block:12px}
.files .files-open{padding:0;gap:14px;color:var(--ink)}
.files-open i{display:grid;place-items:center;width:44px;height:44px;flex:none;border-radius:12px;background:var(--brand-50);color:var(--blue)}
.files-open div{min-width:0}
.files-open :is(strong,small){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.files-open strong{font-size:16px}
.files small{font-size:13px;color:var(--muted)}
.files em{font-style:normal;border-radius:6px;padding:4px 9px;background:#f0f2f5;white-space:nowrap}
.files .进行中{color:var(--blue);background:var(--brand-50)}
.files .已完成{color:#0f704f;background:#dbf6e9}
.files-actions{gap:3px}
.files-actions button{width:37px;height:38px;justify-content:center}
.files .files-actions button:hover{background:#dfebfe;color:var(--blue)}
.files .files-actions button:nth-child(2):hover{background:#fff1f1;color:#b82323}
.files .files-empty{min-height:320px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;text-align:center}
.files-empty h3{margin:20px 0 0;font-size:20px}
.files-empty button,.files .files-chat{margin-top:22px}
.files .files-chat,.files .files-open:hover{color:var(--blue)}
@media(max-width:760px){
  .files-row{grid-template-columns:auto auto 1fr;padding:16px}
  .files .files-open{grid-column:1/-1}
  .files-find{padding:12px}
  .files-find small,.files-label,.files-row time{display:none}
  .files-actions{justify-self:end}
}
@media(max-width:420px){.files-row{grid-template-columns:auto 1fr}.files-row>span:first-of-type{display:none}}
</style>
