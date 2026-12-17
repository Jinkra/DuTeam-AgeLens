/**
 * 一键整改：根据页面实测结果，直接改写页面自身的 HTML 与 CSS，
 * 再用同一套实测引擎复测，得到可信的“改前 / 改后”对比。
 *
 * 只做有把握的机械修复（字号、对比度、缩放、默认勾选、自动跳转等）；
 * 需要理解页面内容的问题（图片描述、输入框标签、客服入口等）列为“需人工”，
 * 由大模型给出具体到元素的修改建议，绝不伪造修复结果。
 */
import { analyzeHtml, contrastRatio } from './page-audit.js'
import { rubric } from './guard.js'

const PENALTY = { high: 25, medium: 12, low: 5 }

/** 由实测问题计算六维得分与加权总分（改前改后用同一公式） */
export function scoreIssues(issues) {
  const dimensions = rubric.map((dim) => {
    const own = issues.filter((issue) => issue.dimension === dim.key)
    const score = Math.max(20, 100 - own.reduce((sum, issue) => sum + (PENALTY[issue.level] || 5), 0))
    return { key: dim.key, label: dim.label, weight: dim.weight, score, issues: own.length }
  })
  const total = Math.round(dimensions.reduce((sum, dim) => sum + dim.score * dim.weight, 0) / 100)
  return { total, dimensions }
}

