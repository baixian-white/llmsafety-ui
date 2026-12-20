import { formatted } from './source.ts'
import { encodeText } from '../xss-cases/simulation.ts'
import { literal, money, publicSearchError, type Result } from './model.ts'

export type Line = {
  label: string
  value: string
  tone: 'base' | 'change' | 'defense' | 'info' | 'bridge'
  focus?: string
  removed?: string
  reveal?: 1 | 2 | 3
}

const line = (label: string, value: string, tone: Line['tone'] = 'base', focus?: string): Line => ({
  label,
  value,
  tone,
  focus,
})
const output = (label: string, value: string, focus?: string) => line(label, value, 'defense', focus)
const bridge = (label: string, value: string, focus?: string) => line(label, value, 'bridge', focus)
const change = (label: string, value: string, focus?: string) => line(label, value, 'change', focus)
const data = (label: string, value: string, reveal: 1 | 2 | 3 = 3): Line => ({ ...line(label, value, 'info'), reveal })
export function atStep(lines: Line[], step: number) {
  return lines.filter((row) => step >= (row.reveal ?? (row.tone === 'base' ? 1 : 2)))
}
const html = (tag: string, value: string) => '<' + tag + '>' + encodeText(value) + '</' + tag + '>'
const ids = (r: Result) => JSON.stringify(r.shown.map((row) => row.id))
const enabled = (r: Result, key: string) => r.checks.some((c) => c.on && c.key === key)

// Snapshots are separate, read-only representations of the fixture results.
// They are rendered only as text, including values from the editable table.
function readNote(r: Result) {
  if (!r.record) return []
  const { id, note } = r.record
  return [
    data('按编号读取', 'SELECT note FROM registrations WHERE id = ' + literal(id) + ';', 2),
    { ...data('读出的原文', note, 2), focus: r.source.event?.extra.trim() },
  ]
}
function queries(r: Result, control: Result): Line[] {
  const { input, k, entry, req } = r
  const lines: Line[] = []
  const normal = r.expectedSql!
  const field = req.lesson.field
  const original = field + ' = ' + literal(k === 'second' || k === 'error' ? r.submitted : input)
  if (k === 'second') lines.push(...readNote(r.stopped ? control : r))
  lines.push(line(k === 'second' ? '按留言汇总' : '正常查询', normal, 'base', original))
  const event = r.source.event
  if (event) {
    if (!control.sourceIdMatched) {
      lines.push(bridge('匹配报名号', '当前输入没有对应的报名记录，无法继续处理附加操作。'))
      lines.push(data('查询结果', '[]'))
    } else if (event.kind === 'second') {
      lines.push(bridge('报表取值', '报表程序误把留言里的 scope 当成查询选项，all 让汇总范围变成全部报名。', 'scope'))
      lines.push({
        ...data('范围变化', '全表汇总 · ' + control.shown.length + ' 笔', 2),
        removed: '按留言筛选 · ' + (control.report?.matchedNotes ?? 0) + ' 笔',
      })
      lines.push(change('异常等效查询', 'SELECT SUM(amount) AS total FROM registrations;'))
      if (control.report)
        lines.push(
          data(
            '计入费用',
            control.shown.map((row) => row.id + ' ' + money(row.amount)).join(' + ') +
              ' = ' +
              money(control.report.total),
          ),
        )
    } else if (event.kind === 'condition') {
      const course = 'course = ' + literal(event.course)
      const byCourse = normal.replace(original, () => course)
      lines.push(bridge('当次查询', '程序从第二行读取 course，错误地用它替换了报名号条件。', '替换了报名号条件'))
      lines.push({ ...data('匹配字段', course, 2), removed: original })
      lines.push(change('异常等效查询', byCourse, course))
      const previous = req.rows.filter((row) => row.id === input)
      lines.push(data('报名号对照', JSON.stringify(previous.map((row) => row.id)) + ' → ' + ids(control)))
    } else if (event.kind === 'error') {
      lines.push(
        bridge('引号冲突', '姓名中的单引号应属于课程名。拼接查询时它被误当成结束符，文本提前结束。', '文本提前结束'),
      )
      const [before, after] = event.extra.split("'")
      lines.push(change('解析位置', r.input + before + '   ｜ 单引号提前结束文本 ｜   ' + after, '单引号提前结束文本'))
      lines.push(bridge('错误回传', '服务端把内部错误直接返回给学生，响应中带出了表名和字段名。', '内部错误'))
      lines.push(data('错误响应', JSON.stringify(Object.fromEntries(control.details))))
    } else if (event.kind === 'stacked') {
      lines.push(
        bridge('操作变化', '服务端误把 score 当成改分请求，查分后又请求写入。只读账号会拒绝写入。', '查分后又请求写入'),
      )
      lines.push(
        change(
          '写入请求',
          JSON.stringify({ operation: 'UPDATE', id: input, score: control.proposal }),
          '"score":' + control.proposal,
        ),
      )
      if (control.requested) {
        const snapshot = (score: number) => JSON.stringify({ id: input, score })
        lines.push({
          ...change(
            '记录变化',
            snapshot(entry.score) + ' → ' + snapshot(control.proposal),
            '"score":' + control.proposal,
          ),
          reveal: 3,
        })
      } else lines.push(data('命中报名号', '[]'))
    }
  }
  return lines
}

