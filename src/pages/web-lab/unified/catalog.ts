export type Topic = 'sql' | 'xss'
export type Key = 'condition' | 'error' | 'stacked' | 'second' | 'reflected' | 'stored' | 'dom' | 'rich'
export type Layer =
  | 'bind'
  | 'owner'
  | 'readOnly'
  | 'audit'
  | 'redact'
  | 'log'
  | 'format'
  | 'length'
  | 'reuse'
  | 'text'
  | 'csp'
  | 'http'
  | 'sanitize'
  | 'minimize'
  | 'courseList'
  | 'saveBind'
export type Lesson = {
  id: Key
  topic: Topic
  title: string
  scene: string
  heading: string
  action: string
  task: string
  field: 'id' | 'course' | 'note'
  layers: readonly Layer[]
}
export const labels = {
  id: '报名号',
  name: '学生',
  course: '课程',
  room: '教室',
  amount: '金额',
  score: '成绩',
  note: '留言',
}
export type Entry = {
  id: string
  name: string
  course: string
  room: string
  amount: number
  score: number
  note: string
}
export function initialRows(): Entry[] {
  return [
    {
      id: 'A101',
      name: '林晓',
      course: '网络安全导论',
      room: '博学楼 302',
      amount: 299,
      score: 86,
      note: '请核对网安课费用',
    },
    {
      id: 'A102',
      name: '林晓',
      course: '高等数学',
      room: '明理楼 206',
      amount: 399,
      score: 92,
      note: '高数报名费已缴',
    },
    {
      id: 'B201',
      name: '周宁',
      course: '网络安全导论',
      room: '博学楼 302',
      amount: 299,
      score: 78,
      note: '请补开缴费凭证',
    },
    {
      id: 'C301',
      name: '陈雨',
      course: '高等数学',
      room: '明理楼 206',
      amount: 399,
      score: 88,
      note: '核对高数缴费记录',
    },
  ]
}
export const lessons: Lesson[] = [
  {
    id: 'condition',
    topic: 'sql',
    title: '条件篡改',
    scene: '我的报名',
    heading: '查询条件与越权读取',
    action: '查询',
    field: 'id',
    task: '输入直接用于当次查询，核对返回的报名人。',
    layers: ['bind', 'owner', 'format', 'readOnly'],
  },
  {
    id: 'error',
    topic: 'sql',
    title: '报错型注入',
    scene: '课程检索',
    heading: '报错回显与信息泄露',
    action: '检索',
    field: 'course',
    task: '检索课程，核对系统会把哪些错误详情返回给学生。',
    layers: ['bind', 'redact', 'log', 'length'],
  },
  {
    id: 'stacked',
    topic: 'sql',
    title: '堆叠查询',
    scene: '课程成绩',
    heading: '堆叠查询与写入权限',
    action: '查分',
    field: 'id',
    task: '查阅课程成绩，对照原始记录和本次分数。',
    layers: ['bind', 'readOnly', 'format', 'audit'],
  },
  {
    id: 'second',
    topic: 'sql',
    title: '二次注入',
    scene: '报名费用报表',
    heading: '二次注入与费用报表',
    action: '生成报表',
    field: 'note',
    task: '保存时只写入留言，生成报表时再用它筛选费用。',
    layers: ['reuse', 'saveBind', 'owner', 'length'],
  },
  {
    id: 'reflected',
    topic: 'xss',
    title: '反射型',
    scene: '搜索课程',
    heading: '反射型 XSS 与搜索回显',
    action: '搜索',
    field: 'course',
    task: '搜索词只随本次响应返回。核对页面上的上课地点。',
    layers: ['text', 'courseList', 'csp', 'length'],
  },
  {
    id: 'stored',
    topic: 'xss',
    title: '存储型',
    scene: '课程留言板',
    heading: '存储型 XSS 与留言展示',
    action: '查看留言',
    field: 'note',
    task: '先保存留言，再换一位同学查看，核对通知文字从哪里来。',
    layers: ['text', 'csp', 'length', 'http'],
  },
  {
    id: 'dom',
    topic: 'xss',
    title: 'DOM 型',
    scene: '报名卡预览',
    heading: 'DOM 型 XSS 与页面预览',
    action: '更新预览',
    field: 'course',
    task: '浏览器从地址片段读取标题，在当前页面更新报名卡。',
    layers: ['text', 'csp', 'http', 'minimize'],
  },
  {
    id: 'rich',
    topic: 'xss',
    title: '富文本留言',
    scene: '留言排版',
    heading: '富文本留言与内容净化',
    action: '查看排版',
    field: 'note',
    task: '加粗和斜体只改变字形。核对是否还有独立的通知区。',
    layers: ['sanitize', 'text', 'csp', 'length'],
  },
]
export function resolveLesson(topic: Topic, value: unknown) {
  const aliases: Record<string, Key> =
    topic === 'sql'
      ? { orders: 'condition', grades: 'stacked', enrollment: 'condition', library: 'error' }
      : { search: 'reflected', board: 'stored', preview: 'dom' }
  const id = typeof value === 'string' && Object.prototype.hasOwnProperty.call(aliases, value) ? aliases[value] : value
  return lessons.find((l) => l.topic === topic && l.id === id) ?? lessons.find((l) => l.topic === topic)!
}
export const controls: Record<Layer, [string, string]> = {
  saveBind: ['保存时参数化', '只保护首次保存，不覆盖后续报表查询'],
  courseList: ['课程名白名单', '仅接受报名表中已有的完整课程名'],
  bind: ['参数化查询', '固定查询结构，整段输入只作数据'],
  reuse: ['报表参数化', '生成报表时将旧留言重新绑定为值'],
  owner: ['访问授权', '按登录人核对归属，过滤他人记录'],
  readOnly: ['数据库只读', '禁止改写成绩，仍允许读取'],
  audit: ['变更审计', '记录改分尝试，不阻止写入'],
  redact: ['错误脱敏', '隐藏内部详情，只显示通用提示'],
  log: ['异常日志', '服务端记录异常，不改变对外提示'],
  format: ['报名号校验', '只接受一个大写字母和三位数字'],
  length: ['长度校验', '超长输入在提交时被拒绝'],
  text: ['文本编码', '显示前转义标记，只保留文字'],
  csp: ['内容安全策略', '浏览器阻止未授权的内联脚本'],
  http: ['HttpOnly', '限制脚本读取 Cookie，不保护正文'],
  sanitize: ['富文本净化', '保留加粗和斜体，移除附加通知区'],
  minimize: ['最少展示', '预览时不提供学生报名号'],
}
export function describe(lesson: Lesson, key: Layer) {
  let [title, hint] = controls[key]
  if (key === 'bind')
    hint =
      {
        condition: '只按完整报名号匹配，不追加条件',
        error: '整段输入只作课程名，避免解析错误',
        stacked: '只按报名号查分，不产生改分操作',
      }[lesson.id as 'condition' | 'error' | 'stacked'] ?? hint
  if (key === 'text' && lesson.id === 'dom') {
    title = '文本节点写入'
    hint = '用 textContent 更新标题文字'
  }
  if (key === 'text' && lesson.id === 'rich') hint = '按原文显示，格式标记也会保留'
  if (key === 'csp' && lesson.id === 'rich') hint = '限制脚本执行，不能移除通知标签'
  if (key === 'owner' && lesson.id === 'second') hint = '汇总前排除其他学生的费用'
  if (key === 'text' && lesson.id === 'stored') {
    title = '留言文本编码'
    hint = '整条留言只作文本，不提取通知字段'
  }
  if (key === 'http' && lesson.id === 'stored') hint = '仅保护 Cookie，无法阻止假通知'
  if (key === 'text' && lesson.id === 'reflected') {
    title = 'HTML 输出编码'
    hint = '只回显搜索词，不读取其中的教室字段'
  }
  if (key === 'length') hint = lesson.field === 'note' ? '保存时限制 24 字，不复查旧留言' : '拒绝超过 24 个字符的输入'
  return { key, title, hint }
}
export const isStored = (lesson: Lesson) => lesson.field === 'note'
export const historyLimit = 30
export const actors = (rows: Entry[]) => [...new Set(rows.map((r) => r.name))]
export const defaultViewer = (rows: Entry[], author: string) => rows.find((r) => r.name !== author)?.name ?? author
export function validateRows(rows: Entry[]) {
  if (!rows.length) return '请至少保留一条报名记录。'
  const ids = new Set<string>()
  for (const [i, r] of rows.entries()) {
    const at = '第 ' + (i + 1) + ' 行，'
    if (!/^[A-Z]\d{3}$/.test(r.id)) return at + '报名号须为一个大写字母和三位数字，如 A101。'
    if (ids.has(r.id)) return at + '报名号重复，请换一个。'
    if (!r.name || !r.course || !r.room || !r.note) return at + '请补全姓名、课程、教室和留言。'
    if (!Number.isFinite(r.score) || r.score < 0 || r.score > 100 || !Number.isInteger(r.score))
      return at + '成绩应为 0 到 100 的整数。'
    if (
      !Number.isFinite(r.amount) ||
      r.amount < 0 ||
      r.amount > 999999 ||
      Math.abs(r.amount * 100 - Math.round(r.amount * 100)) > 1e-7
    )
      return at + '金额应在 0 到 999999 之间，最多两位小数。'
    ids.add(r.id)
  }
  return ''
}
