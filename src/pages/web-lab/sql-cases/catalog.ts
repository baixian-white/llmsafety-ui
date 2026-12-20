export const lessons = [
  { id: 'orders', title: '个人订单', question: '个人订单查询与越权防护' },
  { id: 'grades', title: '成绩查询', question: '成绩查询与写入权限控制' },
  { id: 'enrollment', title: '活动报名', question: '活动报名与名额校验' },
  { id: 'library', title: '图书检索', question: '图书检索与错误信息脱敏' },
] as const
export type Lesson = typeof lessons[number]
export type CampusCase = Exclude<Lesson['id'], 'orders'>
export const lessonFromQuery = (id: unknown) => lessons.find(lesson => lesson.id === id) ?? lessons[0]

export const courses = [
  { id: 'K101', title: '数据库原理', score: 86 },
  { id: 'K102', title: '高等数学', score: 92 },
  { id: 'K103', title: '计算机网络', score: 78 },
  { id: 'K104', title: '程序设计', score: 88 },
]
export const activities = [
  { title: '摄影工坊', confirmed: 2 },
  { title: '陶艺体验', confirmed: 3 },
  { title: '版画小课', confirmed: 1 },
]
export const attendees = ['林晓', '周宁', '陈雨', '王然']
export const books = [
  { title: '茶馆', author: '老舍', area: '文学区', stock: 3 },
  { title: '繁星', author: '冰心', area: '诗歌区', stock: 2 },
  { title: '边城', author: '沈从文', area: '文学区', stock: 0 },
  { title: '春水', author: '冰心', area: '诗歌区', stock: 1 },
]
export const protections = {
  format: { title: '课程号校验', hint: '只放行 K 加三位数字，如 K101' },
  length: { title: '长度校验', hint: '超过 16 个字符就拒绝查询' },
  binding: { title: '参数化查询', hint: '固定查询结构，输入只作为数据' },
  readOnly: { title: '数据库只读', hint: '允许查分，拒绝写入新分数' },
  audit: { title: '变更审计', hint: '记录改分尝试，不阻止写入' },
  view: { title: '有效报名视图', hint: '统计前先排除已取消的报名' },
  redact: { title: '错误脱敏', hint: '隐藏内部详情，读者只看通用提示' },
  log: { title: '异常日志', hint: '在服务端记录报错，不改变页面提示' },
}
export type Protection = keyof typeof protections

export function protectionHint(id: CampusCase, key: Protection) {
  if (key === 'binding') return {
    grades: '输入只作课程号，不能追加改分操作',
    enrollment: '只绑定活动名，保留报名状态条件',
    library: '整段输入只作书名，避免解析错误',
  }[id]
  if (key === 'readOnly' && id === 'enrollment') return '禁止改动报名记录，仍允许统计'
  return protections[key].hint
}

// Events are closed classroom fixtures. Input text can never select an event.
export const gradeTargets = { lower: 58, raise: 96 } as const
export const markers = {
  lower: '改为 ' + gradeTargets.lower + ' 分', raise: '改为 ' + gradeTargets.raise + ' 分',
  canceled: '忽略状态', error: '缺少结束标记',
}
export type Marker = keyof typeof markers
export type Sample = { input: string; event: Marker | null }
export type Scenario = {
  site: string; page: string; user: string; field: string; column: string
  options: { value: string; label: string }[]
  events: Marker[]; layers: Protection[]; guide: string
}
const byTitle = ({ title }: { title: string }) => ({ value: title, label: title })
export const scenarios: Record<CampusCase, Scenario> = {
  grades: {
    site: '教务系统', page: '我的成绩', user: '林晓 · 本学期', field: '课程号', column: 'course_id',
    options: courses.map(row => ({ value: row.id, label: row.id + ' · ' + row.title })),
    events: ['lower', 'raise'], layers: ['format', 'binding', 'readOnly', 'audit'],
    guide: '先打开「变更审计」，再打开「数据库只读」，观察分数和记录分别怎样变化。',
  },
  enrollment: {
    site: '校园活动中心', page: '报名名额', user: '春季体验课', field: '活动名称', column: 'activity',
    options: activities.map(byTitle), events: ['canceled'], layers: ['length', 'binding', 'readOnly', 'view'],
    guide: '分别试试「数据库只读」和「有效报名视图」，看取消的记录是否还被计入。',
  },
  library: {
    site: '校园图书馆', page: '馆藏检索', user: '按书名精确查询', field: '书名', column: 'title',
    options: books.map(byTitle), events: ['error'], layers: ['length', 'binding', 'redact', 'log'],
    guide: '分别开启「错误脱敏」和「参数化查询」，比较报错次数和对外暴露的信息。',
  },
}