function page(r: Result, control: Result): Line[] {
  const { entry, req, input, k } = r
  const lines: Line[] = []
  const event = control.source.event
  const body = html('p', input)
  if (r.stored) lines.push(...readNote(r.stopped ? control : r))
  if (k === 'reflected') {
    lines.push(data('查询课程', 'SELECT DISTINCT room FROM registrations WHERE course = ' + literal(input) + ';', 1))
    lines.push(line('正常页面', body + ' ' + html('span', control.originalRoom), 'base', control.originalRoom))
    if (event?.kind === 'reflected' && !control.matchedCourse) {
      lines.push(bridge('教室栏缺失', '没有匹配的课程，结果页没有可替换的上课地点。'))
    } else if (event?.kind === 'reflected') {
      lines.push(bridge('响应回显', '页面把搜索词中的 room 交给结果组件，组件用它覆盖了数据库返回的位置。', 'room'))
      lines.push({ ...data('地点来源', 'room = ' + event.room, 2), removed: '报名表 ' + control.originalRoom })
      lines.push(change('异常页面', body + ' ' + html('span', control.room), control.room))
    }
  } else if (k === 'dom') {
    const preview = html('h2', input) + ' ' + html('span', entry.id)
    lines.push(line('正常预览', preview))
    if (event?.kind === 'dom') {
      lines.push(
        bridge('本地更新', '预览组件误把地址片段里的 fields 当成读取清单。报名号来自页面，偏好来自浏览器。', 'fields'),
      )
      lines.push(change('请求字段', event.extra.trim(), 'fields'))
      lines.push(
        data(
          '可读项变化',
          '[] → ' +
            JSON.stringify([
              ...(control.exposedId ? ['registration'] : []),
              ...(control.exposedCookie ? ['cookie'] : []),
            ]),
        ),
      )
    }
  } else {
    const normal = k === 'rich' ? formatted(r.source.parts) : body
    lines.push(line(k === 'rich' ? '正文排版' : '留言正文', normal))
    if (event?.kind === 'rich' || event?.kind === 'stored') {
      const extra = html('aside', event.message)
      if (event.kind === 'rich') {
        lines.push(bridge('标签解析', '加粗和斜体只改变字形。页面还接受了 <aside>，把里面的文字单独显示。', '<aside>'))
        lines.push(data('内容来源', '留言原文 → ' + event.message, 2))
      } else {
        lines.push(
          bridge('打开留言', req.actor + '打开留言时，页面组件从最后一行提取 notice，把它单独显示为课程通知。', '提取 notice'),
        )
        lines.push(data('通知文本', 'notice = ' + JSON.stringify(event.message), 2))
      }
      lines.push(change('异常页面', normal + ' ' + extra, extra))
    }
  }
  return lines
}
function pageGuards(r: Result, lines: Line[]) {
  const { entry } = r
  if (r.text) {
    if (r.k === 'stored') lines.push(output('纯文本写入', 'message.textContent = row.note;', 'textContent'))
    if (r.k === 'reflected') lines.push(output('纯文本写入', 'searchLabel.textContent = keyword;', 'textContent'))
    if (r.dom) {
      lines.push(output('安全写入', 'heading.textContent = title;', 'textContent'))
      lines.push(output('标题节点', html('h2', r.submitted)))
    } else {
      lines.push(output('输出编码', r.html))
      lines.push(output('页面结构', '<p>' + r.html + '</p>' + (r.k === 'reflected' ? ' ' + html('span', r.room) : '')))
    }
  } else if (r.sanitized) {
    lines.push(output('允许的格式', '<b> 加粗　<i> 斜体'))
    if (r.source.event?.kind === 'rich') lines.push(output('移除整个区域', r.source.event.extra))
    lines.push(output('净化后', r.html))
  }
  if (r.text && r.source.event && r.k !== 'rich')
    lines.push(
      output(
        '字段处理',
        r.dom ? '只更新标题，不读取 fields。' : r.stored ? '保留原文，不提取 notice。' : '只回显搜索词，不提取 room。',
      ),
    )
  if (enabled(r, 'csp')) {
    lines.push(output('浏览器策略', "Content-Security-Policy: script-src 'self'"))
    if (r.policy) lines.push(output('执行结果', r.widget + '为未授权内联脚本，浏览器已阻止运行。'))
    else if (r.fake) lines.push(change('仍然显示', '通知区是 HTML 元素，不依赖脚本。'))
  }
  if (enabled(r, 'http')) lines.push(output('响应头', 'Set-Cookie: theme=violet; HttpOnly', 'HttpOnly'))
  if (r.dom && r.checks.some((c) => c.on)) {
    lines.push(output('页面数据', JSON.stringify({ title: r.display, ...(r.minimized ? {} : { id: entry.id }) })))
    lines.push(
      data(
        '本次可读项',
        JSON.stringify([...(r.exposedId ? ['registration'] : []), ...(r.exposedCookie ? ['cookie'] : [])]),
      ),
    )
  }
}

