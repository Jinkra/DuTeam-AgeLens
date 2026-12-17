/**
 * 页面适老化实测：抓取被测网页及其样式表，静态测量字号、对比度、缩放、替代文本、
 * 表单标签、语义结构、诱导与广告、敏感操作等客观指标。
 *
 * 结果有两种用途：
 *   1. 作为 measure_page 工具的返回值，供 Agent 决策；
 *   2. 转成“页面实测报告”文档进入 RAG 知识库，使扣分能引用到可核验的实测证据。
 */
import { assertPublicUrl, fetchPublicPage } from './net.js'

const MAX_STYLESHEETS = 4
const MAX_CSS_BYTES = 200000

const decode = (text) => String(text || '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")

/** 去掉脚本、样式与标签，得到页面可见文本 */
export function pageText(html) {
  return decode(String(html || '')
    .replace(/<(script|style|noscript|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()
}

const attr = (tag, name) => {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
  return match ? (match[2] ?? match[3] ?? match[4] ?? '') : null
}

function toPx(value, unit) {
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  if (unit === 'px') return number
  if (unit === 'pt') return number * 4 / 3
  if (unit === 'rem' || unit === 'em') return number * 16
  return null
}

// ---------- 颜色与对比度（WCAG 相对亮度） ----------
function parseColor(raw) {
  const value = String(raw || '').trim().toLowerCase()
  let match = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})\b/)
  if (match) {
    const hex = match[1].length === 3 ? match[1].split('').map((c) => c + c).join('') : match[1]
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
  }
  match = value.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?/)
  if (match) {
    if (match[4] !== undefined && Number(match[4]) < 0.9) return null
    return [match[1], match[2], match[3]].map(Number)
  }
  const named = { white: [255, 255, 255], black: [0, 0, 0], '#fff': [255, 255, 255], red: [255, 0, 0], gray: [128, 128, 128], grey: [128, 128, 128], silver: [192, 192, 192] }
  return named[value] || null
}

function luminance([r, g, b]) {
  const channel = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrastRatio(fg, bg) {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x)
  return (a + 0.05) / (b + 0.05)
}

