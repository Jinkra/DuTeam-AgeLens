<script setup>
// 适老化插件：展示接入代码，并在沙箱里用一个“改造前的示例页面”现场演示插件效果
import { computed, ref } from 'vue'
import { Accessibility, ClipboardCopy, Contrast, EyeOff, MousePointer2, ShieldCheck, Type, Volume2 } from 'lucide-vue-next'
import { API_BASE } from '../api'
import { toast } from '../lib/toast'

const pluginUrl = computed(() => new URL(`${API_BASE}/plugin/care.js`, window.location.origin).href)
const snippet = computed(() => `<script src="${pluginUrl.value}" defer><\/script>`)
const demoKey = ref(0)

const features = [
  { icon: Type, title: '文字四档放大', text: '标准 / 大 / 更大 / 特大，整页等比放大，版式不乱。' },
  { icon: Contrast, title: '高对比模式', text: '黑字白底、链接加下划线，老花眼也看得清。' },
  { icon: Volume2, title: '点读朗读', text: '点哪里读哪里，不识字、看不清也能“听”网页。' },
  { icon: MousePointer2, title: '大号鼠标', text: '鼠标指针放大三倍，找得到、点得准。' },
  { icon: EyeOff, title: '屏蔽浮窗', text: '一键隐藏弹窗、浮动广告和动画，不被打扰。' },
  { icon: ShieldCheck, title: '不收集数据', text: 'Shadow DOM 隔离样式，设置只存在本机浏览器。' },
]

const demoPage = computed(() => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{margin:0;font:12px/1.5 sans-serif;color:#888;background:#fff}header{padding:10px 16px;background:#2b6cb0;color:#cfe0f5;font-size:13px}
main{padding:16px}h1{font-size:16px;color:#333;margin:0 0 8px}.tip{color:#aaa;font-size:11px}.btn{display:inline-block;height:24px;line-height:24px;padding:0 8px;background:#2b6cb0;color:#fff;font-size:11px;border-radius:3px;margin:4px 4px 0 0}
.float{position:fixed;left:16px;bottom:16px;padding:10px 14px;background:#e53e3e;color:#fff;border-radius:8px;font-size:12px}li{margin:4px 0}</style></head>
<body><header>某市社会保障服务网 · 首页</header><main><h1>养老金查询</h1><p class="tip">温馨提示：请于每月 25 日前完成资格认证，逾期将暂停发放。</p>
<ul><li>本月养老金：已于 12 月 15 日发放至社保卡</li><li>资格认证状态：待认证（剩余 8 天）</li><li>咨询热线：12333（工作日 9:00-17:00）</li></ul>
<span class="btn">立即认证</span><span class="btn">发放记录</span><span class="btn">修改银行卡</span></main>
<div class="float">下载App领红包 ×</div><script src="${pluginUrl.value}" defer><\/script></body></html>`)

async function copy() {
  try { await navigator.clipboard.writeText(snippet.value); toast.success('已复制接入代码') } catch { toast.error('复制失败，请手动选择复制') }
}
</script>

<template>
  <main class="plugin">
    <section class="plugin-hero">
      <div>
        <p class="kicker">AGE-FRIENDLY PLUGIN</p>
        <h2>一行代码，让任何网站拥有“关怀模式”</h2>
        <p>适老化改造往往要排期重做页面。AgeLens 适老化插件可以先“兜底”：把下面这行代码放进网页的 &lt;body&gt; 末尾，页面右下角就会出现关怀模式按钮，老人自己就能把字放大、听网页朗读、关掉浮窗。</p>
        <div class="plugin-code"><code>{{ snippet }}</code><button class="button button-primary" @click="copy"><ClipboardCopy :size="16" />复制代码</button></div>
        <small>插件约 6KB，不依赖任何框架，不收集任何数据。插件只是兜底，页面本身的适老化整改请使用“一键整改”。</small>
      </div>
      <div class="plugin-demo">
        <header><span><Accessibility :size="16" />现场试用：点右下角的“关怀模式”</span><button class="button button-ghost" @click="demoKey++">重置演示</button></header>
        <iframe :key="demoKey" :srcdoc="demoPage" sandbox="allow-scripts" title="插件演示页面"></iframe>
      </div>
    </section>
    <section class="plugin-features">
      <article v-for="item in features" :key="item.title"><span><component :is="item.icon" :size="22" /></span><h3>{{ item.title }}</h3><p>{{ item.text }}</p></article>
    </section>
  </main>
</template>

<style scoped>
.plugin { display: grid; gap: 18px; }
.plugin-hero { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; padding: 26px; border: 1px solid var(--line); border-radius: 20px; background: #fff; box-shadow: var(--shadow-sm); }
.plugin-hero h2 { margin: 6px 0 10px; font-size: 26px; line-height: 1.35; }
.plugin-hero p { margin: 0 0 16px; color: var(--ink-2); font-size: 16px; line-height: 1.8; }
.plugin-hero small { color: var(--muted); font-size: 14px; line-height: 1.7; }
.plugin-code { display: grid; gap: 10px; margin-bottom: 12px; padding: 14px; border-radius: 14px; background: #14231f; }
.plugin-code code { color: #e7f5ef; font-size: 14px; word-break: break-all; }
.plugin-code .button { justify-self: start; }
.plugin-demo { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
.plugin-demo header { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 12px; background: var(--canvas); font-weight: 700; font-size: 14.5px; }
.plugin-demo header span { display: inline-flex; gap: 6px; align-items: center; color: var(--warm); }
.plugin-demo iframe { flex: 1; min-height: 460px; border: 0; background: #fff; }
.plugin-features { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.plugin-features article { padding: 20px; border: 1px solid var(--line); border-radius: 16px; background: #fff; }
.plugin-features span { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 12px; color: var(--brand-600); background: var(--brand-50); }
.plugin-features h3 { margin: 12px 0 6px; font-size: 18px; }
.plugin-features p { margin: 0; color: var(--ink-2); font-size: 15px; line-height: 1.7; }
@media (max-width: 900px) { .plugin-hero, .plugin-features { grid-template-columns: 1fr; } }
</style>
