<script setup>
// 长者模拟走查：AI 代入不同画像的老年用户，在被测页面上完成任务，用第一人称说出卡点
import { computed, onBeforeUnmount, ref } from 'vue'
import { AlertTriangle, CheckCircle2, FolderPlus, HelpCircle, ImagePlus, LoaderCircle, Play, RotateCcw, ShieldCheck, Volume2, VolumeX, Wrench, X } from 'lucide-vue-next'
import { api } from '../api'
import ElderPortrait from './ElderPortrait.vue'
import AppShell from './AppShell.vue'
import ProjectContextBar from './ProjectContextBar.vue'
import { toast } from '../lib/toast'

const props = defineProps({ user: Object, embedded: Boolean, project: Object })
defineEmits(['navigate', 'logout'])

const personas = [
  { id: 'presbyopia', name: '王阿姨', age: 68, tag: '老花眼', trait: '看不清小字和浅色文字，常把手机拿远看。' },
  { id: 'tremor', name: '李大爷', age: 75, tag: '手指不稳', trait: '点不准小按钮，容易误触，遇到倒计时会着急。' },
  { id: 'novice', name: '张奶奶', age: 80, tag: '初次上网', trait: '不会拼音，看不懂英文和网络用语，习惯语音。' },
  { id: 'cautious', name: '赵老师', age: 66, tag: '怕被骗', trait: '看到弹窗、红包、付费和授权就紧张，不敢乱点。' },
]
const taskPresets = ['找到并打开“关怀版/大字版”入口', '查询自己的社保或养老金信息', '在线挂号或预约一次服务', '找到客服电话并联系人工服务', '缴纳一次水电燃气费用']
const dimensionLabels = { perceivable: '可感知性', operable: '可操作性', understandable: '可理解性', assistive: '辅助技术兼容', noInducement: '无诱导与广告', safety: '安全与隐私' }
const moodMeta = {
  ok: { label: '顺利', icon: CheckCircle2 },
  confused: { label: '困惑', icon: HelpCircle },
  stuck: { label: '卡住', icon: AlertTriangle },
  worried: { label: '担心', icon: ShieldCheck },
}

const personaId = ref('presbyopia')
const task = ref(taskPresets[0])
const targetUrl = ref(props.project?.targetUrl || '')
const images = ref([])
const running = ref(false)
const result = ref(null)
const error = ref('')
const revealed = ref(0)
const speaking = ref(false)
let revealTimer

const persona = computed(() => personas.find((item) => item.id === personaId.value))
const visibleSteps = computed(() => (result.value?.steps || []).slice(0, revealed.value))
const outcomeText = computed(() => ({ success: '顺利完成', partial: '勉强完成', fail: '没能完成' })[result.value?.outcome] || '')

async function addImages(event) {
  const files = [...(event.target.files || [])].slice(0, 3 - images.value.length)
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue
    images.value.push({ name: file.name, dataUrl: await compress(file) })
  }
  event.target.value = ''
}
// 浏览器端压缩到最长边 1280px，减少上传体积
function compress(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, 1280 / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale)
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.onerror = reject
      img.src = reader.result
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function speak(text) {
  if (!window.speechSynthesis || !text) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'zh-CN'; utterance.rate = 0.9
  window.speechSynthesis.speak(utterance)
}
function toggleSpeak() {
  if (!window.speechSynthesis) { toast.error('当前浏览器不支持朗读'); return }
  if (speaking.value) { window.speechSynthesis.cancel(); speaking.value = false; return }
  speaking.value = true
  for (const step of result.value?.steps || []) speak(step.thought)
  const last = new SpeechSynthesisUtterance(''); last.onend = () => { speaking.value = false }; window.speechSynthesis.speak(last)
}

