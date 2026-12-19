import { afterEach, describe, expect, it, vi } from 'vitest'
import { useXiaoan } from './useXiaoan'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('小安问答', () => {
  it('网安知识示例区分三种防护手段，并在本地解答后续问题', async () => {
    const request = vi.fn().mockResolvedValueOnce(Response.json({ enabled: true }))
    vi.stubGlobal('fetch', request)
    const chat = useXiaoan()
    await chat.checkAvailability()
    await chat.ask('防火墙、IDS 和 IPS 有什么区别？')
    expect(chat.last.value?.source).toBe('course')
    expect(chat.last.value?.answer).toMatch(/防火墙.*规则.*IDS.*告警.*IPS.*阻断/s)
    expect(chat.last.value?.answer).toContain('校园网')
    await chat.ask('告警就代表入侵成功了吗？')
    expect(chat.last.value?.answer).toContain('误报')
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('课堂案例及其追问直接使用已核对的课程内容，不把案例或追问转交模型', async () => {
    const request = vi.fn().mockResolvedValueOnce(Response.json({ enabled: true }))
    vi.stubGlobal('fetch', request)
    const chat = useXiaoan()
    await chat.checkAvailability()
    await chat.ask('“皖知”说连续发电 1066 秒，怎么核验？')
    expect(chat.last.value).toMatchObject({
      source: 'course',
      answer: expect.stringMatching(/等离子体.*1066|1066.*等离子体/),
    })
    await chat.ask('怎么防范呢？')
    expect(chat.last.value?.answer).toContain('复测')
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('未配置密钥或仅托管静态页面时在本地回答，不上传问题', async () => {
    for (const status of [Response.json({ enabled: false }), new Response('<!doctype html>')]) {
      const request = vi.fn().mockResolvedValueOnce(status)
      vi.stubGlobal('fetch', request)
      const chat = useXiaoan()
      await chat.checkAvailability()
      await chat.ask('  什么是模型幻觉？ ')
      await chat.ask('举个例子')
      await chat.ask('今天下雨吗？')
      expect(chat.online.value).toBe(false)
      expect(request).toHaveBeenCalledTimes(1)
      expect(chat.turns.value).toMatchObject([
        { question: '什么是模型幻觉？', source: 'course', answer: expect.stringContaining('幻觉') },
        { source: 'course', answer: expect.stringContaining('论文') },
        { source: 'unknown' },
      ])
    }
  })

  it('连续追问例子和防护方法时保留原课程主题，新话题或新会话不继承旧主题', async () => {
    const chat = useXiaoan()
    await chat.ask('什么是模型幻觉？')
    await chat.ask('举个例子')
    await chat.ask('怎么防范呢？')
    expect(chat.last.value?.answer).toContain('原文')
    await chat.ask('隐私安全')
    await chat.ask('举个例子')
    expect(chat.last.value?.answer).toContain('成绩')
    chat.clear()
    await chat.ask('举个例子')
    expect(chat.last.value?.source).toBe('unknown')
  })

  it('从在线回退到本地之后，在本地接着解释例子，不向模型发送孤立的追问', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json({ enabled: true }))
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
    vi.stubGlobal('fetch', request)
    const chat = useXiaoan()
    await chat.checkAvailability()
    await chat.ask('什么是模型幻觉？')
    await chat.ask('举个例子')
    expect(chat.last.value?.answer).toContain('论文')
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('只向同源接口发送最近四轮对话和新问题，清空后不再沿用旧内容', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json({ enabled: true }))
      .mockImplementation(async () => Response.json({ answer: '已回答' }))
    vi.stubGlobal('fetch', request)
    const chat = useXiaoan()
    await chat.checkAvailability()
    for (let n = 1; n <= 6; n++) await chat.ask(`问题${n}`)
    expect(chat.turns.value[5]).toMatchObject({ source: 'deepseek', answer: '已回答' })
    const [url, options] = request.mock.lastCall!
    expect(url).toBe('/api/xiaoan')
    expect(options.method).toBe('POST')
    const { messages } = JSON.parse(options.body)
    expect(messages).toHaveLength(9)
    expect(messages[0]).toEqual({ role: 'user', content: '问题2' })
    expect(messages[7]).toEqual({ role: 'assistant', content: '已回答' })
    expect(messages[8]).toEqual({ role: 'user', content: '问题6' })
    chat.clear()
    await chat.ask('新问题')
    expect(JSON.parse(request.mock.lastCall![1].body).messages).toEqual([{ role: 'user', content: '新问题' }])
  })

  it('在线回答失败时标记本地答案，不把出错信息当作回复，支持重试', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json({ enabled: true }))
      .mockResolvedValueOnce(new Response('upstream details', { status: 502 }))
      .mockResolvedValueOnce(Response.json({ answer: '   ' }))
      .mockResolvedValueOnce(Response.json({ answer: '重新回答' }))
    vi.stubGlobal('fetch', request)
    const chat = useXiaoan()
    await chat.checkAvailability()
    await chat.ask('为什么大模型会产生幻觉？')
    await chat.ask('如何理解人工智能？')
    expect(chat.turns.value[0]).toMatchObject({ source: 'course', answer: expect.stringContaining('幻觉') })
    expect(chat.turns.value[1]).toMatchObject({ source: 'error' })
    expect(JSON.stringify(chat.turns.value)).not.toContain('upstream details')
    await chat.retry()
    expect(chat.turns.value).toHaveLength(2)
    expect(chat.turns.value[1]).toMatchObject({ question: '如何理解人工智能？', source: 'deepseek', answer: '重新回答' })
  })

  it('拒绝无效或重复发送，停止后即便旧响应迟到也不覆盖新会话', async () => {
    let resolve!: (value: Response) => void
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json({ enabled: true }))
      .mockReturnValueOnce(new Promise<Response>(done => { resolve = done }))
      .mockResolvedValueOnce(Response.json({ answer: '新回答' }))
    vi.stubGlobal('fetch', request)
    const chat = useXiaoan()
    await chat.checkAvailability()
    await chat.ask('  ')
    await chat.ask('字'.repeat(1001))
    const pending = chat.ask('原问题')
    await chat.ask('重复发送')
    expect(chat.pending.value).toBe(true)
    expect(chat.turns.value).toHaveLength(1)
    expect(request).toHaveBeenCalledTimes(2)
    expect(chat.stop()).toBe('原问题')
    expect(request.mock.lastCall![1].signal.aborted).toBe(true)
    await chat.ask('新问题')
    resolve(Response.json({ answer: '过期回答' }))
    await pending
    expect(chat.turns.value).toEqual([{ question: '新问题', answer: '新回答', source: 'deepseek' }])
    expect(chat.pending.value).toBe(false)
  })
})
