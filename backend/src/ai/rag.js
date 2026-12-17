/**
 * 轻量 RAG 检索引擎（无外部向量库依赖，适合单实例部署）。
 *
 * 流程：结构感知切块 → 双路索引（BM25 稀疏检索 + 向量稠密检索）→ RRF 融合 → 维度查询扩展。
 * - 稠密向量优先调用模型服务 /embeddings；不可用时降级为本地哈希 n-gram 向量，保证离线可用。
 * - 每个片段带稳定 id（C1、C2…）、来源文件与标题路径，供评审结论引用与事后校验。
 */
import { embed } from './llm.js'

const CHUNK_SIZE = 600
const CHUNK_OVERLAP = 100
const HASH_DIM = 1024

/** 评分维度 → 检索查询扩展词，让每个维度都能召回针对性证据 */
export const dimensionQueries = {
  perceivable: '字号 文字大小 放大 缩放 对比度 颜色 图片 替代文本 alt 字幕 看清',
  operable: '点击区域 按钮尺寸 误触 时间限制 验证码 轮播 暂停 手势 键盘 导航 操作路径',
  understandable: '文案 术语 通俗 语言 lang 表单 标签 错误提示 一致 看懂',
  assistive: '读屏 语义化 aria role 关怀模式 长辈版 大字版 适老版 语音播报 语音输入',
  noInducement: '广告 弹窗 浮窗 诱导 红包 领取 立即下载 跳转 关闭按钮 自动播放',
  safety: '支付 转账 二次确认 默认勾选 授权 隐私 HTTPS 防诈骗 客服',
}

/** 中文按字二元组、英文按单词切词，兼顾中英混排的技术文档 */
export function tokenize(text) {
  const lower = String(text || '').toLowerCase()
  const tokens = []
  for (const word of lower.match(/[a-z][a-z0-9_.+-]*|\d+/g) || []) tokens.push(word)
  for (const run of lower.match(/[一-龥]+/g) || []) {
    if (run.length === 1) tokens.push(run)
    for (let i = 0; i < run.length - 1; i += 1) tokens.push(run.slice(i, i + 2))
  }
  return tokens
}

/** 按 Markdown 标题与段落切块，块间保留重叠，避免证据被截断在边界上 */
export function chunkDocument(name, text) {
  const chunks = []
  let heading = ''
  let buffer = ''
  const flush = () => {
    const body = buffer.trim()
    if (body) chunks.push({ source: name, heading, text: body })
    buffer = buffer.length > CHUNK_OVERLAP ? buffer.slice(-CHUNK_OVERLAP) : ''
  }
  for (const line of String(text || '').split(/\r?\n/)) {
    const match = line.match(/^#{1,4}\s+(.+)/)
    if (match) {
      flush()
      buffer = ''
      heading = match[1].trim().slice(0, 60)
    }
    buffer += `${line}\n`
    if (buffer.length >= CHUNK_SIZE) flush()
  }
  flush()
  return chunks
}

function hashVector(tokens) {
  const vector = new Float32Array(HASH_DIM)
  for (const token of tokens) {
    let hash = 2166136261
    for (let i = 0; i < token.length; i += 1) hash = Math.imul(hash ^ token.charCodeAt(i), 16777619)
    vector[Math.abs(hash) % HASH_DIM] += 1
  }
  return normalize(vector)
}

function normalize(vector) {
  let norm = 0
  for (const value of vector) norm += value * value
  norm = Math.sqrt(norm) || 1
  return Array.from(vector, (value) => value / norm)
}

function cosine(a, b) {
  let sum = 0
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) sum += a[i] * b[i]
  return sum
}