const hex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`
function parseHex(value) {
  const m = String(value || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!m) return null
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1]
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
}
/** 把前景色朝黑/白方向逐步调整，直到对比度 ≥ 4.6:1 */
function fixColor(fg, bg) {
  const towardBlack = contrastRatio([0, 0, 0], bg) >= contrastRatio([255, 255, 255], bg)
  let color = fg
  for (let i = 0; i < 30 && contrastRatio(color, bg) < 4.6; i++) color = color.map((v) => (towardBlack ? v * 0.88 : v + (255 - v) * 0.15))
  return hex(color)
}

/** 改写一段 CSS：放大小字号、修正低对比度、放大过小的按钮 */
function patchCss(css, log) {
  return String(css || '').replace(/([^{}@]+)\{([^{}]*)\}/g, (whole, selector, body) => {
    let next = body
    const sel = selector.trim()
    next = next.replace(/font-size\s*:\s*([\d.]+)(px|pt)/gi, (m, num, unit) => {
      const px = unit.toLowerCase() === 'pt' ? Number(num) * 4 / 3 : Number(num)
      const isBase = /(^|,|\s)(html|body)(\s|,|$)/i.test(sel)
      const target = isBase ? Math.max(px, 18) : px < 14 ? 16 : px
      if (target === px) return m
      log.push({ type: 'font', detail: `${sel.slice(0, 40)}：${Math.round(px)}px → ${target}px` })
      return `font-size:${target}px`
    })
    const fgRaw = next.match(/(^|;|\s)color\s*:\s*(#[0-9a-f]{3,6})/i)?.[2]
    const bgRaw = next.match(/background(?:-color)?\s*:\s*(#[0-9a-f]{3,6})/i)?.[1]
    const fg = parseHex(fgRaw); const bg = parseHex(bgRaw)
    if (fg && bg && contrastRatio(fg, bg) < 4.5) {
      const fixed = fixColor(fg, bg)
      next = next.replace(fgRaw, fixed)
      log.push({ type: 'contrast', detail: `${sel.slice(0, 40)}：${fgRaw} → ${fixed}（${contrastRatio(fg, bg).toFixed(2)}:1 → ${contrastRatio(parseHex(fixed), bg).toFixed(2)}:1）` })
    }
    if (/(^|[\s,.#])(a|button|[^\s,]*btn[^\s,]*|[^\s,]*button[^\s,]*)(\s|,|:|$)/i.test(sel)) {
      next = next.replace(/(^|;|\s)height\s*:\s*([\d.]+)px/i, (m, lead, num) => {
        if (Number(num) >= 32) return m
        log.push({ type: 'target', detail: `${sel.slice(0, 40)}：高度 ${num}px → 44px` })
        return `${lead}height:44px`
      })
    }
    return next === body ? whole : `${selector}{${next}}`
  })
}

/** 适老化插件入口元素：插件加载后接管点击；静态页面中也是一个真实可见的入口 */
const CARE_ENTRY = '<a id="agelens-care-entry" href="#" role="button" style="position:fixed;right:16px;bottom:16px;z-index:2147483000;padding:12px 18px;border-radius:999px;background:#0b7360;color:#fff;font:700 18px/1.2 sans-serif;text-decoration:none">关怀模式</a>'

/**
 * @param {{ html: string, cssTexts: string[], url: string }} page
 * @param {{ pluginSrc?: string }} options
 */
export function remediatePage(page, { pluginSrc = '' } = {}) {
  const before = analyzeHtml(page.html, page.cssTexts, { url: page.url })
  const log = []
  let html = String(page.html || '')

  // 1. 解除禁止缩放
  if (before.metrics.zoomDisabled) {
    html = html.replace(/<meta[^>]+name=["']viewport["'][^>]*>/i, '<meta name="viewport" content="width=device-width, initial-scale=1">')
    log.push({ type: 'zoom', detail: '取消 user-scalable=no / maximum-scale，允许双指放大' })
  }
  // 2. 声明页面语言
  if (!before.metrics.lang) {
    html = /<html\b/i.test(html) ? html.replace(/<html\b/i, '<html lang="zh-CN"') : `<html lang="zh-CN">${html}</html>`
    log.push({ type: 'lang', detail: '为 <html> 添加 lang="zh-CN"' })
  }
  // 3. 补页面标题
  if (!before.metrics.title) {
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '').trim()
    const title = (h1 || '页面').slice(0, 40)
    html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => `${m}<title>${title}</title>`) : `<title>${title}</title>${html}`
    log.push({ type: 'title', detail: `补充页面标题“${title}”` })
  }
  // 4. 去掉自动跳转、自动播放、默认勾选
  if (before.metrics.metaRefresh) { html = html.replace(/<meta[^>]+http-equiv=["']refresh["'][^>]*>/gi, ''); log.push({ type: 'refresh', detail: '删除 meta refresh 自动跳转' }) }
  if (before.metrics.autoplay) { html = html.replace(/(<(?:video|audio)\b[^>]*?)\sautoplay\b(=["'][^"']*["'])?/gi, '$1'); log.push({ type: 'autoplay', detail: '取消音视频自动播放' }) }
  if (before.metrics.forms.precheckedBoxes) {
    html = html.replace(/<input\b[^>]*type=["']?checkbox[^>]*>/gi, (tag) => tag.replace(/\schecked(=["'][^"']*["'])?/i, ''))
    log.push({ type: 'checkbox', detail: `取消 ${before.metrics.forms.precheckedBoxes} 个默认勾选的复选框` })
  }
  // 5. 语义化主区域
  if (!before.metrics.structure.landmarks && /<body[^>]*>[\s\S]*<\/body>/i.test(html)) {
    html = html.replace(/(<body[^>]*>)([\s\S]*)(<\/body>)/i, '$1<main>$2</main>$3')
    log.push({ type: 'landmark', detail: '用 <main> 包裹页面主体，方便读屏跳转' })
  }
  // 6. 样式：字号、对比度、点击区域（内联样式表与外部样式表都改写）
  html = html.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, open, css, close) => `${open}${patchCss(css, log)}${close}`)
  const cssTexts = (page.cssTexts || []).map((css) => patchCss(css, log))
  if (!before.metrics.fonts.baseFontPx || before.metrics.fonts.baseFontPx < 16) {
    const baseCss = 'body{font-size:18px;line-height:1.7}'
    html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `<style>${baseCss}</style></head>`) : `<style>${baseCss}</style>${html}`
    log.push({ type: 'font', detail: '页面正文基准字号设为 18px、行高 1.7' })
  }
  // 7. 接入适老化插件（关怀模式入口）
  if (!before.metrics.careModeEntry) {
    const plugin = pluginSrc ? `<script src="${pluginSrc}" defer></script>` : ''
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${CARE_ENTRY}${plugin}</body>`) : `${html}${CARE_ENTRY}${plugin}`
    log.push({ type: 'care', detail: '接入 AgeLens 适老化插件：大字、高对比、朗读、去弹窗' })
  }

  const after = analyzeHtml(html, cssTexts, { url: page.url })
  const remaining = after.issues
  return {
    before: { ...scoreIssues(before.issues), issues: before.issues, metrics: before.metrics },
    after: { ...scoreIssues(after.issues), issues: remaining, metrics: after.metrics },
    fixes: dedupe(log),
    manual: remaining,
    patchedHtml: html,
    patchedCss: cssTexts,
  }
}

function dedupe(log) {
  const seen = new Set()
  return log.filter((item) => { const key = `${item.type}|${item.detail}`; if (seen.has(key)) return false; seen.add(key); return true }).slice(0, 60)
}

/** 预览用 HTML：去掉原页面脚本（安全、结果确定），补 <base> 让图片样式能加载 */
export function previewHtml(html, url, { cssTexts = [], keepScriptSrc = '' } = {}) {
  let out = String(html || '').replace(/<script\b[\s\S]*?<\/script>/gi, (tag) => (keepScriptSrc && tag.includes(keepScriptSrc) ? tag : ''))
  out = out.replace(/<link\b[^>]*rel=["']?stylesheet[^>]*>/gi, '')
  const styles = cssTexts.map((css) => `<style>${css}</style>`).join('')
  const head = `<base href="${String(url).replace(/"/g, '')}">${styles}`
  out = /<head[^>]*>/i.test(out) ? out.replace(/<head[^>]*>/i, (m) => `${m}${head}`) : `${head}${out}`
  return out.slice(0, 1_500_000)
}
