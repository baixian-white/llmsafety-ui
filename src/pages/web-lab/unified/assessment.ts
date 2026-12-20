import type { Summary } from '../sql-cases/defenseResult.ts'
import { describe, type Layer } from './catalog.ts'
import type { Attempt } from '../sql-cases/useSession.ts'
import { explain, money, type Result } from './model.ts'

export type Pair = { normal?: Attempt<Result>; incident?: Attempt<Result> }
type Finding = NonNullable<Summary['query']>

function outcome(r: Result) {
  if (r.stopped) return '入口拒绝'
  if (r.report) return r.shown.length + ' 笔 · ' + money(r.report.total)
  if (r.error) return r.details.length ? '返回 ' + r.details.length + ' 项内部信息' : '检索失败 · 已脱敏'
  if (r.sql) {
    if (!r.shown.length) return '返回 0 条'
    if (r.k === 'stacked') return r.entry.id + ' · ' + (r.written ? r.proposal : r.entry.score) + ' 分'
    if (r.k === 'error') return r.shown.map((row) => row.room).join('、')
    return r.shown.map((row) => row.id).join('、') + ' · ' + r.shown.length + ' 条'
  }
  if (r.k === 'reflected') return r.room
  if (r.dom)
    return r.exposed
      ? '暴露 ' + r.exposed + ' 项'
      : r.req.incident
        ? '未暴露资料'
        : r.minimized
          ? '报名号已隐藏'
          : '保留报名号 · 未暴露'
  if (r.fake) return '出现假通知'
  if (r.k === 'rich' && r.text && r.req.incident) return '未出现假通知'
  if (r.k === 'rich') return r.text ? '正文格式丢失' : '保留正文格式'
  return '仅显示留言'
}
export function compareSamples({ normal, incident }: Pair) {
  return [
    { label: '风险样本', attempt: incident, tone: incident && risk(incident).tone },
    { label: '正常样本', attempt: normal, tone: normal && business(normal).tone },
  ].map(({ label, attempt, tone }) => ({
    label,
    tone: tone ?? 'neutral',
    input: attempt?.result.submitted,
    output: attempt ? outcome(attempt.result) : '尚未提交',
  }))
}

function business({ control, result: r }: Attempt<Result>): Finding {
  const fail = (note: string): Finding => ({ tone: 'warn', title: '正常业务未通过', note })
  const unknown = (note: string): Finding => ({ tone: 'neutral', title: '正常样本无法验证', note })
  const success = (note: string): Finding => ({ tone: 'safe', title: '正常样本通过', note })
  if (r.stopped) return fail('正常输入被拒绝。' + r.rejection)
  if (r.report) {
    if (r.report.excess.length) return fail('同一留言匹配了其他人的费用，请同时核对归属。')
    if (!r.report.expected.length) return unknown('当前学生没有这笔报名记录。')
    return r.report.total === r.report.target
      ? success('费用报表合计 ' + money(r.report.total) + '，与本人记录一致。')
      : fail('报表合计与本人费用不符。')
  }
  if (r.foreign.length) return { tone: 'risk', title: '正常查询仍有越权', note: '正常输入返回了其他学生的报名记录。' }
  if (r.sql) {
    // A correct refusal of somebody else's record is not a false positive.
    const expected = control.shown.filter((row) => !r.personal || row.name === r.req.actor)
    if (!expected.length)
      return unknown(control.shown.length ? '没有本人记录可供核对。' : '原表中没有匹配项，请换用已有记录。')
    if (expected.some((row) => !r.shown.some((item) => item.id === row.id)))
      return fail('应返回 ' + expected.length + ' 条，实际返回 ' + r.shown.length + ' 条。')
    if (r.k === 'stacked') return success(r.entry.id + ' · 正常查分返回 ' + r.entry.score + ' 分。')
    if (r.k === 'error') return success(r.input + ' · ' + r.shown.map((row) => row.room).join('、'))
    return success('正常返回 ' + expected.length + ' 条本人记录 · ' + expected.map((row) => row.id).join('、'))
  }
  if (r.k === 'rich' && r.text) return fail('正文可读，但加粗或斜体标记变成了文字。')
  if (r.k === 'dom' && r.minimized) return fail('标题可见，原报名卡上的报名号已隐藏。')
  if (r.k === 'reflected' && !r.matchedCourse) return unknown('原表中没有对应课程，请使用已有课程名。')
  if (r.display !== control.display) return fail('展示的正文发生变化。')
  if (r.k === 'reflected') return success('搜索结果保留教室 ' + r.room + '。')
  if (r.k === 'dom') return success('标题与报名号 ' + r.entry.id + ' 均可见。')
  return success(r.k === 'rich' ? '留言正文和原有排版都保留。' : '留言原文可见，没有额外通知。')
}

function risk({ control, result: r }: Attempt<Result>): Finding {
  const raw = explain(r)
  if (r.impact) return { tone: raw.tone, title: raw.title, note: raw.note }
  if (!r.matchedCourse)
    return { tone: 'neutral', title: '未找到课程', note: '没有教室可供对照，请选择报名表中的课程。' }
  if (!control.impact && !control.ran && !control.error && !control.requested)
    return { tone: 'neutral', title: '风险样本无法验证', note: '未防御时也未出现异常，请更换样本。' }
  if (r.stopped) return { tone: 'safe', title: '风险请求已拒绝', note: '本次未进入后续处理。' + r.rejection }
  if (r.ran) return { tone: 'warn', title: '资料未暴露，页面风险仍在', note: '资料保护没有修复标题的处理方式。' }
  if (r.error) return { tone: 'warn', title: '详情已隐藏，检索仍失败', note: '数据库解析异常仍然存在。' }
  if (r.altered || r.policy)
    return {
      tone: 'warn',
      title: raw.title,
      note: r.policy ? '内联组件已被拦截，输入仍被当作配置。' : '已限制本次操作，查询结构仍可改变。',
    }
  if (r.bound && !r.shown.length)
    return { tone: 'safe', title: '查询结构已保护', note: '风险输入匹配 0 条，未触发额外操作。' }
  return { tone: raw.tone, title: raw.title, note: raw.note }
}

