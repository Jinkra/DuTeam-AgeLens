<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { ArrowRight, ArrowUpRight, ScanSearch, UsersRound, WandSparkles, ChartNoAxesCombined, Menu, X, HeartHandshake, CalendarDays, Wallet, FileSearch, Expand, Plus, ChevronRight, Workflow, MessagesSquare, PanelsTopLeft, Accessibility, BookOpenCheck, ScanEye, ListChecks } from 'lucide-vue-next'
import PortalScenario from './PortalScenario.vue'
import PortalReport from './PortalReport.vue'
import SiteFooter from './SiteFooter.vue'
import PortalHero from './PortalHero.vue'
import { careMode, toggleCareMode } from '../lib/careMode'
import '../styles/portal.css'

const props=defineProps({user:Object})
const emit=defineEmits(['auth','navigate'])
const menu=ref(false)
const fixed=ref(true)
const scenario=ref(0)
const preview=ref(null)
const enlarged=ref(false)
function showPreview(){
  enlarged.value=window.matchMedia('(max-width: 760px)').matches
  preview.value.showModal()
}
const scenes=[
  [CalendarDays,'门诊预约','周三去哪个科室，','几点到？','把横排的预约表改成一张就诊凭条。日期单独放在左侧，右侧集中显示时间和科室。'],
  [Wallet,'生活缴费','这笔水费，','是怎么算出来的？','把应缴总额放到最上面，再按行列出户号和费用明细，让长者可以逐笔核对。'],
  [FileSearch,'社保查询','养老金到账了吗？','先看结果。','把状态码换成一句明确的到账提示，再按顺序列出审核、发放和到账进度。']
]
const questions=[
  ['开始评审前要准备什么？','准备一个有权评审、无需登录即可访问的页面网址，再写下长者要办的事。例如“查看本月水费，核对户号后返回”。登录后的页面可以用脱敏截图和操作说明补充。','review','开始智能评审'],
  ['AI 模拟和邀请长者试用有什么区别？','模拟适合提前排查小字、误触和复杂提示。邀请长者试用时，可以记录能否独立完成、在哪一步求助，以及有没有选错日期或金额。','coach','试试长者模拟'],
  ['整改会直接改动线上网站吗？','一键整改会生成预览副本，供团队核对改动和复测结果。正式发布由网站维护人员完成，涉及收费、授权和文案含义的调整需要人工确认。','remediate','查看整改工具'],
  ['一个网站有很多页面，该从哪儿开始？','沿着一条完整任务选取首页、办事页、确认页和结果页。一次巡检最多检查 8 个页面，先处理多页重复的问题，再复核每个关键步骤。','site','进入多页巡检'],
  ['怎样在自己的网站上提供大字和朗读？','在关怀插件里预览工具条，按接入说明将代码放到测试页面。开启大字、点读和高对比度后，逐项检查菜单、弹窗与表单。','plugin','查看关怀插件']
]
const selected=ref(0)
const active=ref('home')
const links=[['home','首页'],['example','改造示例'],['report','复测案例'],['features','产品功能'],['basis','评审依据'],['faq','常见问题']]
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
          <div class="scene-picker" aria-label="选择改造示例">
            <button v-for="([icon,title],i) in scenes" :key="title" :aria-pressed="scenario===i" @click="scenario=i"><component :is="icon" :size="18"/>{{title}}</button>
          </div>
          <div :key="scenario" class="narrative-case">
            <h2>{{scenes[scenario][2]}}<br>{{scenes[scenario][3]}}</h2>
            <p>{{scenes[scenario][4]}}</p>
          </div>
          <div class="toggle"><button v-for="(t,i) in ['整改前','整改后']" :key="t" :aria-pressed="fixed===!!i" @click="fixed=!!i">{{t}}</button></div>
        </div>
        <PortalScenario :scenario="scenario" :fixed="fixed"/>
      </section>
      <PortalReport @start="open('review')"/>
      <section id="features">
        <div class="span">
          <strong class="label">产品功能</strong><h2>从发现问题到验证改动</h2>
          <div class="catalog studio">
            <div>
              <button v-for="([id,icon,title],i) in tools" :key="id" :aria-pressed="selected===i" @click="selected=i"><component :is="icon"/>{{title}}<ChevronRight/></button>
            </div>
            <div :key="selected" class="feature-text">
              <button class="studio-shot" :aria-label="'放大查看'+tools[selected][2]+'界面'" @click="showPreview">
                <img loading="lazy" :src="'/previews/'+tools[selected][0]+'.webp'" :alt="tools[selected][2]+'工作台演示界面'" width="1440" height="840">
                <Expand :size="20"/>
              </button>

              <h3>{{tools[selected][2]}}</h3><p>{{tools[selected][4]}}</p>
              <button class="solid" @click="open(tools[selected][0])">进入{{tools[selected][2]}}<ArrowRight :size="18"/></button>
            </div>
          </div>
        </div>
      </section>
      <section id="basis" class="span">
        <strong class="label">评审依据</strong><h2>每条建议，都能回到页面核对</h2>
        <div class="grounds"><article v-for="[icon,title,body] in grounds" :key="title"><component :is="icon"/><h3>{{title}}</h3><p>{{body}}</p></article></div>
      </section>
      <section class="span faq" id="faq" aria-labelledby="faq-title">
        <div><strong class="label">常见问题</strong><h2 id="faq-title">第一次使用适老镜</h2></div>
        <div>
          <details v-for="[title,answer,id,action] in questions" :key="id">
            <summary>{{title}}<Plus :size="21"/></summary>
            <p>{{answer}}</p>
            <button @click="open(id)">{{action}}<ArrowRight :size="17"/></button>
          </details>
        </div>
      </section>
      <section class="span final-invite">
        <div class="closing"><h3>从你的网站开始</h3><button @click="open('projects')">进入项目空间<ArrowRight :size="18"/></button></div>
      </section>
    </main>
    <dialog ref="preview" class="preview-dialog" :aria-label="tools[selected][2]+'界面预览'" @click.self="preview.close()">
      <div><strong>{{tools[selected][2]}} · 演示项目</strong>
        <button class="zoom-toggle" :aria-pressed="enlarged" @click="enlarged=!enlarged">{{enlarged?'适应窗口':'放大'}}</button>
        <button aria-label="关闭预览" @click="preview.close()"><X/></button></div>
      <div class="zoom-area" :class="{enlarged}" tabindex="0" aria-label="工作台界面，可滚动查看"><img loading="lazy" :src="'/previews/'+tools[selected][0]+'.webp'" :alt="tools[selected][2]+'界面'"></div>
    </dialog>
    <SiteFooter show-disclaimer/>
  </div>
</template>