export class KnowledgeIndex {
  constructor(chunks) {
    this.chunks = chunks.map((chunk, index) => ({ ...chunk, id: `C${index + 1}`, tokens: tokenize(`${chunk.heading} ${chunk.text}`) }))
    this.vectorMode = 'local-hash'
    const docFreq = new Map()
    for (const chunk of this.chunks) for (const token of new Set(chunk.tokens)) docFreq.set(token, (docFreq.get(token) || 0) + 1)
    this.docFreq = docFreq
    this.avgLength = this.chunks.reduce((sum, chunk) => sum + chunk.tokens.length, 0) / (this.chunks.length || 1)
  }

  /** 构建稠密向量；优先远程 embedding，失败则本地哈希向量 */
  async buildVectors(provider) {
    const remote = this.chunks.length ? await embed(provider, this.chunks.map((chunk) => chunk.text.slice(0, 1500))) : null
    if (remote?.length === this.chunks.length) {
      this.vectorMode = 'remote-embedding'
      this.chunks.forEach((chunk, i) => { chunk.vector = normalize(remote[i]) })
    } else {
      this.chunks.forEach((chunk) => { chunk.vector = hashVector(chunk.tokens) })
    }
    this.provider = provider
    return this
  }

  bm25(queryTokens) {
    const k1 = 1.5
    const b = 0.75
    const total = this.chunks.length
    return this.chunks.map((chunk) => {
      const tf = new Map()
      for (const token of chunk.tokens) tf.set(token, (tf.get(token) || 0) + 1)
      let score = 0
      for (const token of new Set(queryTokens)) {
        const freq = tf.get(token)
        if (!freq) continue
        const df = this.docFreq.get(token) || 0
        const idf = Math.log(1 + (total - df + 0.5) / (df + 0.5))
        score += idf * (freq * (k1 + 1)) / (freq + k1 * (1 - b + b * chunk.tokens.length / this.avgLength))
      }
      return score
    })
  }

  async queryVector(query) {
    if (this.vectorMode === 'remote-embedding') {
      const [vector] = (await embed(this.provider, [query])) || []
      if (vector) return normalize(vector)
    }
    return hashVector(tokenize(query))
  }

  /** 混合检索：BM25 与向量两路各自排序，按 RRF(k=60) 融合 */
  async search(query, { topK = 5, dimension } = {}) {
    if (!this.chunks.length) return []
    const fullQuery = dimension && dimensionQueries[dimension] ? `${query} ${dimensionQueries[dimension]}` : query
    const sparse = this.bm25(tokenize(fullQuery))
    const queryVector = await this.queryVector(fullQuery)
    const dense = this.chunks.map((chunk) => cosine(chunk.vector, queryVector))
    const rank = (scores) => {
      const order = scores.map((score, index) => [score, index]).sort((a, b) => b[0] - a[0])
      const ranks = new Map()
      order.forEach(([score, index], position) => { if (score > 0) ranks.set(index, position + 1) })
      return ranks
    }
    const sparseRank = rank(sparse)
    const denseRank = rank(dense)
    return this.chunks
      .map((chunk, index) => ({
        chunk,
        score: (sparseRank.has(index) ? 1 / (60 + sparseRank.get(index)) : 0) + (denseRank.has(index) ? 1 / (60 + denseRank.get(index)) : 0),
        bm25: sparse[index],
        cosine: dense[index],
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map(({ chunk, score, bm25, cosine: similarity }) => ({
        id: chunk.id,
        source: chunk.source,
        heading: chunk.heading,
        text: chunk.text.slice(0, 700),
        score: Number(score.toFixed(4)),
        bm25: Number(bm25.toFixed(3)),
        cosine: Number(similarity.toFixed(3)),
      }))
  }

  get(id) {
    return this.chunks.find((chunk) => chunk.id === id)
  }

  stats() {
    const sources = [...new Set(this.chunks.map((chunk) => chunk.source))]
    return { chunks: this.chunks.length, sources, vectorMode: this.vectorMode }
  }
}

/** 从项目材料构建索引 */
export async function buildIndex(documents, provider) {
  const chunks = documents.flatMap((doc) => chunkDocument(doc.name, doc.content))
  return new KnowledgeIndex(chunks).buildVectors(provider)
}