// The second column explains what to change when the risk is still present.
// Only a successful risk check calls for a normal-business verification.
function nextStep(r: Result, finding: Finding): Finding {
  const { lesson } = r.req
  const enabled = (key: Layer) => r.checks.some((check) => check.key === key && check.on)
  if (finding.tone === 'neutral')
    return {
      tone: 'neutral',
      title: '更换测试记录',
      note: !r.matchedCourse
        ? '选择表中已有课程，再提交一次搜索。'
        : r.k === 'second'
          ? '增加一笔不同留言的报名记录，再生成报表。'
          : r.personal
            ? '选择有同课同学的报名记录，再提交风险样本。'
            : '选择表中已有的报名号，再提交风险样本。',
    }
  if (finding.tone === 'safe') {
    const target = {
      condition: '核对本人报名记录和金额',
      error: '确认课程和教室能正常显示',
      stacked: '核对原成绩能否正常查询',
      second: '核对费用合计与本人报名费',
      reflected: '核对搜索结果中的教室',
      stored: '核对同学看到的留言原文',
      dom: '核对预览标题和报名号',
      rich: '核对留言正文与原有排版',
    }[r.k]
    return { tone: 'neutral', title: '验证正常业务', note: '点击「复测正常样本」，' + target + '。' }
  }
  const suggest = (title: string, note: string): Finding => ({ tone: 'warn', title, note })
  if (r.report?.excess.length && !r.altered)
    return suggest('相同留言来自不同学生', '开启「访问授权」，仅汇总本人的费用。')
  if (r.report?.excess.length && r.denied.length)
    return suggest('本人其他报名也被计入', '「访问授权」只核对报名人，还需开启「报表参数化」固定留言条件。')
  if (r.foreign.length && !r.altered) return suggest('未核对报名人', '开启「访问授权」，只返回当前学生的记录。')
  if (r.k === 'condition' && r.foreign.length)
    return suggest(
      enabled('readOnly') ? '只读权限无法限制查询范围' : '查询未限制记录归属',
      '用「访问授权」过滤他人记录，用「参数化查询」固定条件。',
    )
  if (r.denied.length)
    return suggest('查询条件仍可改变', '开启「' + describe(lesson, lesson.layers[0]).title + '」，固定查询条件。')
  if (r.k === 'second' && enabled('saveBind') && !r.req.saved)
    return suggest('保存和查询分两步执行', '开启「报表参数化」，在生成报表时重新绑定留言。')
  if (r.k === 'stacked')
    return suggest(
      r.written && enabled('audit') ? '审计只记录改分操作' : '查分仍产生写入请求',
      '开启「参数化查询」，让查分请求只按报名号查询。',
    )
  if (r.error)
    return suggest(
      r.details.length ? '内部错误直接返回给学生' : '脱敏只隐藏错误详情',
      '开启「参数化查询」，将整个课程名作为一个值处理。',
    )
  if (r.sql) return suggest('报表仍使用留言中的范围', '开启「报表参数化」，将旧留言绑定为一个值。')
  const title =
    r.k === 'rich' && r.fake
      ? '通知区不需要脚本也能显示'
      : r.policy
        ? '页面仍接收外部配置'
        : r.dom
          ? '预览组件仍读取外部字段'
          : enabled('http')
            ? 'HttpOnly 只保护 Cookie'
            : r.req.saved
              ? '保存时的校验不处理旧留言'
              : '长度校验未阻止页面变化'
  const fix = describe(lesson, lesson.layers[0])
  return suggest(title, '开启「' + fix.title + '」，' + fix.hint + '。')
}

// Both measurements must come from explicit submissions with the same configuration.
export function assess(pair: Pair): Summary {
  const a = pair.incident && risk(pair.incident)
  const b = pair.normal && business(pair.normal)
  const r = pair.incident?.result
  if (!a || !r) {
    if (!b) return { tone: 'neutral', title: '等待提交', note: '请提交样本后再核对。' }
    return {
      ...b,
      tone: b.tone === 'safe' ? 'neutral' : b.tone,
      query: { tone: 'neutral', title: '风险样本待验证', note: '正常样本只能验证业务是否可用。' },
    }
  }
  if (a.tone === 'risk') return { ...a, query: b ?? nextStep(r, a) }
  if (b?.tone === 'risk') return { tone: 'risk', title: '正常查询仍有越权', note: b.note, query: a }
  if (b?.tone === 'warn')
    return {
      tone: 'warn',
      title: '防御未完全通过',
      note: a.tone === 'safe' ? '风险样本已拦截，正常业务未通过复测。' : a.note,
      query: b,
    }
  if (a.tone !== 'safe') return { ...a, query: b ?? nextStep(r, a) }
  if (!b) {
    const missing = r.sql && r.bound && !r.shown.length
    return {
      tone: 'warn',
      title: missing ? '已阻止注入，本次未返回数据' : '风险已拦截，业务待验证',
      note: missing ? '整段风险输入作为一个值，未匹配到记录。' : a.note,
      query: nextStep(r, a),
    }
  }
  if (b.tone !== 'safe') return { tone: 'warn', title: '已拦截风险，业务尚未验证', note: a.note, query: b }
  return { tone: 'safe', title: '防御与正常业务均通过', note: a.note, query: b }
}
