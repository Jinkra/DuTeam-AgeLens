<script setup>
// 工具名与维度 key 的中文映射，用于展示 Agent 真实执行路径
const toolLabels = { search_materials: '检索规范与实测', check_demo_site: '检查页面可访问性', measure_page: '实测页面指标', analyze_age_signals: '适老化信号分析', review_screenshots: '多模态截图评审', record_dimension_score: '记录维度评分' }
const checks = {
  perceivable:'字号与颜色对比度', operable:'按钮尺寸与交互操作', understandable:'表述与操作引导',
  assistive:'语义标记与读屏支持', noInducement:'推广浮窗与默认勾选', safety:'敏感信息与授权提示',
}
const dimensionLabels = { perceivable: '可感知性', operable: '可操作性', understandable: '可理解性', assistive: '辅助技术兼容', noInducement: '无诱导与广告', safety: '安全与隐私' }
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ArrowRight, FileDown, Check, ChevronRight, FileText, LoaderCircle, Plus, ScanSearch, ShieldCheck, Sparkles, Upload, X } from 'lucide-vue-next'
import { api } from '../api'
import AppShell from './AppShell.vue'
import ProjectContextBar from './ProjectContextBar.vue'
import AgentTrace from './AgentTrace.vue'
import { streamPost } from '../lib/sse'
import { createTraceState, reduceTrace } from '../lib/trace'
import { toast } from '../lib/toast'

