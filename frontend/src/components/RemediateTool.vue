<script setup>
// 一键整改：服务端改写页面自身 HTML/CSS 并用同一实测引擎复测，这里并排展示改前改后
import { computed, ref } from 'vue'
import { ArrowRight, Check, ClipboardCopy, Download, FolderPlus, LoaderCircle, Lightbulb, Wrench } from 'lucide-vue-next'
import { api } from '../api'
import ProjectContextBar from './ProjectContextBar.vue'
import { toast } from '../lib/toast'

const props = defineProps({ project: Object })
defineEmits(['navigate'])

const targetUrl = ref(props.project?.targetUrl || '')
const running = ref(false)
const result = ref(null)
const error = ref('')
const view = ref('side')
const fixTypes = { zoom: '缩放', lang: '语言', title: '标题', refresh: '自动跳转', autoplay: '自动播放', checkbox: '默认勾选', landmark: '语义结构', font: '字号', contrast: '对比度', target: '点击区域', care: '关怀模式' }
const levelText = { high: '高', medium: '中', low: '低' }

const gain = computed(() => result.value ? result.value.after.total - result.value.before.total : 0)
const fixGroups = computed(() => {
  const groups = {}
  for (const fix of result.value?.fixes || []) (groups[fix.type] ||= []).push(fix.detail)
  return Object.entries(groups).map(([type, items]) => ({ type, label: fixTypes[type] || type, items }))
})

async function run() {
  if (!props.project?.id || !targetUrl.value.trim()) return
  running.value = true; error.value = ''; result.value = null
  try {
    if (targetUrl.value.trim() !== (props.project.targetUrl || '')) {
      await api(`/projects/${props.project.id}`, { method: 'PUT', body: JSON.stringify({ targetUrl: targetUrl.value.trim() }) }).catch(() => {})
    }
    result.value = await api(`/projects/${props.project.id}/remediate`, { method: 'POST', body: JSON.stringify({ targetUrl: targetUrl.value.trim() }) })
  } catch (e) { error.value = e.message } finally { running.value = false }
}
async function copy(text, label) {
  try { await navigator.clipboard.writeText(text); toast.success(`已复制${label}`) } catch { toast.error('复制失败，请手动选择复制') }
}
function download(name, text, type = 'text/html') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const tone = (score) => score >= 85 ? 'great' : score >= 70 ? 'good' : 'warn'
</script>

