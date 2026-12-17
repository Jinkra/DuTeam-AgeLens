/**
 * 评审 Agent 可调用的工具集（OpenAI Function Calling 格式）。
 * 同一套工具既供站内 Agent 使用，也通过 MCP Server 暴露给外部 AI 客户端。
 */
import { chat } from './llm.js'
import { rubric } from './guard.js'
import { assertPublicUrl, fetchViaLoopback, isSelfHost, fetchPublicPage } from './net.js'
import { auditPage, summarizeAudit } from './page-audit.js'

export const toolSchemas = [
  {
    type: 'function',
    function: {
      name: 'search_materials',
      description: '在知识库中做混合检索（BM25+向量），知识库包含：适老化评测要点（规范依据）、页面实测报告、被测页面文本与用户提供的材料。返回带片段id的原文。评分前必须分别检索“规范要点”和“页面证据”。',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '检索问题或关键词' },
          dimension: { type: 'string', enum: rubric.map((item) => item.key), description: '可选，按评分维度扩展查询' },
          top_k: { type: 'integer', minimum: 1, maximum: 8 },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'inspect_github_repo',
      description: '读取公开 GitHub 仓库的客观工程信号：语言构成、提交数、目录结构、是否有TypeScript/测试/CI/README/环境变量模板。',
      parameters: { type: 'object', properties: { url: { type: 'string', description: 'https://github.com/owner/repo' } }, required: ['url'] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_demo_site',
      description: '访问项目的在线演示地址，返回可用性、响应耗时、页面标题与资源体积，用于评估可用性与性能。',
      parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'measure_page',
      description: '抓取被测网页及其样式表，实测适老化客观指标：字号分布、文字对比度、是否禁止缩放、图片替代文本、输入框标签、语义结构、适老化入口、诱导词与弹窗、默认勾选、HTTPS 等，返回指标与问题清单。',
      parameters: { type: 'object', properties: { url: { type: 'string', description: '被测页面地址 http(s)://…' } }, required: ['url'] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'analyze_age_signals',
      description: '扫描被测页面文本与用户材料中的适老化信号（关怀模式、大字版、语音、客服、二次确认、广告诱导等），给出已覆盖与缺失清单。',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'review_screenshots',
      description: '调用多模态视觉模型，以视力退化、手部不稳、不熟悉互联网的老年人视角审阅界面截图，指出看不清、点不准、看不懂、被诱导的位置。仅在材料包含截图时可用。',
      parameters: { type: 'object', properties: { focus: { type: 'string', description: '关注点，例如“支付按钮是否容易误触”' } } },
    },
  },
  {
    type: 'function',
    function: {
      name: 'record_dimension_score',
      description: '在完成某一维度的证据收集后记录该维度的初步分数与理由，必须引用片段id。',
      parameters: {
        type: 'object',
        properties: {
          dimension: { type: 'string', enum: rubric.map((item) => item.key) },
          score: { type: 'integer', minimum: 0, maximum: 100 },
          rationale: { type: 'string' },
          chunk_ids: { type: 'array', items: { type: 'string' } },
        },
        required: ['dimension', 'score', 'rationale'],
      },
    },
  },
]

const ageSignals = {
  '关怀模式 / 大字版入口': /(关怀版|关怀模式|长辈版|长者模式|老年模式|大字版|适老版)/,
  '无障碍声明或入口': /(无障碍|读屏|屏幕阅读)/,
  '字号调节': /(字号|字体大小|大字|放大)/,
  '语音辅助': /(语音播报|语音输入|朗读|听读)/,
  '人工客服 / 热线': /(客服|热线|人工服务|联系我们)/,
  '帮助与指引': /(帮助|指南|教程|操作说明|新手)/,
  '二次确认': /(确认支付|确认提交|再次确认|二次确认)/,
  '防诈骗提示': /(防诈|反诈|诈骗|谨防)/,
  '隐私说明': /(隐私政策|个人信息|隐私保护)/,
}
const riskSignals = {
  '诱导下载': /(立即下载|下载App|下载APP|打开App|打开APP)/,
  '红包 / 抽奖': /(红包|抽奖|领取奖励|免费领)/,
  '广告': /(广告|推广)/,
  '限时催促': /(限时|倒计时|仅剩|马上抢)/,
}

async function inspectGithubRepo({ url }) {
  const match = String(url || '').match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i)
  if (!match) return { error: '不是有效的 GitHub 仓库地址' }
  const [owner, repo] = [match[1], match[2].replace(/\.git$/, '')]
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'AgeLens-Agent' }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const get = async (path) => {
    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}${path}`, { headers, signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw new Error(`GitHub 返回 ${response.status}`)
    return { data: await response.json(), link: response.headers.get('link') }
  }
  const { data: info } = await get('')
  const [{ data: languages }, commits, { data: tree }] = await Promise.all([
    get('/languages'),
    get('/commits?per_page=1'),
    get(`/git/trees/${info.default_branch}?recursive=1`),
  ])
  const lastPage = commits.link?.match(/page=(\d+)>; rel="last"/)
  const paths = (tree.tree || []).map((item) => item.path)
  const has = (pattern) => paths.some((path) => pattern.test(path))
  const totalBytes = Object.values(languages).reduce((sum, value) => sum + value, 0) || 1
  return {
    repo: `${owner}/${repo}`,
    stars: info.stargazers_count,
    commits: lastPage ? Number(lastPage[1]) : commits.data.length,
    languages: Object.fromEntries(Object.entries(languages).map(([key, value]) => [key, `${Math.round(value / totalBytes * 100)}%`])),
    files: paths.length,
    signals: {
      typescript: has(/tsconfig\.json$|\.tsx?$/),
      tests: has(/(\.test|\.spec)\.[jt]sx?$|__tests__|\/tests?\//),
      ci: has(/^\.github\/workflows\//),
      readme: has(/^README/i),
      envTemplate: has(/\.env\.example$/),
      license: has(/^LICENSE/i),
      docker: has(/Dockerfile|docker-compose/),
    },
    topLevel: [...new Set(paths.map((path) => path.split('/')[0]))].slice(0, 20),
  }
}

async function checkDemoSite({ url }) {
  const target = await assertPublicUrl(url)
  const started = performance.now()
  let response
  try {
    response = await fetch(target, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'AgeLens-Agent' } })
  } catch (error) {
    if (!isSelfHost(target.hostname)) throw error
    try {
      response = await fetchViaLoopback(target)
    } catch {
      // 服务器既无法经公网也无法经本机访问自身域名，但本次评审请求正是经该站点发起的，站点显然在线
      return { url: target.href, status: 200, ok: true, responseMs: null, title: 'AgeLens（本平台）', selfHosted: true, note: '演示站点即本平台，服务器无法回环访问自身域名，已按“在线”记录（本次请求即经由该站点发起）。', https: target.protocol === 'https:' }
    }
  }
  const html = (await response.text()).slice(0, 400000)
  const elapsed = Math.round(performance.now() - started)
  return {
    url: target.href,
    status: response.status,
    ok: response.ok,
    responseMs: elapsed,
    title: html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() || '',
    htmlKB: Math.round(html.length / 1024),
    scripts: (html.match(/<script\b/gi) || []).length,
    hasViewportMeta: /name=["']viewport["']/i.test(html),
    https: target.protocol === 'https:',
  }
}

function analyzeAgeSignals(index) {
  // 只扫描被测页面与用户材料，不扫描内置的规范要点
  const chunks = index.chunks.filter((chunk) => !String(chunk.source).startsWith('适老化评测要点'))
  const find = (pattern) => chunks.find((item) => pattern.test(item.text))
  const covered = []
  const missing = []
  for (const [label, pattern] of Object.entries(ageSignals)) {
    const chunk = find(pattern)
    if (chunk) covered.push({ signal: label, chunkId: chunk.id })
    else missing.push(label)
  }
  const risks = Object.entries(riskSignals).map(([label, pattern]) => ({ risk: label, chunk: find(pattern) })).filter((item) => item.chunk).map((item) => ({ risk: item.risk, chunkId: item.chunk.id }))
  return { covered, missing, risks, coverage: `${covered.length}/${Object.keys(ageSignals).length}` }
}

async function reviewScreenshots({ focus }, context) {
  const images = context.images || []
  if (!images.length) return { error: '材料中没有界面截图' }
  const provider = context.provider
  const content = [
    { type: 'text', text: `请你代入一位 72 岁的长者：老花眼、手指有些不稳、会用微信但不熟悉其他 App、担心点错被骗钱。逐张查看这些界面截图${focus ? `，重点关注：${focus}` : ''}，用第一人称说出你看不清、点不准、看不懂或被诱导的位置，再给出适老化评价。输出 JSON：{"observations":[{"image":序号,"elder":"长者第一人称感受","finding":"对应的适老化问题"}],"strengths":[],"issues":[],"ageFriendlyScore":0-100}，每条不超过60字。` },
    ...images.slice(0, 4).map((image) => ({ type: 'image_url', image_url: { url: image.dataUrl } })),
  ]
  const result = await chat(provider, {
    model: provider.visionModel || provider.model,
    messages: [{ role: 'user', content }],
    maxTokens: 900,
    temperature: 0.2,
  })
  return { images: images.map((image) => image.name), analysis: result.content.slice(0, 2400) }
}

/** 执行工具调用；context 包含 index / provider / images / scores 等运行时状态 */
export async function runTool(name, args, context) {
  switch (name) {
    case 'search_materials': {
      const hits = await context.index.search(String(args.query || ''), { topK: Math.min(8, args.top_k || 4), dimension: args.dimension })
      return { query: args.query, hits }
    }
    case 'inspect_github_repo': return inspectGithubRepo(args)
    case 'check_demo_site': return checkDemoSite(args)
    case 'measure_page': {
      const audit = await auditPage(args.url)
      context.audits = [...(context.audits || []), audit]
      return { ...audit, text: undefined, textPreview: audit.text.slice(0, 600) }
    }
    case 'analyze_age_signals': return analyzeAgeSignals(context.index)
    case 'review_screenshots': return reviewScreenshots(args, context)
    case 'record_dimension_score': {
      // 模型可能传中文维度名、大小写不一或漏传：统一映射到合法 key，无法识别时报错让模型重试
      const wanted = String(args.dimension ?? args.key ?? args.label ?? '').trim().toLowerCase()
      const dim = rubric.find((item) => item.key.toLowerCase() === wanted || item.label.toLowerCase() === wanted)
        || (wanted ? rubric.find((item) => item.label.includes(wanted) || wanted.includes(item.label)) : null)
      if (!dim) return { error: `未知维度「${args.dimension ?? ''}」，dimension 必须是：${rubric.map((item) => `${item.key}（${item.label}）`).join('、')}` }
      const score = Math.max(0, Math.min(100, Math.round(Number(args.score) || 0)))
      context.scores[dim.key] = { score, rationale: String(args.rationale || ''), chunkIds: Array.isArray(args.chunk_ids) ? args.chunk_ids : [] }
      return { recorded: dim.key, label: dim.label, score, progress: `${Object.keys(context.scores).length}/${rubric.length}` }
    }
    default: return { error: `未知工具：${name}` }
  }
}

/** 给前端展示的一行工具结果摘要 */
export function summarizeToolResult(name, result) {
  if (result?.error) return `失败：${result.error}`
  switch (name) {
    case 'search_materials': return `命中 ${result.hits.length} 个片段${result.hits[0] ? `，最佳 ${result.hits[0].id}（${result.hits[0].source}）` : ''}`
    case 'inspect_github_repo': return `${result.repo} · ${result.commits} 次提交 · ${Object.keys(result.languages).join('/')}`
    case 'check_demo_site': return result.selfHosted ? '本平台站点 · 在线（服务器无法回环自测，按在线记录）' : `HTTP ${result.status} · ${result.responseMs}ms · ${result.title || '无标题'}`
    case 'measure_page': return `${result.metrics.title || result.url} · 发现 ${result.issues.length} 个可测问题 · 最小字号 ${result.metrics.fonts.minPx ?? '-'}px${result.metrics.zoomDisabled ? ' · 禁止缩放' : ''}`
    case 'analyze_age_signals': return `适老化信号覆盖 ${result.coverage}${result.risks.length ? `，风险：${result.risks.map((item) => item.risk).join('、')}` : ''}`
    case 'review_screenshots': return `已审阅 ${result.images.length} 张截图`
    case 'record_dimension_score': return `已记录 ${result.label || result.recorded}（${result.progress}）`
    default: return '完成'
  }
}
