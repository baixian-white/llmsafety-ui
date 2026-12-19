export const topics = [
  { id: 'scope', title: '数据泄露', hint: '多看到了哪些记录？', impact: '查询范围扩大', method: '限制可读范围' },
  { id: 'tamper', title: '数据篡改', hint: '哪一项内容被改动？', impact: '记录内容被改写', method: '使用只读账号' },
  { id: 'loss', title: '数据丢失', hint: '原记录还能查到吗？', impact: '原记录不再可用', method: '使用只读账号' },
] as const
export type Topic = typeof topics[number]['id']

export interface Scene {
  id: 'books' | 'authors' | 'courses' | 'accounts'
  title: string
  hint: string
  field: string
  table: string
  column: string
  rows: [string, string][]
  targets: Partial<Record<Topic, number>>
  altered: string
}

// The SQL panel only shows normal, read-only examples from this fixed catalog.
export const scenes: Scene[] = [
  {
    id: 'books', title: '图书检索', hint: '按书名查找馆藏', field: '书名',
    table: 'books', column: 'title', targets: { scope: 1, tamper: 0, loss: 2 }, altered: '待核对书名',
    rows: [['B01', "Charlotte's Web"], ['B02', '小王子'], ['B03', '海底两万里']],
  },
  {
    id: 'authors', title: '作者查询', hint: '按姓名查找作者', field: '姓名',
    table: 'authors', column: 'name', targets: { scope: 2, tamper: 1, loss: 0 }, altered: '佚名',
    rows: [['A01', '冰心'], ['A02', "Eugene O'Neill"], ['A03', '老舍']],
  },
  {
    id: 'courses', title: '选课系统', hint: '按课程名查询课程', field: '课程名',
    table: 'courses', column: 'name', targets: { scope: 0, tamper: 2, loss: 1 }, altered: '课程已更名',
    rows: [['C01', '数据库原理'], ['C02', '计算机网络'], ['C03', "Children's Literature"]],
  },
  {
    id: 'accounts', title: '模拟登录', hint: '登录后查看本人资料', field: '校园昵称',
    table: 'profiles', column: 'nickname', targets: { scope: 0 }, altered: '',
    rows: [['U01', '小林'], ['U02', '小乔'], ['U03', '小夏']],
  },
]

interface Story {
  title: string
  task: string
  harm: string
  question: string
  choices: [string, string, string]
  answer: number
  takeaway: string
}