const props = defineProps({ user: Object, embedded: Boolean, project: Object }); defineEmits(['navigate', 'logout'])
const projects = ref([]); const selected = ref(null); const showCreate = ref(false); const loading = ref(false); const error = ref('')
const reviewing = ref(false)
const reviewProgress = ref(0)
const reviewStage = ref('准备评审')
const reviewNotice = ref('')
let reviewTimer
const form = reactive({ name: props.project?.name || '示例政务服务网站', category: props.project?.category || '政务服务', description: props.project?.description || '待评测的网站，填写被测页面地址后即可实测。', material: props.project?.description || '', targetUrl: props.project?.targetUrl || '' })
const review = computed(() => selected.value?.review)
const exporting = ref(false)
// 导出适老化评测清单报告：实测 + 评审 + 巡检 + 走查 + 整改记录
async function exportReport() {
  if (!selected.value || exporting.value) return
  exporting.value = true
  try {
    const data = await api(`/projects/${selected.value.id}/report-data`)
    const { exportAuditReportPdf } = await import('../auditReportPdf.js')
    await exportAuditReportPdf(data)
    toast.success('评测报告已导出')
  } catch (e) { toast.error('报告导出失败', e.message) } finally { exporting.value = false }
}
const scoreTone = (score) => score >= 80 ? 'great' : score >= 70 ? 'good' : 'warn'
async function loadProjects() {
  projects.value = await api('/projects')
  if (props.project) {
    selected.value = projects.value.find((item) => item.id === props.project.id)
    if (!selected.value) {
      selected.value = await api('/projects', { method: 'POST', body: JSON.stringify(form) })
      projects.value.unshift(selected.value)
    }
    return
  }
  if (!selected.value && projects.value.length) selected.value = projects.value[0]
  if (!projects.value.length) showCreate.value = true
}
async function createProject() { error.value = ''; loading.value = true; try { const project = await api('/projects', { method: 'POST', body: JSON.stringify(form) }); projects.value.unshift(project); selected.value = project; showCreate.value = false } catch (e) { error.value = e.message } finally { loading.value = false } }
const reviewStages = [{ at: 8, key: 'index', text: '正在建立材料索引' }, { at: 22, key: 'plan', text: '正在制定评审计划' }, { at: 40, key: 'act', text: '正在调用工具收集证据' }, { at: 70, key: 'synthesize', text: '正在生成六维评分' }, { at: 88, key: 'verify', text: '正在核验引用与分数' }]
const trace = reactive(createTraceState())
let controller
function onAgentEvent(event) {
  reduceTrace(trace, event)
  if (event.type === 'stage' && event.status === 'running') {
    const stage = reviewStages.find((item) => item.key === event.stage)
    if (stage) { reviewProgress.value = Math.max(reviewProgress.value, stage.at); reviewStage.value = stage.text }
    if (event.stage === 'reflect') reviewStage.value = '引用核验未达标，正在反思修正'
  }
  if (event.type === 'tool_call') reviewProgress.value = Math.min(68, reviewProgress.value + 4)
  if (event.type === 'project') streamedProject = event.project
}
let streamedProject = null
async function finishReviewProgress(text) {
  clearInterval(reviewTimer); reviewStage.value = text; reviewProgress.value = 100
  await new Promise((resolve) => setTimeout(resolve, 380))
}
async function runReview() {
  reviewing.value = true; error.value = ''; reviewNotice.value = ''
  Object.assign(trace, createTraceState()); streamedProject = null
  reviewProgress.value = 3; reviewStage.value = '正在连接评审 Agent'
  controller = new AbortController()
  try {
    await streamPost(`/projects/${selected.value.id}/review`, { stream: true }, onAgentEvent, controller.signal)
    if (trace.error) throw new Error(trace.error.replace(/^AI评审失败：/, ''))
    const project = streamedProject
    if (!project) throw new Error('没有收到评审结果')
    selected.value = project; projects.value = projects.value.map((item) => item.id === project.id ? project : item)
    reviewNotice.value = `本次评审已保存为${project.review?.label || '新版本'}，可前往迭代分析与历史版本对比。`
    await finishReviewProgress(project.review?.mode === 'ai' ? '模型评审完成' : '规则辅助评审完成')
    toast.success(`评审完成 · ${project.review?.total ?? '-'} 分`, `已保存为 ${project.review?.label || '新版本'}`)
  } catch (e) {
    if (e.name === 'AbortError') { toast.info('已停止评审'); await finishReviewProgress('已停止') }
    else { error.value = e.message; toast.error('评审失败', e.message); await finishReviewProgress('评审未完成') }
  } finally { reviewing.value = false }
}
async function importMaterial(event) {
  const file = event.target.files?.[0]
  if (!file) return
  error.value = ''
  const extension = file.name.split('.').pop()?.toLowerCase()
  try {
    if (['txt', 'md', 'markdown'].includes(extension)) form.material = await file.text()
    else if (extension === 'docx') {
      const { default: mammoth } = await import('mammoth')
      form.material = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value
    }
    else if (['xls', 'xlsx'].includes(extension)) {
      const XLSX = await import('xlsx')
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' })
      form.material = workbook.SheetNames.map((name) => `【工作表：${name}】\n${XLSX.utils.sheet_to_csv(workbook.Sheets[name], { blankrows: false })}`).join('\n\n')
    } else throw new Error('仅支持DOCX、XLS/XLSX、Markdown和TXT文件。')
    if (!form.material.trim()) throw new Error('没有从文件中提取到可供AI读取的文字内容。')
    form.material = `【文件：${file.name}】\n${form.material}`
  } catch (e) { error.value = `材料读取失败：${e.message}` } finally { event.target.value = '' }
}
onMounted(() => loadProjects().catch((e) => { error.value = e.message }))
onBeforeUnmount(() => { clearInterval(reviewTimer); controller?.abort() })
</script>

