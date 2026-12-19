import { example, type Safeguard } from '../sql-lab/lesson.ts'
import type { Lesson as SqlLesson } from '../sql-lab/catalog.ts'
import type { Lesson as XssLesson } from '../xss-lab/catalog.ts'
import type { Defense } from '../xss-lab/useXssLab.ts'

export interface Incident {
  id: string
  title: string
  role: string
  action: string
  sequence: string[]
  detail: string
  frames: string[]
  trace: string[]
}

export function sqlStory(lesson: SqlLesson): Incident {
  const { scene, target, topic, value } = lesson
  const [id] = scene.rows[target]
  const others = scene.rows.filter(([key])=>key !== id).map(([key])=>key).join('、')
  const scope = topic.id === 'scope'
  const loss = topic.id === 'loss'
  const account = scene.id === 'accounts'
  const title = scope ? (account ? '个人中心出现他人资料' : '单条检索返回多条记录')
    : loss ? '原记录从目录消失' : scene.field + '被改写'
  return {
    id:'SQL-' + id + '-' + (scope ? '01' : loss ? '03' : '02'),
    title,
    role:account ? '已登录的学生' : scene.id === 'courses' ? '选课学生' : '图书馆读者',
    action:account ? '打开个人中心' : scene.id === 'courses' ? '打开选课目录' : '提交检索',
    sequence:[
      '已载入 · ' + (account ? '个人资料请求' : scene.title + '请求') + '与数据库响应',
      '请求目标 · ' + id + '，期望 1 条',
      scope ? '数据库记录 · 精确筛选未生效' : '权限检查 · 允许' + (loss ? '删除' : '写入'),
      scope ? '比对记录 · ' + id + ' 匹配，' + others + ' 不匹配' : '复查编号 · ' + id,
      scope ? '实际响应 · 3 条，超出 2 条' : loss ? '实际响应 · 0 条' : '实际响应 · ' + scene.altered,
    ],
    detail:scope ? '预设事件中，应用混淆了输入和查询指令。核对本次返回的编号。'
      : '预设事件中，查询服务拥有额外写权限。按编号复查原记录。',
    frames:['接收请求',scope ? '筛选失效' : '核对权限',scope ? '逐行比对' : '复查记录',account ? '查看资料' : '查看结果'],
    trace:[
      '本次请求只应读取「' + value + '」，目标编号为 ' + id + '。',
      scope ? '本次回放中，输入改变了筛选逻辑。只读复查语句按响应编号还原结果集。'
        : '注入事件引发了额外的' + (loss ? '删除' : '修改') + '操作，服务账号有写权限。原 SELECT 只负责读取。',
      scope ? '保留 ' + id + '，再对照另两条记录 ' + others + '。' : '用固定编号 ' + id + ' 再查一次，核对同一条记录。',
      scope ? (account ? others + ' 的资料出现在了 ' + id + ' 的个人中心。' : '仅请求 ' + id + '，却额外收到 ' + others + '。')
        : loss ? id + ' 已从模拟快照中删除。' : id + ' 的' + scene.field + '从「' + value + '」变成了「' + scene.altered + '」。',
    ],
  }
}

export function xssStory({scene:s,impact}:XssLesson): Incident {
  const board = s.id === 'board'
  const preview = s.id === 'preview'
  const change = impact.id === 'change'
  const notice = impact.id === 'notice'
  return {
    id:'XSS-' + {search:'R',board:'S',preview:'D'}[s.id] + {change:'01',notice:'02',privacy:'03'}[impact.id],
    title:change ? s.label + '被替换' : notice ? '页面出现伪造通知' : s.privateLabel + '被读取',
    role:board ? '小林发布 → 小乔查看' : preview ? '活动报名者' : '搜索课程的学生',
    action:board ? '以同学身份打开留言' : preview ? '打开活动预览' : '打开搜索结果',
    sequence:[
      '已载入 · ' + (board ? '留言保存记录与访问回放' : preview ? '标题更新记录与页面快照' : '搜索请求与页面快照'),
      board ? '发布者 · 小林已提交留言' : preview ? '输入来源 · 浏览器地址片段' : '输入来源 · 本次搜索请求',
      board ? '访问者 · 小乔正在查看历史留言' : preview ? '处理位置 · 浏览器中的标题节点' : '处理位置 · 搜索结果页正文',
      '事件记录 · 未授权脚本开始执行',
      '已生成页面快照',
    ],
    detail:board ? '预设事件保存在留言中，切换到另一位同学的视角查看。'
      : preview ? '预设事件发生在浏览器更新页面时。留意页面内容和读取记录。'
      : '预设事件随搜索结果返回。对照课程库中的原始信息。',
    frames:[board ? '保存留言' : preview ? '读取标题' : '接收搜索词', board ? '同学打开' : preview ? '更新页面' : '生成响应','浏览器解析','查看页面'],
    trace:[
      board ? '小林提交留言，讨论区保存了这条记录。' : preview ? '浏览器从地址片段读取标题，未向服务器提交标题。' : '学生发起搜索，服务器接收本次关键词。',
      board ? '小乔打开讨论区，页面读取小林的留言。' : preview ? '前端更新活动标题，页面出现了非预期结构。' : '服务器把提交的内容写回结果页。',
      '预设事件中，浏览器误把内容当作脚本执行。下一步核对页面变化。',
      change ? s.label + '从「' + s.original + '」变为「' + s.changed + '」，后台记录仍是原值。'
        : notice ? '页面多出「' + s.notice + '」，后台没有这条通知。'
        : '页面外观不变，模拟读取记录中出现了' + s.privateLabel + ' ' + s.privateValue + '。',
    ],
  }
}

