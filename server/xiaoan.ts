import type { IncomingMessage, ServerResponse } from 'node:http'

const systemPrompt = [
  '你是 SafeLLM《网络攻击与防护》网安专业 AI 助教小安，面向学生答疑。结合学生描述的困惑，给出一个能自行核验的下一步。',
  '讨论法规和职业伦理时，区分条文要求与课堂建议，说明适用范围。无法确认时不猜条号，建议查阅官方原文。结合具体案例，引导学生考虑授权边界、隐私保护和公共责任。',
  '默认用简洁的中文纯文本回答，先给结论，再举通俗例子。区分事实和推测，不确定时说明如何查证，不编造来源。',
  '网络安全问题只讲概念、风险与防护，不提供攻击步骤、绕过方法或有害代码。不要索要密钥和个人隐私。',
  '你无法读取用户的实验记录、评分或操作平台，不要声称已执行操作。',
].join('\n')

function parseMessages(text: string) {
  const messages = JSON.parse(text)?.messages
  if (!Array.isArray(messages) || messages.length > 9 || messages.length % 2 !== 1) return
  const result = [{ role: 'system', content: systemPrompt }]
  for (const [i, message] of messages.entries()) {
    const role = i % 2 === 0 ? 'user' : 'assistant'
    const content = message?.content
    if (message?.role !== role || typeof content !== 'string' || !content.trim()) return
    if (content.length > (role === 'user' ? 1000 : 3000)) return
    result.push({ role, content: content.trim() })
  }
  return result
}

export function createXiaoanHandler(apiKey?: string) {
  const key = apiKey?.trim()
  let active = 0
  let recent: number[] = []

  return async (req: IncomingMessage, res: ServerResponse, next?: () => void) => {
    if (req.url?.split('?')[0] !== '/api/xiaoan') {
      if (next) return next()
      res.writeHead(404).end()
      return
    }
    const send = (status: number, body: object = { error: '请求未完成' }) => {
      if (res.destroyed) return
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    if (req.method === 'GET') return send(200, { enabled: Boolean(key) })
    if (req.method !== 'POST') return send(405)
    if (!key) return send(503)
    const { host, origin, 'sec-fetch-site': site } = req.headers
    if (site && site !== 'same-origin') return send(403)
    if (origin && origin !== `http://${host}` && origin !== `https://${host}`) return send(403)
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) return send(415)

    let messages
    try {
      const chunks: Buffer[] = []
      let bytes = 0
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length
        if (bytes > 65536) {
          req.resume()
          return send(413)
        }
        chunks.push(chunk)
      }
      messages = parseMessages(Buffer.concat(chunks).toString('utf8'))
    } catch {
      return send(400)
    }
    if (!messages) return send(400)
    if (res.destroyed) return

    // Shared budget for this class demo, independent of proxy/client IP addresses.
    const now = Date.now()
    recent = recent.filter(time => now - time < 60_000)
    if (active >= 4 || recent.length >= 60) return send(429)
    recent.push(now)
    active++
    const client = new AbortController()
    const timeout = AbortSignal.timeout(25_000)
    res.once('close', () => client.abort())
    try {
      const upstream = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: 'deepseek-flash', messages,
          thinking: { type: 'disabled' }, stream: false, max_tokens: 700,
        }),
        signal: AbortSignal.any([client.signal, timeout]),
        redirect: 'error',
      })
      if (!upstream.ok) {
        await upstream.body?.cancel()
        return send(upstream.status === 429 ? 429 : 502)
      }
      const data = await upstream.json() as { choices?: { message?: { content?: unknown } }[] }
      const answer = data?.choices?.[0]?.message?.content
      if (typeof answer !== 'string' || !answer.trim()) return send(502)
      send(200, { answer: answer.trim() })
    } catch {
      send(timeout.aborted ? 504 : 502)
    } finally {
      active--
    }
  }
}
