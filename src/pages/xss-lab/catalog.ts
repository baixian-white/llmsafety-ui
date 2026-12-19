export const scenes = [
  {
    id: 'search', title: '校园搜索', type: '反射型 XSS',
    site: '校园课程库', field: '搜索词', sample: '网络安全导论',
    source: '提交搜索词', process: '服务器返回结果页', output: '显示搜索词',
    normal: '服务器把这次搜索的关键词写回结果页。正常情况下，浏览器只把它显示成文字。',
    cause: '服务器把请求中的内容直接放进结果页，浏览器误把其中的内容当成脚本执行。',
    reach: '打开这次搜索结果的人', scope: '风险随本次响应返回，不需要先保存搜索词。',
    label: '上课地点', original: '博学楼 302', changed: '实验楼 105',
    notice: '课程已停开，请重新选课', privateLabel: '选课编号', privateValue: 'K-2036',
    fix: 'HTML 文本编码', code: '搜索词：{{ keyword }}',
    defense: '在 HTML 正文中按文本编码搜索词。Vue 的双花括号插值会自动转义，浏览器仍显示原文。',
  },
  {
    id: 'board', title: '课程留言', type: '存储型 XSS',
    site: '班级讨论区', field: '学生留言', sample: '请问作业什么时候截止？',
    source: '发布留言', process: '保存后再次读取', output: '同学查看留言',
    normal: '小林发了一条留言。其他同学打开讨论区时，页面把保存的留言显示为文字。',
    cause: '不可信内容随留言保存。其他同学查看时，页面把它当成代码处理，脚本在各自的浏览器里执行。',
    reach: '后来查看这条留言的人', scope: '留言一直保留，后续访问者也可能受影响。',
    label: '作业截止', original: '周五 18:00', changed: '周日 22:00',
    notice: '作业提交失败，请重新提交', privateLabel: '小组编号', privateValue: 'G-0817',
    fix: '留言按纯文本展示', code: '留言：{{ comment }}',
    defense: '每次展示留言都按纯文本输出，包括历史记录。若必须保留富文本格式，应先用可靠的白名单净化工具处理。',
  },
  {
    id: 'preview', title: '活动预览', type: 'DOM 型 XSS',
    site: '校园活动中心', field: '预览标题', sample: '校园科技开放日',
    source: '读取地址片段', process: '前端更新页面', output: '显示活动标题',
    normal: '前端从地址片段读取活动标题，在浏览器里更新预览。这个过程不需要服务器返回新页面。',
    cause: '前端更新页面时把外来的标题当作网页结构解析，导致脚本在浏览器里执行。',
    reach: '使用这个预览地址的人', scope: '问题出在浏览器更新页面的那一步，服务器可能没收到这段数据。',
    label: '入场时间', original: '上午 09:30', changed: '下午 14:00',
    notice: '入场名额已满，请取消预约', privateLabel: '预约编号', privateValue: 'A-0529',
    fix: '使用 textContent', code: 'heading.textContent = title',
    defense: '用 textContent 把标题写入普通标题元素。浏览器只更新文字，不把标题解析成网页结构。',
  },
] as const

export const impacts = [
  { id: 'change', title: '内容篡改', hint: '原有信息被改写', consequence: '页面显示的内容变了，后台记录可能仍然正确。' },
  { id: 'notice', title: '虚假提示', hint: '多出一条假通知', consequence: '伪造的提示混在真实页面里，容易让人作出错误决定。' },
  { id: 'privacy', title: '信息泄露', hint: '页面资料可能外泄', consequence: '页面看起来没变，但脚本可能读取页面上本应只给本人看的信息。' },
] as const

export type Scene = typeof scenes[number]
export type Impact = typeof impacts[number]
type Quiz = {
  title: string
  harm: string
  question: string
  choices: [string, string, string]
  correct: number
  why: string
}

