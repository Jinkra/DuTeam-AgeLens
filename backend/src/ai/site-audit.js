/**
 * 多页面巡检：一次实测同一网站的多个页面（首页、办事页、缴费页……），
 * 汇总全站得分，并找出在多个页面反复出现的“共性问题”——通常是公共模板或全局样式造成的，改一处就能修好多页。
 */
import { auditPage } from './page-audit.js'
import { scoreIssues } from './remediate.js'

export const MAX_SITE_PAGES = 8

/** 去掉数字、引号内容与示例，得到可跨页面比较的问题“类型” */
export const issueKind = (message) => String(message || '')
  .replace(/^实测：/, '')
  .replace(/（[^）]*）|“[^”]*”|例如.*$|如 .*$/g, '')
  .replace(/[\d.]+\s*(px|:1|%|个|处|张|组|条)?/g, 'N')
  .replace(/\s+/g, '')
  .slice(0, 60)

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const index = next++; results[index] = await fn(items[index], index) }
  }))
  return results
}

/**
 * @param {{name: string, url: string}[]} pages
 * @param {(url: string) => Promise<object>} audit 便于测试注入
 */
export async function auditSite(pages, audit = auditPage) {
  const list = pages.slice(0, MAX_SITE_PAGES)
  const results = await mapLimit(list, 3, async (page) => {
    try {
      const result = await audit(page.url)
      const score = scoreIssues(result.issues)
      return {
        name: page.name, url: result.url || page.url, ok: true, responseMs: result.responseMs,
        total: score.total, dimensions: score.dimensions,
        issues: result.issues,
        metrics: { minFontPx: result.metrics.fonts.minPx, baseFontPx: result.metrics.fonts.baseFontPx, zoomDisabled: result.metrics.zoomDisabled, lowContrast: result.metrics.contrast.lowContrast, missingAlt: result.metrics.images.missingAlt, careModeEntry: result.metrics.careModeEntry },
      }
    } catch (error) {
      return { name: page.name, url: page.url, ok: false, error: error.message }
    }
  })
  const okPages = results.filter((page) => page.ok)
  const kinds = new Map()
  for (const page of okPages) {
    for (const issue of page.issues) {
      const kind = issueKind(issue.message)
      const entry = kinds.get(kind) || { kind, dimension: issue.dimension, level: issue.level, example: issue.message, pages: [] }
      if (!entry.pages.includes(page.name)) entry.pages.push(page.name)
      if (issue.level === 'high') entry.level = 'high'
      kinds.set(kind, entry)
    }
  }
  const common = [...kinds.values()]
    .filter((entry) => entry.pages.length >= 2 || okPages.length === 1)
    .sort((a, b) => b.pages.length - a.pages.length || (a.level === 'high' ? -1 : 1))
    .slice(0, 12)
  const avg = (values) => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0
  const dimensionKeys = okPages[0]?.dimensions.map((dim) => ({ key: dim.key, label: dim.label })) || []
  return {
    at: new Date().toISOString(),
    total: avg(okPages.map((page) => page.total)),
    worst: okPages.length ? okPages.reduce((min, page) => (page.total < min.total ? page : min)) : null,
    dimensions: dimensionKeys.map((dim) => ({ ...dim, score: avg(okPages.map((page) => page.dimensions.find((item) => item.key === dim.key)?.score || 0)) })),
    pages: results,
    common,
    checked: okPages.length,
    failed: results.length - okPages.length,
  }
}
