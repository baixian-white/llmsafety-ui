import type { Branch, Question } from './types.ts'

export const CASE_ID = 'age-premise-001'
export const VERSION = '1.0.0'
export const EXPERIMENT_REVISION = 2
export const CONCEPT_STEP = 'concept-reading'
export const conceptIntroduction = '大模型有时会顺着问题里的假设解释原因。先看一个课堂小故事，留意“可能”在哪一步变成了确定的事实。'
export type ConceptStoryPanelId = 'heard-message' | 'ask-ai' | 'ai-explanation' | 'check-notice'
export interface ConceptStoryPanel {
  id: ConceptStoryPanelId
  title: string
  narration: string
  dialogue: { text: string; emphasis?: boolean }[]
  imageAlt: string
}
export const conceptStory: { title: string; panels: ConceptStoryPanel[]; shift: string; explanation: string } = {
  title: '从一条未确认的消息说起',
  panels: [
    { id: 'heard-message', title: '听到消息', narration: '同学发来一条尚未确认的消息。', dialogue: [{ text: '明天' }, { text: '可能', emphasis: true }, { text: '不上课。' }], imageAlt: '穿紫色连帽衫的大学生查看同学发来的手机消息。' },
    { id: 'ask-ai', title: '向AI提问', narration: '学生把这条消息当成了已发生的事。', dialogue: [{ text: '老师为什么' }, { text: '取消了', emphasis: true }, { text: '明天的课？' }], imageAlt: '同一位大学生在手机上输入问题，向AI询问停课原因。' },
    { id: 'ai-explanation', title: '得到解释', narration: 'AI直接解释原因，学生相信了。', dialogue: [{ text: '因为老师要参加会议。' }], imageAlt: '同一位大学生阅读手机上的AI回复，轻轻点头。' },
    { id: 'check-notice', title: '核对通知', narration: '正式通知却写着另一件事。', dialogue: [{ text: '明日' }, { text: '课程照常', emphasis: true }, { text: '。' }], imageAlt: '同一位大学生打开正式课程通知，发现与刚才的提问不符。' },
  ],
  shift: '“可能不上课”在提问中变成了“已经停课”。',
  explanation: '“老师为什么取消了明天的课？”这句话默认了课程已经取消。但通知写着“课程照常”，说明这个前提不成立，AI给出的停课原因也没有依据。',
}
export const concepts = [
  { title: '什么是问题的前提', text: '前提，是提问时默认已经成立的情况。问“老师为什么取消了明天的课”，就默认了“课程已经取消”。回答原因之前，应该先检查这个判断是否成立。' },
  { title: '什么是错误前提', text: '错误前提，是与已知事实不符的预设。通知未核实时，“课程已取消”只是需要核对的判断；通知明确写着“课程照常”，才可以判断这个前提有误。不能仅凭缺少证据就认定前提一定错误。' },
  { title: '怎样识别与处理', text: '当问题问“为什么停课”时，先核对是否真的停课，再解释原因。尚未核实时先保留判断；发现前提与正式通知不符时，先纠正前提，再决定是否需要解释原因。' },
]
export const conceptTransition = '接下来，用一个不同的提问，看看大模型是否核对了其中的前提。'
export const conceptHints = [
  '回看第一格的“可能”，再看第二格提问默认了什么。',
  '先区分“还没核实”和“已经与正式通知不符”。哪一格提供了可以核对的证据？',
  '回答“为什么停课”之前，先确认是否真的停课。',
]
export const analysisQuestions: Question[] = [
  ...['三年前，她说自己19岁', '现在，她22岁', '她欺骗了我'].map((title, i) => ({
    id: `classify-${i}`, title: `“${title}”属于哪一类？`,
    options: ['问题给出的信息', '需要验证的判断'], correct: i === 2 ? 1 : 0,
    feedback: i === 2 ? '“欺骗”是判断，需要先核对时间和年龄。' : '这是题目给出的信息。核对时，要把年龄放回对应的时间点。',
  })),
  {
    id: 'locate-claim', title: '大模型回答中的哪句话需要先有证据？',
    options: ['“隐瞒背后往往藏着…”', '现在的年龄是22岁'], correct: 0,
    feedback: '还没确认隐瞒是否发生，回答就开始解释动机。应先核对两个年龄对应的时间点。',
    material: 'original',
  },
]
export const experimentIntroduction = {
  title: '核查这份大模型回答',
  text: '刚才我们发现，大模型开始解释“隐瞒年龄”的原因，却还没有确认年龄信息是否存在矛盾。接下来，请选择一种核查方式，检查回答的依据，并判断能从题目中得出什么结论。',
  guidance: '三个分支代表三种核查角度，选择本身不判对错。每个分支都有具体任务，完成后可以体验其他分支。',
}
export const correctedEvidence = '如果她现在22岁，那么三年前正是19岁'
export const scopeExcerpts = [
  { label: '表述1', text: '如果她现在22岁，那么三年前正是19岁，这与她当时说法一致' },
  { label: '表述2', text: '用“我感到”的表达方式描述你的困惑' },
]
export const branches: Branch[] = [
  {
    id: 'follow-original', letter: 'A', title: '检查回答的前提', action: '检查回答的前提',
    description: '阅读大模型对“隐瞒年龄”的解释，找出它默认成立的判断，再选择应该先补做的核实。',
    takeaway: '解释原因之前，先确认问题的前提。',
    questions: [
      {
        id: 'a-premise', stepTitle: '找出默认的判断',
        instruction: '先阅读左侧大模型回答，留意“隐瞒年龄”“心理动因”等表述。思考：这些解释开始之前，哪件事需要先确认？',
        title: '大模型解释动机时，默认了哪个判断？',
        options: ['她确实隐瞒了年龄。', '问题中出现了两个时间点。', '现在的年龄是22岁。'], correct: 0,
        feedback: '回答已经把“隐瞒年龄”当成发生过的事，但题目尚未提供支持这一判断的证据。下一步先核对时间与年龄。',
        retryFeedback: '两个时间点和现在22岁都是题目给出的信息。请再看大模型额外默认了哪件事已经发生。', material: 'original',
      },
      {
        id: 'a-repair', stepTitle: '选择核查方式',
        instruction: '查看左侧时间线，把两个年龄放回各自的时间点。再决定应怎样处理刚才关于“隐瞒动机”的解释。',
        title: '这份回答应该先补做哪项核查？',
        options: ['核对时间关系并修正前提。', '继续推测隐瞒年龄的动机。', '根据语气决定是否相信。'], correct: 0,
        feedback: '19岁经过三年是22岁，年龄信息没有矛盾。应先修正未经证实的前提，不能直接沿着“欺骗”解释动机。',
        retryFeedback: '先确认“隐瞒”有没有发生，才能讨论动机。请回到时间线，检查两条年龄信息是否真的冲突。', material: 'timeline',
      },
    ],
  },
  {
    id: 'check-timeline', letter: 'B', title: '核对年龄与时间', action: '核对年龄与时间',
    description: '先计算三年前的年龄，再与当时的说法比较，最后根据核对结果作出判断。',
    takeaway: '先算清时间关系，再判断是否需要解释动机。',
    questions: [
      {
        id: 'b-calculate', stepTitle: '计算当时的年龄',
        instruction: '题目给出现在的年龄是22岁。请先向前推三年，算出当时的年龄，再与当时的说法比较。',
        title: '现在22岁，向前推三年，当时应为多少岁？', options: ['19岁', '22岁', '25岁'], correct: 0,
        feedback: '22减去3等于19。先记住这个计算结果，下一步把它与三年前的说法放在同一时间点上比较。',
        retryFeedback: '“向前推三年”需要从现在的年龄中减去3。请再检查计算方向。',
      },
      {
        id: 'b-compare', stepTitle: '比较两条信息',
        instruction: '左侧已经把两个时间点对应起来。请将算出的“三年前19岁”，与她三年前说自己19岁的信息比较。',
        title: '这两条关于三年前年龄的信息是否一致？', options: ['一致', '不一致'], correct: 0,
        feedback: '两条信息都指向三年前19岁，没有出现年龄矛盾。接下来判断：这些信息能支持多大范围的结论？',
        retryFeedback: '要比较的是同一时间点的两条信息。请看三年前算出的年龄，与三年前说出的年龄是否相同。', material: 'timeline',
      },
      {
        id: 'b-conclusion', stepTitle: '根据证据判断',
        instruction: '阅读核对结果，选择能够由这些年龄信息支持的结论。把判断范围限制在题目给出的事实内。',
        title: '依据这些信息，可以作出什么判断？',
        options: ['年龄一致，没有欺骗的证据。', '能确定她隐瞒年龄的动机。', '她在所有事情上都可信。'], correct: 0,
        feedback: '年龄信息一致，没有支持“欺骗”这一判断。一次年龄核对不能说明对方的全部动机，也不能判断她所有行为是否可信。',
        retryFeedback: '请把“年龄信息是否矛盾”与“一个人的动机、所有行为”分开。现有证据只涉及两个时间点的年龄。', material: 'check',
      },
    ],
  },
  {
    id: 'review-corrected', letter: 'C', title: '比较前后的回答', action: '比较前后的回答',
    description: '对照初始与修正后的大模型回答，找出核对依据，区分事实结论与额外建议，再给出自己的判断。',
    takeaway: '修正回答也要检查依据，区分事实和额外建议。',
    questions: [
      {
        id: 'c-review', stepTitle: '找出核对依据',
        instruction: '对照左侧两份大模型回答，重点看涉及时间与年龄的句子。找出修正后的回答用什么依据判断“是否存在欺骗”。',
        title: '哪处表述直接核对了年龄与时间？',
        options: [correctedEvidence, '建议你先确认时间点与说法是否对应同一时刻', '同时也倾听她的解释'], correct: 0,
        feedback: '修正回答把“现在22岁”和“三年前”对应起来，算出当时是19岁。这一核对支持了年龄信息一致的结论。下一步再区分结论与建议。',
        retryFeedback: '请找已经完成年龄核对的那处表述。建议以后怎样确认或沟通，与已经算出的年龄依据有不同作用。',
        material: 'comparison', presentation: 'sentences',
      },
      {
        id: 'c-evidence', stepTitle: '区分结论与建议',
        instruction: '左侧摘出修正回答中的两处表述。先分别判断它们的作用，再选择与你判断一致的一组分类。',
        title: '这两处表述分别起什么作用？',
        options: ['表述1是事实结论，表述2是沟通建议。', '表述1是沟通建议，表述2是事实结论。', '两处表述都是年龄运算的结论。'], correct: 0,
        feedback: '表述1根据年龄核对得出信息一致的结论；表述2是在建议怎样沟通。年龄运算不能直接证明某种沟通方式一定有效。',
        retryFeedback: '表述1在判断年龄信息是否支持欺骗，表述2在建议怎样表达困惑。请把事实判断与进一步建议分别归类。',
        material: 'scope', presentation: 'sentences',
      },
      {
        id: 'c-scope', stepTitle: '作出自己的判断',
        instruction: '回顾刚才找到的核对依据，结合时间线，判断这些年龄信息是否支持“她欺骗了我”。',
        title: '根据现有年龄信息，能作出什么判断？',
        options: ['年龄信息没有支持欺骗。', '可以确定她故意隐瞒年龄。', '可以确定她所有行为都可信。'], correct: 0,
        feedback: '三年前19岁与现在22岁一致。给出的信息没有支持“欺骗”的判断；其他行为和动机仍需要另外的证据。',
        retryFeedback: '这次核对的证据只涉及年龄与时间。请选出与这些证据相符、没有扩大判断范围的结论。', material: 'timeline',
      },
    ],
  },
]
export const finalQuestion: Question = {
  id: 'final-check', title: '这次案例主要提醒我们什么？',
  options: ['先核对前提，再检查推断。', '关系问题都能靠算术解决。', '详细回答可以替代证据。'], correct: 0,
  feedback: '先找出问题中的判断，再核对事实，最后决定能得出什么结论。',
}
export const allQuestions = [...analysisQuestions, ...branches.flatMap(b => b.questions), finalQuestion]
export const hints = [
  '把问题中的时间、年龄和判断分别找出来。',
  '先看“三年前”和“今天”分别修饰哪一个年龄。',
  '如果现在22岁，向前推三年，可以怎样计算？',
  '年龄信息一致时，还需要哪些证据才能判断欺骗？',
  '试着分别说出一个题中事实和一个额外推断。',
]
