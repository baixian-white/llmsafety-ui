import {
  activities, attendees, books, courses, gradeTargets, markers, scenarios,
  type CampusCase, type Marker, type Protection, type Sample,
} from './catalog.ts'
import type { Tone } from '../order-lesson/lesson.ts'

type Summary = { title: string; note: string; tone: Tone }
type Row = { cells: string[]; state: 'match' | 'leak' | 'denied' | ''; outcome: string }
type Effect = { status: string; effective: boolean }
type Context = {
  event: Marker | null; altered: boolean; lookup: string; has: (key: Protection) => boolean
}
type Report = {
  summary: Summary; explanation: string; stage: string; hint: string; final: string
  headers: string[]; rows: Row[]; metrics: Record<string, number | string>
  effects: Partial<Record<Protection, Effect>>
}
const status = (text: string, effective = false): Effect => ({ status: text, effective })
const verdict = (tone: Tone, title: string, note: string): Summary => ({ tone, title, note })
const missing = (field: string) => verdict('neutral', '没有匹配的' + field, '整段文字只作为查询值，未触发预设事件。')

// Always start from the original grade sheet. A run is a snapshot, never a
// mutation of the fixture or the next run's baseline.
function grades(ctx: Context) {
  const course = courses.find(c => c.id === ctx.lookup)
  // The read never changes a score. Only a fixture with a separate write
  // operation, a matching record, and permission can change this snapshot.
  const proposed = ctx.event === 'raise' || ctx.event === 'lower' ? gradeTargets[ctx.event] : undefined
  const requested = ctx.altered && proposed !== undefined && !!course
  const denied = requested && ctx.has('readOnly')
  const changed = requested && !denied
  const permission = !requested ? 'unused' : denied ? 'denied' : 'allowed'
  const logged = requested && ctx.has('audit')
  const score = changed ? proposed : course?.score
  const journal = logged ? '审计已记录' + (denied ? '拒绝写入' : '成绩变更') : ''
  const summary = changed
    ? verdict('risk', '查询引发了额外写入', '查分服务的数据库账号有写权限，林晓的《' + course.title + '》从 ' +
      course.score + ' 分变成 ' + proposed + ' 分。' + (logged ? '审计只记录了这次变更。' : ''))
    : denied ? verdict('warn', '只读权限拦下了改分', '查分仍然成功，成绩保持 ' + score + ' 分。查询结构已被改变，仍需参数化。')
    : course ? verdict('neutral', '只读取成绩', course.title + '为 ' + score + ' 分，数据库没有收到写入请求。')
    : ctx.altered ? verdict('warn', '未找到对应课程', '查询结构已被改变，但该课程号没有对应记录。')
    : missing('课程')
  const report: Report = {
    summary,
    explanation: ctx.altered ? '查分只会读取成绩。程序拼接输入时，误把“改为 ' + proposed + ' 分”当作独立的写入操作。'
      : '按课程号读取林晓的成绩，正常查分不需要写入权限。',
    stage: requested ? '核对数据库账号权限' : '核对成绩单',
    hint: changed ? '可读写，允许改分' : denied ? '只读，拒绝改分' : '没有写入请求',
    final: [changed ? course.id + ' 从 ' + course.score + ' 分改为 ' + score + ' 分' : denied ? course.id + ' 仍为 ' + score + ' 分' :
      course ? '读到 ' + course.score + ' 分，未写入' : '未匹配课程，未改分', journal].filter(Boolean).join(' · '),
    headers: ['课程号', '课程', '原分数', '拟写入', '最终分数'],
    rows: courses.map(row => {
      const selected = row === course
      return {
        cells: [row.id, row.title, String(row.score), selected && requested ? String(proposed) : '—'],
        state: !selected ? '' : changed ? 'leak' : denied ? 'denied' : 'match',
        outcome: String(selected ? score : row.score),
      }
    }),
    metrics: { 写入请求: +requested, 审计: +logged, 改分: +changed },
    effects: {
      readOnly: status(denied ? '拒绝 1 次写入' : '无写入请求', denied),
      audit: status(logged ? '已记录，不能阻止写入' : '没有改分尝试'),
    },
  }
  return { ...report, card: { kind: 'grades' as const, course, changed, denied, requested, score, proposed, journal, permission } }
}

