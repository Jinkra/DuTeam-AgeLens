<script setup lang="ts">
/**
 * 门户首屏：极光背景 + 可交互的“评审 Agent 实况”演示。
 * 访客点击“运行演示”即可看到规划 → 工具调用 → 护栏核验 → 评分的完整过程（纯前端模拟，不消耗额度）。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowRight, Check, CirclePlay, FolderKanban, RotateCcw, ShieldCheck, Sparkles } from 'lucide-vue-next'

const props = defineProps<{ user?: Record<string, unknown> | null }>()
const emit = defineEmits<{ auth: [mode: string]; navigate: [target: unknown] }>()

interface Step { kind: string; title: string; detail: string }
const script: Step[] = [
  { kind: 'plan', title: '制定评审计划', detail: '6 个适老化维度 · 被测：某市社保服务网' },
  { kind: 'tool', title: 'measure_page', detail: '最小字号 12px · 禁止缩放 · 7 处对比度不足' },
  { kind: 'tool', title: 'search_materials', detail: '命中 6 条规范要点 · BM25 + 向量 RRF 融合' },
  { kind: 'tool', title: 'analyze_age_signals', detail: '发现“立即下载领红包”诱导按钮与浮窗' },
  { kind: 'tool', title: 'review_screenshots', detail: '以 72 岁老人视角评估 3 张页面截图' },
  { kind: 'guard', title: '引用回溯核验', detail: '11 / 12 条依据核验通过 · 拦截 1 条编造引用' },
  { kind: 'done', title: '生成整改清单', detail: '总分由服务端按规范权重重算' },
]
const dims = [
  { name: '可感知性', value: 62 },
  { name: '可操作性', value: 70 },
  { name: '可理解性', value: 78 },
  { name: '无诱导与广告', value: 55 },
]

const shown = ref(0)
const running = ref(false)
const score = ref(0)
let timer: number | undefined
const finished = computed(() => shown.value >= script.length)

function reset() {
  window.clearInterval(timer)
  shown.value = 0
  score.value = 0
  running.value = false
}
function run() {
  reset()
  running.value = true
  timer = window.setInterval(() => {
    shown.value += 1
    if (shown.value >= script.length) {
      window.clearInterval(timer)
      running.value = false
      const target = 64
      const tick = window.setInterval(() => {
        score.value = Math.min(target, score.value + 4)
        if (score.value >= target) window.clearInterval(tick)
      }, 16)
    }
  }, 380)
}

/* 数字滚动统计 */
const stats = [
  { label: '适老化评审维度', value: 6, suffix: '' },
  { label: '页面实测指标', value: 20, suffix: '+' },
  { label: '长者模拟画像', value: 4, suffix: '类' },
  { label: 'Agent 可调用工具', value: 7, suffix: '' },
]
const techs = ['DeepSeek', '通义千问', 'OpenAI', 'Function Calling', 'SSE 流式', 'BM25 + Embedding', 'RRF 融合', 'MCP 协议', 'Vision 多模态', 'Web Speech', 'Vue 3', 'Express 5']
const counters = ref(stats.map(() => 0))
const statsRef = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | undefined
function countUp() {
  const start = performance.now()
  const frame = (now: number) => {
    const p = Math.min(1, (now - start) / 1100)
    const eased = 1 - Math.pow(1 - p, 3)
    counters.value = stats.map((s) => Math.round(s.value * eased))
    if (p < 1) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

/* 鼠标跟随光斑 */
const glow = ref({ x: 70, y: 30 })
function onMove(e: MouseEvent) {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  glow.value = { x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 }
}

onMounted(() => {
  window.setTimeout(run, 500)
  observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { countUp(); observer?.disconnect() }
  }, { threshold: 0.4 })
  if (statsRef.value) observer.observe(statsRef.value)
})
onBeforeUnmount(() => { window.clearInterval(timer); observer?.disconnect() })

const primary = () => (props.user ? emit('navigate', 'projects') : emit('auth', 'register'))
const secondary = () => document.getElementById('product-tour')?.scrollIntoView({ behavior: 'smooth' })
</script>