export function displaySamples(l:XssLesson) {
  return [l.scene.sample, ...{
    search:['计算机网络','数据结构'],
    board:['本周需要交实验报告吗？','请问作业在哪里提交？'],
    preview:['校园读书会','创新成果展'],
  }[l.scene.id]]
}

// Formatting and page incident are independent. These strings only go into text nodes.
export function textExample(value:string) {
  const raw = '<strong>' + value + '</strong>'
  const escape = (s:string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  return {raw,encoded:escape(raw),plain:escape(value)}
}

// Fixed snapshots of the visible result only. The app renders them as code text.
export function pageRecord({scene:s,impact}:XssLesson) {
  if (impact.id === 'privacy') return {
    before:'<span>' + s.privateValue + '</span>',
    after:'<span>' + s.privateValue + '</span>',
    change:'正文未变。模拟读取记录新增「' + s.privateLabel + ' · ' + s.privateValue + '」。',
  }
  const field = '<p>' + s.label + ' · ' + s.original + '</p>'
  return impact.id === 'change' ? {
    before:field,
    after:'<p>' + s.label + ' · ' + s.changed + '</p>',
    change:'页面显示被替换，业务系统中的原始记录没有变化。',
  } : {
    before:field,
    after:field + '\n<aside>' + s.notice + '</aside>',
    change:'页面新增一条通知，业务系统中没有对应的发布记录。',
  }
}

export type ModuleCheck = {
  point: string
  config: string
  check: string
  effect: string
  limit: string
  level: 'protected' | 'limited' | 'remaining'
}

export function sqlCheck(l:SqlLesson, method:Safeguard):ModuleCheck {
  const id = l.scene.rows[l.target][0]
  const scope = l.topic.id === 'scope'
  const policy = scope ? '只允许读取 ' + id : '只读账号 · 禁止修改和删除'
  const action = l.topic.id === 'loss' ? '删除' : '修改'
  const {parameterized} = example(l)
  const structure = '查询结构固定，异常输入整体按一个值匹配。'
  const checks:Record<Safeguard,ModuleCheck> = {
    binding: {
      point:'应用层 · 准备语句', config:parameterized, check:structure,
      effect:scope ? '匹配 0 条 · 无额外返回' : id + ' 保留原值',
      limit:'仍需按身份限制可访问的记录。', level:'protected',
    },
    access: {
      point:'数据访问层 · 授权', config:policy,
      check:scope ? '先核对身份，再限制可见行。其余记录不在授权范围内。' : '服务账号没有' + action + '权限，数据库拒绝写入。',
      effect:scope ? '仅返回 ' + id : action + '被拒绝 · ' + id + ' 保留',
      limit:'影响受限，查询结构仍有风险。', level:'limited',
    },
    both: {
      point:'应用层 + 数据访问层', config:parameterized + '\n' + policy,
      check:'先绑定参数，再核对授权。两道检查分别保护查询结构与数据范围。',
      effect:scope ? '匹配 0 条 · 仅授权 ' + id : '结构固定 · 写入也受限',
      limit:'防护要提前启用，已发生的损害需要另行恢复。', level:'protected',
    },
  }
  return checks[method]
}

export function xssCheck(l:XssLesson, method:Defense):ModuleCheck {
  const s=l.scene
  const kept=l.impact.id === 'change' ? s.original : l.impact.id === 'notice' ? '无假通知' : '未发生模拟读取'
  const checks:Record<Defense,ModuleCheck> = {
    text: {
      point:'输出层 · ' + s.field, config:s.code,
      check:s.id === 'preview' ? '标题被写入文本节点，标签作为原文显示。' : '输出时编码特殊字符，浏览器将内容显示为文字。',
      effect:'只显示文字 · ' + kept, limit:'此处为普通文本位置。链接和富文本需另行处理。', level:'protected',
    },
    policy: {
      point:'浏览器 · 脚本执行许可', config:"Content-Security-Policy: script-src 'self'",
      check:'本例的未授权内联脚本被阻止。格式标签仍能改变样式。',
      effect:'已阻止执行 · ' + kept, limit:'策略是额外防线，仍需要按上下文安全输出。', level:'limited',
    },
    cookie: {
      point:'响应头 · Cookie 属性', config:'Set-Cookie: demo=example; HttpOnly; Secure',
      check:'脚本无法读取这条模拟 Cookie，页面正文仍可被读取或改动。',
      effect:'Cookie 受保护 · 正文仍有风险', limit:'请再验证「' + s.fix + '」，观察页面差异。', level:'remaining',
    },
  }
  return checks[method]
}
