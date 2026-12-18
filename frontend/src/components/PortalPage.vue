<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { ArrowRight, ArrowUpRight, ScanSearch, UsersRound, WandSparkles, ChartNoAxesCombined, Menu, X, HeartHandshake, CalendarDays, ChevronRight, Workflow, MessagesSquare, PanelsTopLeft, Accessibility, Check, BookOpenCheck, ScanEye, ListChecks } from 'lucide-vue-next'
import SiteFooter from './SiteFooter.vue'
import PortalHero from './PortalHero.vue'
import { careMode, toggleCareMode } from '../lib/careMode'
import '../styles/portal.css'

const props=defineProps({user:Object})
const emit=defineEmits(['auth','navigate'])
const menu=ref(false)
const fixed=ref(true)
const selected=ref(0)
const active=ref('home')
const links=[['home','首页'],['example','改造示例'],['features','产品功能'],['basis','评审依据']]
const tools=[
  ['review',ScanSearch,'智能评审','测字号、对比度与按钮尺寸','输入页面网址，或上传截图和说明。查看六个维度的评分，逐项核对页面证据、规范出处和修改建议。'],
  ['coach',UsersRound,'长者模拟','从长者视角走一遍办事流程','选择老花眼、手指不稳、初次上网或担心被骗的长者画像。给出一个任务，查看 AI 模拟的每一步操作和遇到的困难。'],
  ['remediate',WandSparkles,'一键整改','生成修改方案并复测','为可自动处理的问题生成修复版本，核对改动前后的测量结果，再决定哪些修改适合上线。'],
  ['analysis',ChartNoAxesCombined,'迭代分析','对比各版本，跟进遗留问题','把多次评审保存在同一项目下，比较各维度得分变化，查看已解决的问题并安排下一轮整改。'],
  ['site',PanelsTopLeft,'多页巡检','','从一个网站入口检查多个页面，定位重复出现的问题，优先修改导航、页脚等共用组件。'],
  ['workflow',Workflow,'工作流','','把页面材料、规范知识库、评审模型和报告节点连接起来，保存为团队可重复运行的评测流程。'],
  ['assistant',MessagesSquare,'适老化助手','','结合项目的实测数据和最近一次评审，追问某个按钮为什么难点、文字颜色应该怎样调。'],
  ['plugin',Accessibility,'关怀插件','','将关怀模式接入网站，为长者提供大字、高对比度、点读朗读和屏蔽浮窗等辅助功能。']
]
const grounds=[
  [ScanEye,'页面实测','测量文字大小、颜色对比度与点击区域，检查页面能否缩放。'],
  [BookOpenCheck,'规范比对','从知识库检索相关适老化条款，把引用与原文逐条核对。'],
  [ListChecks,'人工复核','对照报告中的页面证据和整改建议，结合真实长者的反馈决定改什么。']
]
function go(id){
  menu.value=false
  document.getElementById(id)?.scrollIntoView()
}
function open(id='tools'){
  menu.value=false
  if(!props.user) emit('auth','login',id)
  else emit('navigate',id)
}
function scroll(){
  active.value=links.filter(([id])=>document.getElementById(id)?.getBoundingClientRect().top<=140).at(-1)?.[0]||'home'
}
onMounted(()=>window.addEventListener('scroll',scroll,{passive:true}))
onBeforeUnmount(()=>window.removeEventListener('scroll',scroll))
</script>

<template>
  <div class="lens-home" @keydown.esc="menu=false">
    <header>
      <div class="span top-line">
        <button class="wordmark" @click="go('home')"><img src="/brand/lens.svg" alt="">AgeLens <strong>适老镜</strong></button>
        <nav :class="{expanded:menu}" aria-label="主导航">
          <button v-for="[id,title] in links" :key="id" :aria-current="active===id?'location':undefined" @click="go(id)">{{title}}</button>
          <button @click="$emit('navigate','pricing')">会员方案</button>
        </nav>
        <div class="top-actions">
          <button class="care" :aria-pressed="careMode" @click="toggleCareMode"><HeartHandshake :size="19"/>{{careMode?'退出关怀':'关怀模式'}}</button>
          <button v-if="!user" class="login" @click="$emit('auth','login')">登录</button>
          <button class="solid" @click="user?open():$emit('auth','register')">{{user?'工作台':'免费注册'}}<ArrowUpRight :size="17"/></button>
          <button class="hamburger" aria-label="导航菜单" :aria-expanded="menu" @click="menu=!menu"><component :is="menu?X:Menu"/></button>
        </div>
      </div>
    </header>
    <main @click="menu=false">
      <PortalHero id="home" :user="user" @start="open('review')" @demo="go('example')"/>
      <div class="span pathways">
        <button v-for="([id,icon,title,desc],i) in tools.slice(0,4)" :key="id" @click="selected=i;go('features')">
          <i><component :is="icon"/></i><span><b>{{title}}<ArrowUpRight :size="16"/></b><small>{{desc}}</small></span>
        </button>
      </div>
      <section id="example" class="span demo">
        <div>
          <strong class="label">改造示例</strong>
          <h2>一个挂号按钮，<br>长者能看清吗？</h2>
          <p>试着切换两种页面。观察同一条预约信息在调整字号、按钮大小和颜色后，读起来有什么不同。</p>
          <div class="toggle"><button v-for="(t,i) in ['整改前','整改后']" :key="t" :aria-pressed="fixed===!!i" @click="fixed=!!i">{{t}}</button></div>
        </div>
        <div class="model" :class="{fixed}">
          <div class="paper">
            <b><CalendarDays/>门诊预约</b>
            <strong>老年医学科 · 普通门诊</strong>
            <span>周三 上午 09:00 – 09:30</span>
            <div>确认预约</div>
          </div>
          <div class="measure" aria-live="polite"><span v-for="v in (fixed?['正文 20 px','按钮高度 52 px','深蓝底白字']:['正文 13 px','按钮高度 30 px','浅蓝底白字'])" :key="v"><Check v-if="fixed"/>{{v}}</span></div>
        </div>
      </section>
      <section id="features">
        <div class="span">
          <strong class="label">产品功能</strong><h2>从发现问题到验证改动</h2>
          <div class="catalog">
            <div>
              <button v-for="([id,icon,title],i) in tools" :key="id" :aria-pressed="selected===i" @click="selected=i"><component :is="icon"/>{{title}}<ChevronRight/></button>
            </div>
            <div :key="selected" class="feature-text">
              <component :is="tools[selected][1]" :size="48" :stroke-width="1.5"/>
              <h3>{{tools[selected][2]}}</h3><p>{{tools[selected][4]}}</p>
              <button class="solid" @click="open(tools[selected][0])">进入{{tools[selected][2]}}<ArrowRight :size="18"/></button>
            </div>
          </div>
        </div>
      </section>
      <section id="basis" class="span">
        <strong class="label">评审依据</strong><h2>每条建议，都能回到页面核对</h2>
        <div class="grounds"><article v-for="[icon,title,body] in grounds" :key="title"><component :is="icon"/><h3>{{title}}</h3><p>{{body}}</p></article></div>
        <div class="closing"><h3>从你的网站开始</h3><button @click="open('projects')">进入项目空间<ArrowRight :size="18"/></button></div>
      </section>
    </main>
    <SiteFooter show-disclaimer/>
  </div>
</template>
