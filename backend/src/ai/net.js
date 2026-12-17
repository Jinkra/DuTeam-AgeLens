import dns from 'node:dns/promises'
import net from 'node:net'
import http from 'node:http'
import https from 'node:https'

function isPrivateAddress(address) {
  if (net.isIPv4(address)) {
    const [a, b] = address.split('.').map(Number)
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)
  }
  return address === '::1' || /^f[cd]/i.test(address) || /^fe80/i.test(address)
}

/** 防 SSRF：仅允许公网 http(s) 地址 */
export async function assertPublicUrl(raw) {
  const url = new URL(raw)
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('仅支持 http/https 地址')
  const records = await dns.lookup(url.hostname, { all: true })
  if (records.some((record) => isPrivateAddress(record.address))) throw new Error('出于安全考虑，不访问内网地址')
  return url
}

// 本平台自身的域名（来自 WEB_ORIGINS）。很多服务器无法通过公网 IP 访问自己（NAT 回环），
// 对这些域名访问失败时改为直连本机（SELF_SITE_IP，默认 127.0.0.1），保留原域名做 SNI 与 Host。
export const isSelfHost = (hostname) => (process.env.WEB_ORIGINS || process.env.WEB_ORIGIN || '').split(',').some((item) => { try { return new URL(item.trim()).hostname === hostname } catch { return false } })

export function fetchViaLoopback(target) {
  const client = target.protocol === 'https:' ? https : http
  const ip = process.env.SELF_SITE_IP || '127.0.0.1'
  return new Promise((resolve, reject) => {
    const req = client.get(target, {
      headers: { 'User-Agent': 'AgeLens-Agent' },
      servername: target.hostname,
      timeout: 15000,
      lookup: (_host, options, callback) => (options?.all ? callback(null, [{ address: ip, family: 4 }]) : callback(null, ip, 4)),
    }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => { if (body.length < 400000) body += chunk })
      res.on('end', () => resolve({ status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 400, text: async () => body }))
    })
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', reject)
  })
}


/** 抓取公网页面（含 SSRF 防护与本站回环兜底），返回状态、耗时与 HTML 文本 */
export async function fetchPublicPage(url, { maxBytes = 400000 } = {}) {
  const target = await assertPublicUrl(url)
  const started = performance.now()
  let response
  let selfHosted = false
  try {
    response = await fetch(target, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'AgeLens-Agent', 'Accept-Language': 'zh-CN,zh;q=0.9' } })
  } catch (error) {
    if (!isSelfHost(target.hostname)) throw error
    response = await fetchViaLoopback(target)
    selfHosted = true
  }
  const html = String(await response.text()).slice(0, maxBytes)
  return { target, status: response.status, ok: response.ok, html, responseMs: Math.round(performance.now() - started), selfHosted, finalUrl: response.url || target.href }
}
