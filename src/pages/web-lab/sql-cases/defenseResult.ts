import type { Outcome, Tone } from '../order-lesson/lesson.ts'
import type { CampusResult } from './simulate.ts'

type Finding = { title: string; note: string; tone: Tone }
export type Summary = Finding & { query?: Finding }

// A successful control can prevent the business impact without protecting
// the SQL structure. Keep these two findings independent of switch order.
function prevented(impact: string, note: string, remaining: string): Summary {
  return {
    tone: 'safe', title: '本次防御成功 · ' + impact, note,
    query: { tone: 'warn', title: 'SQL 结构仍有风险', note: remaining },
  }
}

function rejected(note: string): Summary {
  return {
    tone: 'safe', title: '请求已在入口拦截', note,
    query: { tone: 'neutral', title: '未执行 SQL', note: '请求没有进入数据库，后续策略未执行。' },
  }
}

function bound(note: string): Summary {
  return {
    tone: 'safe', title: '本次防御成功 · 已阻止注入', note,
    query: { tone: 'safe', title: 'SQL 结构已保护', note: '参数化查询将整段输入作为一个值处理。' },
  }
}

function failed(impact: string, reason: string, next: string): Summary {
  return {
    tone: 'risk', title: '未能阻止' + impact, note: reason,
    query: { tone: 'risk', title: 'SQL 结构仍被改变', note: next },
  }
}

export function orderDefense(result: Outcome, baseline: Outcome, readOnly: boolean): Summary | undefined {
  const { stopped, size, query, expanded, leaks, denied, matches, shown } = result
  if (stopped) return rejected('输入有 ' + size + ' 个字符，长度校验拒绝了超过 16 个字符的请求。')
  if (query.bound && query.tagged) return bound('只按完整订单号查询，未匹配任何订单。')

  if (denied.length) {
    const note = '访问授权核对归属，拦下 ' + denied.length + ' 笔他人订单，返回 ' + shown.length + ' 笔。'
    if (expanded) return prevented('已阻止订单泄露', note, '商品名仍参与筛选。开启参数化查询可固定条件。')
    return { tone: 'safe', title: '本次防御成功 · 已阻止越权查看', note,
      query: { tone: 'neutral', title: 'SQL 结构未改变', note: '这次按编号查询，访问授权限制了可见范围。' } }
  }
  if (leaks.length) {
    const impact = leaks.length + ' 笔他人订单仍可见。'
    if (!expanded) return {
      tone: 'risk', title: '未能阻止订单泄露', note: impact + '服务端未核对订单归属。',
      query: { tone: 'neutral', title: 'SQL 结构未改变', note: '参数化不检查归属。请开启访问授权。' },
    }
    return failed('订单泄露', impact + (readOnly ? '只读权限允许读取这些记录。' : '输入未超长，长度校验放行了请求。'),
      '开启参数化查询保护条件，访问授权限制可见订单。')
  }
  if (expanded && !baseline.leaks.length) return {
    tone: 'neutral', title: '本次没有他人订单泄露',
    note: '未防御时也没有泄露，不能据此判定防御成功。',
    query: { tone: 'warn', title: 'SQL 结构仍被改变', note: '商品名参与筛选，共匹配 ' + matches.length + ' 笔。' },
  }
}

export function campusDefense(result: CampusResult, readOnly: boolean): Summary | undefined {
  const { card, stopped, bound: isBound, event, altered } = result
  if (stopped) return rejected(card.kind === 'grades'
    ? '课程号校验只接受 K 加三位数字，本次输入不符合格式。'
    : '输入超过 16 个字符，长度校验已拒绝本次请求。')
  if (event && isBound) {
    const note = {
      grades: '完整输入未匹配课程号，没有产生写入请求，原成绩不变。',
      enrollment: '完整输入未匹配活动名称，页面不显示名额，也没有误计。',
      library: '完整输入未匹配书名。检索正常结束，没有报错或泄露信息。',
    }
    return bound(note[card.kind])
  }
  if (!altered) return
  if (card.kind === 'grades' && card.course) {
    if (card.denied) return prevented('已阻止改分',
      '数据库只读权限拒绝了写入，《' + card.course.title + '》仍为 ' + card.score + ' 分。',
      '程序仍生成了改分操作。参数化可让输入只作为课程号。')
    return failed('改分', '成绩从 ' + card.course.score + ' 分变为 ' + card.score + ' 分。变更审计只记录操作。',
      '开启数据库只读可拒绝写入，参数化查询可阻止注入。')
  }
  if (card.kind === 'enrollment' && card.activity) {
    if (!card.extra) return prevented('已阻止误计',
      '有效报名视图排除了 ' + (card.capacity - card.activity.confirmed) + ' 条取消记录，剩余 ' + card.available + ' 个名额。',
      '查询仍缺少“已确认”条件。参数化可保留该条件。')
    return failed('误计', card.extra + ' 条取消记录仍被计入。' + (readOnly
      ? '只读权限允许统计这些记录。' : '长度校验不会检查报名状态。'),
      '开启有效报名视图可排除取消记录，参数化可保护条件。')
  }
  if (card.kind === 'library') {
    if (card.redacted) return prevented('已阻止信息泄露',
      '错误脱敏隐藏了内部详情，读者只看到通用提示。',
      '检索仍然报错。开启参数化查询可避免本次解析错误。')
    return failed('信息泄露', '页面仍显示内部详情。' + (card.logged ? '异常日志只记录错误。' : '输入未超长，长度校验放行了请求。'),
      '开启错误脱敏可隐藏细节，参数化查询可避免本次报错。')
  }
  return {
    tone: 'neutral', title: result.summary.title, note: '未防御时也没有匹配记录，不能据此判定防御成功。',
    query: { tone: 'warn', title: 'SQL 结构仍被改变', note: '开启参数化查询可固定查询结构。' },
  }
}