const quizzes: Record<`${Scene['id']}-${Impact['id']}`, Quiz> = {
  'search-change': {
    title: '上课地点怎么变了？', harm: '同学可能走错教室。教务系统中的地点并未改变。',
    question: '为什么这次搜索可能影响结果页？',
    choices: ['课程表更新了', '搜索内容被当成了代码', '浏览器记住了搜索词'], correct: 1,
    why: '反射型 XSS 的关键是请求里的内容随响应返回，并被浏览器当成代码执行。',
  },
  'search-notice': {
    title: '课程真的停开了吗？', harm: '同学可能误退一门仍在正常开设的课。',
    question: '怎样让含特殊字符的搜索词安全地显示在网页正文中？',
    choices: ['按 HTML 文本编码输出', '限制搜索词长度', '把提示框隐藏起来'], correct: 0,
    why: '按输出位置编码能保留原文。长度限制和隐藏提示都没有改变浏览器解释内容的方式。',
  },
  'search-privacy': {
    title: '没看到变化，选课编号就安全吗？', harm: '同学的选课编号可能被他人获知。',
    question: '仅设置 HttpOnly，能保护已显示在页面中的编号吗？',
    choices: ['能保护整页', '刷新之后就可以', '不能，它只保护指定 Cookie'], correct: 2,
    why: 'HttpOnly 限制脚本读取标记过的 Cookie，页面正文中的编号仍然可见。',
  },
  'board-change': {
    title: '为什么大家都看到了错误的截止时间？', harm: '多名同学可能因此错过提交时间。',
    question: '没有发过留言的同学为什么也可能受影响？',
    choices: ['他们打开了含这条留言的页面', '大家使用了同一台电脑', '学校改了作业安排'], correct: 0,
    why: '存储型 XSS 的风险会随数据保留。每次展示这条留言时，都需要安全处理。',
  },
  'board-notice': {
    title: '作业真的提交失败了吗？', harm: '同学可能反复提交，覆盖已交的作业。',
    question: '讨论区只需要文字，应该怎样展示历史留言？',
    choices: ['只检查新留言', '让同学自行判断', '每次读取都按文本展示'], correct: 2,
    why: '数据库里原有的内容也可能不可信。所有展示留言的位置都要按各自的上下文安全输出。',
  },
  'board-privacy': {
    title: '看别人的留言，谁的资料可能泄露？', harm: '查看留言的同学各自的小组编号都可能暴露。',
    question: '如果同学们各自登录后查看留言，脚本能看到谁的页面内容？',
    choices: ['只有留言作者的', '当前查看者的', '所有未登录同学的'], correct: 1,
    why: '脚本运行在查看者的浏览器中，涉及当前页面能访问的数据。敏感信息应尽量少展示。',
  },
  'preview-change': {
    title: '预览里的入场时间为何不对？', harm: '访客可能在活动结束后才到场。',
    question: '前端只需更新标题文字，哪种做法合适？',
    choices: ['重新加载整页', '只校验标题长度', '用 textContent 写入标题'], correct: 2,
    why: '对普通标题元素使用 textContent 时，浏览器把输入放进文本节点，不解析为 HTML。',
  },
  'preview-notice': {
    title: '名额已满的提示来自活动中心吗？', harm: '访客可能因为假通知放弃已经预约的名额。',
    question: '服务器没收到地址片段，页面还会有风险吗？',
    choices: ['不会，必须先存入数据库', '会，前端也会处理输入', '只有离线时才会'], correct: 1,
    why: 'DOM 型 XSS 关注浏览器里的数据处理过程。前端自行读取并显示的数据也要安全处理。',
  },
  'preview-privacy': {
    title: '只看活动预览，预约编号会泄露吗？', harm: '即使页面外观如常，访客也可能失去对预约编号的控制。',
    question: '哪项措施可以同时减少脚本风险和暴露的资料？',
    choices: ['安全写入标题并少展示资料', '把编号字体调小', '隐藏地址栏'], correct: 0,
    why: '用文本方式更新普通标题，并只把展示所需的数据交给页面。仅在视觉上遮挡编号并不够。',
  },
}

export const lessons = scenes.flatMap(scene => impacts.map(impact => {
  const id = `${scene.id}-${impact.id}` as const
  return { id, scene, impact, quiz: quizzes[id] }
}))
export type Lesson = typeof lessons[number]
