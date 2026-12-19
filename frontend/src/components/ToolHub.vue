<script setup>
/**
 * 工具中心（控制台首页）：问候 + 当前项目概览、上手清单、实时指标、工具入口与最近项目。
 * 数据来自本地项目缓存、工作流最新报告与 /subscription 用量接口。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowRight, BarChart3, Bot, Check, Clock3, FileSearch, FolderKanban, MessageCircleMore, Play, Plus, ShieldCheck, Workflow, Wrench, Accessibility, Radar } from 'lucide-vue-next'
import { api } from '../api'
import PhoneScene from './PhoneScene.vue'
import AiCapabilityPanel from './AiCapabilityPanel.vue'
import { getActiveWorkspace, loadAccountProjects, refreshWorkspaceProjects, setActiveWorkspace } from '../projectStorage'

const props = defineProps({ user: Object, embedded: Boolean })
const emit = defineEmits(['navigate', 'logout'])

const projects = ref([])
const usage = ref(null)
const activeProject = ref(getActiveWorkspace(props.user))

const tools = [
  { page:'workflow', icon:Workflow, name:'工作流', text:'编排评测节点' },
  { page:'review', icon:FileSearch, name:'适老化评审', text:'生成六维评分' },
  { page:'coach', icon:Bot, name:'长者模拟走查', text:'还原操作难点' },
  { page:'site', icon:Radar, name:'多页巡检', text:'排查共性问题' },
  { page:'remediate', icon:Wrench, name:'一键整改', text:'修复并复测页面' },
  { page:'analysis', icon:BarChart3, name:'迭代分析', text:'比较评审版本' },
  { page:'plugin', icon:Accessibility, name:'适老化插件', text:'接入关怀模式' },
  { page:'assistant', icon:MessageCircleMore, name:'Duts 助手', text:'查询适老化规范' }
]
function enter(page){
  if(page==='plugin' || !activeProject.value) return emit('navigate',page)
  openProject(activeProject.value,page)
}
const hour = new Date().getHours()
const greeting = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好'
const today = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })

function workflowState(project) {
  try {
    return JSON.parse(localStorage.getItem(`projectlens_${props.user?.id || props.user?.email || 'anonymous'}_${project.id}_workflow`) || 'null') || project.workspaceState?.workflow
  } catch { return null }
}
const reports = computed(() => projects.value.map((project) => ({ project, state: {reviewResult: project.review || workflowState(project)?.reviewResult} })))
const activeState = computed(() => activeProject.value ? workflowState(activeProject.value) : null)
const activeReport = computed(() => activeProject.value?.review || activeState.value?.reviewResult || null)
const materialCount = computed(() => (activeState.value?.nodes || []).reduce((sum, node) => sum + (node.data?.config?.files?.length || 0) + (node.data?.config?.folderFiles?.length || 0), 0))
const reviewedCount = computed(() => reports.value.filter((item) => item.state?.reviewResult).length)
const bestScore = computed(() => Math.max(0, ...reports.value.map((item) => item.state?.reviewResult?.total || 0)))
const toolCalls = computed(() => reports.value.reduce((sum, item) => sum + (item.state?.reviewResult?.agent?.toolCalls?.length || 0), 0))

const checklist = computed(() => [
  { done: projects.value.length > 0, label: '登记第一个被测网站', hint: '填写网站类型与被测页面地址', action: () => emit('navigate', 'projects') },
  { done: materialCount.value > 0, label: '补充页面截图或说明', hint: '截图可用于多模态与长者模拟', action: () => enter('workflow') },
  { done: Boolean(activeReport.value), label: '运行评审 Agent', hint: '获得六维适老化评分与整改清单', action: () => enter('workflow') },
  { done: hasChatted(), label: '向 Duts 助手提问', hint: '基于规范与实测的整改问答', action: () => enter('assistant') },
])
const progress = computed(() => checklist.value.filter((item) => item.done).length)

function hasChatted() {
  if (!activeProject.value) return false
  try {
    const chat = JSON.parse(localStorage.getItem(`projectlens_${props.user?.id || props.user?.email || 'anonymous'}_${activeProject.value.id}_assistant_chat`) || '[]')
    return chat.some((message) => message.role === 'user')
  } catch { return false }
}
function openProject(project, page = 'workflow') {
  setActiveWorkspace(props.user, project)
  activeProject.value = project
  emit('navigate', page)
}
function relativeTime(value) {
  const diff = Date.now() - new Date(value).getTime()
  if (!Number.isFinite(diff)) return ''
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`
  return `${Math.floor(diff / 86400000)} 天前`
}
function refresh() {
  projects.value = loadAccountProjects('workspace', props.user).sort((a,b)=>new Date(b.lastOpenedAt || b.updatedAt)-new Date(a.lastOpenedAt || a.updatedAt))
  activeProject.value = getActiveWorkspace(props.user) || projects.value[0] || null
  if (activeProject.value && !getActiveWorkspace(props.user)) setActiveWorkspace(props.user, activeProject.value)
}

onMounted(async () => {
  refresh()
  window.addEventListener('projectlens:projects-changed', refresh)
  try { projects.value = await refreshWorkspaceProjects(props.user); refresh() } catch { /* 离线时使用本地缓存 */ }
  try { usage.value = (await api('/subscription')).usage } catch { /* 用量卡片显示占位 */ }
})
onBeforeUnmount(() => window.removeEventListener('projectlens:projects-changed', refresh))
</script>
<template>
  <main class="desk">
    <section class="desk-summary">
      <div class="desk-hero">
        <div>
          <small><Clock3 :size="14"/>{{ today }}</small>
          <h2>{{ greeting }}，{{ user?.name }}</h2>
          <p v-if="activeProject">{{ activeProject.name }} · {{ activeReport ? '已完成评审' : '待评审' }}</p>
          <p v-else>从一个网址开始，看看长者使用网页时会遇到哪些困难。</p>
          <button class="button button-primary" @click="enter(activeProject ? 'workflow' : 'projects')">
            <component :is="activeProject ? Play : Plus" :size="16"/>{{ activeProject ? '继续工作流' : '创建项目' }}
          </button>
        </div>
        <PhoneScene/>
      </div>
      <div class="desk-data">
        <div v-for="item in [['项目总数',projects.length],['已评审',reviewedCount],['最高评分',bestScore || '—'],['工具调用',toolCalls],['24 小时用量',usage ? usage.used.day : '—']]" :key="item[0]">
          <span>{{ item[0] }}</span><b>{{ item[1] }}<small v-if="item[0]==='24 小时用量' && usage"> / {{ usage.limits.day }}</small></b>
        </div>
      </div>
    </section>
    <section v-if="activeReport" class="desk-score">
      <header><h3>最近评审</h3><button @click="enter('review')">完整报告<ArrowRight :size="15"/></button></header>
      <div class="desk-total"><strong>{{ activeReport.total }}</strong> / 100
        <small v-if="activeReport.guard"><ShieldCheck :size="15"/>引用核验 {{ activeReport.guard.evidenceVerified }}/{{ activeReport.guard.evidenceTotal }}</small>
      </div>
      <div class="desk-meter" v-for="dim in activeReport.dimensions" :key="dim.key"><span>{{ dim.label }}</span><i><b :style="{width:dim.score+'%'}"></b></i>{{ dim.score }}</div>
    </section>
    <section v-else class="desk-guide">
      <header><h3>首次评审指南</h3><small>{{ progress }} / 4</small></header>
      <button v-for="(item,index) in checklist" :key="item.label" @click="item.action()">
        <i :class="{done:item.done}"><Check v-if="item.done" :size="14"/><template v-else>{{ index+1 }}</template></i>
        <span><strong>{{ item.label }}</strong><small>{{ item.hint }}</small></span>
        <ArrowRight :size="15"/>
      </button>
    </section>
    <section class="desk-tools">
      <header><h3>常用工具</h3></header>
      <div>
        <button v-for="item in tools" :key="item.page" @click="enter(item.page)">
          <i><component :is="item.icon" :size="22"/></i><strong>{{ item.name }}</strong><small>{{ item.text }}</small>
        </button>
      </div>
    </section>
    <section class="desk-recent">
      <header><h3>最近项目</h3><button @click="enter('projects')">全部项目<ArrowRight :size="15"/></button></header>
      <button v-for="item in reports.slice(0,4)" :key="item.project.id" @click="openProject(item.project)">
        <i><FolderKanban :size="19"/></i>
        <span><strong>{{ item.project.name }}</strong><small>{{ item.project.category }} · {{ relativeTime(item.project.lastOpenedAt || item.project.updatedAt) }}</small></span>
        <b>{{ item.state.reviewResult ? item.state.reviewResult.total + ' 分' : '未评审' }}</b>
      </button>
      <button v-if="!projects.length" class="desk-new" @click="enter('projects')"><Plus :size="24"/>添加第一个被测网站</button>
    </section>
    <details open>
      <summary>评审执行详情与 AI 用量</summary>
      <AiCapabilityPanel :project="activeProject" :user="user" @navigate="$emit('navigate',$event)"/>
    </details>
  </main>
