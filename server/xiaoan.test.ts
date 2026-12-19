import { once } from 'node:events'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createXiaoanHandler } from './xiaoan'

const localFetch = globalThis.fetch
const question = { role: 'user', content: '什么是模型幻觉？' }
const reply = { role: 'assistant', content: '模型生成了看似真实却不准确的信息。' }
const payload = JSON.stringify({ messages: [question] })
const upstream = vi.fn<typeof fetch>()

async function serve(key = 'test-only') {
  vi.stubGlobal('fetch', upstream)
  const server = createServer(createXiaoanHandler(key))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const url = `${base}/api/xiaoan`
  return {
    url,
    status: () => localFetch(url),
    post: (body = payload, origin = base, signal?: AbortSignal) => localFetch(url, {
      method: 'POST', body, signal, headers: { 'Content-Type': 'application/json', origin },
    }),
    close: () => { server.close() },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  upstream.mockReset()
})

describe('小安同源问答接口', () => {
  it('未配置凭据时只提供关闭状态，不请求模型', async ({ onTestFinished }) => {
    const api = await serve('  ')
    onTestFinished(api.close)
    expect(await (await api.status()).json()).toEqual({ enabled: false })
    expect((await api.post()).status).toBe(503)
    expect(upstream).not.toHaveBeenCalled()
  })

  it('保留追问上下文，不转发前端的模型参数、额外消息字段或返回内部推理', async ({ onTestFinished }) => {
    const api = await serve()
    onTestFinished(api.close)
    expect(await (await api.status()).json()).toEqual({ enabled: true })
    const followup = { role: 'user', content: '如何核实？' }
    upstream.mockResolvedValue(Response.json({
      choices: [{ message: { role: 'assistant', content: '核对可信原文。', reasoning_content: 'internal' } }],
    }))
    const response = await api.post(JSON.stringify({
      model: 'ignored', messages: [question, { ...reply, name: 'ignored' }, followup],
    }))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ answer: '核对可信原文。' })
    const [url, init] = upstream.mock.calls[0]!
    expect(url).toBe('https://api.deepseek.com/chat/completions')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-only')
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: 'deepseek-flash',
      messages: [{ role: 'system', content: expect.stringContaining('小安') }, question, reply, followup],
    })
    expect(JSON.parse(String(init?.body)).messages[2]).toEqual(reply)
    const instruction = JSON.parse(String(init?.body)).messages[0].content
    expect(instruction).toContain('网安专业')
    expect(instruction).toContain('法规')
    expect(instruction).toContain('不提供攻击步骤')
  })

  it('拒绝无效内容、超限请求和跨站请求，不消耗额度', async ({ onTestFinished }) => {
    const api = await serve()
    onTestFinished(api.close)
    expect((await localFetch(`${api.url}/other`)).status).toBe(404)
    expect((await localFetch(api.url, { method: 'PUT' })).status).toBe(405)
    expect((await localFetch(api.url, { method: 'POST', body: payload })).status).toBe(415)
    for (const messages of [
      [], [reply], [question, reply], [question, question, question],
      [{ ...question, role: 'system' }], [{ ...question, content: ' ' }],
      [{ ...question, content: 'a'.repeat(1001) }],
      [question, { ...reply, content: 'a'.repeat(3001) }, question],
      [...Array(5).fill([question, reply]).flat(), question],
    ]) {
      expect((await api.post(JSON.stringify({ messages }))).status).toBe(400)
    }
    expect((await api.post('{')).status).toBe(400)
    expect((await api.post('a'.repeat(65537))).status).toBe(413)
    expect((await api.post(payload, 'https://other.example')).status).toBe(403)
    expect(upstream).not.toHaveBeenCalled()
  })

  it('限制累计模型调用次数，状态检查不占用额度', async ({ onTestFinished }) => {
    const api = await serve()
    onTestFinished(api.close)
    upstream.mockImplementation(async () => Response.json({ choices: [{ message: reply }] }))
    for (let i = 0; i < 60; i++) {
      expect(await (await api.post()).json()).toEqual({ answer: reply.content })
    }
    expect((await api.post()).status).toBe(429)
    expect((await api.status()).status).toBe(200)
    expect(upstream).toHaveBeenCalledTimes(60)
  })

  it('上游失败、无有效回答和限流时不披露原始响应或密钥', async ({ onTestFinished }) => {
    const api = await serve()
    onTestFinished(api.close)
    upstream
      .mockResolvedValueOnce(new Response('test-only', { status: 401 }))
      .mockResolvedValueOnce(Response.json({ choices: [] }))
      .mockRejectedValueOnce(new Error('test-only'))
      .mockResolvedValueOnce(new Response('test-only', { status: 429 }))
    for (const status of [502, 502, 502, 429]) {
      const response = await api.post()
      expect(response.status).toBe(status)
      expect(await response.text()).not.toContain('test-only')
    }
  })

  it('用户中止请求后取消模型调用', async ({ onTestFinished }) => {
    const api = await serve()
    onTestFinished(api.close)
    const abort = new AbortController()
    let started!: (signal: AbortSignal) => void
    const upstreamSignal = new Promise<AbortSignal>(resolve => { started = resolve })
    upstream.mockImplementationOnce((_, init) => new Promise((_, reject) => {
      const signal = init!.signal!
      signal.addEventListener('abort', () => reject(signal.reason))
      started(signal)
    }))
    const request = api.post(payload, undefined, abort.signal)
    const signal = await upstreamSignal
    abort.abort()
    await expect(request).rejects.toMatchObject({ name: 'AbortError' })
    await vi.waitFor(() => expect(signal.aborted).toBe(true))
  })
})
