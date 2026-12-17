<script setup>
import AiEngineSection from './AiEngineSection.vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowRight, BarChart3, Blocks, Bot, Check, ChevronRight, CirclePlay, Crown, Database, FileOutput, FileSearch, FileText, FolderKanban, Gauge, GraduationCap, Menu, X, LayoutGrid, MessageCircleMore, MessageSquareText, Mic2, Settings, Sparkles, Trophy, Upload, UserRoundCheck, Users, Workflow } from 'lucide-vue-next'
import SiteFooter from './SiteFooter.vue'
import PortalHero from './PortalHero.vue'
import { careMode, toggleCareMode } from '../lib/careMode'

defineProps({ user: Object })
defineEmits(['auth', 'navigate'])

const showcaseIndex = ref(0)
let showcaseTimer = null

function stopShowcase() {
  if (showcaseTimer) window.clearInterval(showcaseTimer)
  showcaseTimer = null
}
const showcaseKey = ref(0)
function startShowcase() {
  stopShowcase()
  showcaseKey.value += 1
  showcaseTimer = window.setInterval(() => { showcaseIndex.value = (showcaseIndex.value + 1) % 6; showcaseKey.value += 1 }, 4200)
}
function selectShowcase(index) {
  showcaseIndex.value = index
  startShowcase()
}

const tourTabs = [
  { label: '项目空间', desc: '一个被测网站一份档案，实测、评审与走查记录集中沉淀。', icon: LayoutGrid },
  { label: '工作流', desc: '拖拽节点编排适老化评测流程，运行时节点状态实时联动。', icon: Workflow },
  { label: '智能评审', desc: '对照适老化规范六维评分，每条扣分都有规范依据与页面实测证据。', icon: FileSearch },
  { label: '迭代分析', desc: '对比整改前后的评审版本，量化每一轮适老化改造的效果。', icon: BarChart3 },
  { label: '长者模拟', desc: 'AI 代入老花眼、手抖、初次上网的老人，走一遍页面说出卡点。', icon: Mic2 },
  { label: '适老化助手', desc: '基于规范与实测数据回答整改问题，并标注引用来源。', icon: MessageCircleMore },
]
const navLinks = [
  { id: 'product-tour', label: '产品导览' },
  { id: 'product', label: '工具' },
  { id: 'ai-engine', label: 'AI引擎' },
  { id: 'workspace-flow', label: '使用流程' },
]
const scrolled = ref(false)
const menuOpen = ref(false)
const activeSection = ref('')
let sectionObserver = null
let revealObserver = null
const onScroll = () => { scrolled.value = window.scrollY > 12 }
const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })

onMounted(() => {
  startShowcase()
  window.addEventListener('scroll', onScroll, { passive: true })
  sectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) activeSection.value = entry.target.id
  }, { rootMargin: '-45% 0px -50% 0px' })
  navLinks.forEach((link) => { const el = document.getElementById(link.id); if (el) sectionObserver.observe(el) })
  revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('revealed'); revealObserver.unobserve(entry.target) }
  }, { threshold: 0.12 })
  document.querySelectorAll('.portal main > section:not(.ph)').forEach((el) => { el.classList.add('reveal'); revealObserver.observe(el) })
})
onBeforeUnmount(() => {
  stopShowcase()
  window.removeEventListener('scroll', onScroll)
  sectionObserver?.disconnect()
  revealObserver?.disconnect()
})

const tools = [
  { id: 'workflow', icon: Workflow, tone: 'blue', title: '节点式工作流', text: '拖拽材料、知识库、模型、评审与报告节点，连接成可运行的自动化流程。', meta: '可视化编排 · 单节点测试 · 操作撤回' },
  { id: 'review', icon: FileSearch, tone: 'green', title: '适老化智能评审', text: '实测页面字号、对比度、缩放、弹窗与诱导，对照规范生成六维评分和整改清单。', meta: '适老化六维评分 · 规范依据' },
  { id: 'analysis', icon: BarChart3, tone: 'orange', title: '迭代效果分析', text: '对比整改前后的评审版本，量化分数变化、问题关闭率和每轮改造成果。', meta: '版本对比 · 趋势洞察' },
  { id: 'coach', icon: Bot, tone: 'violet', title: '长者模拟走查', text: 'AI 代入四类老年用户画像完成真实任务，用第一人称说出看不清、点不准、看不懂的地方。', meta: '第一人称 · 语音朗读' },
]

