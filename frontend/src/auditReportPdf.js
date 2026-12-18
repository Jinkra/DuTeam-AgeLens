/**
 * 适老化评测报告（清单格式）：封面 → 20 项评测清单 → AI 评审结论 → 多页巡检 → 长者模拟走查 → 整改记录 → 评测说明。
 * 在离屏 DOM 中按 A4 尺寸排版，内容超出自动分页，再逐页截图生成 PDF。
 */
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c])
const dimLabels = { perceivable: '可感知性', operable: '可操作性', understandable: '可理解性', assistive: '辅助技术兼容', noInducement: '无诱导与广告', safety: '安全与隐私' }
const resultClass = { 通过: 'pass', 不通过: 'fail', 需人工确认: 'manual' }
const moodText = { ok: '顺利', confused: '困惑', stuck: '卡住', worried: '担心' }
const date = (value) => new Date(value || Date.now()).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })

const CSS = `
.rp{width:794px;height:1123px;box-sizing:border-box;padding:52px 56px 40px;background:#fff;position:relative;overflow:hidden;color:#1c1917;font-family:"PingFang SC","Microsoft YaHei",Arial,sans-serif}
.rp *{box-sizing:border-box}
.rp-head{display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;border-bottom:2px solid #0b7360;margin-bottom:18px}
.rp-head b{font-size:15px;color:#0b7360}.rp-head small{color:#78716c;font-size:11px}
.rp-body{height:930px;overflow:hidden}
.rp-foot{position:absolute;left:56px;right:56px;bottom:26px;display:flex;justify-content:space-between;color:#a8a29e;font-size:10px;border-top:1px solid #ece5da;padding-top:8px}
.rp h2{display:flex;align-items:baseline;gap:10px;margin:6px 0 12px;font-size:19px}.rp h2 small{color:#78716c;font-size:11.5px;font-weight:400}
.rp p{margin:0 0 8px;font-size:12.5px;line-height:1.75}
.cover-kicker{margin-top:60px;color:#b45309;font-size:12px;letter-spacing:3px;font-weight:700}
.cover-title{margin:10px 0 6px;font-size:36px;font-weight:800;letter-spacing:1px}
.cover-sub{color:#57534e;font-size:14px;margin-bottom:34px}
.cover-info{display:grid;grid-template-columns:90px 1fr;gap:8px 12px;padding:18px 20px;border-radius:14px;background:#faf7f2;font-size:13px;margin-bottom:26px}
.cover-info span{color:#78716c}.cover-info b{word-break:break-all;font-weight:600}
.cover-score{display:grid;grid-template-columns:170px 1fr;gap:26px;align-items:center;margin-bottom:24px}
.ring{display:grid;place-items:center;width:160px;height:160px;border-radius:50%;border:12px solid #0b7360;text-align:center}
.ring strong{display:block;font-size:50px;line-height:1}.ring small{color:#78716c;font-size:12px}
.tally{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px}
.tally div{padding:12px;border-radius:12px;text-align:center}.tally b{display:block;font-size:26px}.tally span{font-size:12px}
.tally .pass{background:#ecfdf5;color:#047857}.tally .fail{background:#fef2f2;color:#b91c1c}.tally .manual{background:#fff7ed;color:#b45309}
.dims div{display:grid;grid-template-columns:96px 1fr 30px;gap:8px;align-items:center;margin:5px 0;font-size:12px}
.dims i{height:8px;border-radius:9px;background:#ece5da;overflow:hidden}.dims i em{display:block;height:100%;background:#0b7360}
.dims b{text-align:right}
table.ck{width:100%;border-collapse:collapse;font-size:11.5px}
table.ck th{padding:7px 6px;background:#0b7360;color:#fff;font-weight:600;text-align:left}
table.ck td{padding:7px 6px;border-bottom:1px solid #ece5da;vertical-align:top;line-height:1.55}
table.ck th:first-child{white-space:nowrap}table.ck td.no{width:36px;color:#78716c}table.ck td.nm{width:110px;font-weight:700}
table.ck td.rs{width:64px}table.ck td.rs b{display:inline-block;padding:2px 6px;border-radius:6px;font-size:10.5px;white-space:nowrap}
.rs .pass{background:#ecfdf5;color:#047857}.rs .fail{background:#fef2f2;color:#b91c1c}.rs .manual{background:#fff7ed;color:#b45309}
table.ck small{display:block;color:#78716c;font-size:10.5px}
table.ck .fx{color:#0b7360}
.card{padding:12px 14px;margin-bottom:10px;border:1px solid #ece5da;border-radius:12px}
.card h3{margin:0 0 4px;font-size:13.5px}.card p{margin:0;font-size:12px}
.tag{display:inline-block;margin-right:6px;padding:1px 7px;border-radius:6px;font-size:10.5px;background:#ecf7f4;color:#0b7360}
.tag.high{background:#fef2f2;color:#b91c1c}.tag.medium{background:#fff7ed;color:#b45309}
.step{display:grid;grid-template-columns:24px 1fr;gap:8px;margin-bottom:8px;font-size:12px}
.step span{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#ecf7f4;color:#0b7360;font-weight:700;font-size:11px}
.step.stuck span{background:#fef2f2;color:#b91c1c}.step.confused span{background:#fff7ed;color:#b45309}.step.worried span{background:#f5f0ff;color:#6b21a8}
.step q{display:block;margin:2px 0;font-size:12.5px;color:#1c1917}
.bar{display:grid;grid-template-columns:120px 1fr 70px;gap:10px;align-items:center;margin:6px 0;font-size:12px}
.bar i{position:relative;height:10px;border-radius:9px;background:#ece5da;overflow:hidden}.bar i em{position:absolute;top:0;bottom:0;left:0;background:#d6a77a}.bar i em.now{background:#0b7360}
`

