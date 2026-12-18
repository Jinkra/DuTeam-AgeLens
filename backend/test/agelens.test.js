import assert from 'node:assert/strict'
import http from 'node:http'
import dns from 'node:dns/promises'
import test from 'node:test'
import { analyzeHtml, contrastRatio, summarizeAudit } from '../src/ai/page-audit.js'
import { standardDocuments } from '../src/ai/standards.js'
import { rubric } from '../src/ai/guard.js'

const badPage = `<!doctype html><html><head><title>某生活缴费</title>
<meta name="viewport" content="width=device-width, user-scalable=no">
<style>body{font-size:12px} .tip{color:#aaaaaa;background:#ffffff;font-size:11px} .btn{height:24px}</style></head>
<body><div class="popup">立即下载App 领红包</div><img src="a.png"><img src="b.png" alt="">
<input type="text"><input type="checkbox" checked><button><svg></svg></button><a href="/x"><img src="i.png"></a>
<p>点击 OK 进入 VIP 区 ABC DEF</p></body></html>`

const goodPage = `<!doctype html><html lang="zh-CN"><head><title>社保查询</title>
<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-size:18px;color:#1a1a1a;background:#ffffff} .btn{height:48px}</style></head>
<body><header><a href="/care">关怀版</a></header><main><h1>社保查询</h1><label for="id">身份证号</label><input id="id" type="text">
<button aria-label="查询">查询</button><img src="logo.png" alt="社保局标志"><p>如有疑问请拨打客服热线</p></main></body></html>`

test('页面实测：差页面能测出禁止缩放、小字号、低对比度、诱导、默认勾选等问题', () => {
  const { metrics, issues } = analyzeHtml(badPage, [], { url: 'http://example.com' })
  assert.equal(metrics.zoomDisabled, true)
  assert.equal(metrics.fonts.baseFontPx, 12)
  assert.ok(metrics.fonts.minPx <= 11)
  assert.ok(metrics.contrast.lowContrast >= 1)
  assert.equal(metrics.images.missingAlt, 2, 'alt="" 视为装饰图，不算缺失')
  assert.equal(metrics.forms.precheckedBoxes, 1)
  assert.equal(metrics.lang, null)
  assert.equal(metrics.careModeEntry, null)
  const dims = new Set(issues.map((item) => item.dimension))
  for (const key of rubric.map((dim) => dim.key)) assert.ok(dims.has(key), `应覆盖维度 ${key}`)
  assert.ok(issues.some((item) => /诱导/.test(item.message) && item.level === 'high'))
  assert.ok(issues.some((item) => /HTTPS/.test(item.message)))
})

test('页面实测：适老化做得好的页面问题明显更少', () => {
  const bad = analyzeHtml(badPage, [], { url: 'http://example.com' }).issues.length
  const good = analyzeHtml(goodPage, [], { url: 'https://example.com' })
  assert.ok(good.issues.length <= 1, JSON.stringify(good.issues))
  assert.ok(bad > good.issues.length + 8)
  assert.equal(good.metrics.careModeEntry, '关怀版')
  assert.equal(good.metrics.zoomDisabled, false)
})

test('对比度计算符合 WCAG：黑白 21:1，#777 对白约 4.48:1', () => {
  assert.equal(Math.round(contrastRatio([0, 0, 0], [255, 255, 255])), 21)
  assert.ok(Math.abs(contrastRatio([119, 119, 119], [255, 255, 255]) - 4.48) < 0.02)
})

test('实测报告文档覆盖六个维度，可进入知识库被引用', () => {
  const audit = { url: 'http://example.com', status: 200, responseMs: 10, stylesheets: { found: 0, loaded: 0 }, ...analyzeHtml(badPage, [], { url: 'http://example.com' }) }
  const doc = summarizeAudit(audit)
  for (const dim of rubric) assert.ok(doc.includes(`## ${dim.label}`))
  assert.match(doc, /禁止用户缩放/)
  assert.equal(standardDocuments.length, 8)
  assert.ok(standardDocuments.some((doc) => doc.content.includes('2.4.2 禁止诱导类按键')))
})

