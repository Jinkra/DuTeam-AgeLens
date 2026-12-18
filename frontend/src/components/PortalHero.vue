<script setup>
import { ref, watch, onBeforeUnmount, computed } from 'vue'
import { ArrowLeft, ArrowRight, Pause, Play, ScanEye, CirclePlay } from 'lucide-vue-next'
import { careMode } from '../lib/careMode'

defineProps({ user: Object })
defineEmits(['start','demo'])
const slides = [
  ['family','一对银发夫妻相视而坐，笑着看向镜头','让长者也能','轻松上网','从字号、对比度到操作流程，适老镜帮你找出网站里让长者看不清、点不准、弄不懂的地方。'],
  ['care','社区工作人员探访长者','换个视角，','看见难处','让 AI 模拟长者在线挂号、查询社保，逐步记录在哪一步遇到困难，以及为什么。'],
  ['life','三位长者在户外读书交流','让每次改动','都有回音','对照适老化规范生成整改清单，再用相同指标复测，看看哪些问题已经解决。']
]
const index = ref(0)
const current = computed(()=>slides[index.value])
const paused = ref(false)
const media = matchMedia('(prefers-reduced-motion: reduce)')
const reduced = ref(media.matches)
const stopMotion = computed(()=>careMode.value || reduced.value)
function updateMotion(){ reduced.value = media.matches }
media.addEventListener('change', updateMotion)
onBeforeUnmount(()=>media.removeEventListener('change', updateMotion))
function move(step) { index.value=(index.value+step+slides.length)%slides.length }
watch([paused,stopMotion,index], ([pause,stop],_,cleanup)=>{
  if(pause || stop) return
  const timer = setTimeout(()=>move(1),8500)
  cleanup(()=>clearTimeout(timer))
},{immediate:true})
let startX = 0
</script>

<template>
  <section class="story" aria-label="适老镜应用场景轮播" @touchstart.passive="startX=$event.touches[0].clientX" @touchend.passive="Math.abs($event.changedTouches[0].clientX-startX)>70 && move($event.changedTouches[0].clientX<startX ? 1 : -1)">
    <div class="scenes">
      <img v-for="([file,alt],i) in slides" :key="file" :src="'/stories/'+file+'.webp'" :alt="alt" :aria-hidden="index!==i" :class="{show:index===i}" :fetchpriority="i===0?'high':'low'">
    </div>
    <div class="span story-body">
      <div class="story-intro"><ScanEye :size="21"/>AI 适老化体验评审平台</div>
      <div :key="index" class="narrative">
        <h1>{{ current[2] }}<br><em>{{ current[3] }}<svg viewBox="0 0 302 22" preserveAspectRatio="none" aria-hidden="true"><path d="M4 18 Q139 -3 297 13" fill="none" stroke="#ffce61" stroke-width="8" stroke-linecap="round"/></svg></em></h1>
        <p>{{ current[4] }}</p>
      </div>
      <div class="story-actions">
        <button class="solid" @click="$emit('start')">{{ user?'进入工作台':'开始免费评审' }}<ArrowRight :size="20"/></button>
        <button @click="$emit('demo')"><CirclePlay :size="21"/>体验示例</button>
      </div>
      <div class="switches">
        <button aria-label="上一张" @click="move(-1)"><ArrowLeft/></button>
        <span>0{{index+1}}</span><i><b :key="index" :class="{paused,still:stopMotion}"/></i>03
        <button aria-label="下一张" @click="move(1)"><ArrowRight/></button>
        <button v-if="!stopMotion" :aria-label="paused?'继续轮播':'暂停轮播'" @click="paused=!paused"><component :is="paused?Play:Pause"/></button>
      </div>
    </div>
  </section>
</template>
