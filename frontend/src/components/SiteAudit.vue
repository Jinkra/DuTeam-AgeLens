<script setup>
// 多页面巡检：一次实测同站多个页面，给出全站得分和跨页面的共性问题
import { computed, ref } from 'vue'
import { AlertTriangle, FolderPlus, Layers, LoaderCircle, Plus, Radar, Trash2, Wrench } from 'lucide-vue-next'
import { api } from '../api'
import ProjectContextBar from './ProjectContextBar.vue'

const props = defineProps({ project: Object })
const emit = defineEmits(['navigate'])

const MAX = 8
const presets = ['首页', '办事指南', '在线缴费', '预约挂号', '个人中心', '帮助与客服']
const initial = props.project?.pages?.length ? props.project.pages : [{ name: '首页', url: props.project?.targetUrl || '' }, { name: '', url: '' }]
const pages = ref(initial.map((page) => ({ ...page })))
const running = ref(false)
const result = ref(null)
const error = ref('')
const levelText = { high: '高', medium: '中', low: '低' }
const dimensionLabels = { perceivable: '可感知', operable: '可操作', understandable: '可理解', assistive: '辅助技术', noInducement: '无诱导', safety: '安全隐私' }

const validPages = computed(() => pages.value.filter((page) => /^https?:\/\//i.test(page.url.trim())))
const sorted = computed(() => [...(result.value?.pages || [])].sort((a, b) => (a.ok ? a.total : 999) - (b.ok ? b.total : 999)))
const tone = (score) => score >= 85 ? 'great' : score >= 70 ? 'good' : 'warn'

function addPage() { if (pages.value.length < MAX) pages.value.push({ name: presets[pages.value.length] || '', url: '' }) }
async function run() {
  if (!props.project?.id || !validPages.value.length) return
  running.value = true; error.value = ''; result.value = null
  try {
    const body = validPages.value.map((page, index) => ({ name: page.name.trim() || `页面${index + 1}`, url: page.url.trim() }))
    result.value = await api(`/projects/${props.project.id}/site-audit`, { method: 'POST', body: JSON.stringify({ pages: body }) })
  } catch (e) { error.value = e.message } finally { running.value = false }
}
function fixPage(page) {
  api(`/projects/${props.project.id}`, { method: 'PUT', body: JSON.stringify({ targetUrl: page.url }) }).catch(() => {}).finally(() => emit('navigate', 'remediate'))
}
</script>

<template>
  <div class="project-tool-view">
    <ProjectContextBar v-if="project" :project="project" active="site" @navigate="$emit('navigate', $event)" />
    <section v-if="!project" class="tool-empty"><FolderPlus :size="30" /><h2>请先选择被测项目</h2><p>多页巡检会对同一网站的多个页面批量实测。</p><button class="button button-primary" @click="$emit('navigate', { page: 'site', selectProject: true })">选择项目</button></section>

    <main v-else class="site">
      <section class="site-setup">
        <div class="site-head">
          <Radar :size="32"/><h2>检查同一网站的多个页面</h2>
          <p>从首页到办事、缴费，找出在多个页面反复出现的问题。</p>
          <strong>已填入 {{ validPages.length }} / {{ MAX }} 个网址</strong>
          <div class="site-count"><i v-for="n in MAX" :key="n" :class="{filled:n<=validPages.length}"></i></div>
          <small>仅使用页面实测，不消耗模型用量。</small>
        </div>
        <div class="site-entry"><h3>巡检页面</h3>
        <div class="site-rows">
          <div v-for="(page, i) in pages" :key="i" class="site-row">
            <input v-model="page.name" maxlength="20" :placeholder="presets[i] || `页面${i + 1}`" aria-label="页面名称" />
            <input v-model="page.url" type="url" placeholder="https://…" aria-label="页面地址" />
            <button class="icon-button" title="移除" :disabled="pages.length <= 1" @click="pages.splice(i, 1)"><Trash2 :size="16" /></button>
          </div>
        </div>
        <div class="site-actions">
          <button class="button button-ghost" :disabled="pages.length >= MAX" @click="addPage"><Plus :size="16" />添加页面（{{ pages.length }}/{{ MAX }}）</button>
          <button class="button button-primary button-large" :disabled="running || !validPages.length" @click="run"><LoaderCircle v-if="running" class="spin" :size="18" /><Radar v-else :size="18" />{{ running ? `正在巡检 ${validPages.length} 个页面…` : '开始巡检' }}</button>
        </div>
        <p v-if="error" class="error-banner">{{ error }}</p>
        </div>
      </section>

      <template v-if="result">
        <section class="site-overview">
          <article class="site-total"><small>全站适老化得分</small><strong :class="tone(result.total)">{{ result.total }}</strong><span>已巡检 {{ result.checked }} 页<template v-if="result.failed"> · {{ result.failed }} 页无法访问</template></span></article>
          <div class="site-dims"><div v-for="dim in result.dimensions" :key="dim.key"><span>{{ dim.label }}</span><i><b :class="tone(dim.score)" :style="{ width: dim.score + '%' }"></b></i><em>{{ dim.score }}</em></div></div>
          <article v-if="result.worst" class="site-worst"><AlertTriangle :size="20" /><div><small>最需要先改</small><strong>{{ result.worst.name }}</strong><span>{{ result.worst.total }} 分</span></div></article>
        </section>

        <section class="site-card">
          <h3><Layers :size="18" />共性问题<small>出现在多个页面，优先在公共模板中统一修复</small></h3>
          <article v-for="item in result.common" :key="item.kind" class="site-common">
            <em :class="item.level">{{ levelText[item.level] }}</em>
            <div><p>{{ item.example.replace(/^实测：/, '') }}</p><small>{{ dimensionLabels[item.dimension] }} · 出现在 {{ item.pages.length }}/{{ result.checked }} 个页面：{{ item.pages.join('、') }}</small></div>
          </article>
          <p v-if="!result.common.length" class="site-empty">没有在多个页面重复出现的问题。</p>
        </section>

        <section class="site-card">
          <h3><Radar :size="18" />逐页结果<small>按得分从低到高</small></h3>
          <table class="site-table">
            <thead><tr><th>页面</th><th>得分</th><th>问题</th><th>最小字号</th><th>禁止缩放</th><th>低对比</th><th>关怀入口</th><th></th></tr></thead>
            <tbody>
              <tr v-for="page in sorted" :key="page.url">
                <td><strong>{{ page.name }}</strong><small>{{ page.url }}</small></td>
                <template v-if="page.ok">
                  <td><b class="site-score" :class="tone(page.total)">{{ page.total }}</b></td>
                  <td>{{ page.issues.length }}</td>
                  <td>{{ page.metrics.minFontPx ?? '—' }}<template v-if="page.metrics.minFontPx">px</template></td>
                  <td :class="{ bad: page.metrics.zoomDisabled }">{{ page.metrics.zoomDisabled ? '是' : '否' }}</td>
                  <td :class="{ bad: page.metrics.lowContrast }">{{ page.metrics.lowContrast }} 组</td>
                  <td :class="{ bad: !page.metrics.careModeEntry }">{{ page.metrics.careModeEntry || '无' }}</td>
                  <td><button class="button button-ghost site-fix" @click="fixPage(page)"><Wrench :size="15" />整改</button></td>
                </template>
                <td v-else colspan="7" class="bad">无法访问：{{ page.error }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </template>
    </main>
  </div>
</template>

<style scoped>
.site { display: grid; gap: 18px; }
.site-setup, .site-card, .site-overview { padding: 22px; border: 1px solid var(--line); border-radius: 18px; background: #fff; box-shadow: var(--shadow-sm); }
.site-head h2 { margin: 4px 0 8px; font-size: 22px; }
.site-head p { margin: 0 0 16px; color: var(--ink-2); line-height: 1.75; }
.site-rows { display: grid; gap: 8px; }
.site-row { display: grid; grid-template-columns: 180px 1fr 44px; gap: 8px; }
.site-row input { min-height: 48px; padding: 0 14px; border-radius: 12px; font-size: 16px; }
.site-actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; margin-top: 12px; }
.site-overview { display: grid; grid-template-columns: 200px 1fr 220px; gap: 22px; align-items: center; }
.site-total { display: grid; justify-items: center; gap: 4px; padding: 16px; border-radius: 16px; background: var(--brand-50); }
.site-total small, .site-worst small { color: var(--muted); font-size: 14px; }
.site-total strong { font-size: 52px; line-height: 1; font-weight: 800; }
.site-total span { font-size: 14px; color: var(--ink-2); text-align: center; }
.warn { color: #b45309; } .good { color: var(--brand-600); } .great { color: #047857; }
.site-dims { display: grid; gap: 8px; }
.site-dims div { display: grid; grid-template-columns: 100px 1fr 34px; gap: 10px; align-items: center; font-size: 14.5px; }
.site-dims i { height: 10px; border-radius: 99px; background: #ece5da; overflow: hidden; }
.site-dims b { display: block; height: 100%; border-radius: inherit; background: currentColor; }
.site-dims em { font-style: normal; font-weight: 700; text-align: right; }
.site-worst { display: flex; gap: 12px; align-items: center; padding: 16px; border-radius: 16px; color: #b45309; background: var(--warm-50); }
.site-worst div { display: grid; }
.site-worst strong { color: var(--ink); font-size: 20px; }
.site-worst span { color: var(--ink-2); }
.site-card h3 { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 0 0 12px; font-size: 18px; }
.site-card h3 small { color: var(--muted); font-size: 13.5px; font-weight: 500; }
.site-common { display: flex; gap: 10px; padding: 10px 0; border-top: 1px solid var(--line); }
.site-common em { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; color: #fff; font-style: normal; font-size: 13px; font-weight: 700; background: #a8a29e; }
.site-common em.high { background: #b91c1c; } .site-common em.medium { background: #b45309; }
.site-common p { margin: 0; font-size: 15px; line-height: 1.6; }
.site-common small { color: var(--muted); font-size: 13.5px; }
.site-empty { color: var(--muted); }
.site-table { width: 100%; border-collapse: collapse; font-size: 14.5px; }
.site-table th { padding: 8px; color: var(--muted); font-size: 13px; font-weight: 600; text-align: left; border-bottom: 1px solid var(--line); }
.site-table td { padding: 10px 8px; border-bottom: 1px solid var(--line); vertical-align: middle; }
.site-table td small { display: block; max-width: 300px; overflow: hidden; color: var(--muted); font-size: 12.5px; text-overflow: ellipsis; white-space: nowrap; }
.site-table td.bad { color: #b91c1c; font-weight: 600; }
.site-score { font-size: 20px; }
.site-fix { min-height: 36px; padding: 0 12px; font-size: 14px; }
@media (max-width: 960px) { .site-overview { grid-template-columns: 1fr; } .site-table { display: block; overflow-x: auto; } .site-row { grid-template-columns: 1fr; } }
</style>