<template>
  <div class="project-tool-view">
    <ProjectContextBar v-if="project" :project="project" active="remediate" @navigate="$emit('navigate', $event)" />
    <section v-if="!project" class="tool-empty"><FolderPlus :size="30" /><h2>请先选择被测项目</h2><p>一键整改会抓取项目的被测页面并自动修复。</p><button class="button button-primary" @click="$emit('navigate', { page: 'remediate', selectProject: true })">选择项目</button></section>

    <main v-else class="fix">
      <section class="fix-setup">
        <div>
          <h2>自动修复页面并复测</h2>
          <p>输入网址后，系统会在页面副本中调整字号、对比度、按钮尺寸与缩放设置。你可以预览效果，下载补丁后再应用到网站。</p>
        </div>
        <form class="fix-form" @submit.prevent="run">
          <input v-model="targetUrl" type="url" required placeholder="https://… 被测页面地址" aria-label="被测页面地址" />
          <button class="button button-primary button-large" :disabled="running"><LoaderCircle v-if="running" class="spin" :size="18" /><Wrench v-else :size="18" />{{ running ? '正在整改并复测…' : '一键整改' }}</button>
        </form>
        <div v-if="!result" class="fix-sample">
          <h3>示例 · 养老金查询</h3>
          <div><p>原始界面</p><span>本月养老金已发放</span><b>查看记录</b></div>
          <ArrowRight :size="22"/>
          <div><p>调整后</p><span>本月养老金已发放</span><b>查看记录</b></div>
        </div>
        <p v-if="error" class="error-banner">{{ error }}</p>
      </section>

      <template v-if="result">
        <section class="fix-scores">
          <article class="fix-score before"><small>整改前</small><strong :class="tone(result.before.total)">{{ result.before.total }}</strong><span>{{ result.before.issues.length }} 个可测问题</span></article>
          <div class="fix-arrow"><ArrowRight :size="28" /><b>+{{ gain }}</b><small>自动修复 {{ result.fixes.length }} 处</small></div>
          <article class="fix-score after"><small>整改后（复测）</small><strong :class="tone(result.after.total)">{{ result.after.total }}</strong><span>剩余 {{ result.after.issues.length }} 个需人工</span></article>
          <div class="fix-dims">
            <div v-for="(dim, i) in result.after.dimensions" :key="dim.key">
              <span>{{ dim.label }}</span>
              <i><b class="was" :style="{ width: result.before.dimensions[i].score + '%' }"></b><b class="now" :style="{ width: dim.score + '%' }"></b></i>
              <em>{{ result.before.dimensions[i].score }} → <strong>{{ dim.score }}</strong></em>
            </div>
          </div>
        </section>

        <section class="fix-preview">
          <header><h3>改前 / 改后 预览</h3><div class="fix-tabs"><button :class="{ active: view === 'side' }" @click="view = 'side'">并排</button><button :class="{ active: view === 'before' }" @click="view = 'before'">只看改前</button><button :class="{ active: view === 'after' }" @click="view = 'after'">只看改后</button></div></header>
          <div class="fix-frames" :class="view">
            <figure v-show="view !== 'after'"><figcaption>整改前</figcaption><iframe :srcdoc="result.previews.before" sandbox="" title="整改前页面" loading="lazy"></iframe></figure>
            <figure v-show="view !== 'before'"><figcaption>整改后 · 右下角可打开关怀模式</figcaption><iframe :srcdoc="result.previews.after" sandbox="allow-scripts" title="整改后页面" loading="lazy"></iframe></figure>
          </div>
          <small class="fix-note">预览已移除原页面脚本，仅用于对比版式与可读性；整改后页面加载了 AgeLens 适老化插件。</small>
        </section>

        <div class="fix-cols">
          <section class="fix-card">
            <h3><Check :size="18" />已自动修复</h3>
            <div v-for="group in fixGroups" :key="group.type" class="fix-group"><b>{{ group.label }}</b><ul><li v-for="item in group.items.slice(0, 6)" :key="item">{{ item }}</li><li v-if="group.items.length > 6" class="more">…另有 {{ group.items.length - 6 }} 处</li></ul></div>
            <p v-if="!fixGroups.length" class="fix-empty">没有可自动修复的问题。</p>
          </section>
          <section class="fix-card">
            <h3><Lightbulb :size="18" />需要人工处理</h3>
            <article v-for="(issue, i) in result.manual" :key="i" class="fix-manual"><em :class="issue.level">{{ levelText[issue.level] }}</em><div><p>{{ issue.message.replace(/^实测：/, '') }}</p><small v-if="issue.advice">建议：{{ issue.advice }}</small></div></article>
            <p v-if="!result.manual.length" class="fix-empty">全部可测问题都已修复。</p>
          </section>
        </div>

        <section class="fix-card fix-export">
          <h3><Download :size="18" />拿走整改成果</h3>
          <div class="fix-export-row">
            <button class="button button-primary" @click="download('整改后页面.html', result.previews.after)"><Download :size="16" />下载整改后页面</button>
            <button class="button button-ghost" :disabled="!result.patch.css" @click="download('整改后样式.css', result.patch.css, 'text/css')"><Download :size="16" />下载整改后样式表</button>
            <button class="button button-ghost" @click="copy(result.patch.snippet, '插件代码')"><ClipboardCopy :size="16" />复制关怀模式插件代码</button>
          </div>
          <code class="fix-snippet">{{ result.patch.snippet }}</code>
        </section>
      </template>
    </main>
  </div>
</template>