/** @param {object} data @param {{ previewOnly?: boolean }} options previewOnly 时只排版不生成 PDF（用于检查版式） */
export async function exportAuditReportPdf(data, { previewOnly = false } = {}) {
  const root = document.createElement('div')
  root.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;z-index:-1'
  root.innerHTML = `<style>${CSS}</style>`
  document.body.appendChild(root)
  const pages = []
  const projectName = data.project.name

  function newPage(title, detail = '') {
    const page = document.createElement('section')
    page.className = 'rp'
    page.innerHTML = `<header class="rp-head"><b>AgeLens 适老镜 · 网站适老化评测报告</b><small>${esc(projectName)}</small></header><div class="rp-body">${title ? `<h2>${esc(title)}<small>${esc(detail)}</small></h2>` : ''}</div><footer class="rp-foot"><span>${esc(data.project.targetUrl)}</span><span class="pn"></span></footer>`
    root.appendChild(page); pages.push(page)
    return page.querySelector('.rp-body')
  }
  /** 追加一块内容，超出当前页则另起一页（带续页标题） */
  function append(body, html, title, detail) {
    const holder = document.createElement('div'); holder.innerHTML = html
    const el = holder.firstElementChild
    body.appendChild(el)
    if (body.scrollHeight <= body.clientHeight) return body
    el.remove()
    const next = newPage(`${title}（续）`, detail)
    next.appendChild(el)
    return next
  }

  let section = 0
  const num = (title) => `${'一二三四五六'[section++]}、${title}`

  // ---- 封面 ----
  const audit = data.audit && !data.audit.error ? data.audit : null
  const score = audit?.score.total ?? data.review?.total ?? '—'
  const dims = audit?.score.dimensions || data.review?.dimensions || []
  const sum = audit?.checklist.summary
  const cover = newPage()
  cover.innerHTML = `
    <div class="cover-kicker">AGE-FRIENDLY ASSESSMENT REPORT</div>
    <div class="cover-title">网站适老化评测报告</div>
    <div class="cover-sub">依据工信部《互联网网站适老化通用设计规范》与 WCAG 2.1 的自动实测与 AI 评审结果</div>
    <div class="cover-info"><span>被测项目</span><b>${esc(projectName)}</b><span>网站类型</span><b>${esc(data.project.category || '—')}</b><span>被测地址</span><b>${esc(data.project.targetUrl || '未填写')}</b><span>评测时间</span><b>${date(data.generatedAt)}</b><span>评测工具</span><b>AgeLens 适老镜（页面实测引擎 + 适老化评审 Agent）</b></div>
    <div class="cover-score"><div class="ring"><div><strong>${score}</strong><small>实测综合得分 / 100</small></div></div>
      <div>${sum ? `<div class="tally"><div class="pass"><b>${sum.pass}</b><span>通过</span></div><div class="fail"><b>${sum.fail}</b><span>不通过</span></div><div class="manual"><b>${sum.manual}</b><span>需人工确认</span></div></div>` : `<p>${esc(data.audit?.error ? `页面实测失败：${data.audit.error}` : '未填写被测地址，以下仅包含 AI 评审结果。')}</p>`}
      <div class="dims">${dims.map((d) => `<div><span>${esc(d.label)}</span><i><em style="width:${d.score}%"></em></i><b>${d.score}</b></div>`).join('')}</div></div></div>
    ${data.review ? `<p><b>AI 评审结论：</b>${esc(data.review.summary)}（AI 评审总分 ${data.review.total}）</p>` : ''}`

  // ---- 评测清单 ----
  if (audit) {
    const title = num('适老化评测清单'); const detail = `共 ${sum.total} 项 · 通过 ${sum.pass} · 不通过 ${sum.fail} · 需人工确认 ${sum.manual}`
    let body = newPage(title, detail)
    const head = '<tr><th>序号</th><th>检测项</th><th>实测结果</th><th>结论</th><th>依据与整改建议</th></tr>'
    let table = null
    const freshTable = (target) => { const t = document.createElement('table'); t.className = 'ck'; t.innerHTML = `<thead>${head}</thead><tbody></tbody>`; target.appendChild(t); return t }
    table = freshTable(body)
    for (const item of audit.checklist.items) {
      const row = document.createElement('tr')
      row.innerHTML = `<td class="no">${item.no}</td><td class="nm">${esc(item.name)}<small>${esc(dimLabels[item.dimension])}</small></td><td>${esc(item.value)}</td><td class="rs"><b class="${resultClass[item.result]}">${esc(item.result)}</b></td><td>${esc(item.basis)}${item.fix ? `<small class="fx">建议：${esc(item.fix)}</small>` : ''}</td>`
      table.tBodies[0].appendChild(row)
      if (body.scrollHeight > body.clientHeight) { row.remove(); body = newPage(`${title}（续）`, detail); table = freshTable(body); table.tBodies[0].appendChild(row) }
    }
  }

  // ---- AI 评审结论 ----
  if (data.review?.findings?.length) {
    const title = num('AI 评审：优先整改项'); const detail = '评审 Agent 对照规范与实测证据给出，引用均经回溯核验'
    let body = newPage(title, detail)
    data.review.findings.slice(0, 10).forEach((item, i) => {
      body = append(body, `<div class="card"><h3><span class="tag ${esc(item.level)}">P${i + 1}</span>${esc(item.title)}</h3><p>${esc(item.evidence)}</p><p style="color:#0b7360">整改：${esc(item.action)}</p></div>`, title, detail)
    })
  }

  // ---- 多页巡检 ----
  const site = data.siteAudit
  if (site?.pages?.length) {
    const title = num('多页面巡检'); const detail = `${date(site.at)} · 全站得分 ${site.total} · 巡检 ${site.checked} 页`
    let body = newPage(title, detail)
    for (const page of site.pages) body = append(body, `<div class="bar"><span>${esc(page.name)}</span><i><em class="now" style="width:${page.ok ? page.total : 0}%"></em></i><b>${page.ok ? `${page.total} 分 · ${page.issues} 项` : '无法访问'}</b></div>`, title, detail)
    if (site.common?.length) {
      body = append(body, '<h2 style="font-size:15px;margin-top:16px">共性问题（出现在多个页面，建议在公共模板统一修复）</h2>', title, detail)
      for (const item of site.common) body = append(body, `<div class="card"><h3><span class="tag ${esc(item.level)}">${esc(dimLabels[item.dimension])}</span>出现在 ${item.pages.length} 个页面：${esc(item.pages.join('、'))}</h3><p>${esc(String(item.example).replace(/^实测：/, ''))}</p></div>`, title, detail)
    }
  }

  // ---- 长者模拟走查 ----
  const sim = data.elderSim
  if (sim?.steps?.length) {
    const title = num('长者模拟走查'); const detail = `${sim.persona?.name} · ${sim.persona?.age}岁 · 任务：${sim.task}`
    let body = newPage(title, detail)
    body = append(body, `<p>${esc(sim.persona?.trait)} 结果：任务完成度 ${sim.taskCompletion}%。“${esc(sim.summary)}”</p>`, title, detail)
    sim.steps.forEach((step, i) => {
      body = append(body, `<div class="step ${esc(step.mood)}"><span>${i + 1}</span><div><b>${esc(step.action)}</b>（${moodText[step.mood] || ''}）<q>“${esc(step.thought)}”</q>${step.issue ? `<small style="color:#b45309">卡点：${esc(step.issue)}${step.dimension ? ` · ${esc(dimLabels[step.dimension])}` : ''}</small>` : ''}</div></div>`, title, detail)
    })
    if (sim.topFixes?.length) body = append(body, `<div class="card"><h3>给开发者的整改建议</h3>${sim.topFixes.map((f) => `<p>· ${esc(f)}</p>`).join('')}</div>`, title, detail)
  }

  // ---- 整改记录 ----
  if (data.remediations?.length) {
    const title = num('一键整改与复测记录'); const detail = '同一实测引擎复测，分数变化可复现'
    let body = newPage(title, detail)
    for (const item of data.remediations) body = append(body, `<div class="bar"><span>${date(item.at)}</span><i><em style="width:${item.before}%"></em><em class="now" style="left:${item.before}%;width:${Math.max(0, item.after - item.before)}%"></em></i><b>${item.before} → ${item.after}</b></div><p style="margin:-2px 0 8px 130px;color:#78716c;font-size:11px">自动修复 ${item.fixes} 处 · 需人工 ${item.manual} 项</p>`, title, detail)
  }

  // ---- 说明 ----
  {
    const title = '评测说明'; const detail = ''
    let body = newPage(title, detail)
    const notes = [
      '实测方法：系统抓取被测页面 HTML 与外部样式表（最多 4 个），以纯静态分析方式计算字号、WCAG 相对亮度对比度、viewport 缩放设置、替代文本、表单标签、语义结构、诱导词与弹窗结构等指标。',
      '评分方法：每个维度满分 100，按问题严重程度扣分（高 25、中 12、低 5，最低 20 分），六维按 25/20/20/15/10/10 加权得到综合得分；AI 评审总分由服务端按同一权重重算。',
      '结论说明：“需人工确认”表示机器无法可靠判定（如弹窗是否为广告、轮播是否可暂停），需人工复核；静态分析无法覆盖脚本动态生成的内容。',
      '依据说明：《网站规范》指工信部《互联网网站适老化通用设计规范》，《App 规范》指《移动互联网应用（App）适老化通用设计规范》；规范未给出数值的实测项依据 WCAG 2.1 与 GB/T 37668-2019。',
      '本报告由 AgeLens 适老镜自动生成，可作为适老化改造的自查与整改参考，不替代官方认证测评。',
    ]
    for (const note of notes) body = append(body, `<p>· ${esc(note)}</p>`, title, detail)
  }

  pages.forEach((page, i) => { page.querySelector('.pn').textContent = `第 ${i + 1} / ${pages.length} 页` })
  if (previewOnly) { root.style.cssText = 'position:static;width:794px'; return root }
  try {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
    const width = pdf.internal.pageSize.getWidth(); const height = pdf.internal.pageSize.getHeight()
    for (let i = 0; i < pages.length; i++) {
      const canvas = await html2canvas(pages[i], { scale: 2, backgroundColor: '#ffffff', useCORS: true })
      if (i) pdf.addPage()
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, width, height)
    }
    const safe = String(projectName).replace(/[\\/:*?"<>|]/g, '_').slice(0, 40)
    pdf.save(`AgeLens-${safe}-适老化评测报告.pdf`)
  } finally {
    root.remove()
  }
}