const capabilities = [
  { icon: FileOutput, title: '评审报告导出', text: '生成带评分图表、规范依据、实测证据和整改任务的适老化评测PDF报告。' },
  { icon: Sparkles, title: '多模型接入', text: '支持国内外多个模型，并可为不同节点配置模型、推理等级和用量倍率。' },
  { icon: Gauge, title: '一键整改与复测', text: '自动修复字号、对比度、缩放、默认勾选等问题，用同一引擎复测并展示改前改后。' },
  { icon: Users, title: '一行代码适老化插件', text: '任何网站引入一行脚本即获得关怀模式：大字、高对比、点读朗读、屏蔽浮窗。' },
]

const featureGuide = [
  { id: 'workflow', icon: Workflow, title: '节点式Agent工作台', purpose: '把页面实测、规范检索、模型评审和报告导出组合成一条可复用的适老化评测流程。', input: '被测页面地址或截图，选择模型与推理等级，连接需要执行的节点。', output: '一套可以保存、复用的评测工作流，以及完整的适老化评测报告。' },
  { id: 'review', icon: FileSearch, title: '适老化智能评审', purpose: '回答“老人用这个网站哪里难、依据哪条规范、先改什么”三个核心问题。', input: '被测页面地址、页面截图，以及可选的说明材料。', output: '六维适老化评分、规范依据与页面证据、按优先级排列的整改动作。' },
  { id: 'analysis', icon: BarChart3, title: '迭代效果分析', purpose: '避免整改后只能凭感觉判断效果，用前后版本验证适老化改造是否真正有效。', input: '同一网站不同时间生成的评审版本和问题处理结果。', output: '评分变化、已改善与待解决问题，以及下一轮应重点推进的方向。' },
  { id: 'coach', icon: Bot, title: '长者模拟走查', purpose: '让开发者站在老人的角度看自己的页面，发现指标测不出来的真实使用障碍。', input: '被测页面地址、截图、长者画像（老花眼/手指不稳/初次上网/怕被骗）与要完成的任务。', output: '逐步的第一人称操作记录、卡点与对应规范维度、任务完成度和整改建议。' },
  { id: 'assistant', icon: MessageCircleMore, title: 'Duts适老化助手', purpose: '开发和运营人员随时追问“这个问题怎么改、依据哪条规范”，不用重复描述网站背景。', input: '适老化规范要点、页面实测报告、说明材料和最近一次评审结果。', output: '引用规范与实测数据、可直接落地的整改答复。' },
]

const scenarios = [
  { icon: Trophy, title: '政务与公共服务网站', text: '对照工信部适老化规范自查社保、医保、办事大厅等页面，为适老化改造验收做准备。', points: ['改造前自查', '整改任务排序', '验收前复测'] },
  { icon: GraduationCap, title: '医疗、缴费与民生企业', text: '挂号、缴费、银行等老人高频使用的服务，用长者模拟提前发现会让老人放弃的环节。', points: ['高频流程走查', '诱导与弹窗排查', '防诈骗提示检查'] },
  { icon: UserRoundCheck, title: '社区与为老服务机构', text: '帮助社区工作者和志愿者判断哪些网站适合推荐给老人使用，并整理问题反馈给服务方。', points: ['网站适老程度体检', '证据化问题反馈', '助老培训素材'] },
]

