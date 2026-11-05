import { createServer } from 'node:http'
import {getLesson,lessonSummaries} from '../src/simulation/module/registry.ts'
import {parseModuleContext,moduleTutorMessages} from './moduleTutor.ts'

const port = Number(process.env.SIMULATION_PORT || 8787)
const host = process.env.SIMULATION_HOST || '127.0.0.1'
const apiKey = process.env.TUTOR_API_KEY?.trim()
const model = process.env.TUTOR_MODEL?.trim()
const apiBase = process.env.TUTOR_API_BASE_URL?.trim().replace(/\/$/, '')
let configValid = false
try { const url = new URL(apiBase || ''); configValid = ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash } catch { /* Report only the public configuration state. */ }
const configured = !!(apiKey && model && configValid)
const prefix = '/api/simulations'
const recentRequests: number[] = []
const server = createServer(async (req, res) => {
  const send = (status: number, body: unknown) => {
    if (res.destroyed) return
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
    res.end(JSON.stringify(body))
  }
  const pathname = new URL(req.url || '/', 'http://localhost').pathname
  if (req.method === 'GET' && pathname === prefix) return send(200, {cases:lessonSummaries})
  const match = /^\/api\/simulations\/([^/]+)(?:\/(tutor(?:\/status)?))?$/.exec(pathname)
  if (!match) return send(404, {error:'接口不存在。'})
  let id
  try {id=decodeURIComponent(match[1]!)} catch {return send(404,{error:'案例不存在。'})}
  const lesson=getLesson(id)
  if (!lesson) return send(404,{error:'案例不存在。'})
  if (req.method==='GET'&&!match[2]) return send(200,lesson)
  if (req.method==='GET'&&match[2]==='tutor/status') return send(200,{status:configured?'configured':'unconfigured'})
  if (match[2]!=='tutor') return send(405,{error:'此接口不接受该请求。'})
  if (req.method !== 'POST') return send(405, { error: '请使用POST。' })
  if (!configured) return send(503, { status: 'unconfigured', error: '助手API尚未配置，固定实验可以继续完成。' })
  if (!req.headers['content-type']?.includes('application/json')) return send(415, { error: '请提交JSON。' })
  const now = Date.now()
  while (recentRequests.length && recentRequests[0]! < now - 60000) recentRequests.shift()
  if (recentRequests.length >= 20) return send(429, { error: '提问较频繁，请稍后重试。' })
  recentRequests.push(now)
  try {
    let size = 0
    const chunks: Buffer[] = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > 24000) { send(413, { error: '请求内容过长。' }); req.resume(); return }
      chunks.push(Buffer.from(chunk))
    }
    let body
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { return send(400, { error: 'JSON格式无效。' }) }
    const context = parseModuleContext(body?.context,lesson)
    if (typeof body?.question !== 'string' || !body.question.trim() || body.question.length > 1500 || !context) return send(400, { error: '问题或学习上下文无效。' })
    const response = await fetch(`${apiBase}/chat/completions`, {
      method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages: moduleTutorMessages(body.question.trim(), context, lesson), max_tokens: 700 }),
      signal: AbortSignal.timeout(25000),
    })
    if (!response.ok) return send(502, { error: '上游助手暂时不可用，请稍后重试。' })
    const result = await response.json() as { choices?: { message?: { content?: unknown } }[] }
    const answer = result.choices?.[0]?.message?.content
    if (typeof answer !== 'string' || !answer.trim()) return send(502, { error: '助手未返回有效文本。' })
    return send(200, { answer: answer.slice(0, 10000), kind: 'api_tutor' })
  } catch { return send(502, { error: '助手请求失败或超时，请稍后重试。' }) }
})
server.requestTimeout = 15000
server.on('error', (error: NodeJS.ErrnoException) => { console.error(`Simulation API could not start (${error.code || 'unknown'}).`); process.exitCode = 1 })
server.listen(port, host, () => console.log(`Simulation API: http://${host}:${port}${prefix} | tutor: ${configured ? 'configured' : 'unconfigured'}`))
