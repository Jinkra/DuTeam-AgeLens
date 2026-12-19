<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { ArrowRight, ChevronRight, Pause, Play, RotateCcw, ArrowUpRight, ScanLine, Hand, BookOpen, Volume2, BellOff, ShieldCheck } from 'lucide-vue-next'

import { careMode } from '../lib/careMode'

defineEmits(['start'])
const selected = ref(0)
// 与技术报告第 7.1 节的生活缴费样例使用同一组规则分。
const scores = [
  ['可感知性', 20, 95, '金额和提示文字能看清吗？', '最小字号从 10 像素增至 16 像素，检测到的低对比度组合从 2 组降至 0 组。还需在手机上检查放大后金额是否完整。'],
  ['可操作性', 88, 100, '用户能按需放大账单吗？', '整改副本解除了页面缩放限制。真机复测时，试着放大金额、滑到页尾，再返回修改，检查按钮有没有被底栏挡住。'],
  ['可理解性', 76, 88, '用户知道这一栏该填什么吗？', '样例包含没有标签的输入框。页面语言可以自动补齐，户号和联系电话等字段的名称还需对照业务含义填写。'],
  ['辅助技术兼容', 59, 83, '读屏时能听懂图标的用途吗？', '页面结构改进后，还要逐个听取图片链接和图标按钮的朗读结果。用于查看账单的图标，应当说清点击后能做什么。'],
  ['无诱导与广告', 63, 63, '“领红包”是不是缴费必经的一步？', '“立即下载”“领红包”等文案仍在页面中。这类内容需要运营人员判断，确保用户可以直接缴费，并能找到关闭推广的入口。'],
  ['安全与隐私', 83, 95, '附加服务由谁决定？', '原先默认选中的复选框已取消勾选。还要重新进入页面，核对脚本有没有恢复默认选择，以及取消服务后应付金额是否同步变化。']
]
const icons = [ScanLine, Hand, BookOpen, Volume2, BellOff, ShieldCheck]
const meter = ref(null)
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
const reduced = ref(motion.matches)
const still = computed(() => careMode.value || reduced.value)
const visible = ref(false)
const inView = ref(false)
const foreground = ref(!document.hidden)
const paused = ref(false)
const progress = ref(0)
const playing = computed(() => visible.value && foreground.value && !paused.value && !still.value && progress.value < 1)
const duration = 9000
const chapters = [
  { at: 0, preview: 0, title: '原页检测', row: 0 },
  { at: .22, preview: .76, title: '整改复测', row: 1 },
  { at: .78, preview: 1, title: '人工复核', row: 4 }
]
const phase = computed(() => chapters.findLastIndex(step => step.at <= progress.value))
const playLabel = computed(() => progress.value === 1 ? '重新播放' : paused.value ? '继续播放' : '暂停播放')
function ramp(start, end) {
  const x = Math.min(1, Math.max(0, (progress.value - start) / (end - start)))
  return x * x * (3 - 2 * x)
}
const currentScore = computed(() => Math.round(61 + 29 * ramp(.22, .76)))
const rows = computed(() => scores.map(([, before, after], i) => {
  const reveal = ramp(.22 + i * .065, .42 + i * .065)
  return before + (after - before) * reveal
}))
function seek(value) {
  progress.value = value
  selected.value = chapters[phase.value].row
}
function choose(index) {
  paused.value = true
  progress.value = 1
  selected.value = index
}
function togglePlayback() {
  if (progress.value === 1) {
    seek(0)
    paused.value = false
  } else paused.value = !paused.value
}
watch(still, enabled => {
  if (enabled && progress.value < 1) seek(1)
}, { immediate: true })
watch(playing, (active, _, cleanup) => {
  if (!active) return
  const start = performance.now() - duration * progress.value
  let frame
  function tick(now) {
    const previous = phase.value
    progress.value = Math.max(0, Math.min(1, (now - start) / duration))
    if (previous !== phase.value) selected.value = chapters[phase.value].row
    if (progress.value < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  cleanup(() => cancelAnimationFrame(frame))
})
const syncMotion = () => { reduced.value = motion.matches }
const syncVisibility = () => { foreground.value = !document.hidden }
let observer
let sectionObserver
onMounted(() => {
  observer = new IntersectionObserver(([entry]) => { visible.value = entry.intersectionRatio >= .3 }, { rootMargin: '-70px 0px 0px', threshold: .3 })
  observer.observe(meter.value)
  sectionObserver = new IntersectionObserver(([entry]) => { inView.value = entry.isIntersecting })
  sectionObserver.observe(meter.value.closest('#report'))
  motion.addEventListener('change', syncMotion)
  document.addEventListener('visibilitychange', syncVisibility)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  sectionObserver?.disconnect()
  motion.removeEventListener('change', syncMotion)
  document.removeEventListener('visibilitychange', syncVisibility)
})
</script>

<template>
  <section id="report" :class="{'report-visible': inView}" aria-labelledby="report-title">
    <div class="span">
      <div class="report-intro">
        <div>
          <strong class="label">复测案例 · 生活缴费</strong>
          <h2 id="report-title">从 61 分到 90 分，改对了什么？</h2>
          <p>模拟缴费页按原规则复测，点选各项查看改动。</p>
        </div>
        <button @click="$emit('start')">评审我的页面 <ArrowRight :size="18"/></button>
      </div>
      <div class="console">
        <div class="dashboard">
          <div class="overview-score">
            <div ref="meter" class="meter" role="img" aria-label="加权规则分从 61 提高到 90，提升 29 分">
              <svg viewBox="0 0 360 306" aria-hidden="true">
                <defs>
                  <linearGradient id="score-color" x1="0" y1="1" x2="1" y2="1">
                    <stop stop-color="#569bff"/><stop offset=".65" stop-color="#66e3eb"/><stop offset="1" stop-color="#96f3cf"/>
                  </linearGradient>
                </defs>
                <g transform="rotate(140 180 180)" fill="none">
                  <circle v-for="i in [112,143]" :key="i" cx="180" cy="180" :r="i" stroke="#779bd0" opacity=".27" pathLength="360" stroke-dasharray="260 360"/>
                  <circle cx="180" cy="180" r="128" stroke="#334e72" stroke-width="12" pathLength="360" stroke-dasharray="260 360" stroke-linecap="round"/>
                  <circle cx="180" cy="180" r="128" stroke="url(#score-color)" stroke-width="12" pathLength="360" :stroke-dasharray="(61+29*ramp(.22,.76))*2.6+' 360'" stroke-linecap="round"/>
                  <g v-for="i in 51" :key="i" :transform="'rotate('+((i-1)*5.2)+' 180 180)'">
                    <path :d="i%5===1?'M329 180h11':'M329 180h5'" :stroke="i%5===1?'#b9daf5':'#6084ae'" stroke-width="1.6"/>
                  </g>
                  <circle cx="308" cy="180" r="5" fill="#0f2a47" stroke="#d4efff" stroke-width="2" transform="rotate(158.6 180 180)"/>
                  <g :transform="'rotate('+((61+29*ramp(.22,.76))*2.6)+' 180 180)'">
                    <circle cx="308" cy="180" r="14" fill="#81ffed" opacity=".18"/>
                    <circle cx="308" cy="180" r="7" fill="white" stroke="#79e6e0" stroke-width="3"/>
                  </g>
                </g>
              </svg>
              <div class="meter-label" aria-hidden="true">
                <span>加权规则分</span><b>{{currentScore}}</b>
                <em v-if="currentScore>61"><ArrowUpRight :size="18"/>提升 {{currentScore-61}} 分</em>
                <em v-else>整改前</em>
              </div>
            </div>
            <dl>
              <div><dt>最小字号</dt><dd>10 → 16 <small>px</small></dd></div>
              <div><dt>低对比度</dt><dd>2 → 0 <small>组</small></dd></div>
              <div><dt>默认勾选</dt><dd>1 → 0 <small>项</small></dd></div>
            </dl>
          </div>
          <div class="score-sheet">
            <div class="score-head"><strong>六维规则分</strong><span>整改前</span><span>整改后</span></div>
            <button v-for="([name,before,after],i) in scores" :key="name" :aria-pressed="selected===i"
              :aria-label="name+'，整改前 '+before+' 分，整改后 '+after+' 分'" aria-controls="score-explanation" @click="choose(i)"
              :class="{pending:before===after}">
              <component :is="icons[i]" :size="18"/><span>{{name}}</span>
              <span class="rail" aria-hidden="true">
                <i :style="{width:rows[i]+'%'}"/><b :style="{left:before+'%'}"/>
              </span>
              <span class="values" aria-hidden="true">{{before}} <ArrowRight :size="14"/> <b>{{after}}</b></span><ChevronRight :size="16"/>
            </button>
          </div>
        </div>
        <div class="review-note" id="score-explanation" :aria-live="playing?'off':'polite'">
          <div :key="selected">
            <strong>{{scores[selected][3]}}</strong>
            <p>{{scores[selected][4]}}</p>
          </div>
        </div>
        <div v-if="!still" class="playback">
          <button class="transport" :title="playLabel" :aria-label="playLabel" @click="togglePlayback">
            <component :is="progress===1?RotateCcw:paused?Play:Pause" :size="19"/>
          </button>
          <div class="chapters">
            <button v-for="({at,title,preview},i) in chapters" :key="title" :aria-current="phase===i?'step':undefined"
              @click="paused=true;seek(preview)">
              <span>{{title}}</span><i><b :style="{transform:'scaleX('+Math.min(1,Math.max(0,(progress-at)/((chapters[i+1]?.at??1)-at)))+')'}"/></i>
            </button>
          </div>
          <time>0:0{{Math.floor(progress*9)}} / 0:09</time>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
#report {background:radial-gradient(ellipse at 20% 58%,#163f73,transparent 58%),#091e38;color:white;padding-block:clamp(26px,4.3svh,54px)}
#report .span {width:min(88%,clamp(960px,119svh,1110px))}
.report-intro,.score-head,.playback,.chapters,.values,.meter-label em {display:flex;align-items:center}
.report-intro {justify-content:space-between;gap:20px;margin-bottom:clamp(16px,2.4svh,26px)}
#report .label {color:#ffda87;font-size:14px}
#report h2 {color:white;font-size:clamp(26px,min(2.55vw,4.1svh),36px);margin:7px 0 8px}
#report p {color:#c5d9ef;font-size:15px;line-height:1.6}
#report .report-intro button {flex:none;border:1px solid #7e9dc0;border-radius:40px;padding:0 18px;min-height:44px;font-size:15px;color:white}
#report .report-intro button:hover {background:white;color:#0c3569}
.console {border-radius:21px;background:linear-gradient(125deg,#173b65aa,#102b4be6 60%);border:1px solid #86baf44d;box-shadow:0 32px 64px #04132745,inset 0 1px 0 #ffffff15;overflow:hidden;font-variant-numeric:tabular-nums}
.dashboard {display:grid;grid-template-columns:39% 61%}
.overview-score {display:grid;align-content:center;background:radial-gradient(circle at 50% 43%,#2b72983d,transparent 65%),radial-gradient(#7eafe824 .8px,transparent 1px) center/17px 17px;padding:10px 5% 18px}
.meter {position:relative;width:min(100%,clamp(225px,31svh,305px));margin:auto;container-type:inline-size}
.meter svg {display:block;width:100%}
.meter-label {position:absolute;inset:26% 0 10%;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:clamp(13px,5.2cqw,15px);color:#c8dcef}
.meter-label b {font:600 25cqw/1.06 Arial;letter-spacing:-.065em;padding-right:.065em;color:white}
.meter-label em {color:#94f5da;gap:4px;font-size:clamp(13px,5cqw,15px);font-style:normal}
.meter-label em svg {width:18px}
dl {display:grid;grid-template-columns:repeat(3,1fr);margin:0;text-align:center}
dl div+div {border-left:1px solid #93b7d847}
dt {font-size:14px;color:#c5d9ef}
dd {margin:3px 0 0;font-size:clamp(16px,1.3vw,18px);font-weight:600}
dd small {font-size:13px;font-weight:400}
.score-sheet {padding:clamp(14px,2svh,21px) 5% 14px 3%;align-self:center;min-width:0}
.score-head {gap:20px;margin:0 10px 7px}
.score-head strong {margin-right:auto;font-size:18px}
.score-head span {font-size:14px;color:#c4d8ee;display:flex;align-items:center;gap:7px}
.score-head span:before {content:'';width:9px;height:9px;border-radius:50%;background:#f8fbff}
.score-head span:last-child:before {width:17px;height:5px;border-radius:3px;background:#74e8db}
#report .score-sheet button {display:grid;width:100%;grid-template-columns:auto 6.5em 1fr 6em auto;text-align:left;padding:0 12px;font-size:15px;min-height:clamp(44px,5svh,49px);color:#edf5ff;border-radius:10px;--tint:#77e5dc}
#report .score-sheet button.pending {--tint:#ffda87}
#report .score-sheet button:hover,#report .score-sheet button[aria-pressed=true] {background:#ffffff10;color:var(--tint)}
#report button:focus-visible {outline-color:#ffda87}
.rail {height:6px;border-radius:8px;position:relative;background:#355270;margin:0 12px 0 2px}
.rail i {display:block;height:100%;background:linear-gradient(90deg,#509af3,var(--tint));border-radius:8px}
.rail b {position:absolute;width:9px;height:9px;top:50%;transform:translate(-50%,-50%);background:white;box-shadow:0 0 0 2px #163658;border-radius:50%}
.values {justify-content:space-between;color:#cadcf0}
.values b {color:var(--tint);min-width:2em;text-align:right}
.review-note {margin:0 3%;background:#081e3866;border-left:3px solid #ffce61;padding:12px 18px;min-height:clamp(84px,10svh,98px);border-radius:0 12px 12px 0}
.review-note div {animation:lens-rise .35s ease}
.review-note strong {font-size:16px;color:#ffdf98}
#report .review-note p {font-size:15px;margin-top:3px}
.playback {gap:20px;padding:10px 3% 13px}
#report .transport {width:44px;border-radius:50%;color:#112e4f;background:#f1f8ff;flex:none}
#report .transport:hover {background:#94f5da}
.chapters {flex:1;gap:6px}
#report .chapters button {flex:1;display:grid;justify-content:stretch;text-align:left;color:#c1d5ea;font-size:14px;gap:5px}
#report .chapters button:is(:hover,[aria-current]) {color:white}
.chapters i {height:4px;background:#446183;border-radius:3px;overflow:hidden}
.chapters b {display:block;height:100%;transform-origin:left;background:#7ce6db}
time {font:14px ui-monospace,monospace;color:#c1d5ea}
@media(max-width:1100px){
  #report .span {width:92%}
  #report .score-sheet button {padding-inline:6px;gap:6px}
  .score-sheet {padding-right:3%}
  .rail {margin-inline:0 6px}
}
@media(max-width:940px){
  .dashboard {grid-template-columns:36% 64%}
  .overview-score {padding-inline:3%}
  dl {grid-template-columns:1fr;gap:3px}
  dl div {display:flex;justify-content:space-between;margin:0 9%}
  dl div+div {border:0}
  dd {margin:0}
  .report-intro p {max-width:32em}
  .review-note {min-height:104px}
  .score-head {gap:10px}
}
@media(max-width:760px){
  .console {display:flex;flex-direction:column;padding-bottom:14px}
  .playback {order:-1;padding:9px 4% 5px}
  .dashboard {grid-template-columns:1fr}
  .overview-score {display:flex;align-items:center;padding:6px 4% 12px}
  .meter {width:53%;max-width:242px;margin:0}
  dl {grid-template-columns:1fr;flex:1}
  dl div {display:block;margin:0}
  dl div+div {margin-top:7px}
  .score-sheet {padding:8px 4% 16px}
  #report {padding-block:24px}
  .report-intro {display:grid;grid-template-columns:1fr auto;gap:4px 6px;margin-bottom:14px}
  .report-intro>div {display:contents}
  .report-intro button {grid-column:2;grid-row:1}
  #report .report-intro button {padding:0;font-size:14px;border:0}
  #report .report-intro button:hover {background:transparent;color:#ffda87}
  #report .report-intro h2,#report .report-intro p {grid-column:1/-1;margin:0}
  #report .report-intro h2 {font-size:clamp(21px,6vw,26px)}
  #report .report-intro p {font-size:14px}
  .review-note {min-height:0}
  .score-sheet {padding-block:0 9px}
}
@media(max-width:620px){
  .overview-score {padding:5px 3% 12px}
  #report h2 {text-wrap:balance}
  .meter {width:56%;max-width:215px}
  .meter-label b {font-size:24cqw}
  .meter-label,.meter-label em,dt,dd small {font-size:13px}
  .meter-label em svg {width:14px}
  dl {gap:0}
  dl div+div {margin-top:4px}
  dd {font-size:15px}
  .score-head {gap:10px;margin:0 4px 10px}
  .score-head strong {font-size:17px}
  .score-head span {font-size:12px}
  #report .score-sheet button {grid-template-columns:6em 1fr 5.4em auto;font-size:14px;gap:7px;min-height:44px;padding:4px}
  .score-sheet button>svg:first-child {display:none}
  .rail {margin:0 4px;height:5px}
  .rail b {height:7px;width:7px}
  .score-head {margin-bottom:4px}
  .values {gap:6px}
  .review-note {padding:12px;min-height:118px}
  .review-note strong {font-size:16px}
  #report .review-note p {font-size:15px}
  .playback {gap:10px}
  .chapters {gap:4px}
  .chapters button span {white-space:nowrap}
  .score-head {flex-wrap:wrap}
  time {display:none}
  #report .chapters button {font-size:13px}
}
@media(max-width:360px){
  #report .chapters button {font-size:12px}
  .score-head strong {font-size:15px}
  #report .score-sheet button {grid-template-columns:6em 1fr 5.4em}
  .score-sheet button>svg:last-child {display:none}
  #report .label {font-size:13px;gap:4px}
  #report .label:before {width:12px}
  .score-head span {gap:4px}
  .meter-label,.meter-label em {font-size:12px}
  .meter-label em svg {display:none}
}
@media(min-width:761px){
  .console:has(.review-note:last-child) {padding-bottom:18px}
}
@media(min-width:761px) and (max-height:740px){
  #report {padding-block:20px}
  .review-note {min-height:0;padding:9px 16px}
  .report-intro {margin-bottom:12px}
  .playback {padding-block:6px}
}
</style>