</template>
<style scoped>
.desk {max-width:1420px;margin:auto;padding:clamp(16px,2.3vw,36px);display:grid;gap:20px;grid-template-columns:minmax(0,1.9fr) minmax(305px,1fr)}
.desk>section,.desk details {min-width:0;background:white;border:1px solid var(--line);box-shadow:var(--shadow-sm);border-radius:18px;overflow:hidden;padding:20px 22px;animation:bench-in .45s ease both}
.desk section:nth-child(n+3) {animation-delay:.1s}
.desk header,.desk-hero small,.desk-total small {display:flex;align-items:center;gap:7px}
.desk header {justify-content:space-between;margin-bottom:12px}
.desk h3 {font-size:18px;margin:0}
.desk small {display:block;color:var(--muted);font-size:12px;font-weight:400}
.desk header button {font-size:13px;color:var(--blue);padding:6px 0}
.desk .desk-summary {padding:0;display:flex;flex-direction:column}
.desk-hero {background:linear-gradient(110deg,#eff6ff,#d6e9ff);display:flex;align-items:center;position:relative;flex:1;overflow:hidden;min-height:226px}
.desk-hero>div {padding:28px 0 28px 5%;width:58%;z-index:1}
.desk-hero h2 {font-size:clamp(23px,2vw,34px);line-height:1.4;margin:9px 0 6px;overflow-wrap:anywhere}
.desk-hero p {font-size:14px;margin:0 0 20px;color:#37516e;overflow-wrap:anywhere}
.phone-scene {position:absolute;bottom:0;right:1%;width:44%;max-height:96%}
.desk-data {display:flex;justify-content:space-around;padding:22px 0}
.desk-data div {padding:0 5px;display:grid;gap:1px;text-align:center;flex:1;position:relative}
.desk-data div+div:before {content:"";position:absolute;left:0;top:18%;height:64%;border-left:1px solid var(--line)}
.desk-data span,.desk-recent b {font-size:13px;color:var(--muted)}
.desk-data b {font:600 26px/1.35 "Avenir Next",Arial}
.desk-data small {display:inline;font-size:14px}
.desk :is(.desk-guide,.desk-recent)>button {width:100%;padding:11px 0;gap:12px}
.desk :is(.desk-guide,.desk-recent)>button+button {border-top:1px solid #ecf0f6;border-radius:0}
.desk button span {flex:1;min-width:0}
.desk button strong {display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:14px;font-weight:600}
.desk button small {margin-top:3px}
.desk i {background:var(--brand-50);color:var(--blue);display:grid;place-items:center;width:39px;height:39px;font:600 14px Arial;border-radius:11px;flex:none}
.desk-guide i {width:32px;height:32px;border-radius:50%}
.desk-guide i.done {background:var(--blue);color:white}
.desk button:hover:not(.button) {color:var(--blue)}
.desk .desk-hero small,.desk .desk-total small {display:flex}
.desk-total {display:flex;align-items:baseline;gap:6px;color:var(--muted);margin:8px 0 10px}
.desk-total strong {font:600 42px Arial;color:var(--blue)}
.desk-total small {margin-left:auto}
.desk-meter {display:grid;grid-template-columns:90px 1fr 25px;gap:12px;align-items:center;font-size:13px;min-height:31px}
.desk-meter i {display:block;width:auto;height:7px;overflow:hidden}
.desk-meter b {display:block;background:#3c83d7;height:100%;border-radius:7px;animation:meter .7s ease;transform-origin:left}
@keyframes meter{from{transform:scaleX(0)}}
.desk-tools>div {display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.desk .desk-tools button {display:block;padding:14px 10px;border:1px solid #e8edf5;border-radius:13px}
.desk .desk-tools button:hover {background:var(--brand-50);transform:translateY(-3px)}
.desk-tools i {margin-bottom:11px}
.desk-tools button:nth-child(3n) i {background:#fff3d6;color:#925806}
.desk-tools button:nth-child(3n+2) i {background:#def5f0;color:#157564}
.desk .desk-new {justify-content:center;flex-direction:column;min-height:200px;color:var(--muted);background:var(--canvas);border:1px dashed var(--line-strong)}
.desk details {grid-column:1/-1}
.desk summary {cursor:pointer;font-weight:600}
.desk details[open] summary {margin-bottom:18px}
@media(max-width:1200px){.desk {gap:14px}.desk>section {padding:16px}.desk-tools>div{grid-template-columns:repeat(2,1fr)}.desk .desk-tools button {display:grid;grid-template-columns:auto 1fr;gap:0 8px}.desk-tools i {grid-row:span 2;margin:0}}
@media(max-width:880px){.desk {grid-template-columns:minmax(0,1fr)}.desk-tools {grid-row:2}.desk .desk-hero>div {padding-block:20px}.desk-hero {min-height:200px}}
@media(max-width:480px){.desk {padding:12px}.desk-data {flex-wrap:wrap;padding:14px 0}.desk-data span {font-size:11px}.desk-data b {font-size:19px}.desk-data small {font-size:11px}.desk .desk-tools button {display:block}.desk-tools i {margin-bottom:6px}.desk-hero h2 {font-size:20px}}
</style>