export function statements(r: Result, control: Result) {
  const lines = r.sql ? queries(r, control) : page(r, control)
  const guards: Line[] = []
  if (!r.req.saved) {
    if (enabled(r, 'length')) guards.push(data('长度校验', r.length + ' ≤ 24 → ' + (r.length <= 24)))
    if (enabled(r, 'format')) guards.push(data('格式校验', '/^[A-Z]\\d{3}$/.test(id) → ' + !r.stopped))
    if (enabled(r, 'courseList') && r.reason !== 'length')
      guards.push(data('课程白名单', 'courses.includes(keyword) → ' + !r.stopped))
  }
  if (r.stopped) guards.push(data('入口响应', 'HTTP 400 · ' + r.rejection))
  else if (r.sql) {
    if (enabled(r, 'owner'))
      guards.push(
        output(
          '归属校验',
          r.report
            ? '汇总前核对报名人 ' + JSON.stringify(r.req.actor) + ' → ' + ids(r)
            : 'rows.filter(row => row.name === ' + JSON.stringify(r.req.actor) + ') → ' + ids(r),
        ),
      )
    if (enabled(r, 'readOnly'))
      guards.push(output('账号权限', 'SELECT ✓     INSERT ×     UPDATE ×     DELETE ×', 'UPDATE ×'))
    if (enabled(r, 'audit'))
      guards.push(
        data('变更审计', JSON.stringify(r.audited ? [{ id: r.entry.id, field: 'score', allowed: r.written }] : [])),
      )
    if (enabled(r, 'redact') && r.error) guards.push(output('脱敏响应', JSON.stringify({ message: publicSearchError })))
    if (enabled(r, 'log'))
      guards.push(data('异常日志', JSON.stringify(r.logged ? [{ category: 'SQL_PARSE', field: 'course' }] : [])))
  } else pageGuards(r, guards)
  return { lines, guards }
}
export function fragments(row: Line) {
  const at = row.focus ? row.value.lastIndexOf(row.focus) : -1
  if (at < 0) return [row.value, '', '']
  return [row.value.slice(0, at), row.focus!, row.value.slice(at + row.focus!.length)]
}
