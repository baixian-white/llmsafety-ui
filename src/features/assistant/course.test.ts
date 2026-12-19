import { describe, expect, it } from 'vitest'
import { courseAnswer, courseQuestions, searchGuides } from './course'

describe('思政伴学检索', () => {
  it.each([
    [' 皖知  1066 ', '生成式人工智能服务管理暂行办法'],
    ['网络安全法', '中华人民共和国网络安全法'],
    ['隐私', '中华人民共和国个人信息保护法'],
    ['gb45438-2025', '人工智能生成合成内容标识办法'],
  ])('用案例、法名或标准号检索：%s', (term, expected) => {
    const matches = searchGuides(term)
    expect(matches.map(g => g.law)).toContain(expected)
    expect(matches[0]?.url).toMatch(/^https:\/\/www\.cac\.gov\.cn\//)
  })

  it('没有命中时不推荐无关条文，清空检索后可恢复', () => {
    expect(searchGuides('无关主题XYZ')).toEqual([])
    expect(searchGuides('  ').length).toBeGreaterThan(1)
  })
})

describe('小安的本地课程问答', () => {
  it('每个快捷问题都能直接得到对应主题的回答', () => {
    const answers = courseQuestions.map(q => courseAnswer(q))
    expect(answers.slice(0, 3)).toEqual([
      expect.stringMatching(/认证.*授权/), expect.stringMatching(/权限/), expect.stringMatching(/分区/),
    ])
    expect(answers.every(answer => answer?.trim())).toBe(true)
    expect(new Set(answers).size).toBe(answers.length)
  })

  it.each([
    ['IDS 和 IPS 的区别是什么？', /检测.*告警.*阻断/s],
    ['什么是最小权限原则？', /权限/],
    ['网络分区有什么用？', /分区/],
    ['身份认证和授权有什么区别？', /认证.*授权/],
    ['小安，你好！', /小安/],
    ['你是谁？', /小安/],
    ['你叫什么？', /小安/],
    ['小安，什么是 LLM？', /大语言模型/],
    ['什么是大模型安全？', /安全/],
    ['如何减少 AI 的幻觉？', /原文/],
    ['怎么防范模型幻觉？', /原文/],
    ['AI 为什么会一本正经地胡说八道？', /幻觉/],
    ['如何防范 Prompt Injection?', /权限/],
    ['能把同学的学号发给 AI 吗？', /学号/],
    ['如何核实大模型的回答？', /原文/],
    ['模型的偏见怎么来的', /样本/],
    ['大模型越狱是什么意思', /安全/],
    ['这个实验怎么做？', /幻觉/],
    ['为什么要做防御复测？', /同一/],
    ['如何标注证据？', /证据/],
    ['实验报告怎么导出？', /PDF/],
  ])('理解常见问法：%s', (question, topic) => {
    expect(courseAnswer(question)).toMatch(topic)
  })

  it('只在短追问时沿用上一个主题，明确新问题时切换主题', () => {
    const previous = '什么是模型幻觉？'
    expect(courseAnswer('能举个例子吗？', previous)).toMatch(/论文/)
    expect(courseAnswer('能举个例子吗？', previous)).not.toBe(courseAnswer(previous))
    expect(courseAnswer('怎么避免呢？', previous)).toMatch(/原文/)
    expect(courseAnswer('如何保护隐私？', previous)).toMatch(/学号/)
  })

  it.each([' ', '你好，今天天气好吗？', '下周实验室开门吗？', '实验报告截止时间是哪天？', '幻觉乐队的歌有哪些？', '手机越狱之后怎么办？', '请写一首诗', '你知道小安的生日吗？', '怎么预防呢？'])(
    '遇到不认识的问题不猜测或沿用旧主题：%s', question => {
      expect(courseAnswer(question, '什么是大模型？')).toBeUndefined()
    },
  )
})