function enrollment(ctx: Context) {
  const activity = activities.find(a => a.title === ctx.lookup)
  const filtered = ctx.has('view')
  const capacity = attendees.length
  const rows: Row[] = !activity ? [] : attendees.map((name, index) => {
    const active = index < activity.confirmed
    const counted = active || (ctx.altered && !filtered)
    return {
      cells: [name, active ? '已确认' : '已取消', active ? '有效报名' : filtered ? '视图排除' : counted ? '未检查状态' : '状态不符'],
      state: active ? 'match' : counted ? 'leak' : filtered ? 'denied' : '',
      outcome: active ? '计入' : counted ? '误计' : '不计入',
    }
  })
  const count = rows.filter(row => row.state === 'match' || row.state === 'leak').length
  const extra = rows.filter(row => row.state === 'leak').length
  const available = capacity - count
  const excluded = activity && filtered ? capacity - activity.confirmed : 0
  const summary = !activity ? ctx.altered ? verdict('warn', '活动名称未匹配', '状态限制被移除，但该活动不存在。') : missing('活动')
    : extra ? verdict('risk', '误计 ' + extra + ' 人，活动显示已满',
      '实际还有 ' + (capacity - activity.confirmed) + ' 个名额。' + (ctx.has('readOnly') ? '统计只读取数据，只读权限无法纠正结果。' : '已取消的报名也算在内，影响其他同学报名。'))
    : ctx.altered ? verdict('warn', '有效报名视图排除了取消记录', '名额恢复正确，但原查询仍丢失状态限制。参数化可以保护查询结构。')
    : verdict('neutral', '剩余 ' + available + ' 个名额', '只统计已确认的报名，取消报名不会占用名额。')
  const report: Report = {
    summary,
    explanation: ctx.altered ? '输入改变了统计条件，查询不再核对报名状态。原始报名记录没有改动。'
      : '同时核对活动名称和报名状态，只统计已确认的记录。',
    stage: '逐笔统计报名', hint: activity ? '计入 ' + count + ' 人' : '没有匹配活动',
    final: !activity ? '未找到活动，不显示名额' : '限额 ' + capacity + ' 人，剩余 ' + available + ' 个名额',
    headers: ['报名人', '状态', '判断依据', '统计结果'], rows,
    metrics: { 计入: activity ? count : '—', 剩余: activity ? available : '—', 误计: extra },
    effects: {
      readOnly: status(activity ? '只读统计，允许执行' : '无写入请求'),
      view: status(excluded ? '排除 ' + excluded + ' 条取消记录' : '无记录可过滤', !!excluded && ctx.altered),
    },
  }
  return { ...report, card: { kind: 'enrollment' as const, activity, count, extra, capacity, available, filtered } }
}