async function run() {
  if (!props.project?.id) return
  running.value = true; error.value = ''; result.value = null; revealed.value = 0
  clearInterval(revealTimer); window.speechSynthesis?.cancel(); speaking.value = false
  try {
    if (targetUrl.value.trim() && targetUrl.value.trim() !== (props.project.targetUrl || '')) {
      await api(`/projects/${props.project.id}`, { method: 'PUT', body: JSON.stringify({ targetUrl: targetUrl.value.trim() }) }).catch(() => {})
    }
    result.value = await api(`/projects/${props.project.id}/elder-sim`, {
      method: 'POST',
      body: JSON.stringify({ persona: personaId.value, task: task.value, targetUrl: targetUrl.value.trim(), images: images.value }),
    })
    // 逐步“走”出来，模拟真实操作节奏
    revealed.value = 1
    revealTimer = setInterval(() => { if (revealed.value >= result.value.steps.length) clearInterval(revealTimer); else revealed.value += 1 }, 650)
  } catch (e) {
    error.value = e.message
  } finally {
    running.value = false
  }
}
function reset() { result.value = null; revealed.value = 0; window.speechSynthesis?.cancel(); speaking.value = false }
onBeforeUnmount(() => { clearInterval(revealTimer); window.speechSynthesis?.cancel() })
</script>

<template>
  <component :is="embedded ? 'div' : AppShell" class="project-tool-view" v-bind="embedded ? {} : { user, active: 'coach', title: '长者模拟走查', subtitle: '让 AI 代入老年用户，亲身走一遍你的页面。' }" @navigate="$emit('navigate', $event)" @logout="$emit('logout')">
    <ProjectContextBar v-if="project" :project="project" active="coach" @navigate="$emit('navigate', $event)" />
    <section v-if="!project" class="tool-empty"><FolderPlus :size="30" /><h2>请先选择被测项目</h2><p>长者模拟会使用项目中的被测页面地址与截图。</p><button class="button button-primary" @click="$emit('navigate', { page: 'coach', selectProject: true })">选择项目</button></section>

    <main v-else class="elder-sim">
      <section class="elder-setup">
        <div class="elder-head"><h2>选择一位长者</h2><p>由 AI 模拟以下人物试用网站，观察操作过程中的困难。</p></div>

        <div class="elder-personas" role="radiogroup" aria-label="选择长者画像">
          <button v-for="item in personas" :key="item.id" type="button" role="radio" :aria-checked="personaId === item.id" class="elder-persona" :class="{ active: personaId === item.id }" @click="personaId = item.id">
            <ElderPortrait class="elder-avatar" :id="item.id"/>
            <div><strong>{{ item.name }} · {{ item.age }}岁</strong><em>{{ item.tag }}</em><small>{{ item.trait }}</small></div>
          </button>
        </div>

        <label class="elder-field">被测页面地址<input v-model="targetUrl" type="url" placeholder="https://… 需要评测的网站页面" /></label>
        <label class="elder-field">要完成的任务<input v-model="task" maxlength="200" list="elder-tasks" placeholder="例如：查询本月养老金到账情况" /><datalist id="elder-tasks"><option v-for="item in taskPresets" :key="item" :value="item" /></datalist></label>
        <div class="elder-task-chips"><button v-for="item in taskPresets" :key="item" type="button" :class="{ active: task === item }" @click="task = item">{{ item }}</button></div>

        <div class="elder-images">
          <label class="elder-upload"><ImagePlus :size="17" />添加页面截图（可选，最多3张）<input type="file" accept="image/*" multiple :disabled="images.length >= 3" @change="addImages" /></label>
          <span v-for="(image, index) in images" :key="image.name + index" class="elder-thumb"><img :src="image.dataUrl" :alt="`截图 ${index + 1}`" /><button type="button" title="移除截图" @click="images.splice(index, 1)"><X :size="12" /></button></span>
        </div>

        <div class="elder-actions">
          <button class="button button-primary" :disabled="running || (!targetUrl.trim() && !images.length)" @click="run"><LoaderCircle v-if="running" class="spin" :size="17" /><Play v-else :size="17" />{{ running ? `${persona.name}正在试用…` : '开始模拟走查' }}</button>
          <button v-if="result" class="button button-ghost" @click="reset"><RotateCcw :size="16" />重新开始</button>
        </div>
        <p v-if="!targetUrl.trim() && !images.length" class="elder-tip">请填写被测页面地址或上传截图。</p>
        <p v-if="error" class="error-banner">{{ error }}</p>
      </section>

      <section class="elder-result" aria-live="polite">
        <div v-if="running" class="elder-running"><LoaderCircle class="spin" :size="26" /><strong>{{ persona.name }}正在打开页面…</strong><small>正在实测页面、读取页面文字，并让 AI 代入人物进行操作</small></div>
        <div v-else-if="!result" class="elder-placeholder"><ElderPortrait :key="persona.id" class="elder-avatar big" :id="persona.id"/><strong>{{ persona.name }}，{{ persona.age }}岁</strong><p>“{{ persona.trait }}”</p><div class="elder-target"><small>本次任务</small><b>{{ task || '请填写任务' }}</b></div></div>
        <template v-else>
          <header class="elder-result-head">
            <ElderPortrait class="elder-avatar" :id="result.persona.id"/>
            <div><small>{{ result.persona.name }} · {{ result.persona.age }}岁 · 任务：{{ result.task }}</small><strong :class="result.outcome">{{ outcomeText }} · 完成度 {{ result.taskCompletion }}%</strong></div>
            <button class="icon-button" :title="speaking ? '停止朗读' : '朗读长者的心里话'" @click="toggleSpeak"><VolumeX v-if="speaking" :size="18" /><Volume2 v-else :size="18" /></button>
          </header>
          <ol class="elder-steps">
            <li v-for="(step, index) in visibleSteps" :key="index" :class="step.mood">
              <span class="elder-step-icon"><component :is="moodMeta[step.mood]?.icon || CheckCircle2" :size="15" /></span>
              <div>
                <b>第 {{ index + 1 }} 步 · {{ step.action }}</b>
                <p class="elder-thought">“{{ step.thought }}”</p>
                <div v-if="step.issue" class="elder-issue"><em>{{ moodMeta[step.mood]?.label }}</em>{{ step.issue }}<small v-if="step.dimension">{{ dimensionLabels[step.dimension] }}</small></div>
                <small v-if="step.evidence" class="elder-evidence">依据：{{ step.evidence }}<i :class="{ ok: step.verified }">{{ step.verified ? '已核验' : '未核验' }}</i></small>
              </div>
            </li>
          </ol>
          <template v-if="revealed >= result.steps.length">
            <blockquote class="elder-summary">“{{ result.summary }}”</blockquote>
            <div v-if="result.topFixes.length" class="elder-fixes"><h3><Wrench :size="16" />给开发者的整改建议</h3><ul><li v-for="fix in result.topFixes" :key="fix">{{ fix }}</li></ul></div>
            <small class="elder-guard"><ShieldCheck :size="13" />引用核验 {{ result.guard.verified }}/{{ result.guard.stepsWithEvidence }}<template v-if="result.audit?.url"> · 已实测 {{ result.audit.url }}（{{ result.audit.issues }} 个可测问题）</template><template v-else> · 未实测页面（{{ result.audit?.error }}）</template></small>
          </template>
        </template>
      </section>
    </main>
  </component>