const comparisonRows = [
  { label: '项目上下文', traditional: '人工逐页检查，记录分散在表格里', general: '每次对话都要重新描述页面', projectLens: '实测数据、规范与评审结果共享一个项目档案' },
  { label: '评测依据', traditional: '依赖测评人员经验，口径不一', general: '能给建议，但依据通常不可追溯', projectLens: '每条扣分同时引用规范要点与页面实测证据' },
  { label: '改进跟踪', traditional: '整改前后难以量化对比', general: '对话结束后缺少版本沉淀', projectLens: '保存历次评审并量化整改效果' },
  { label: '自动化流程', traditional: '多个步骤分别操作、重复整理', general: '以单次问答为主，流程不可复用', projectLens: '通过节点工作台编排并自动保存' },
  { label: '真实体验', traditional: '需要招募老人做可用性测试，成本高', general: '缺少老年用户视角', projectLens: '四类长者画像模拟走查，说出真实卡点' },
  { label: '成果输出', traditional: '自行整理测评文档', general: '通常只得到一段文本回答', projectLens: '生成评分图表、证据链和整改PDF报告' },
]
</script>

<template>
  <div class="portal portal-v2">
    <header class="pn" :class="{ scrolled, open: menuOpen }">
      <div class="pn-inner shell-width">
        <button class="portal-logo" @click="scrollTop"><span><img src="/brand/brand-mark.png" alt="" /></span><strong>AgeLens</strong><em class="brand-version">适老镜</em><small>by DuTeam</small></button>
        <nav :class="{ open: menuOpen }" @click="menuOpen = false"><a v-for="link in navLinks" :key="link.id" :href="`#${link.id}`" :class="{ active: activeSection === link.id }">{{ link.label }}</a><button @click="$emit('navigate', 'pricing')">会员方案</button></nav>
        <div class="portal-actions"><button class="care-toggle" :aria-pressed="careMode" title="放大文字、提高对比度" @click="toggleCareMode">{{ careMode ? '关怀模式 ✓' : '关怀模式 A+' }}</button><button class="button button-ghost admin-entry" title="进入管理后台" @click="$emit('navigate', 'admin')"><Settings :size="15" /></button><template v-if="!user"><button class="button button-ghost" @click="$emit('auth', 'login')">登录</button><button class="button button-primary" @click="$emit('auth', 'register')">免费注册<ArrowRight :size="15" /></button></template><button v-else class="button button-primary" @click="$emit('navigate', 'projects')">进入项目空间<ArrowRight :size="15" /></button><button class="pn-burger" :aria-expanded="menuOpen" aria-label="菜单" @click="menuOpen = !menuOpen"><X v-if="menuOpen" :size="20" /><Menu v-else :size="20" /></button></div>
      </div>
    </header>

    <main>
      <PortalHero :user="user" @auth="(m) => $emit('auth', m)" @navigate="(t) => $emit('navigate', t)" />
      <section id="product-tour" class="tour shell-width">
        <div class="section-heading"><div><p class="kicker">PRODUCT TOUR</p><h2>六个界面，一个项目上下文</h2></div><p>点击标签切换预览，悬停可暂停自动轮播。</p></div>
        <div class="tour-tabs" role="tablist" @mouseenter="stopShowcase" @mouseleave="startShowcase"><button v-for="(tab, index) in tourTabs" :key="tab.label" role="tab" :aria-selected="showcaseIndex === index" :class="{ active: showcaseIndex === index }" @click="selectShowcase(index)"><span class="tour-tab-icon"><component :is="tab.icon" :size="17" /></span><span class="tour-tab-text"><strong>{{ tab.label }}</strong><small>{{ tab.desc }}</small></span><i v-if="showcaseIndex === index" :key="showcaseKey"></i></button></div>


        <div class="hero-showcase" aria-label="AgeLens产品功能预览" @mouseenter="stopShowcase" @mouseleave="startShowcase">
          <div class="showcase-slide" :class="{ active: showcaseIndex === 0 }" aria-label="项目空间预览"><div class="workspace-preview"><div class="workspace-preview-bar"><div><span><img src="/brand/brand-mark.png" alt="" /></span><div><small>当前项目</small><strong>某市社保服务网</strong></div></div><em>进行中</em></div><div class="workspace-preview-body"><aside><i></i><i></i><i></i><i></i></aside><div class="workspace-preview-main"><div class="workspace-preview-head"><div><small>PROJECT WORKSPACE</small><h2>适老化改造工作区</h2></div><span>自动保存</span></div><div class="workspace-preview-tools"><article class="active"><span><Workflow :size="17" /></span><div><strong>节点式工作流</strong><small>5个节点 · 运行成功</small></div><Check :size="15" /></article><article><span><Blocks :size="17" /></span><div><strong>适老化智能评审</strong><small>综合评分82 · 3项建议</small></div><ChevronRight :size="15" /></article><article><span><BarChart3 :size="17" /></span><div><strong>迭代效果分析</strong><small>当前版本较基准 +14分</small></div><ChevronRight :size="15" /></article><article><span><Bot :size="17" /></span><div><strong>长者模拟走查</strong><small>王阿姨 · 68岁 · 老花眼</small></div><ChevronRight :size="15" /></article><article class="assistant-preview-entry"><span><MessageCircleMore :size="17" /></span><div><strong>Duts适老化助手</strong><small>规范与实测已同步 · 可连续对话</small></div><ChevronRight :size="15" /></article></div><div class="workspace-preview-foot"><span><FileOutput :size="15" />评审报告已就绪</span><span><Gauge :size="15" />本次用量3x</span></div></div></div></div></div>

          <div class="showcase-slide" :class="{ active: showcaseIndex === 1 }" aria-label="节点式工作台预览"><div class="product-preview workflow-showcase"><header><div><span><Workflow :size="17" /></span><div><small>WORKFLOW STUDIO</small><strong>节点式Agent工作台</strong></div></div><em><i></i>运行中</em></header><div class="workflow-demo-body"><aside><button><Upload :size="15" /><span>文件输入</span></button><button><Database :size="15" /><span>知识库</span></button><button><Bot :size="15" /><span>AI Agent</span></button><button><FileOutput :size="15" /><span>报告输出</span></button></aside><div class="workflow-demo-canvas"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path id="showcase-flow-a" d="M28 48 C32 48 32 20 36 20" /><path id="showcase-flow-b" d="M28 48 C32 48 32 80 36 80" /><path id="showcase-flow-c" d="M60 20 C66 20 66 48 72 48" /><path id="showcase-flow-d" d="M60 80 C66 80 66 48 72 48" /><circle r=".8"><animateMotion dur="2.4s" repeatCount="indefinite"><mpath href="#showcase-flow-a" /></animateMotion></circle><circle r=".8"><animateMotion begin=".7s" dur="2.4s" repeatCount="indefinite"><mpath href="#showcase-flow-b" /></animateMotion></circle><circle r=".8"><animateMotion begin="1.3s" dur="2.4s" repeatCount="indefinite"><mpath href="#showcase-flow-c" /></animateMotion></circle></svg><article class="demo-node input"><span><Upload :size="15" /></span><small>INPUT</small><strong>实测被测页面</strong><em>6个文件</em></article><article class="demo-node parser"><span><FileSearch :size="15" /></span><small>PARSER</small><strong>页面指标提取</strong><em>提取目标与证据</em></article><article class="demo-node knowledge"><span><Database :size="15" /></span><small>KNOWLEDGE</small><strong>检索适老化规范</strong><em>已命中12条</em></article><article class="demo-node agent"><span><Bot :size="15" /></span><small>AGENT</small><strong>AI评审</strong><em>正在核验证据</em></article></div></div><footer><span>4个节点运行正常</span><b>保存工作流</b></footer></div></div>

          <div class="showcase-slide" :class="{ active: showcaseIndex === 2 }" aria-label="适老化智能评审预览"><div class="product-preview review-showcase"><header><div><span><FileSearch :size="17" /></span><div><small>PROJECT REVIEW</small><strong>适老化智能评审</strong></div></div><em><i></i>正在分析材料</em></header><div class="review-demo-body"><section><div class="review-demo-score"><span>综合评分</span><strong>82</strong><small>/ 100</small><i></i></div><div class="review-demo-radar"><span style="--value:86%"><b>可感知</b><i></i><em>86</em></span><span style="--value:78%"><b>无诱导</b><i></i><em>78</em></span><span style="--value:84%"><b>可操作</b><i></i><em>84</em></span><span style="--value:80%"><b>可理解</b><i></i><em>80</em></span></div></section><main><div class="review-demo-evidence"><small>实测证据</small><strong>已实测20余项页面指标</strong><p>“页面禁止用户缩放（user-scalable=no），最小字号 12px……”</p><span><Check :size="12" />证据与评分规则匹配</span></div><div class="review-demo-tasks"><small>优先改进</small><div><b>01</b><span>补充真实团队使用数据</span><em>高优先级</em></div><div><b>02</b><span>完善量化验证方案</span><em>待处理</em></div></div></main></div><footer><span><Check :size="13" />六维分析已生成</span><b>查看完整评审</b></footer></div></div>

          <div class="showcase-slide" :class="{ active: showcaseIndex === 3 }" aria-label="迭代效果分析预览"><div class="product-preview analysis-showcase"><header><div><span><BarChart3 :size="17" /></span><div><small>ITERATION ANALYSIS</small><strong>迭代效果分析</strong></div></div><em>第3代 · 较基准+14</em></header><div class="analysis-demo-body"><div class="analysis-demo-summary"><article><small>综合评分</small><strong>82</strong><span>↑ 14</span></article><article><small>已解决问题</small><strong>7</strong><span>↑ 4</span></article><article><small>证据覆盖率</small><strong>86%</strong><span>↑ 21%</span></article></div><div class="analysis-demo-chart"><div class="analysis-grid"><i></i><i></i><i></i><i></i></div><svg viewBox="0 0 100 48" preserveAspectRatio="none"><defs><linearGradient id="iterationArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#32b294" stop-opacity=".24"/><stop offset="1" stop-color="#32b294" stop-opacity="0"/></linearGradient></defs><path class="area" d="M4 40 L32 30 L61 24 L96 8 L96 47 L4 47 Z"/><path class="line" d="M4 40 L32 30 L61 24 L96 8"/><circle cx="4" cy="40" r="1.8"/><circle cx="32" cy="30" r="1.8"/><circle cx="61" cy="24" r="1.8"/><circle cx="96" cy="8" r="2.2"/></svg><div class="analysis-labels"><span>初始版本<small>68</small></span><span>第1代<small>73</small></span><span>第2代<small>76</small></span><span>第3代<small>82</small></span></div></div><div class="analysis-demo-focus"><span><Sparkles :size="13" /></span><div><small>下一轮重点</small><strong>补充试用数据并完成关键指标验证</strong></div><em>AI建议</em></div></div><footer><span>4个版本已纳入对比</span><b>生成迭代结论</b></footer></div></div>

          <div class="showcase-slide" :class="{ active: showcaseIndex === 4 }" aria-label="长者模拟走查预览"><div class="product-preview coach-showcase"><header><div><span><Mic2 :size="17" /></span><div><small>ELDER WALKTHROUGH</small><strong>长者模拟 · 第2步</strong></div></div><em>老花眼</em></header><div class="coach-demo-body"><div class="coach-demo-progress"><i></i><span>2 / 5</span></div><div class="demo-message ai"><span><Bot :size="15" /></span><div><small>王阿姨 · 68岁</small><p>“这字也太小了，我把手机拿远了还是看不清‘办理’在哪。”</p></div></div><div class="demo-message user"><div><small>卡点 · 可感知性</small><p>正文最小字号 12px，低于规范建议的 18px；且页面禁止双指放大。</p></div><span>依据</span></div><div class="coach-demo-thinking"><MessageSquareText :size="14" /><span>继续尝试下一步</span><i></i><i></i><i></i></div><div class="coach-demo-scores"><div><span>任务完成度</span><strong>40</strong><i><b style="width:40%"></b></i></div><div><span>引用核验</span><strong>82</strong><i><b style="width:82%"></b></i></div></div></div><footer><span><Check :size="13" />卡点已记录</span><b>朗读心里话</b></footer></div></div>

          <div class="showcase-slide" :class="{ active: showcaseIndex === 5 }" aria-label="Duts适老化助手预览"><div class="product-preview assistant-showcase"><header><div><span><MessageCircleMore :size="17" /></span><div><small>AGE-FRIENDLY ASSISTANT</small><strong>Duts适老化助手</strong></div></div><em><i></i>知识库已同步</em></header><div class="assistant-demo-body"><aside><div class="assistant-demo-avatar"><span><Bot :size="28" /></span><i></i><b><Sparkles :size="11" /></b></div><strong>Duts</strong><small>适老化整改助手</small><div><span><FileText :size="13" />项目简介</span><span><Workflow :size="13" />页面实测报告</span><span><Database :size="13" />6组规范要点</span></div></aside><main><div class="assistant-demo-message user">这个页面对老人来说最该先改什么？</div><div class="assistant-demo-thought"><Sparkles :size="13" /><span>正在检索规范与实测数据</span><i></i><i></i><i></i></div><div class="assistant-demo-message lens"><span><Bot :size="14" /></span><p>建议先取消禁止缩放，把正文调到 18px 以上，并在首页顶部加“关怀版”入口。</p></div><div class="assistant-demo-citations"><span><FileText :size="12" />适老化评测要点·可感知性</span><span><FileText :size="12" />页面实测报告</span></div></main></div><footer><span><Check :size="13" />回答基于规范与实测</span><b>继续对话 · 1x用量</b></footer></div></div>

          <div class="showcase-dots" role="tablist" aria-label="切换产品预览"><button v-for="index in 6" :key="index" :class="{ active: showcaseIndex === index - 1 }" :aria-label="`查看第${index}个产品预览`" @click="selectShowcase(index - 1)"></button></div>
        </div>
      </section>

      <section id="product" class="tool-section product-system shell-width"><div class="section-heading"><div><p class="kicker">PROJECT TOOLCHAIN</p><h2>围绕一个网站，完成四类适老化工作</h2></div><p>围绕一个被测网站，所有工具共享同一份实测数据；Duts适老化助手可随时基于规范与实测继续对话。</p></div><div class="portal-tool-grid portal-tool-grid-v2"><button v-for="(tool, index) in tools" :key="tool.id" class="portal-tool-card" @click="user ? $emit('navigate', { page: tool.id, selectProject: true }) : $emit('auth', 'login')"><span class="tool-icon" :class="`tool-${tool.tone}`"><component :is="tool.icon" :size="22" /></span><span class="tool-card-index">0{{ index + 1 }}</span><h3>{{ tool.title }}</h3><p>{{ tool.text }}</p><div><small>{{ tool.meta }}</small><ArrowRight :size="17" /></div></button></div></section>

      <AiEngineSection />
      <section class="feature-guide-section"><div class="shell-width"><div class="section-heading feature-guide-heading"><div><p class="kicker">WHAT EACH TOOL DELIVERS</p><h2>五项能力，分别解决什么问题</h2></div><p>每项能力都有明确的输入和结果，并且共享同一个项目空间，不需要在不同工具之间重复整理背景资料。</p></div><div class="feature-guide-table"><header><span>功能</span><span>解决的问题</span><span>你需要提供</span><span>最终得到</span></header><article v-for="item in featureGuide" :key="item.id"><span class="feature-guide-name"><i><component :is="item.icon" :size="20" /></i><strong>{{ item.title }}</strong></span><p>{{ item.purpose }}</p><div><b>输入</b><span>{{ item.input }}</span></div><div><b>产出</b><span>{{ item.output }}</span></div></article></div></div></section>

      <section id="workspace-flow" class="workspace-flow"><div class="shell-width workspace-flow-inner"><div class="workspace-flow-copy"><p class="kicker">ONE PROJECT, ONE CONTEXT</p><h2>从创建项目开始，结果持续沉淀。</h2><p>被测网站不是一次性表单，而是页面实测、评审结果、整改版本和长者走查的共同档案。每次操作都回到同一个项目空间。</p><button class="button button-primary" @click="user ? $emit('navigate', 'projects') : $emit('auth', 'register')">进入项目空间<ArrowRight :size="16" /></button></div><ol class="workspace-flow-steps"><li><b>01</b><div><strong>创建项目</strong><p>登记被测网站，填写页面地址，可附截图与说明。</p></div></li><li><b>02</b><div><strong>选择工具</strong><p>进入工作流、适老化评审、迭代分析或长者模拟走查。</p></div></li><li><b>03</b><div><strong>运行与改进</strong><p>查看规范依据、实测证据和整改建议，改完再测。</p></div></li><li><b>04</b><div><strong>沉淀成果</strong><p>导出适老化评测报告，作为整改和验收的依据。</p></div></li></ol></div></section>

      <section class="operations-section shell-width"><div class="section-heading"><div><p class="kicker">PRODUCT OPERATIONS</p><h2>从使用到运营，产品能力完整闭环</h2></div><p>前台负责项目工具与会员体验，后台负责用户、订阅和用量管理，敏感模型配置通过环境变量保留在服务端。</p></div><div class="capability-grid"><article v-for="item in capabilities" :key="item.title"><span><component :is="item.icon" :size="20" /></span><div><h3>{{ item.title }}</h3><p>{{ item.text }}</p></div></article></div></section>

      <section class="portal-scenarios"><div class="shell-width"><div class="section-heading"><div><p class="kicker">WHO IT HELPS</p><h2>从政务网站到社区助老，都能直接使用</h2></div><p>AgeLens 适合需要做适老化改造的网站开发与运营团队，以及帮助老年人用好互联网的社区与机构。</p></div><div class="scenario-grid"><article v-for="scenario in scenarios" :key="scenario.title"><span><component :is="scenario.icon" :size="22" /></span><h3>{{ scenario.title }}</h3><p>{{ scenario.text }}</p><ul><li v-for="point in scenario.points" :key="point"><Check :size="14" />{{ point }}</li></ul></article></div></div></section>

      <section class="portal-comparison shell-width"><div class="section-heading"><div><p class="kicker">WHY AGELENS</p><h2>不只是多一个AI对话框</h2></div><p>AgeLens 把大模型放进适老化评测流程：先实测、再对照规范、再让“长者”亲自走一遍，每条结论都有依据、每次整改都有记录。</p></div><div class="comparison-table"><header><span>对比维度</span><span>人工适老化测评</span><span>通用AI平台</span><span>AgeLens 适老镜</span></header><div v-for="row in comparisonRows" :key="row.label"><strong>{{ row.label }}</strong><p>{{ row.traditional }}</p><p>{{ row.general }}</p><p><Check :size="15" />{{ row.projectLens }}</p></div></div></section>

      <section class="portal-cta shell-width"><div><span><Crown :size="20" /></span><div><small>MEMBERSHIP & USAGE</small><h2>根据团队使用强度选择会员方案</h2><p>会员中心可公开查看，购买操作需要登录；当前付款功能暂未开放。</p></div></div><button class="button button-light" @click="$emit('navigate', 'pricing')">查看会员方案<ArrowRight :size="16" /></button></section>
    </main>
    <SiteFooter show-disclaimer />
  </div>
</template>