// Ordered by impact, so each scene tells one story from normal operation to protection.
const stories: Record<string, Story> = {
  'accounts-scope': {
    title: '登录后，个人中心该显示谁的资料？',
    task: '选择一个虚构身份模拟校园登录，核对个人中心返回的资料。',
    harm: '登录只确认了身份。个人中心还应按已核验的用户编号限制资料范围，避免显示同学的资料。',
    question: '已经通过身份核验，如何保证个人中心只显示本人的资料？',
    choices: ['隐藏多余的行', '按已核验的身份限制可读记录', '缩短昵称'], answer: 1,
    takeaway: '身份核验确认你是谁，授权决定你能读取哪些记录。两者都要在服务端落实。',
  },
  'books-scope': {
    title: '只查《小王子》，为什么会多出两本书？',
    task: '读者只想借《小王子》。正常情况下，图书馆系统只应返回这一本。',
    harm: '原本只需要一本书的资料。若换成私人借阅记录，多返回的内容就可能暴露其他读者的信息。',
    question: '为什么模拟注入后多出了两本书？',
    choices: ['另外两本书同名', '输入改变了筛选条件', '馆藏新增了两本书'], answer: 1,
    takeaway: '馆藏没变，改变的是筛选范围。把指令和值分开，能防止输入改变查询逻辑。',
  },
  'books-tamper': {
    title: '同一个编号，书名却变了',
    task: '读者想借英文版《夏洛的网》。先记住它的馆藏编号和完整书名。',
    harm: '馆藏编号没变，书名却被改写了。读者按原书名检索时，可能找不到这本书。',
    question: '检索页面需要怎样的数据库权限？',
    choices: ['可修改全部图书', '可删除书目', '只读所需的书目'], answer: 2,
    takeaway: '检索只需要读权限。查询账号没有写权限时，就无法改动书名。',
  },
  'books-loss': {
    title: '借阅单上的书不见了',
    task: '图书馆准备办理《海底两万里》的借阅手续。先确认它的馆藏记录。',
    harm: '模拟事件中，馆藏记录被删除。书可能仍在架上，但系统无法按原记录办理借阅。',
    question: '如果记录已经丢失，怎样恢复它？',
    choices: ['从可靠备份恢复并核对', '只隐藏错误提示', '多刷新几次页面'], answer: 0,
    takeaway: '防护能预防新的问题。已经丢失的记录，需要从经过验证的备份中恢复并核对。',
  },
  'authors-scope': {
    title: '只需要《茶馆》的作者资料',
    task: '为读书会制作作者卡，只需要老舍的资料。先记住正常查询返回的作者编号。',
    harm: '两位无关作者的资料也被返回。若资料包含未公开联系方式，就可能造成隐私泄露。',
    question: '哪两条资料超出了原来的范围？',
    choices: ['A01 和 A02', 'A02 和 A03', 'A01 和 A03'], answer: 0,
    takeaway: '老舍对应 A03。系统还应在服务端限制可读范围，避免无关资料被返回。',
  },
  'authors-tamper': {
    title: '节目单上的作者署名错了',
    task: '校园戏剧节需要核对剧作家姓名，姓名中的撇号也要保留。',
    harm: '原作者的姓名被替换成“佚名”。后续生成的节目单可能因此错误署名。',
    question: '哪一项最能说明这条记录发生了篡改？',
    choices: ['姓名中有撇号', '同一编号的姓名发生变化', '姓名使用了英文'], answer: 1,
    takeaway: '要核对同一编号的前后内容。合法姓名里的标点本身不能证明发生了注入。',
  },
  'authors-loss': {
    title: '缺少作者档案的读书会',
    task: '你要核对《繁星》的作者信息。先查“冰心”，确认正常结果。',
    harm: '模拟事件中，作者档案已经丢失。书目还在，作者介绍页面却无法显示相应资料。',
    question: '实际系统里，只看到零条结果，能断定记录被删除了吗？',
    choices: ['能，零条就等于删除', '能，只要页面正常打开', '不能，还要核对条件、权限和审计记录'], answer: 2,
    takeaway: '此处的删除是已知的预设事件。实际排查时还要检查输入、访问权限和历史记录。',
  },
  'courses-scope': {
    title: '只核对一门课的编号',
    task: '教务员要核对“数据库原理”的编号。先看看按完整课程名查询会返回什么。',
    harm: '查询返回了额外课程。如果其中包含未发布的安排，学生就可能提前看到内部信息。',
    question: '怎样限制一名学生能看到的课程？',
    choices: ['只在页面隐藏课程', '把全部数据交给浏览器筛选', '由服务端检查权限，限制返回范围'], answer: 2,
    takeaway: '参数化查询保护查询逻辑。服务端的权限检查还要决定谁有权查看哪些内容。',
  },
  'courses-tamper': {
    title: '选修课名称被改写',
    task: '交换生想选修英文版儿童文学课。先核对课程编号和英文全名。',
    harm: '同一门课在目录中显示了错误名称，学生可能因此误选或漏选。',
    question: '怎样降低查询页面误改课程的风险？',
    choices: ['只授予查询所需的读取权限', '刷新课程页面', '只更改页面标题'], answer: 0,
    takeaway: '查询页面不需要改课权限。按职责分配最小权限，可以缩小潜在损害。',
  },
  'courses-loss': {
    title: '选课时找不到计算机网络',
    task: '学生准备选修“计算机网络”。先确认课程目录中原本有这门课。',
    harm: '模拟事件中，目录记录被删除。学生无法通过这条记录继续选课。',
    question: '哪种措施能在课程记录丢失后帮助恢复？',
    choices: ['仅切换页面主题', '定期备份并验证恢复流程', '永久隐藏失败提示'], answer: 1,
    takeaway: '应先限制不必要的写入和删除权限，再准备可验证的备份，以便发生故障后恢复。',
  },
}

export const lessons = scenes.flatMap(scene => topics.flatMap(topic => {
  const id = scene.id + '-' + topic.id
  const target = scene.targets[topic.id]
  if (target === undefined) return []
  return [{ id, scene, topic, target, value: scene.rows[target][1], story: stories[id] }]
}))
export type Lesson = typeof lessons[number]
export const startId = lessons[0].id
export function withTarget(l: Lesson, target: number): Lesson {
  if (!l.scene.rows[target]) return l
  return { ...l, target, value: l.scene.rows[target][1] }
}