<template>
  <section class="ph" :style="{ '--gx': glow.x + '%', '--gy': glow.y + '%' }" @mousemove="onMove">
    <div class="ph-aurora" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="ph-grid shell-width">
      <div class="ph-copy">
        <a class="ph-badge" href="#ai-engine"><span>NEW</span>适老化评审 Agent · 长者模拟走查 · MCP 已上线<ArrowRight :size="13" /></a>
        <p class="ph-eyebrow">AI 适老化体验评审 · 智慧助老</p>
        <h1>让每位老人，<br />都<em>用得了</em>互联网。</h1>
        <p>AgeLens 适老镜是面向网站与 App 的 AI 适老化评审 Agent。它会实测页面、对照工信部适老化规范检索依据、代入老年用户模拟走查，并核验自己的每一条引用，给出六维适老化评分和可执行的整改清单。</p>
        <div class="ph-actions">
          <button class="button button-primary button-large" @click="primary"><FolderKanban :size="17" />{{ user ? '打开项目空间' : '免费开始评测' }}</button>
          <button class="button button-ghost button-large" @click="secondary"><CirclePlay :size="17" />产品导览</button>
        </div>
        <ul class="ph-proof">
          <li><Check :size="16" />对照工信部适老化通用设计规范</li>
          <li><Check :size="16" />真实抓取页面，20 余项客观实测</li>
          <li><Check :size="16" />每条扣分都有依据、可核验</li>
        </ul>
      </div>

      <div class="ph-stage">
      <div class="ph-demo" aria-label="适老化评审 Agent 实况演示">
        <header>
          <span class="ph-dot" :class="{ live: running }"></span>
          <strong>适老化评审 Agent 实况</strong>
          <small>{{ running ? '运行中…' : finished ? '已完成' : '待运行' }}</small>
          <button class="ph-replay" :disabled="running" @click="run"><RotateCcw :size="13" />{{ finished ? '重新运行' : '运行演示' }}</button>
        </header>
        <ol class="ph-steps">
          <TransitionGroup name="ph-step">
            <li v-for="(step, i) in script.slice(0, shown)" :key="step.title" :class="step.kind">
              <span class="ph-step-icon">
                <ShieldCheck v-if="step.kind === 'guard'" :size="14" />
                <Sparkles v-else-if="step.kind === 'plan' || step.kind === 'done'" :size="14" />
                <Check v-else :size="14" />
              </span>
              <div><b>{{ step.kind === 'tool' ? '调用工具 · ' : '' }}<code v-if="step.kind === 'tool'">{{ step.title }}</code><template v-else>{{ step.title }}</template></b><small>{{ step.detail }}</small></div>
              <em v-if="i === shown - 1 && running" class="ph-typing"><i></i><i></i><i></i></em>
            </li>
          </TransitionGroup>
          <li v-if="!shown" class="ph-empty">点击“运行演示”，观看 Agent 的完整评审过程</li>
        </ol>
        <footer :class="{ show: finished }">
          <div class="ph-ring" :style="{ '--p': score }"><strong>{{ score }}</strong><small>/100</small></div>
          <div class="ph-bars">
            <div v-for="d in dims" :key="d.name"><span>{{ d.name }}</span><i><b :style="{ width: finished ? d.value + '%' : '0%' }"></b></i><em>{{ d.value }}</em></div>
          </div>
        </footer>
      </div>
      <figure class="ph-elder" aria-label="长者模拟走查示例">
        <span class="ph-elder-avatar">王</span>
        <blockquote>“字太小了，‘办理’按钮我点了三次才点中。”</blockquote>
        <figcaption>王阿姨 · 68岁 · 老花眼 <b>长者模拟走查</b></figcaption>
      </figure>
      <div class="ph-care-badge" aria-hidden="true"><b>A+</b>关怀版入口<br /><small>未找到</small></div>
      </div>
    </div>

    <div class="ph-marquee" aria-label="支持的模型与技术">
      <small>技术与模型</small>
      <div class="ph-marquee-track"><div><span v-for="(item, i) in [...techs, ...techs]" :key="i">{{ item }}</span></div></div>
    </div>
    <div ref="statsRef" class="ph-stats shell-width">
      <div v-for="(s, i) in stats" :key="s.label"><strong>{{ counters[i] }}<small>{{ s.suffix }}</small></strong><span>{{ s.label }}</span></div>
    </div>
  </section>
