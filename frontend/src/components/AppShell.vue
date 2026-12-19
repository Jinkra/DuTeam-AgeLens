<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Menu, X, ChevronRight, Blocks, Bot, Check, ChevronsUpDown, Crown, FolderKanban, Home, LayoutGrid, LogOut, MessageCircleMore, PanelLeftClose, PanelLeftOpen, Plug, Plus, Search, Code2, TrendingUp, Workflow, Wrench, Accessibility, Radar } from 'lucide-vue-next'
import { api } from '../api'
import { getActiveWorkspace, loadAccountProjects, setActiveWorkspace } from '../projectStorage'
import SiteFooter from './SiteFooter.vue'
import { careMode, toggleCareMode } from '../lib/careMode'

import '../styles/workbench.css'

const props = defineProps({ user: Object, active: String, title: String, subtitle: String, full: Boolean })
const emit = defineEmits(['navigate', 'logout'])

const drawer = ref(false)
const COLLAPSE_KEY = 'projectlens_sidebar_collapsed'
const collapsed = ref(readCollapsed())
const switcherOpen = ref(false)
const currentPlan = ref(props.user?.plan || 'free')
const activeProject = ref(props.user ? getActiveWorkspace(props.user) : null)
const projects = ref([])
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

const mainNav = [
  { key: 'tools', label: '工作台', icon: LayoutGrid, target: 'tools' },
  { key: 'projects', label: '项目空间', icon: FolderKanban, target: 'projects' },
  { key: 'assistant', label: 'Duts 助手', icon: MessageCircleMore, target: { page: 'assistant', selectProject: true } },
]
const toolNav = [
  { key: 'workflow', label: '工作流', icon: Workflow, target: { page: 'workflow', selectProject: true }, match: ['workflow', 'workflow-projects'] },
  { key: 'review', label: '适老化评审', icon: Blocks, target: { page: 'review', selectProject: true }, match: ['review', 'review-projects'] },
  { key: 'analysis', label: '迭代分析', icon: TrendingUp, target: { page: 'analysis', selectProject: true } },
  { key: 'coach', label: '长者模拟走查', icon: Bot, target: { page: 'coach', selectProject: true } },
  { key: 'site', label: '多页巡检', icon: Radar, target: { page: 'site', selectProject: true } },
  { key: 'remediate', label: '一键整改', icon: Wrench, target: { page: 'remediate', selectProject: true } },
  { key: 'plugin', label: '适老化插件', icon: Accessibility, target: 'plugin' },
]
const protocolNav = [
  { key: 'mcp', label: 'MCP 集成', icon: Plug, target: 'mcp' },
  { key: 'api', label: 'API 接口', icon: Code2, target: 'api' },
]
const planLabel = computed(() => ({free:'免费版', pro:'专业版', team:'团队版'}[currentPlan.value] || '免费版'))
const groups = [{label:'工作空间',items:mainNav},{label:'评测与改造',items:toolNav},{label:'开发者',items:protocolNav}]
function go(target) {
  drawer.value = false
  switcherOpen.value = false
  emit('navigate', activeProject.value && target?.selectProject ? target.page : target)
}
function onResize(){
  if(window.innerWidth > 980) drawer.value = false
}
function dismiss(event) {
  if (event.key === 'Escape') drawer.value = switcherOpen.value = false
}
function syncProject() {
  const project = getActiveWorkspace(props.user)
  if (project?.id !== activeProject.value?.id || project?.name !== activeProject.value?.name || project?.targetUrl !== activeProject.value?.targetUrl) {
    window.dispatchEvent(new CustomEvent('projectlens:active-project-changed', {detail:project}))
  }
}
const projectTool = computed(() => ['review', 'analysis', 'coach', 'remediate', 'site', 'assistant'].includes(props.active))
const initials = computed(() => String(props.user?.name || 'U').slice(0, 1).toUpperCase())

function readCollapsed() {
  try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false }
}
function toggleCollapsed() {
  if(window.innerWidth <= 980) {drawer.value = !drawer.value; return}
  collapsed.value = !collapsed.value
  switcherOpen.value = false
  try { localStorage.setItem(COLLAPSE_KEY, collapsed.value ? '1' : '0') } catch { /* 无痕模式下忽略 */ }
}
function isActive(item) {
  return (item.match || [item.key]).includes(props.active)
}
function openSwitcher() {
  projects.value = props.user ? loadAccountProjects('workspace', props.user) : []
  switcherOpen.value = !switcherOpen.value
}
function chooseProject(project) {
  setActiveWorkspace(props.user, project)
  activeProject.value = project
  switcherOpen.value = false
  if (!projectTool.value && !props.full && props.active !== 'tools') go('workflow')
}
function openPalette() {
  window.dispatchEvent(new CustomEvent('projectlens:open-palette'))
}
function onCommand(event) {
  if (event.detail === 'toggle-sidebar') toggleCollapsed()
}
function onProjectChanged(event) {
  activeProject.value = event?.detail || getActiveWorkspace(props.user)
}
function closeSwitcher(event) {
  if (!event.target.closest?.('.lens-switcher')) switcherOpen.value = false
}