</template>

<style scoped>
.elder-sim { display: grid; grid-template-columns: minmax(320px, 440px) 1fr; gap: 18px; align-items: start; }
.elder-setup, .elder-result { padding: 22px; border: 1px solid var(--line); border-radius: 18px; background: #fff; box-shadow: var(--shadow-sm); }
.elder-head h2 { margin: 6px 0 8px; font-size: 22px; }
.elder-head p { margin: 0 0 16px; color: var(--muted); line-height: 1.7; font-size: 15px; }
.elder-personas { display: grid; gap: 10px; margin-bottom: 16px; }
.elder-persona { display: flex; gap: 12px; align-items: flex-start; padding: 12px 14px; border: 1.5px solid var(--line); border-radius: 14px; background: #fff; text-align: left; cursor: pointer; transition: border-color .15s, background .15s; }
.elder-persona:hover { border-color: var(--brand-200); }
.elder-persona.active { border-color: var(--brand-500); background: var(--brand-50); }
.elder-persona strong { display: block; font-size: 16px; }
.elder-persona em { display: inline-block; margin: 3px 0; padding: 1px 8px; border-radius: 99px; font-style: normal; font-size: 12px; color: var(--brand-700); background: var(--brand-100); }
.elder-persona small { display: block; color: var(--muted); font-size: 13.5px; line-height: 1.5; }
.elder-avatar { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; color: #fff; font-weight: 800; font-size: 17px; background: var(--gradient-brand); }
.elder-avatar.big { width: 72px; height: 72px; font-size: 30px; }
.elder-field { display: grid; gap: 6px; margin-bottom: 12px; font-weight: 600; font-size: 15px; }
.elder-field input { min-height: 46px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 12px; font-size: 16px; }
.elder-task-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.elder-task-chips button { padding: 6px 12px; border: 1px solid var(--line); border-radius: 99px; background: var(--canvas); font-size: 13.5px; cursor: pointer; }
.elder-task-chips button.active { border-color: var(--brand-500); color: var(--brand-700); background: var(--brand-50); }
.elder-images { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 16px; }
.elder-upload { display: inline-flex; gap: 8px; align-items: center; padding: 10px 14px; border: 1.5px dashed var(--line-strong); border-radius: 12px; color: var(--muted); font-size: 14px; cursor: pointer; }
.elder-upload input { display: none; }
.elder-thumb { position: relative; width: 64px; height: 64px; border-radius: 10px; overflow: hidden; border: 1px solid var(--line); }
.elder-thumb img { width: 100%; height: 100%; object-fit: cover; }
.elder-thumb button { position: absolute; top: 2px; right: 2px; display: grid; place-items: center; width: 20px; height: 20px; border: none; border-radius: 50%; color: #fff; background: rgba(28, 25, 23, .7); cursor: pointer; }
.elder-actions { display: flex; gap: 10px; }
.elder-actions .button { min-height: 48px; font-size: 16px; }
.elder-tip { margin: 10px 0 0; color: var(--muted); font-size: 13.5px; }
.elder-result { min-height: 420px; }
.elder-running, .elder-placeholder { display: grid; place-items: center; gap: 10px; min-height: 380px; text-align: center; color: var(--muted); }
.elder-running strong, .elder-placeholder strong { color: var(--ink); font-size: 18px; }
.elder-placeholder p { max-width: 320px; margin: 0; line-height: 1.7; }
.elder-result-head { display: flex; gap: 12px; align-items: center; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
.elder-result-head > div { flex: 1; }
.elder-result-head small { display: block; color: var(--muted); font-size: 13.5px; }
.elder-result-head strong { font-size: 19px; }
.elder-result-head strong.success { color: #047857; }
.elder-result-head strong.partial { color: #b45309; }
.elder-result-head strong.fail { color: #b91c1c; }
.elder-steps { list-style: none; margin: 16px 0 0; padding: 0; display: grid; gap: 12px; }
.elder-steps li { display: flex; gap: 12px; padding: 12px 14px; border-radius: 14px; background: var(--canvas); animation: step-in .35s ease both; }
.elder-steps li.confused { background: #fffbeb; }
.elder-steps li.stuck { background: #fef2f2; }
.elder-steps li.worried { background: #fff7ed; }
.elder-step-icon { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; color: #047857; background: #d1fae5; }
.confused .elder-step-icon { color: #b45309; background: #fde68a; }
.stuck .elder-step-icon { color: #b91c1c; background: #fecaca; }
.worried .elder-step-icon { color: #7c3a0c; background: #fde2c4; }
.elder-steps b { font-size: 15px; }
.elder-thought { margin: 4px 0 6px; font-size: 16.5px; line-height: 1.6; color: var(--ink); }
.elder-issue { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 14px; color: var(--ink-2); }
.elder-issue em { padding: 1px 8px; border-radius: 99px; font-style: normal; font-size: 12px; color: #fff; background: #b45309; }
.stuck .elder-issue em { background: #b91c1c; }
.worried .elder-issue em { background: #7c3a0c; }
.elder-issue small { padding: 1px 8px; border-radius: 99px; font-size: 12px; color: var(--brand-700); background: var(--brand-100); }
.elder-evidence { display: block; margin-top: 6px; color: var(--muted); font-size: 13px; }
.elder-evidence i { margin-left: 6px; padding: 1px 6px; border-radius: 99px; font-style: normal; font-size: 11.5px; color: #b45309; background: #fffbeb; }
.elder-evidence i.ok { color: #047857; background: #ecfdf5; }
.elder-summary { margin: 18px 0 12px; padding: 14px 18px; border-left: 4px solid var(--brand-500); border-radius: 0 12px 12px 0; font-size: 17px; line-height: 1.7; background: var(--brand-50); }
.elder-fixes h3 { display: flex; gap: 8px; align-items: center; margin: 0 0 8px; font-size: 16px; }
.elder-fixes ul { margin: 0 0 12px; padding-left: 20px; line-height: 1.8; font-size: 15px; }
.elder-guard { display: flex; gap: 6px; align-items: center; color: var(--muted); font-size: 13px; }
@keyframes step-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .elder-steps li { animation: none; } }
@media (max-width: 900px) { .elder-sim { grid-template-columns: 1fr; } }
</style>
