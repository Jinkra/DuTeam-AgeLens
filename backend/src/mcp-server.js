#!/usr/bin/env node
/**
 * AgeLens MCP Server（stdio 传输，JSON-RPC 2.0，协议版本 2025-06-18）。
 *
 * 把 AgeLens 的评审能力以 Model Context Protocol 暴露给 Claude Desktop、Cursor、
 * Claude Code 等任意 MCP 客户端：开发者在 IDE 中即可让 AI 按适老化标准评审正在开发的页面。
 *
 * 用法：node backend/src/mcp-server.js
 * 客户端配置示例见 README「MCP 集成」一节。
 */
import 'dotenv/config'
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import readline from 'node:readline'
import { getAiProvider } from './ai-config.js'
import { runReviewAgent } from './ai/agent.js'
import { buildIndex } from './ai/rag.js'
import { runTool } from './ai/tools.js'
import { summarizeAudit } from './ai/page-audit.js'
import { recordIntegration } from './store.js'
import { formatReview } from './mcp-remote.js'

// 记录接入状态供 Web 端“接口协议”页面展示；失败不影响 MCP 本身
const track = (patch) => recordIntegration('mcp', patch).catch(() => {})

const PROTOCOL_VERSION = '2025-06-18'
const TEXT_EXT = /\.(md|markdown|txt|json|js|jsx|ts|tsx|vue|svelte|css|html|py|java|go|rs|ya?ml|toml|env\.example)$/i
const SKIP_DIR = /^(node_modules|\.git|dist|build|\.next|\.nuxt|coverage|data)$/
const MAX_FILES = 120
const MAX_TOTAL = 400000

const log = (...args) => console.error('[agelens-mcp]', ...args)

/** 读取本地项目目录为文档列表：README/文档优先，其次源码 */
async function loadProjectDir(root) {
  const resolved = path.resolve(root)
  const files = []
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (files.length >= MAX_FILES * 3) return
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { if (!SKIP_DIR.test(entry.name) && !entry.name.startsWith('.')) await walk(full) }
      else if (TEXT_EXT.test(entry.name) && !/\.env$/.test(entry.name) && !/lock/.test(entry.name)) files.push(full)
    }
  }
  await walk(resolved)
  const priority = (file) => (/readme/i.test(file) ? 0 : /\.(md|txt)$/i.test(file) ? 1 : 2)
  files.sort((a, b) => priority(a) - priority(b))
  const documents = []
  let total = 0
  for (const file of files.slice(0, MAX_FILES)) {
    const info = await stat(file)
    if (info.size > 200000) continue
    const content = await readFile(file, 'utf8')
    total += content.length
    if (total > MAX_TOTAL) break
    documents.push({ name: path.relative(resolved, file).split(path.sep).join('/'), content })
  }
  return { name: path.basename(resolved), documents }
}

async function projectFromArgs(args) {
  if (args.path) {
    const { name, documents } = await loadProjectDir(args.path)
    return { name: args.name || name, category: args.category || 'AI Web应用', description: args.description || '', materialFiles: documents }
  }
  if (args.text) return { name: args.name || '未命名项目', category: args.category || 'AI Web应用', description: args.description || '', material: args.text }
  throw new Error('请提供 path（本地项目目录）或 text（项目材料文本）')
}

const tools = [
  {
    name: 'review_project',
    description: '按“可感知/可操作/可理解/辅助技术兼容/无诱导与广告/安全与隐私”六维适老化标准评审一个网站或页面，返回带规范依据与引用核验结果的评审报告。',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '本地项目目录的绝对路径' },
        text: { type: 'string', description: '或直接提供项目材料文本' },
        name: { type: 'string' },
        description: { type: 'string' },
      },
    },
  },
  {
    name: 'search_project',
    description: '在规范要点、页面实测与说明材料中做 BM25+向量混合检索，返回最相关的原文片段。',
    inputSchema: { type: 'object', properties: { path: { type: 'string' }, text: { type: 'string' }, query: { type: 'string' } }, required: ['query'] },
  },
  {
    name: 'measure_page',
    description: '实测一个网页的适老化客观指标（字号、对比度、禁止缩放、替代文本、输入框标签、语义结构、关怀版入口、诱导与弹窗、默认勾选、HTTPS），不消耗模型用量。',
    inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
  },
  {
    name: 'check_demo_site',
    description: '检测页面的可用性与响应耗时（内置 SSRF 防护）。',
    inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
  },
]


async function callTool(name, args) {
  // 检索类工具在模型未配置时也可用（降级为本地向量）
  const provider = await getAiProvider(process.env.MCP_PROVIDER || 'deepseek').catch(() => ({ configured: false }))
  switch (name) {
    case 'review_project': {
      if (!provider.configured) throw new Error('AgeLens 尚未配置模型，请先在管理后台配置 API。')
      const review = await runReviewAgent(await projectFromArgs(args), provider, (event) => event.type === 'tool_call' && log('tool', event.name))
      return [{ type: 'text', text: formatReview(review) }]
    }
    case 'search_project': {
      const project = await projectFromArgs(args)
      const docs = project.materialFiles || [{ name: '项目材料', content: project.material }]
      const index = await buildIndex(docs, provider)
      const hits = await index.search(args.query, { topK: 6 })
      return [{ type: 'text', text: hits.map((hit) => `[${hit.id}] ${hit.source}${hit.heading ? ` · ${hit.heading}` : ''}（score ${hit.score}）\n${hit.text}`).join('\n\n---\n\n') || '没有命中' }]
    }
    case 'measure_page': {
      const audit = await runTool('measure_page', args, {})
      return [{ type: 'text', text: `${summarizeAudit(audit)}\n\n原始指标：\n${JSON.stringify(audit.metrics, null, 2)}` }]
    }
    case 'check_demo_site':
      return [{ type: 'text', text: JSON.stringify(await runTool(name, args, {}), null, 2) }]
    default:
      throw Object.assign(new Error(`未知工具：${name}`), { code: -32602 })
  }
}

async function handle(message) {
  const { id, method, params = {} } = message
  switch (method) {
    case 'initialize':
      track((current) => ({ ...current, connectedAt: new Date().toISOString(), lastSeen: new Date().toISOString(), client: params.clientInfo ? `${params.clientInfo.name || ''} ${params.clientInfo.version || ''}`.trim() : '未知客户端', sessions: (current.sessions || 0) + 1 }))
      return { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'agelens', title: 'AgeLens 适老化评审', version: '1.0.0' } }
    case 'ping':
      return {}
    case 'tools/list':
      return { tools }
    case 'tools/call':
      track((current) => ({ ...current, lastSeen: new Date().toISOString(), lastTool: params.name, calls: (current.calls || 0) + 1 }))
      try {
        return { content: await callTool(params.name, params.arguments || {}) }
      } catch (error) {
        if (error.code) throw error
        return { content: [{ type: 'text', text: `执行失败：${error.message}` }], isError: true }
      }
    default:
      if (id === undefined) return undefined // 通知类消息无需响应
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 })
  }
}

const send = (payload) => process.stdout.write(`${JSON.stringify(payload)}\n`)

readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  if (!line.trim()) return
  let message
  try { message = JSON.parse(line) } catch { return send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) }
  try {
    const result = await handle(message)
    if (message.id !== undefined && result !== undefined) send({ jsonrpc: '2.0', id: message.id, result })
  } catch (error) {
    if (message.id !== undefined) send({ jsonrpc: '2.0', id: message.id, error: { code: error.code || -32603, message: error.message } })
  }
})
log('AgeLens MCP server ready (stdio)')