onMounted(async () => {
  window.addEventListener('resize',onResize)
  window.addEventListener('projectlens:command', onCommand)
  window.addEventListener('projectlens:active-project-changed', onProjectChanged)
  document.addEventListener('click', closeSwitcher)
  document.addEventListener('keydown', dismiss)
  window.addEventListener('projectlens:projects-changed', syncProject)
  try { currentPlan.value = (await api('/subscription')).plan || currentPlan.value } catch { /* 保留登录时的套餐快照 */ }
})
onBeforeUnmount(() => {
  window.removeEventListener('resize',onResize)
  window.removeEventListener('projectlens:command', onCommand)
  window.removeEventListener('projectlens:active-project-changed', onProjectChanged)
  document.removeEventListener('click', closeSwitcher)
  document.removeEventListener('keydown', dismiss)
  window.removeEventListener('projectlens:projects-changed', syncProject)
})
</script>
<template>
  <div class="bench" :class="{compact:collapsed, drawing:full, opened:drawer}" :data-view="active">
    <button v-if="drawer" class="bench-shade" aria-label="关闭导航" @click="drawer=false"></button>
    <aside class="bench-rail" aria-label="工作台导航">
      <button class="bench-brand" title="返回门户" @click="go('portal')">
        <img src="/brand/lens-dark.svg" alt="" />
        <span class="bench-wordmark"><strong>AgeLens</strong><span>适老镜</span></span>
      </button>
      <button class="bench-close" aria-label="关闭导航" @click="drawer=false"><X :size="18"/></button>
      <nav>
        <section v-for="group in groups" :key="group.label">
          <h2>{{ group.label }}</h2>
          <button v-for="item in group.items" :key="item.key" :aria-current="isActive(item) ? 'page' : null" :title="item.label" @click="go(item.target)">
            <component :is="item.icon" :size="18"/><span>{{ item.label }}</span>
          </button>
        </section>
      </nav>
      <footer>
        <button title="会员中心" @click="go('membership')"><Crown :size="18"/><span>会员中心</span><small>{{ planLabel }}</small></button>
        <button title="返回门户" @click="go('portal')"><Home :size="18"/><span>返回门户</span></button>
      </footer>
    </aside>
    <section class="bench-body" :inert="drawer || undefined">
      <header class="bench-top">
        <button class="bench-collapse" :title="collapsed ? '展开导航' : '收起导航'" @click="toggleCollapsed">
          <PanelLeftOpen v-if="collapsed" :size="19"/><PanelLeftClose v-else :size="19"/>
        </button>
        <button class="bench-menu" aria-label="打开导航" @click="drawer=true"><Menu :size="20"/></button>
        <div class="lens-switcher">
          <button :aria-expanded="switcherOpen" @click.stop="openSwitcher">
            <FolderKanban :size="17"/><span>{{ activeProject?.name || '选择项目' }}</span><ChevronsUpDown :size="14"/>
          </button>
          <div v-if="switcherOpen" class="bench-list">
            <small>切换项目</small>
            <button v-for="project in projects" :key="project.id" @click="chooseProject(project)">
              <span>{{ project.name }}</span><Check v-if="project.id===activeProject?.id" :size="16"/>
            </button>
            <button @click="go('projects')"><Plus :size="16"/>创建或管理项目</button>
          </div>
        </div>
        <ChevronRight class="bench-sep" :size="14"/><h1>{{ active==='tools' ? '工作台' : title }}</h1>
        <button class="bench-quick" aria-label="搜索工具" @click="openPalette"><Search :size="16"/><span>搜索工具</span><kbd>{{ isMac ? '⌘' : 'Ctrl' }} K</kbd></button>
        <button :aria-pressed="careMode" aria-label="关怀模式" title="放大文字、提高对比度" @click="toggleCareMode"><Accessibility :size="18"/><span>关怀模式</span></button>
        <button class="bench-person" :title="user?.name + ' · ' + user?.email" @click="go('membership')">{{ initials }}</button>
        <button title="退出登录" aria-label="退出登录" @click="$emit('logout')"><LogOut :size="17"/></button>
      </header>
      <slot/>
      <SiteFooter v-if="!full && active!=='assistant'"/>
    </section>
  </div>
</template>