/** 解析 CSS 规则：返回 [{ selector, decls: Map }] */
function parseRules(css) {
  const rules = []
  const clean = String(css || '').replace(/\/\*[\s\S]*?\*\//g, '')
  const re = /([^{}@]+)\{([^{}]*)\}/g
  let match
  while ((match = re.exec(clean))) {
    const decls = new Map()
    for (const part of match[2].split(';')) {
      const index = part.indexOf(':')
      if (index > 0) decls.set(part.slice(0, index).trim().toLowerCase(), part.slice(index + 1).trim().replace(/!important/i, '').trim())
    }
    rules.push({ selector: match[1].trim().slice(0, 80), decls })
  }
  return rules
}

/**
 * 纯函数：根据 HTML 与样式表文本计算适老化指标与问题清单。
 * @param {string} html
 * @param {string[]} cssTexts 外部样式表内容
 * @param {{url?: string}} meta
 */
export function analyzeHtml(html, cssTexts = [], meta = {}) {
  const source = String(html || '')
  const inlineCss = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1])
  const inlineStyles = [...source.matchAll(/\bstyle\s*=\s*"([^"]*)"/gi)].map((m) => `x{${m[1]}}`)
  const rules = parseRules([...cssTexts, ...inlineCss, ...inlineStyles].join('\n'))
  const text = pageText(source)
  const tags = (name) => source.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) || []
  const issues = []
  const add = (dimension, level, message) => issues.push({ dimension, level, message })

  // ---- 可感知性 ----
  const fontSizes = []
  for (const rule of rules) {
    const size = rule.decls.get('font-size')
    const match = size?.match(/^([\d.]+)(px|pt|rem|em)$/i)
    const px = match ? toPx(match[1], match[2].toLowerCase()) : null
    if (px && px >= 6 && px <= 120) fontSizes.push({ px: Math.round(px * 10) / 10, selector: rule.selector })
  }
  const small = fontSizes.filter((item) => item.px < 14)
  const bodyRule = rules.find((rule) => /(^|,|\s)(html|body)(\s|,|$)/i.test(rule.selector) && rule.decls.get('font-size'))
  const bodyMatch = bodyRule?.decls.get('font-size').match(/^([\d.]+)(px|pt|rem|em)$/i)
  const baseFontPx = bodyMatch ? Math.round(toPx(bodyMatch[1], bodyMatch[2].toLowerCase())) : null
  const fonts = {
    declarations: fontSizes.length,
    minPx: fontSizes.length ? Math.min(...fontSizes.map((item) => item.px)) : null,
    baseFontPx,
    smallerThan14: small.length,
    smallShare: fontSizes.length ? Number((small.length / fontSizes.length).toFixed(2)) : 0,
    smallSamples: small.slice(0, 4).map((item) => `${item.selector} ${item.px}px`),
  }
  if (baseFontPx && baseFontPx < 16) add('perceivable', 'high', `实测：页面正文基准字号仅 ${baseFontPx}px，低于适老化建议的 18px。`)
  if (small.length) add('perceivable', fonts.smallShare > 0.3 ? 'high' : 'medium', `实测：样式中有 ${small.length} 处字号小于 14px（最小 ${fonts.minPx}px），例如 ${fonts.smallSamples.slice(0, 2).join('、')}。`)

  const contrastIssues = []
  for (const rule of rules) {
    const fg = parseColor(rule.decls.get('color'))
    const bgRaw = rule.decls.get('background-color') || rule.decls.get('background')
    const bg = parseColor(bgRaw?.split(/\s+/)[0])
    if (!fg || !bg) continue
    const ratio = contrastRatio(fg, bg)
    if (ratio < 4.5) contrastIssues.push({ selector: rule.selector, ratio: Number(ratio.toFixed(2)) })
  }
  contrastIssues.sort((a, b) => a.ratio - b.ratio)
  if (contrastIssues.length) add('perceivable', contrastIssues[0].ratio < 3 ? 'high' : 'medium', `实测：${contrastIssues.length} 组文字与背景对比度低于 4.5:1，最低 ${contrastIssues[0].ratio}:1（${contrastIssues[0].selector}）。`)

  const viewport = source.match(/<meta[^>]+name=["']viewport["'][^>]*>/i)?.[0] || ''
  const viewportContent = attr(viewport, 'content') || ''
  const maxScale = Number(viewportContent.match(/maximum-scale\s*=\s*([\d.]+)/i)?.[1])
  const zoomDisabled = /user-scalable\s*=\s*(no|0)/i.test(viewportContent) || (Number.isFinite(maxScale) && maxScale <= 1)
  if (zoomDisabled) add('perceivable', 'high', `实测：页面禁止用户缩放（viewport：${viewportContent.slice(0, 80)}），老年人无法双指放大文字。`)

  const images = tags('img')
  const imagesMissingAlt = images.filter((tag) => attr(tag, 'alt') === null).length
  if (imagesMissingAlt) add('perceivable', imagesMissingAlt > 3 ? 'medium' : 'low', `实测：${images.length} 张图片中有 ${imagesMissingAlt} 张缺少 alt 替代文本，读屏软件无法说明图片内容。`)

  const autoplay = (source.match(/<(video|audio)\b[^>]*\bautoplay\b/gi) || []).length
  if (autoplay) add('noInducement', 'medium', `实测：页面有 ${autoplay} 个自动播放的音视频。`)

  // ---- 可操作性 ----
  const carousel = /swiper|carousel|slick|slider|<marquee/i.test(source)
  if (carousel) add('operable', 'low', '实测：页面包含轮播或滚动组件，需确认是否提供暂停按钮。')
  const smallTargets = rules.filter((rule) => /(^|[\s,.#])(a|button|\.btn|[^\s,]*button[^\s,]*|[^\s,]*btn[^\s,]*)(\s|,|:|$)/i.test(rule.selector)).filter((rule) => {
    const h = rule.decls.get('height')?.match(/^([\d.]+)px$/i)
    return h && Number(h[1]) < 32
  })
  if (smallTargets.length) add('operable', 'medium', `实测：${smallTargets.length} 条按钮/链接样式高度小于 32px（如 ${smallTargets[0].selector}），触控目标偏小、易误触。`)
  const metaRefresh = /<meta[^>]+http-equiv=["']refresh["']/i.test(source)
  if (metaRefresh) add('operable', 'medium', '实测：页面使用 meta refresh 自动跳转或刷新，老年人可能来不及阅读。')
  const title = decode(source.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || '').trim()
  if (!title) add('operable', 'medium', '实测：页面缺少 <title> 标题，用户难以判断当前所在页面。')

  // ---- 可理解性 ----
  const lang = attr(tags('html')[0] || '', 'lang')
  if (!lang) add('understandable', 'medium', '实测：<html> 未声明 lang 属性，读屏软件可能用错误的语言朗读。')
  const inputs = tags('input').filter((tag) => !/type\s*=\s*["']?(hidden|submit|button|image|reset)/i.test(tag))
  const labelFor = new Set([...source.matchAll(/<label[^>]*\bfor\s*=\s*["']?([^"'\s>]+)/gi)].map((m) => m[1]))
  const unlabeled = inputs.filter((tag) => !attr(tag, 'aria-label') && !attr(tag, 'placeholder') && !attr(tag, 'title') && !labelFor.has(attr(tag, 'id') || '#none')).length
  if (unlabeled) add('understandable', 'medium', `实测：${inputs.length} 个输入框中有 ${unlabeled} 个没有可识别的标签或提示文字。`)
  const englishTerms = (text.match(/\b[A-Z]{2,6}\b/g) || []).length
  if (englishTerms > 15) add('understandable', 'low', `实测：页面文本中出现 ${englishTerms} 处英文缩写，老年人可能看不懂。`)

  // ---- 辅助技术兼容 ----
  const headings = Object.fromEntries([1, 2, 3].map((level) => [`h${level}`, tags(`h${level}`).length]))
  const landmarks = (source.match(/<(main|nav|header|footer)\b|role=["'](main|navigation|banner|contentinfo)["']/gi) || []).length
  const ariaCount = (source.match(/\baria-[a-z]+=/gi) || []).length
  const emptyButtons = (source.match(/<button\b[^>]*>\s*(<(svg|i|img|span)[^>]*>[\s\S]*?<\/\2>|<img[^>]*>)?\s*<\/button>/gi) || [])
    .filter((tag) => !/aria-label|title=/i.test(tag) && !pageText(tag)).length
  const unnamedLinks = (source.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []).filter((tag) => !pageText(tag) && !/aria-label|title=|alt="[^"]+"/i.test(tag)).length
  if (!headings.h1) add('assistive', 'low', '实测：页面没有 h1 主标题，读屏用户难以把握页面主题。')
  if (!landmarks) add('assistive', 'medium', '实测：页面未使用 main/nav/header 等语义化区域，读屏软件无法快速跳转。')
  if (emptyButtons + unnamedLinks) add('assistive', 'medium', `实测：${emptyButtons} 个按钮、${unnamedLinks} 个链接没有可读名称（只有图标），读屏时只会读出“按钮”“链接”。`)
  const careMode = /(关怀版|关怀模式|长辈版|长者模式|老年模式|大字版|适老版|无障碍)/.exec(text)?.[0] || ''
  if (!careMode) add('assistive', 'medium', '实测：页面未找到“关怀版/长辈版/大字版/无障碍”等适老化入口。')

  // ---- 无诱导与广告 ----
  const inducementWords = ['立即下载', '下载App', '下载APP', '打开App', '打开APP', '领红包', '红包', '抽奖', '点击领取', '免费领', '限时', '广告']
  const inducement = inducementWords.map((word) => ({ word, count: text.split(word).length - 1 })).filter((item) => item.count)
  if (inducement.length) add('noInducement', inducement.some((item) => /红包|抽奖|领取|下载/.test(item.word)) ? 'high' : 'medium', `实测：页面文字中出现诱导性词语：${inducement.slice(0, 5).map((item) => `“${item.word}”×${item.count}`).join('、')}。`)
  const popupHints = (source.match(/class=["'][^"']*\b(popup|modal|dialog|float-?ad|advert|ad-?banner|mask)\b/gi) || []).length
  const fixedLayers = rules.filter((rule) => /fixed/i.test(rule.decls.get('position') || '')).length
  if (popupHints) add('noInducement', 'medium', `实测：页面含 ${popupHints} 处弹窗/浮层/广告类结构（另有 ${fixedLayers} 条固定定位样式），需确认是否为广告或诱导浮窗。`)

  // ---- 安全与隐私 ----
  const https = meta.url ? String(meta.url).startsWith('https:') : null
  if (https === false) add('safety', 'high', '实测：页面未使用 HTTPS 加密传输。')
  const precheckedBoxes = (source.match(/<input\b[^>]*type=["']?checkbox[^>]*\bchecked\b/gi) || []).length
  if (precheckedBoxes) add('safety', 'medium', `实测：页面有 ${precheckedBoxes} 个默认勾选的复选框，可能导致老年人在不知情时同意协议或开通服务。`)
  const hasPassword = /type=["']?password/i.test(source)
  const hasService = /(客服|热线|人工服务|联系我们|帮助中心)/.test(text)
  if (!hasService) add('safety', 'low', '实测：页面未找到客服、热线或帮助入口。')

  const metrics = {
    title, lang: lang || null, https, viewport: viewportContent || null, zoomDisabled,
    fonts, contrast: { checkedRules: rules.length, lowContrast: contrastIssues.length, worst: contrastIssues.slice(0, 3) },
    images: { total: images.length, missingAlt: imagesMissingAlt },
    forms: { inputs: inputs.length, unlabeled, precheckedBoxes, hasPassword },
    structure: { ...headings, landmarks, ariaAttributes: ariaCount, emptyButtons, unnamedLinks },
    careModeEntry: careMode || null,
    inducement, popupHints, fixedLayers, autoplay, carousel, metaRefresh,
    serviceEntry: hasService,
    textChars: text.length,
  }
  return { metrics, issues, text }
}

/** 抓取页面 HTML 与外部样式表原文（整改与复测共用） */
export async function fetchPageWithCss(url) {
  const page = await fetchPublicPage(url)
  const base = page.finalUrl || page.target.href
  const links = [...page.html.matchAll(/<link\b[^>]*rel=["']?stylesheet[^>]*>/gi)].map((m) => attr(m[0], 'href')).filter(Boolean).slice(0, MAX_STYLESHEETS)
  const cssTexts = []
  await Promise.all(links.map(async (href) => {
    try {
      const cssUrl = await assertPublicUrl(new URL(href, base).href)
      const response = await fetch(cssUrl, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'AgeLens-Agent' } })
      if (response.ok) cssTexts.push((await response.text()).slice(0, MAX_CSS_BYTES))
    } catch { /* 单个样式表失败不影响整体测量 */ }
  }))
  return { page, base, links, cssTexts }
}

/** 抓取页面与样式表并分析 */
export async function auditPage(url) {
  const { page, base, links, cssTexts } = await fetchPageWithCss(url)
  const result = analyzeHtml(page.html, cssTexts, { url: base })
  return {
    url: base,
    status: page.status,
    responseMs: page.responseMs,
    stylesheets: { found: links.length, loaded: cssTexts.length },
    ...result,
    text: result.text.slice(0, 6000),
  }
}

const dimensionNames = {
  perceivable: '可感知性', operable: '可操作性', understandable: '可理解性',
  assistive: '辅助技术兼容', noInducement: '无诱导与广告', safety: '安全与隐私',
}

/** 把测量结果转成可进入知识库的“页面实测报告”文档 */
export function summarizeAudit(audit) {
  const m = audit.metrics
  const lines = [
    `# 页面实测报告：${m.title || audit.url}`,
    `被测地址：${audit.url}；HTTP ${audit.status}；响应 ${audit.responseMs}ms；样式表 ${audit.stylesheets?.loaded ?? 0}/${audit.stylesheets?.found ?? 0} 已分析。`,
    `实测：基准字号 ${m.fonts.baseFontPx ?? '未声明'}px，最小字号 ${m.fonts.minPx ?? '未知'}px，小于14px的字号声明 ${m.fonts.smallerThan14} 处。`,
    `实测：页面${m.zoomDisabled ? '禁止' : '允许'}用户缩放；lang=${m.lang || '未声明'}；${m.https ? '使用' : '未使用'} HTTPS。`,
    `实测：图片 ${m.images.total} 张，缺 alt ${m.images.missingAlt} 张；输入框 ${m.forms.inputs} 个，无标签 ${m.forms.unlabeled} 个。`,
    `实测：适老化入口 ${m.careModeEntry ? `“${m.careModeEntry}”` : '未找到'}；客服或帮助入口${m.serviceEntry ? '存在' : '未找到'}。`,
  ]
  for (const key of Object.keys(dimensionNames)) {
    const items = audit.issues.filter((issue) => issue.dimension === key)
    lines.push(`## ${dimensionNames[key]}`)
    lines.push(...(items.length ? items.map((issue) => issue.message) : ['实测：本维度未发现自动可测的问题（仍需结合截图与人工体验判断）。']))
  }
  return lines.join('\n')
}