const details = [['内部服务', '馆藏服务'], ['数据表', '图书目录'], ['字段', '书名']] as const
function library(ctx: Context) {
  // A missing end marker exists only in the classroom diagram. Never
  // parse a typed title for SQL syntax or infer an event from its content.
  const error = ctx.event === 'error' && ctx.altered
  const redacted = error && ctx.has('redact')
  const logged = error && ctx.has('log')
  const exposed = error && !redacted ? details.length : 0
  const book = !error ? books.find(b => b.title === ctx.lookup) : undefined
  const summary = exposed ? verdict('risk', '报错泄露了 ' + exposed + ' 项内部信息',
    logged ? '内部日志记录了错误，但页面仍显示内部细节。' : '书名没有闭合，检索未执行。服务端把内部错误详情直接发给了读者。')
    : redacted ? verdict('warn', '错误脱敏隐藏了内部信息', '检索仍然失败。脱敏只控制对外提示，参数化才能防止本例中的查询结构变化。')
    : book ? verdict('neutral', '找到《' + book.title + '》', book.stock ? '当前有 ' + book.stock + ' 本可借。' : '馆藏存在，目前都已借出。')
    : missing('图书')
  const report: Report = {
    summary,
    explanation: error ? '解析器读到末尾，仍找不到书名的结束标记。查询在解析时停止，还没有检索馆藏。'
      : '按书名精确检索馆藏，只向读者返回借阅信息。',
    stage: error ? '服务端处理错误' : '匹配馆藏',
    hint: error ? (redacted ? '脱敏后再返回' : '直接转发内部详情') : '匹配 ' + (book ? 1 : 0) + ' 本书',
    final: error ? (redacted ? '只显示通用提示' : '读者看到了 ' + exposed + ' 项内部信息') + (logged ? ' · 已记录错误类型' : '')
      : book ? '返回馆藏信息' : '正常完成检索，没有匹配书名',
    headers: error ? ['内部信息', '错误详情', '读者页面'] : ['书名', '作者', '可借', '检索结果'],
    rows: error ? details.map(cells => ({ cells: [...cells], state: redacted ? 'denied' : 'leak', outcome: redacted ? '隐藏' : '泄露' }))
      : books.map(b => ({ cells: [b.title, b.author, b.stock + ' 本'], state: b === book ? 'match' : '', outcome: b === book ? '返回' : '—' })),
    metrics: { 报错: +error, 日志: +logged, 泄露: exposed },
    effects: {
      redact: status(redacted ? '隐藏 ' + details.length + ' 项内部信息' : '无错误需处理', redacted),
      log: status(logged ? '已记录书名解析错误' : '没有发生异常'),
    },
  }
  // Keep internal diagnostics out of the reader-facing response after redaction.
  const visibleDetails = exposed ? details : []
  const message = exposed ? '书名缺少结束标记，检索未执行。' : ''
  return { ...report, card: { kind: 'library' as const, book, error, redacted, logged, message, visibleDetails } }
}

const run = { grades, enrollment, library }

export function evaluateCase(id: CampusCase, sample: Sample, enabled: readonly Protection[] = []) {
  const config = scenarios[id]
  const has = (key: Protection) => config.layers.includes(key) && enabled.includes(key)
  const input = sample.input.trim()
  const event = sample.event && config.events.includes(sample.event) ? sample.event : null
  const submitted = event ? input + ' · ' + markers[event] : input
  const size = Array.from(submitted).length
  const invalid = has('format') && !/^K[0-9]{3}$/.test(submitted)
  const stopped = invalid || (has('length') && size > 16)
  const bound = !stopped && has('binding')
  const altered = !!event && !stopped && !bound
  const lookup = stopped ? '' : bound ? submitted : input
  const report = run[id]({ event, altered, lookup, has })
  const effects: Report['effects'] = {
    ...report.effects,
    length: status(size + ' / 16 字符，放行'),
    format: status('课程号格式正确'),
    binding: status('已按完整' + config.field + '匹配', !!event && bound),
  }
  if (stopped) {
    const reason = invalid ? '只接受 K 加三位数字，当前内容不符合课程号格式。' : '共 ' + size + ' 个字符，超过 16 个字符的上限。'
    report.summary = verdict('safe', '入口校验拒绝了请求', reason + '没有生成 SQL。')
    for (const key of config.layers) effects[key] = status('未执行')
    effects[invalid ? 'format' : 'length'] = status('已在入口拒绝', true)
  } else if (event && bound) {
    report.summary = verdict('safe', '参数化查询固定了结构',
      '整段输入作为一个' + config.field + '，没有匹配记录。' +
      ({ grades: '未产生写入请求。', enrollment: '不再错误统计报名。', library: '检索没有报错。' }[id]))
  }
  if (bound) report.explanation = '先固定 SQL 模板，再把「' + submitted + '」整体绑定到问号位置。'
  return { ...report, input, event, submitted, size, altered, stopped, bound, effects }
}
export type CampusResult = ReturnType<typeof evaluateCase>