</template>

<style scoped>
.ph { position: relative; overflow: hidden; padding: 72px 0 40px; isolation: isolate; }
.ph::before { content: ''; position: absolute; inset: 0; z-index: -1; background: radial-gradient(600px circle at var(--gx) var(--gy), rgba(180, 83, 9, 0.10), transparent 60%); transition: background 0.2s; }
.ph { background: linear-gradient(180deg, #fffaf2 0%, var(--canvas) 100%); }
.ph-aurora { position: absolute; inset: -20% -10% auto; height: 760px; z-index: -2; filter: blur(80px); opacity: 0.6; }
.ph-aurora i { position: absolute; border-radius: 50%; animation: drift 18s ease-in-out infinite alternate; }
.ph-aurora i:nth-child(1) { left: 8%; top: 10%; width: 420px; height: 420px; background: #a7dccf; }
.ph-aurora i:nth-child(2) { right: 10%; top: 0; width: 520px; height: 420px; background: #fde2c4; animation-delay: -6s; }
.ph-aurora i:nth-child(3) { left: 40%; top: 30%; width: 380px; height: 380px; background: #d6efe6; animation-delay: -12s; }
@keyframes drift { to { transform: translate(40px, 30px) scale(1.12); } }

.ph-grid { display: grid; grid-template-columns: 1fr 1.02fr; gap: 56px; align-items: center; }
.ph-badge { display: inline-flex; gap: 8px; align-items: center; padding: 5px 12px 5px 5px; border: 1px solid var(--line); border-radius: 99px; color: var(--ink-2); font-size: 12.5px; font-weight: 600; text-decoration: none; background: rgba(255, 255, 255, 0.75); backdrop-filter: blur(8px); transition: border-color 0.2s, transform 0.2s var(--ease); }
.ph-badge:hover { border-color: var(--brand-200); transform: translateY(-1px); }
.ph-badge span { padding: 3px 8px; border-radius: 99px; color: #fff; font: 700 10px/1.2 ui-monospace, Menlo, monospace; background: var(--gradient-brand); }
.ph-eyebrow { margin: 22px 0 0; color: var(--warm); font-size: 16px; font-weight: 700; letter-spacing: 0.06em; }
.ph-copy h1 { margin: 10px 0 22px; font-size: clamp(40px, 5vw, 64px); line-height: 1.18; letter-spacing: -0.01em; font-weight: 800; color: var(--ink); }
.ph-copy h1 em { font-style: normal; color: transparent; background: var(--gradient-brand); -webkit-background-clip: text; background-clip: text; }
.ph-copy > p:not(.ph-eyebrow) { max-width: 580px; margin: 0; color: var(--ink-2); font-size: 18px; line-height: 1.85; }
.ph-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 30px; }
.ph-proof { display: grid; gap: 10px; margin: 26px 0 0; padding: 0; list-style: none; color: var(--ink-2); font-size: 16px; font-weight: 600; }
.ph-proof li { display: inline-flex; gap: 6px; align-items: center; }
.ph-proof svg { flex: none; padding: 3px; width: 22px; height: 22px; border-radius: 50%; color: #fff; background: var(--brand-500); }
.ph-stage { position: relative; padding: 0 0 96px 0; }
.ph-elder { position: absolute; left: -36px; bottom: 0; z-index: 2; display: grid; grid-template-columns: 52px 1fr; gap: 4px 14px; align-items: center; max-width: 360px; margin: 0; padding: 16px 20px; border: 1px solid var(--warm-100); border-radius: 18px; background: #fffaf3; box-shadow: var(--shadow-lg); }
.ph-elder-avatar { grid-row: span 2; display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; color: #fff; font-size: 22px; font-weight: 800; background: var(--warm); }
.ph-elder blockquote { margin: 0; color: var(--ink); font-size: 16.5px; font-weight: 700; line-height: 1.5; }
.ph-elder figcaption { color: var(--muted); font-size: 13.5px; }
.ph-elder figcaption b { margin-left: 6px; padding: 1px 8px; border-radius: 99px; color: var(--warm); font-size: 12px; background: var(--warm-100); }
.ph-care-badge { position: absolute; right: -34px; top: -58px; z-index: 2; display: grid; place-items: center; width: 104px; height: 104px; border-radius: 50%; color: #fff; font-size: 14px; font-weight: 700; line-height: 1.3; text-align: center; background: var(--brand-600); box-shadow: var(--shadow-lg); transform: rotate(8deg); }
.ph-care-badge b { display: block; font-size: 26px; }
.ph-care-badge small { color: #fde8cf; font-size: 12.5px; }

.ph-demo { position: relative; display: flex; flex-direction: column; height: 600px; border: 1px solid rgba(255, 255, 255, 0.8); border-radius: 22px; background: rgba(255, 255, 255, 0.82); backdrop-filter: blur(18px); box-shadow: var(--shadow-lg), 0 0 0 1px var(--line); overflow: hidden; }
.ph-demo header { display: flex; gap: 10px; align-items: center; padding: 14px 18px; border-bottom: 1px solid var(--line); }
.ph-demo header strong { font-size: 15.5px; }
.ph-demo header small { color: var(--subtle); font-size: 12px; }
.ph-dot { width: 8px; height: 8px; border-radius: 50%; background: #c9cddb; }
.ph-dot.live { background: #10b981; box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.5); animation: pulse 1.4s infinite; }
@keyframes pulse { to { box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); } }
.ph-replay { display: inline-flex; gap: 5px; align-items: center; margin-left: auto; padding: 6px 11px; border: 1px solid var(--line-strong); border-radius: 99px; color: var(--ink-2); font-size: 12px; font-weight: 600; background: #fff; cursor: pointer; }
.ph-replay:hover:not(:disabled) { border-color: var(--brand-200); color: var(--brand-600); }
.ph-replay:disabled { opacity: 0.5; cursor: default; }
.ph-steps { flex: 1; min-height: 0; overflow: hidden; margin: 0; padding: 12px 16px 6px; list-style: none; }
.ph-steps li:not(.ph-empty) { padding: 6px 10px; }
.ph-steps li { position: relative; display: flex; gap: 12px; align-items: flex-start; padding: 8px 10px; border-radius: 12px; }
.ph-steps li:not(.ph-empty):hover { background: var(--canvas); }
.ph-steps li > div { display: grid; gap: 2px; min-width: 0; }
.ph-steps b { font-size: 14.5px; font-weight: 700; }
.ph-steps code { padding: 1px 6px; border-radius: 6px; color: var(--brand-600); font-size: 12px; background: var(--brand-50); }
.ph-steps small { color: var(--muted); font-size: 13.5px; }
.ph-step-icon { display: grid; flex: none; place-items: center; width: 26px; height: 26px; border-radius: 8px; color: var(--brand-500); background: var(--brand-50); }
.guard .ph-step-icon { color: #b45309; background: #fef3c7; }
.done .ph-step-icon { color: #047857; background: #ecfdf5; }
.ph-empty { justify-content: center; padding: 60px 10px !important; color: var(--subtle); font-size: 13px; }
.ph-typing { display: inline-flex; gap: 3px; margin-left: auto; align-self: center; }
.ph-typing i { width: 4px; height: 4px; border-radius: 50%; background: var(--brand-400); animation: blink 1s infinite; }
.ph-typing i:nth-child(2) { animation-delay: 0.15s; } .ph-typing i:nth-child(3) { animation-delay: 0.3s; }
@keyframes blink { 50% { opacity: 0.2; } }
.ph-step-enter-active { transition: all 0.4s var(--ease); }
.ph-step-enter-from { opacity: 0; transform: translateY(8px); }
.ph-demo footer { display: flex; gap: 22px; align-items: center; padding: 16px 20px; border-top: 1px solid var(--line); background: linear-gradient(180deg, #fffdf9, #faf6ef); opacity: 0.35; transition: opacity 0.5s; }
.ph-demo footer.show { opacity: 1; }
.ph-ring { --p: 0; position: relative; display: grid; flex: none; place-items: center; place-content: center; width: 86px; height: 86px; border-radius: 50%; background: conic-gradient(var(--brand-500) calc(var(--p) * 1%), #ece5da 0); }
.ph-ring::before { content: ''; position: absolute; inset: 7px; border-radius: 50%; background: #fff; }
.ph-ring strong, .ph-ring small { position: relative; line-height: 1; text-align: center; }
.ph-ring strong { font-size: 24px; font-weight: 800; }
.ph-ring small { color: var(--subtle); font-size: 10px; }
.ph-bars { display: grid; flex: 1; gap: 7px; }
.ph-bars div { display: grid; grid-template-columns: 92px 1fr 28px; gap: 10px; align-items: center; font-size: 13.5px; }
.ph-bars span { color: var(--muted); }
.ph-bars i { height: 6px; border-radius: 99px; background: #ece5da; overflow: hidden; }
.ph-bars i b { display: block; height: 100%; border-radius: inherit; background: var(--gradient-brand); transition: width 1s var(--ease); }
.ph-bars em { font-style: normal; font-weight: 700; text-align: right; }

.ph-stats { display: grid; grid-template-columns: repeat(4, 1fr); margin-top: 64px; border: 1px solid var(--line); border-radius: 18px; background: rgba(255, 255, 255, 0.7); backdrop-filter: blur(8px); }
.ph-stats div { display: grid; gap: 4px; padding: 22px 26px; }
.ph-stats div + div { border-left: 1px solid var(--line); }
.ph-stats strong { font-size: 32px; font-weight: 800; letter-spacing: -0.03em; }
.ph-stats strong small { margin-left: 2px; color: var(--warm); font-size: 20px; }
.ph-stats span { color: var(--ink-2); font-size: 15px; }

.ph-marquee { display: flex; gap: 24px; align-items: center; width: min(1180px, calc(100% - 40px)); margin: 56px auto 0; }
.ph-marquee small { flex: none; color: var(--subtle); font-size: 12px; font-weight: 600; letter-spacing: 0.06em; }
.ph-marquee-track { flex: 1; overflow: hidden; mask-image: linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent); }
.ph-marquee-track > div { display: flex; gap: 12px; width: max-content; animation: marquee 36s linear infinite; }
.ph-marquee-track:hover > div { animation-play-state: paused; }
.ph-marquee-track span { padding: 7px 14px; border: 1px solid var(--line); border-radius: 99px; color: var(--ink-2); font-size: 13px; font-weight: 600; white-space: nowrap; background: rgba(255, 255, 255, 0.8); }
@keyframes marquee { to { transform: translateX(-50%); } }
.ph-stats { margin-top: 28px; }
@media (max-width: 980px) {
  .ph-elder { position: relative; left: 0; margin-top: -24px; max-width: none; }
  .ph-care-badge { display: none; }
  .ph-marquee small { display: none; }
  .ph { padding-top: 40px; }
  .ph-grid { grid-template-columns: 1fr; gap: 36px; }
  .ph-stats { grid-template-columns: repeat(2, 1fr); }
  .ph-stats div:nth-child(3) { border-left: 0; }
  .ph-stats div:nth-child(n + 3) { border-top: 1px solid var(--line); }
}
@media (max-width: 560px) {
  .ph-demo { height: 640px; }
  .ph-demo footer { flex-direction: column; align-items: stretch; }
  .ph-ring { align-self: center; }
  .ph-stats div { padding: 16px; }
  .ph-stats strong { font-size: 26px; }
}
</style>