<template>
  <component :is="embedded ? 'div' : AppShell" class="project-tool-view" v-bind="embedded ? {} : { user, active: 'review', title: '适老化智能评审', subtitle: '页面实测 + 规范对照的六维适老化评分与整改建议。' }" @navigate="$emit('navigate', $event)" @logout="$emit('logout')">
    <ProjectContextBar :project="project" active="review" @navigate="$emit('navigate', $event)" />
    <div class="review-layout" :class="{ 'workspace-review': project }">
      <aside class="project-rail"><div class="rail-heading"><div><h3>被测项目</h3><p>{{ projects.length }}个项目</p></div><button class="icon-button" title="新建项目" @click="showCreate = true"><Plus :size="17" /></button></div><button v-for="project in projects" :key="project.id" class="rail-project" :class="{ active: selected?.id === project.id }" @click="selected = project"><span>{{ project.name.slice(0, 1) }}</span><div><strong>{{ project.name }}</strong><small>{{ project.review ? `${project.review.total}分 · 已完成` : '等待评审' }}</small></div></button><button class="new-project-dashed" @click="showCreate = true"><Plus :size="16" />新建被测项目</button></aside>
      <main class="review-workspace"><template v-if="selected"><div class="review-heading"><div><small>{{ selected.category }}</small><h2>{{ selected.name }}</h2><p>{{ selected.targetUrl || selected.description }}</p></div><div class="review-actions"><button v-if="review || reviewing" class="button button-primary" :disabled="reviewing" @click="runReview"><LoaderCircle v-if="reviewing" class="spin" :size="17" /><Sparkles v-else :size="17" />{{ reviewing ? '正在评审...' : review ? '生成下一评审版本' : '开始智能评审' }}</button><button class="button button-ghost" :disabled="exporting" @click="exportReport"><LoaderCircle v-if="exporting" class="spin" :size="16" /><FileDown v-else :size="16" />{{ exporting ? '正在生成报告…' : '导出评测报告' }}</button></div></div><div v-if="reviewNotice" class="review-version-notice"><Check :size="16" /><span>{{ reviewNotice }}</span><button @click="$emit('navigate', 'analysis')">前往迭代分析<ArrowRight :size="14" /></button></div><section v-if="reviewing" class="analysis-progress review-progress"><div class="analysis-progress-head"><span><LoaderCircle class="spin" :size="17" /></span><div><strong>{{ reviewStage }}</strong><small>{{ trace.calls.length ? `已调用 ${trace.calls.length} 次工具 · 最近：${trace.calls.at(-1)?.name}` : '系统正在实测页面、检索规范并形成可追溯的评分结论' }}</small></div><b>{{ reviewProgress }}%</b></div><div class="analysis-progress-track"><i :style="{ width: `${reviewProgress}%` }"></i></div><div class="analysis-progress-stages"><span v-for="stage in reviewStages" :key="stage.text" :class="{ active: reviewProgress >= stage.at }">{{ stage.text.replace('正在', '') }}</span></div><button class="button button-ghost review-stop" @click="controller?.abort()">停止评审</button></section><section v-if="reviewing || trace.calls.length" class="review-live-trace"><AgentTrace :state="trace" :running="reviewing" /></section><p v-if="error" class="error-banner">{{ error }}</p>
        <template v-if="review"><section class="review-overview"><article class="score-card"><div class="score-top"><div><span>综合评分</span><strong>{{ review.total }}</strong><small>/100</small></div><em>{{ review.mode === 'ai' ? 'AI智能评审' : '规则辅助评审' }}</em></div><p>{{ review.summary }}</p><div class="dimension-grid"><div v-for="item in review.dimensions" :key="item.key"><div><span>{{ item.label }} <small>{{ item.weight }}%</small></span><strong>{{ item.score }}</strong></div><div class="score-bar"><i :class="scoreTone(item.score)" :style="{ width: `${item.score}%` }"></i></div></div></div></article><article class="agent-trace"><div class="card-heading"><div><p class="kicker">评审过程</p><h3>评审执行路径</h3></div><ShieldCheck :size="22" /></div><ol v-if="review.agent?.toolCalls?.length"><li v-for="(call, index) in review.agent.toolCalls.slice(0, 6)" :key="index"><span><Check :size="13" /></span><div><strong>{{ toolLabels[call.tool] || call.tool }}</strong><small>{{ call.summary }}</small></div></li><li v-if="review.guard"><span><ShieldCheck :size="13" /></span><div><strong>护栏校验</strong><small>引用核验 {{ review.guard.evidenceVerified }}/{{ review.guard.evidenceTotal }} · {{ review.agent.toolCalls.length }} 次工具调用</small></div></li></ol><ol v-else><li><span><Check :size="13" /></span><div><strong>材料解析</strong><small>识别目标与技术关键词</small></div></li><li><span><Check :size="13" /></span><div><strong>证据检索</strong><small>定位评分原始依据</small></div></li><li><span><Check :size="13" /></span><div><strong>多维评分</strong><small>六项标准加权计算</small></div></li><li><span><Check :size="13" /></span><div><strong>风险核验</strong><small>检查材料缺口</small></div></li></ol></article></section>
          <section class="review-card"><div class="card-heading"><div><p class="kicker">整改清单</p><h3>优先改进项</h3></div><span>{{ review.findings.length }}项</span></div><div class="finding-list"><article v-for="(item, index) in review.findings" :key="item.title"><span class="finding-priority" :class="item.level">P{{ index + 1 }}</span><div><h4>{{ item.title }}</h4><p>{{ item.evidence }}</p><div><ChevronRight :size="15" />{{ item.action }}</div></div></article></div></section>
          <section class="review-card"><div class="card-heading"><div><p class="kicker">规范引用</p><h3>评分证据链</h3></div></div><div class="evidence-grid"><article v-for="item in review.evidence" :key="item.quote"><div><FileText :size="15" />{{ item.source }}</div><blockquote>“{{ item.quote }}”</blockquote><small>支撑维度：{{ dimensionLabels[item.dimension] || item.dimension }}<b v-if="item.verified !== undefined" class="evidence-badge" :class="{ unverified: !item.verified }">{{ item.verified ? '原文已核验' : '未找到原文' }}</b></small></article></div></section></template>
        <section v-else-if="!reviewing" class="review-launch">
          <div><ScanSearch :size="36"/><h2>启动首次评审</h2>
            <p>实测页面并对照适老化规范，生成六维评分、引用依据和优先整改清单。</p>
            <button class="button button-primary" @click="runReview"><Sparkles :size="17"/>开始智能评审</button>
          </div>
          <ul>
            <li v-for="(label,key) in dimensionLabels" :key="key">
              <strong>{{ label }}</strong><small>{{ checks[key] }}</small>
            </li>
          </ul>
        </section></template>
      </main>
    </div>
    <div v-if="showCreate" class="modal-backdrop" @click.self="showCreate = false"><form class="project-modal" @submit.prevent="createProject"><div class="modal-heading"><div><p class="kicker">项目资料</p><h2>创建被测项目</h2></div><button type="button" class="icon-button" @click="showCreate = false"><X :size="19" /></button></div><label>项目名称<input v-model="form.name" required /></label><label>网站类型<select v-model="form.category"><option>政务服务</option><option>医疗健康</option><option>社保民生</option><option>生活缴费</option><option>金融服务</option><option>新闻资讯</option><option>其他</option></select></label><label>被测页面地址<input v-model="form.targetUrl" type="url" placeholder="https://…" /></label><label>说明<textarea v-model="form.description" rows="3" required></textarea></label><label>补充材料（可选）<textarea v-model="form.material" rows="7"></textarea></label><label class="file-import"><Upload :size="17" />导入DOCX、Excel、Markdown或TXT<input type="file" accept=".docx,.xls,.xlsx,.txt,.md,.markdown" @change="importMaterial" /></label><p v-if="error" class="error-message">{{ error }}</p><div class="modal-actions"><button type="button" class="button button-ghost" @click="showCreate = false">取消</button><button class="button button-primary" :disabled="loading">创建项目<ArrowRight :size="16" /></button></div></form></div>
  </component>
</template>

<style scoped>
.review-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.evidence-badge { margin-left: 8px; padding: 1px 7px; border-radius: 99px; color: #047857; font-size: 11px; background: #ecfdf5; }
.evidence-badge.unverified { color: #b45309; background: #fffbeb; }
.review-stop { margin-top: 12px; min-height: 32px; font-size: 13px; }
.review-live-trace { margin-top: 16px; overflow: hidden; border: 1px solid var(--line); border-radius: 18px; background: #fff; box-shadow: var(--shadow-sm); }
</style>