<style scoped>
.fix { display: grid; gap: 18px; }
.fix-setup, .fix-card, .fix-preview, .fix-scores { padding: 22px; border: 1px solid var(--line); border-radius: 18px; background: #fff; box-shadow: var(--shadow-sm); }
.fix-setup { display: grid; grid-template-columns: 1.2fr 1fr; gap: 24px; align-items: center; }
.fix-setup h2 { margin: 4px 0 8px; font-size: 22px; }
.fix-setup p { margin: 0; color: var(--ink-2); line-height: 1.75; }
.fix-form { display: grid; gap: 10px; }
.fix-form input { min-height: 52px; padding: 0 16px; border-radius: 12px; font-size: 16.5px; }
.fix-setup .error-banner { grid-column: 1 / -1; }
.fix-scores { display: grid; grid-template-columns: 170px 130px 170px 1fr; gap: 18px; align-items: center; }
.fix-score { display: grid; gap: 4px; justify-items: center; padding: 16px; border-radius: 16px; background: var(--canvas); }
.fix-score.after { background: var(--brand-50); }
.fix-score small { color: var(--muted); font-size: 14px; }
.fix-score strong { font-size: 52px; line-height: 1; font-weight: 800; }
.fix-score strong.warn { color: #b45309; } .fix-score strong.good { color: var(--brand-600); } .fix-score strong.great { color: #047857; }
.fix-score span { font-size: 14px; color: var(--ink-2); }
.fix-arrow { display: grid; justify-items: center; gap: 2px; color: var(--brand-600); }
.fix-arrow b { font-size: 26px; }
.fix-arrow small { color: var(--muted); font-size: 13px; }
.fix-dims { display: grid; gap: 8px; }
.fix-dims div { display: grid; grid-template-columns: 100px 1fr 88px; gap: 10px; align-items: center; font-size: 14.5px; }
.fix-dims i { position: relative; height: 10px; border-radius: 99px; background: #ece5da; overflow: hidden; }
.fix-dims b { position: absolute; inset: 0 auto 0 0; border-radius: inherit; }
.fix-dims b.was { background: #e9b98a; } .fix-dims b.now { background: var(--brand-500); mix-blend-mode: multiply; opacity: .85; }
.fix-dims em { font-style: normal; text-align: right; color: var(--muted); }
.fix-dims em strong { color: var(--ink); }
.fix-preview header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.fix-preview h3, .fix-card h3 { display: flex; gap: 8px; align-items: center; margin: 0; font-size: 18px; }
.fix-tabs { display: flex; gap: 4px; padding: 4px; border-radius: 12px; background: var(--canvas); }
.fix-tabs button { min-height: 38px; padding: 0 14px; border: 0; border-radius: 9px; background: none; font-size: 14.5px; cursor: pointer; }
.fix-tabs button.active { color: #fff; background: var(--brand-500); }
.fix-frames { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.fix-frames.before, .fix-frames.after { grid-template-columns: 1fr; }
.fix-frames figure { margin: 0; border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
.fix-frames figcaption { padding: 8px 12px; font-size: 14px; font-weight: 700; background: var(--canvas); }
.fix-frames iframe { display: block; width: 100%; height: 560px; border: 0; background: #fff; }
.fix-note { display: block; margin-top: 10px; color: var(--muted); font-size: 13px; }
.fix-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
.fix-card h3 { margin-bottom: 12px; }
.fix-group { margin-bottom: 10px; }
.fix-group b { display: inline-block; margin-bottom: 4px; padding: 2px 10px; border-radius: 99px; color: var(--brand-700); font-size: 13px; background: var(--brand-50); }
.fix-group ul { margin: 0; padding-left: 20px; font-size: 14.5px; line-height: 1.75; }
.fix-group .more { color: var(--muted); list-style: none; }
.fix-manual { display: flex; gap: 10px; padding: 10px 0; border-top: 1px solid var(--line); }
.fix-manual em { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; color: #fff; font-style: normal; font-size: 13px; font-weight: 700; background: #a8a29e; }
.fix-manual em.high { background: #b91c1c; } .fix-manual em.medium { background: #b45309; }
.fix-manual p { margin: 0; font-size: 15px; line-height: 1.6; }
.fix-manual small { display: block; margin-top: 4px; color: var(--brand-700); font-size: 14px; line-height: 1.6; }
.fix-empty { color: var(--muted); }
.fix-export-row { display: flex; flex-wrap: wrap; gap: 10px; }
.fix-snippet { display: block; margin-top: 12px; padding: 12px 14px; border-radius: 10px; color: #e7f5ef; font-size: 13.5px; word-break: break-all; background: #14231f; }
@media (max-width: 1100px) { .fix-scores { grid-template-columns: 1fr auto 1fr; } .fix-dims { grid-column: 1 / -1; } }
@media (max-width: 860px) { .fix-setup, .fix-cols, .fix-frames { grid-template-columns: 1fr; } }
</style>
