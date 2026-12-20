import { describe, isStored, labels, type Entry, type Layer, type Lesson } from './catalog.ts'
import type { Summary } from '../sql-cases/defenseResult.ts'
import { sourceFor, formatted } from './source.ts'
import { encodeText } from '../xss-cases/simulation.ts'

export interface Request {
  lesson: Lesson
  rows: Entry[]
  id: string
  actor: string
  value: string
  incident: boolean
  saved: boolean
  storedNote?: string
}
export const maxInputLength = 24
export const cookie = 'theme=violet'
export const publicSearchError = '暂时无法检索，请稍后重试'
export const sqlTemplates = {
  condition: 'SELECT id, name, course, amount FROM registrations WHERE id = ?;',
  error: 'SELECT DISTINCT course, room FROM registrations WHERE course = ?;',
  stacked: 'SELECT id, score FROM registrations WHERE id = ?;',
  second: 'SELECT SUM(amount) AS total FROM registrations WHERE note = ?;',
}
const internal = [
  ['服务', '报名服务'],
  ['数据表', 'registrations'],
  ['字段', 'course'],
]
const fields = { condition: '报名号', second: '留言', error: '课程名', stacked: '报名号' }
export const literal = (value: string) => "'" + value.replace(/'/g, "''") + "'"
function binding(req: Request, submitted: string) {
  const id = req.lesson.id
  if (id !== 'condition' && id !== 'error' && id !== 'stacked' && id !== 'second') return
  const template = sqlTemplates[id]
  const [prefix, suffix] = template.split('?')
  // Display only. The actual comparison below uses the full value directly.
  return {
    template,
    prefix,
    suffix,
    value: submitted,
    literal: literal(submitted),
    message: '仅按完整' + fields[id] + '匹配。',
  }
}
export const money = (value: number) => '¥' + value.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
const cents = (rows: Entry[]) => rows.reduce((total, row) => total + Math.round(row.amount * 100), 0)
export function noteWrite(record: Entry, parameterized: boolean) {
  const template = 'UPDATE registrations SET note = :note WHERE id = :id;'
  const display = 'UPDATE registrations SET note = ' + literal(record.note) + ' WHERE id = ' + literal(record.id) + ';'
  return { template, display, parameterized, params: { note: record.note, id: record.id } }
}
export function run(req: Request, layers: readonly Layer[]) {
  const { lesson, rows, actor, saved } = req
  const k = lesson.id
  const sql = lesson.topic === 'sql'
  const stored = isStored(lesson)
  const entry = rows.find((row) => row.id === req.id)!
  const source = sourceFor(req, entry)
  const { submitted, event, content, parts } = source
  const input = k === 'rich' ? parts.map((part) => part.text).join('') : content
  const incident = !!event
  const has = (l: Layer) => lesson.layers.includes(l) && layers.includes(l)
  const length = Array.from(submitted).length
  function checkInput() {
    if (saved) return
    if (has('length') && length > maxInputLength) return 'length'
    if (has('format') && !/^[A-Z]\d{3}$/.test(submitted)) return 'format'
    if (has('courseList') && !rows.some((row) => row.course === submitted)) return 'courseList'
  }
  const reason = checkInput()
  const stopped = !!reason
  const rejection = reason
    ? {
        format: '报名号只允许一个大写字母和三位数字。',
        courseList: '完整搜索词不在课程名白名单中。',
        length: '实收 ' + length + ' 个字符，超过 24 个字符上限。',
      }[reason]
    : ''
  const bound = !stopped && (has('bind') || has('reuse'))
  const record = stored && !stopped ? { ...entry, note: submitted } : undefined
  const write = record && !saved ? noteWrite(record, has('saveBind') || !sql) : undefined
  const saveBinding = write?.parameterized ? write : undefined
  const sourceIdMatched = lesson.field !== 'id' || rows.some((row) => row.id === input)
  const altered = sql && incident && sourceIdMatched && !stopped && !bound
  const error = altered && event?.kind === 'error' && submitted.includes("'")
  const details = error && !has('redact') ? internal : []
  const logged = error && has('log')
  const lookup = bound || k === 'second' ? submitted : input
  // The report reads a copy containing the saved note. The source table stays intact.
  const reportRows = k === 'second' && record ? rows.map((row) => (row.id === record.id ? record : row)) : []
  const matchedCourse = k !== 'reflected' || entry.course === input
  // No expressions or markup are evaluated. Only a fixed event selected in the UI
  // can change a simulated decision; every run works from a fresh table snapshot.
  const expectedSql = sql
    ? sqlTemplates[k as keyof typeof sqlTemplates].replace('?', () =>
        literal(k === 'second' || k === 'error' ? submitted : input),
      )
    : undefined
  function matchingRows(): Entry[] {
    if (stopped || error) return []
    if (!sql) return matchedCourse ? [entry] : []
    if (k === 'second')
      return altered && event?.kind === 'second' ? reportRows : reportRows.filter((row) => row.note === lookup)
    if (altered && event?.kind === 'condition') return rows.filter((row) => row.course === event.course)
    return rows.filter((row) => row[lesson.field] === lookup)
  }
  const affectedRows = matchingRows()
  const personal = k === 'condition' || k === 'second'
  const denied: Entry[] = []
  const knownRooms = new Set<string>()
  const shown = affectedRows.filter((row) => {
    if (personal && has('owner') && row.name !== actor) {
      denied.push(row)
      return false
    }
    // All matches for the course lookup share the same course name.
    if (k === 'error') {
      if (knownRooms.has(row.room)) return false
      knownRooms.add(row.room)
    }
    return true
  })
  const foreign = k === 'condition' ? shown.filter((row) => row.name !== actor) : []
  // Only the aggregate is sent to the student. The explanation shows its contributing rows.
  const matchingNotes = reportRows.filter((row) => row.note === submitted)
  const expected = matchingNotes.filter((row) => row.name === actor)
  const excess = k === 'second' ? shown.filter((row) => row.note !== submitted || row.name !== actor) : []
  const report =
    k === 'second' && !stopped
      ? {
          expected,
          matchedNotes: matchingNotes.length,
          excess,
          total: cents(shown) / 100,
          target: cents(expected) / 100,
          delta: cents(excess) / 100,
        }
      : undefined
  const proposal = event?.kind === 'stacked' ? event.score : entry.score
  const requested = event?.kind === 'stacked' && altered && affectedRows.length > 0
  const written = requested && !has('readOnly')
  const audited = requested && has('audit')
  const text = !stopped && has('text')
  const sanitized = !stopped && !text && has('sanitize')
  // The lesson distinguishes the submitted data from a separate page component.
  // A structured value alone never executes. Only the predefined component can
  // consume the additional fields. No input is evaluated or parsed as code.
  const widget =
    event && !stopped && !text && !sanitized
      ? event.kind === 'stored'
        ? '留言通知组件'
        : event.kind === 'reflected' && matchedCourse
          ? '搜索结果组件'
          : event.kind === 'dom'
            ? '报名卡预览组件'
            : undefined
      : undefined
  const policy = !!widget && has('csp')
  const ran = !!widget && !policy
  const changed = ran && event?.kind === 'reflected' && matchedCourse
  const noticeText =
    event?.kind === 'stored' && ran
      ? event.message
      : event?.kind === 'rich' && !stopped && !text && !sanitized
        ? event.message
        : ''
  const fake = !!noticeText
  const originalRoom = matchedCourse ? entry.room : '没有匹配课程'
  const room = changed ? event.room : originalRoom
  const exposedId = ran && k === 'dom' && !has('minimize')
  const exposedCookie = ran && k === 'dom' && !has('http')
  const exposed = Number(exposedId) + Number(exposedCookie)
  const display = text ? submitted : input
  const dom = k === 'dom'
  const html = text ? encodeText(submitted) : sanitized ? formatted(parts) : submitted
  const impact =
    (report ? excess.length : foreign.length) +
    details.length +
    Number(written) +
    Number(changed) +
    Number(fake) +
    exposed
  const checks = lesson.layers.map((key) => {
    let status = '未执行',
      effective = false
    if (key === 'format' || key === 'length' || key === 'courseList') {
      if (saved) status = '已存留言，跳过入口'
      else if (reason === key) status = '已在入口拒绝'
      else if (key === 'length') status = length + ' / 24 字符，放行'
      else if (!reason) status = key === 'courseList' ? '课程名在名单中' : '格式符合要求'
      effective = incident && reason === key
    } else if (!stopped) {
      switch (key) {
        case 'saveBind':
          status = saved ? '已存留言，无需再保存' : '已绑定保存，报表需单独保护'
          break
        case 'bind':
        case 'reuse':
          status = '整段绑定为一个值'
          effective = incident
          break
        case 'owner':
          status = denied.length ? '过滤 ' + denied.length + ' 条他人记录' : shown.length ? '均属本人' : '无记录可核对'
          effective = !!denied.length
          break
        case 'readOnly':
          status = requested ? '拒绝改分，保留原分数' : '只读查询已放行'
          effective = requested
          break
        case 'audit':
          status = audited ? '已记录改分尝试' : '没有改分请求'
          break
        case 'redact':
          status = error ? '已隐藏 ' + internal.length + ' 项详情' : '未发生错误'
          effective = error
          break
        case 'log':
          status = logged ? '已记录解析异常' : '未发生错误'
          break
        case 'text':
          status = k === 'dom' ? '只写入文字' : k === 'rich' ? '只保留文字，排版丢失' : '已按纯文本展示'
          effective = incident && k !== 'rich'
          break
        case 'csp':
          status = policy ? '阻止内联组件运行' : fake ? '通知区无需脚本即可显示' : '没有额外的组件调用'
          effective = policy
          break
        case 'sanitize':
          status = text ? '已按纯文本处理' : incident ? '移除通知区，保留正文格式' : '保留正文格式'
          effective = incident && !text
          break
        case 'http':
          status = k === 'dom' && ran ? '已阻止读取 Cookie' : '未涉及 Cookie 读取'
          effective = k === 'dom' && ran
          break
        case 'minimize':
          status = '预览不显示报名号'
          effective = ran
          break
      }
    }
    return { ...describe(lesson, key), on: has(key), effective: has(key) && effective, status }
  })
  const metrics: Record<string, number> =
    k === 'second'
      ? { 计入: shown.length, 多计金额: report?.delta ?? 0, 多计笔数: report?.excess.length ?? 0 }
      : personal
        ? { 匹配: affectedRows.length, 返回: shown.length, 泄露: foreign.length }
        : k === 'stacked'
          ? { 写入请求: +requested, 审计: +audited, 改分: +written }
          : k === 'error'
            ? { 报错: +error, 日志: +logged, 泄露: details.length }
            : k === 'dom'
              ? { 组件运行: +ran, 暴露项: exposed }
              : k === 'rich'
                ? { 脚本执行: 0, 通知区: +fake }
                : { 组件运行: +ran, [k === 'reflected' ? '地点改动' : '假通知']: +(changed || fake) }
  return {
    req: incident === req.incident ? req : { ...req, incident },
    source,
    record,
    sourceIdMatched,
    noticeText,
    k,
    sql,
    dom,
    entry,
    stored,
    input,
    submitted,
    length,
    stopped,
    rejection,
    reason,
    matchedCourse,
    originalRoom,
    altered,
    bound,
    personal,
    error,
    details,
    logged,
    affectedRows,
    report,
    shown,
    denied,
    foreign,
    requested,
    proposal,
    written,
    audited,
    text,
    sanitized,
    widget,
    policy,
    ran,
    changed,
    fake,
    room,
    exposedId,
    exposedCookie,
    exposed,
    display,
    html,
    impact,
    checks,
    metrics,
    minimized: has('minimize'),
    expectedSql,
    write,
    saveBinding,
    binding: bound ? binding(req, submitted) : undefined,
  }
}
export type Result = ReturnType<typeof run>

export function explain(r: Result): Summary {
  const { req, entry, k, sql, impact } = r
  const { actor, lesson } = req
  const incident = !!r.source.event
  const risk = sql ? '查询结构仍有风险' : '页面仍按结构解析输入'
  const fix = describe(lesson, lesson.layers[0]).title
  const issue = {
    tone: 'warn' as const,
    title: r.fake && !r.ran ? '留言标签形成独立通知区' : r.ran ? '页面组件仍在读取外部字段' : risk,
    note: '建议使用「' + fix + '」保护' + (sql ? '查询结构。' : '页面内容。'),
  }
  if (r.stopped)
    return {
      tone: 'safe',
      title: '请求已在入口拦截',
      note: r.rejection,
      query: {
        tone: 'neutral',
        title: '后续步骤未执行',
        note: r.stored ? '留言没有保存。' : '本次请求没有进入后续处理。',
      },
    }
  if (incident && !r.sourceIdMatched)
    return {
      tone: 'neutral',
      title: '未匹配到报名号',
      note: '找不到这笔报名，未执行附加操作。',
    }
  if (r.report && r.report.excess.length)
    return {
      tone: 'risk',
      title: r.report.delta
        ? '费用报表多计 ' + money(r.report.delta)
        : '费用报表多计了 ' + r.report.excess.length + ' 笔报名',
      note: r.altered
        ? '保存留言时金额未变。生成报表时多算了 ' + r.report.excess.length + ' 笔费用。'
        : '报表匹配了相同留言下的其他学生费用。',
      query: r.altered ? issue : { tone: 'warn', title: '留言相同，归属不同', note: '按留言筛选后还需核对报名人。' },
    }
  if (r.foreign.length)
    return {
      tone: 'risk',
      title: '返回了 ' + r.foreign.length + ' 条他人报名记录',
      note: r.altered ? '本次查询按课程筛选，同课学生的记录也被返回。' : actor + '看到了其他学生的课程和报名费。',
      query: r.altered
        ? issue
        : { tone: 'neutral', title: '查询结构未改变', note: '按编号或留言匹配后仍需核对报名人。' },
    }
  if (r.denied.length)
    return {
      tone: 'safe',
      title: r.report ? '访问授权过滤了他人费用' : '访问授权阻止了越权读取',
      note: r.report
        ? '排除他人费用后，合计 ' + money(r.report.total) + '。'
        : '拦下 ' + r.denied.length + ' 条他人记录，返回 ' + r.shown.length + ' 条。',
      query: r.altered ? issue : undefined,
    }
  if (!incident)
    return {
      tone: 'neutral',
      title: sql ? (r.shown.length ? '正常查询' : '未匹配报名记录') : '正常展示',
      note: sql
        ? r.report
          ? '按已存留言汇总，合计 ' + money(r.report.total) + '。'
          : '按' + labels[lesson.field] + '精确匹配。'
        : r.stored
          ? '查看者只看到留言内容，没有额外通知。'
          : r.matchedCourse
            ? '页面与原始记录一致。'
            : '搜索词已回显，未匹配课程。',
    }
  if (r.bound)
    return {
      tone: 'safe',
      title: '参数化查询已阻止注入',
      note: r.report
        ? '按完整留言匹配 ' + r.shown.length + ' 笔，合计 ' + money(r.report.total) + '。'
        : '整段输入只作为' + labels[lesson.field] + '，匹配 ' + r.shown.length + ' 条。',
      query: {
        tone: 'safe',
        title: 'SQL 结构已保护',
        note: k === 'second' ? '已存留言在生成报表时也按参数绑定。' : '模板和数据分开传递，输入无法添加指令。',
      },
    }
  if (r.report)
    return {
      tone: 'neutral',
      title: '合计未变',
      note: '当前记录没有产生额外费用，换一组报名记录再核对。',
      query: issue,
    }
  if (r.personal)
    return {
      tone: 'neutral',
      title: '未返回他人记录',
      note: '本次表内没有其他学生符合条件，不能据此判定防御生效。',
      query: issue,
    }
  if (r.error)
    return {
      tone: impact ? 'risk' : 'safe',
      title: impact ? '检索失败，泄露了 ' + r.details.length + ' 项信息' : '脱敏阻止了信息泄露',
      note:
        (impact ? actor + '没有查到教室，却看到了服务名、数据表和字段名。' : '查询仍报错，只向学生显示通用提示。') +
        (r.logged ? '异常日志已记录。' : ''),
      query: issue,
    }
  if (k === 'stacked')
    return {
      tone: r.written ? 'risk' : r.requested ? 'safe' : 'neutral',
      title: r.written ? '成绩被改写' : r.requested ? '只读权限阻止了改分' : '未匹配到报名号',
      note: r.requested
        ? entry.name +
          '的成绩' +
          (r.written ? '从 ' + entry.score + ' 分变为 ' + r.proposal + ' 分。' : '保留 ' + entry.score + ' 分。') +
          (r.audited ? '已记录改分尝试。' : '')
        : '没有对应记录，本次未写入。',
      query: issue,
    }
  if (r.text || r.sanitized)
    return {
      tone: 'safe',
      title: r.sanitized ? '附加通知区已移除' : '输入已按文本展示',
      note: r.sanitized
        ? '允许的文字格式已保留，通知区已移除。'
        : k === 'rich'
          ? '格式标记按原文显示，样式不再生效。'
          : '输入按文字展示，页面组件没有使用其中的附加字段。',
      query: {
        tone: 'safe',
        title: '本次防御成功',
        note: r.stored ? '保存的原文未修改，每次展示都要处理。' : '页面结构保持不变。',
      },
    }
  if (r.policy && !r.fake)
    return {
      tone: 'safe',
      title: '内容安全策略已阻止组件运行',
      note: '浏览器拒绝运行没有许可的内联组件。',
      query: issue,
    }
  if (r.k === 'reflected' && !r.matchedCourse)
    return {
      tone: 'warn',
      title: '未找到课程',
      note: '页面没有教室栏，地点未改变。',
      query: issue,
    }
  if (r.changed)
    return {
      tone: 'risk',
      title: '页面上的教室被替换',
      note: r.matchedCourse
        ? '学生会看到错误地点。报名表中的教室仍为 ' + entry.room + '。'
        : '课程名称未匹配，页面却显示了教室。',
      query: issue,
    }
  if (r.fake)
    return {
      tone: 'risk',
      title: r.k === 'rich' ? '留言中多出了通知区' : '页面出现假通知',
      note:
        r.k === 'rich'
          ? '这段内容来自留言中的 <aside>，没有执行脚本。'
          : actor + '打开' + entry.name + '的留言时，页面组件将 notice 字段显示成通知。',
      query: issue,
    }
  return {
    tone: r.exposed === 2 ? 'risk' : r.exposed ? 'warn' : 'safe',
    title: r.exposed === 2 ? '2 项信息可被读取' : r.exposed ? '部分防护生效，仍暴露 1 项' : '本次未暴露资料',
    note:
      r.exposed === 2
        ? '报名号和偏好 Cookie 均可被读取。'
        : r.exposedId
          ? 'Cookie 已保护，页面报名号仍可被读取。'
          : r.exposedCookie
            ? '页面未提供报名号，Cookie 仍可被读取。'
            : '报名号未下发，HttpOnly 保护了偏好 Cookie。',
    query: issue,
  }
}