test('评审 Agent：先实测被测页面，实测报告与规范要点进入知识库', async (t) => {
  // 保留域名没有公网解析记录。仅在该用例中提供文档示例地址，保持页面与模型服务本地运行。
  const lookup = dns.lookup
  t.mock.method(dns, 'lookup', async (host, options) => host === 'agelens-test.example'
    ? [{ address: '192.0.2.10', family: 4 }]
    : lookup(host, options))
  const originalOrigins = process.env.WEB_ORIGINS
  t.after(() => {
    if (originalOrigins === undefined) delete process.env.WEB_ORIGINS
    else process.env.WEB_ORIGINS = originalOrigins
  })
  const { runReviewAgent } = await import('../src/ai/agent.js')
  const site = http.createServer((_req, res) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(badPage) })
  await new Promise((r) => site.listen(0, '127.0.0.1', r))
  const port = site.address().port
  process.env.WEB_ORIGINS = `http://agelens-test.example:${port}`
  const realFetch = globalThis.fetch
  // 被测站点走“本站回环”路径（测试环境不能访问公网）；模型服务走真实 fetch
  globalThis.fetch = async (url, init) => String(url).includes('agelens-test.example') ? Promise.reject(new TypeError('fetch failed')) : realFetch(url, init)
  const review = { total: 60, summary: 's', dimensions: rubric.map((d) => ({ key: d.key, score: 60 })), findings: [], evidence: [], nextSteps: [] }
  const model = http.createServer((req, res) => {
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      const request = JSON.parse(body)
      if (!request.stream) return res.end(JSON.stringify({ choices: [{ message: { content: '{"steps":[]}' }, finish_reason: 'stop' }] }))
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: request.tools ? '完成' : JSON.stringify(review) }, finish_reason: 'stop' }] })}\n\n`)
      res.end('data: [DONE]\n\n')
    })
  })
  await new Promise((r) => model.listen(0, r))
  const events = []
  try {
    const result = await runReviewAgent({ name: '缴费站', targetUrl: `http://agelens-test.example:${port}/` }, { configured: true, baseUrl: `http://127.0.0.1:${model.address().port}`, apiKey: 't', model: 'mock' }, (e) => events.push(e))
    assert.ok(events.some((e) => e.type === 'tool_result' && e.name === 'measure_page' && /可测问题/.test(e.summary)))
    assert.equal(result.agent.toolCalls[0].tool, 'measure_page')
    assert.equal(result.dimensions.length, 6)
  } finally { globalThis.fetch = realFetch; site.close(); model.close() }
})

test('一键整改：改写页面后用同一引擎复测，分数提升且问题确实消失', async () => {
  const { remediatePage, previewHtml } = await import('../src/ai/remediate.js')
  const result = remediatePage({ html: badPage, cssTexts: ['.link{color:#bbbbbb;background:#ffffff;font-size:10px}'], url: 'https://example.com/' }, { pluginSrc: 'https://agelens.test/api/plugin/care.js' })
  assert.ok(result.after.total > result.before.total + 15, `${result.before.total} → ${result.after.total}`)
  assert.equal(result.after.metrics.zoomDisabled, false)
  assert.equal(result.after.metrics.forms.precheckedBoxes, 0)
  assert.equal(result.after.metrics.lang, 'zh-CN')
  assert.equal(result.after.metrics.careModeEntry, '关怀模式')
  assert.equal(result.after.metrics.contrast.lowContrast, 0)
  assert.ok(result.after.metrics.fonts.minPx >= 14)
  assert.ok(result.fixes.some((fix) => fix.type === 'contrast' && /:1 → /.test(fix.detail)))
  // 诱导词需要人工处理，不能被“修掉”
  assert.ok(result.manual.some((issue) => /诱导/.test(issue.message)))
  const preview = previewHtml(result.patchedHtml + '<script>alert(1)</script>', 'https://example.com/', { keepScriptSrc: 'agelens.test' })
  assert.ok(!preview.includes('alert(1)'))
  assert.ok(preview.includes('agelens.test/api/plugin/care.js'))
  assert.ok(preview.includes('<base href="https://example.com/">'))
})

test('适老化插件脚本语法正确，可被任意页面引入', async () => {
  const { carePluginSource } = await import('../src/care-plugin.js')
  assert.doesNotThrow(() => new Function(carePluginSource))
  assert.match(carePluginSource, /关怀模式/)
  assert.match(carePluginSource, /attachShadow/)
})

test('多页巡检：汇总全站得分并找出跨页面的共性问题', async () => {
  const { auditSite, issueKind } = await import('../src/ai/site-audit.js')
  const fake = async (url) => ({ url, responseMs: 5, ...analyzeHtml(url.includes('good') ? goodPage : badPage, [], { url }) })
  const result = await auditSite([{ name: '首页', url: 'http://a.test/' }, { name: '缴费', url: 'http://a.test/pay' }, { name: '帮助', url: 'https://a.test/good' }], fake)
  assert.equal(result.checked, 3)
  assert.equal(result.worst.name, '首页')
  assert.ok(result.common.some((item) => /缩放/.test(item.kind) && item.pages.length === 2))
  assert.ok(result.total > 0 && result.total < 100)
  assert.equal(issueKind('实测：12 处字号小于 14px（最小 11px），例如 .tip 11px。'), issueKind('实测：3 处字号小于 14px（最小 12px），例如 .a 12px。'))
  const failed = await auditSite([{ name: 'x', url: 'http://bad/' }], async () => { throw new Error('无法访问') })
  assert.equal(failed.failed, 1)
})

test('评测清单：20 项检测逐条给出结果，机器无法判定的标为需人工确认', async () => {
  const { buildChecklist } = await import('../src/ai/checklist.js')
  const bad = buildChecklist(analyzeHtml(badPage, [], { url: 'http://example.com' }).metrics)
  assert.equal(bad.items.length, 20)
  assert.equal(bad.summary.pass + bad.summary.fail + bad.summary.manual, 20)
  assert.equal(bad.items.find((i) => i.name === '允许用户缩放').result, '不通过')
  assert.equal(bad.items.find((i) => i.name === '弹窗与浮层').result, '需人工确认')
  const good = buildChecklist(analyzeHtml(goodPage, [], { url: 'https://example.com' }).metrics)
  assert.ok(good.summary.pass >= 18, JSON.stringify(good.items.filter((i) => i.result !== '通过')))
  assert.ok(good.items.filter((i) => i.result === '通过').every((i) => !i.fix))
})
