import { buildOrderQuery, matchOrder } from '../interpretation.ts'
import { orderData, people } from '../workbench.ts'

export type Order = { id: string; owner: number; product: string; amount: number }
export const orders: readonly Order[] = orderData().map(({ id, owner, product, amount }) => ({ id, owner, product, amount }))
export const safeguards = [
  { key: 'length', title: '长度校验', hint: '订单号超过 16 个字符就拒绝查询' },
  { key: 'binding', title: '参数化查询', hint: '整段输入只作订单号，不能新增条件' },
  { key: 'readOnly', title: '数据库只读', hint: '禁止改写订单，仍允许读取' },
  { key: 'owner', title: '访问授权', hint: '返回前核对购买人，过滤他人订单' },
] as const
export type Layer = typeof safeguards[number]['key']
export type Phase = 'normal' | 'incident' | 'defense' | 'practice'
export type Sample = { actor: number; id: string; product: string | null }
export type Tone = 'neutral' | 'risk' | 'safe' | 'warn'
export const ownOrders = (actor: number) => orders.filter(row => row.owner === actor)
export const example = (id = orders[0].id): Sample => ({ actor: 0, id, product: orders[2].product })

// Only a selection from the teaching fixtures can add an event. Typed text
// stays a single, opaque order number, even when it resembles the visual tag.
export function evaluate(sample: Sample, layers: readonly Layer[] = [], database: readonly Order[] = orders) {
  const { actor, id, product } = sample
  const marked = product !== null && database.some(row => row.product === product)
  const query = buildOrderQuery(id.trim(), marked ? product : '', marked ? 'condition' : null, layers.includes('binding'))
  const size = Array.from(query.submitted).length
  const stopped = layers.includes('length') && size > 16
  const expanded = !stopped && query.condition === 'expanded'
  const restricted = layers.includes('owner')
  const rows = database.map(row => {
    const decision = matchOrder(query, row, actor, restricted)
    const matched = !stopped && decision.candidate
    const visible = !stopped && decision.returned
    return {
      ...row, name: people[row.owner], matched, visible, denied: matched && !visible, leak: visible && !decision.own,
      reason: stopped ? '未查询' : decision.equal ? '编号相同' : decision.additional ? '商品相同' : '不匹配',
    }
  })
  const matches = rows.filter(r => r.matched)
  const shown = rows.filter(r => r.visible)
  const leaks = shown.filter(r => r.leak)
  const denied = rows.filter(r => r.denied)
  return { query, size, stopped, expanded, restricted, rows, matches, shown, leaks, denied, actor: people[actor] }
}
export type Outcome = ReturnType<typeof evaluate>

export function explain(result: Outcome, selected?: Layer): { title: string; note: string; tone: Tone } {
  const { stopped, size, expanded, leaks, matches, denied, shown, actor, query } = result
  if (stopped) return { tone: 'safe', title: '请求在入口被拒绝', note: '输入有 ' + size + ' 个字符，超过 16 个字符的上限。后续查询和授权均未执行。' }
  const consequence = leaks.length > 2 ? actor + ' 看到了 ' + leaks.length + ' 笔他人订单的商品和金额。' : leaks.length ? actor + ' 看到了' + leaks.map(row =>
    row.name + '的' + row.product + '订单 ' + row.id + '（¥' + row.amount.toLocaleString('zh-CN') + '）').join('、') + '。' : ''
  if (selected === 'length' || selected === 'readOnly') {
    const effect = selected === 'length' ? '输入共 ' + size + ' 个字符，未超长。长度校验无法固定查询结构。'
      : '本次只读取订单，数据库只读权限不会阻止这次查询。'
    return { title: selected === 'length' ? '长度校验通过' : '只读权限允许查询', note: effect + consequence,
      tone: leaks.length ? 'risk' : expanded ? 'warn' : 'neutral' }
  }
  if (leaks.length) return { tone: 'risk', title: leaks.length + ' 笔他人订单泄露',
    note: consequence + (expanded ? '查询范围扩大后，服务端没有核对订单归属。' : '查询结构没有改变，还需要核对订单归属。') }
  if (denied.length) return { tone: expanded ? 'warn' : 'safe', title: '授权拦下了 ' + denied.length + ' 笔他人订单',
    note: '数据库匹配 ' + matches.length + ' 笔，服务端只返回 ' + shown.length + ' 笔。' +
      (expanded ? '查询条件仍被改变，需用参数化查询保护。' : '服务端按当前登录人核对了订单归属。') }
  if (query.bound && query.tagged) return { tone: 'safe', title: '参数化查询阻止了条件变化',
    note: '商品名没有变成筛选条件。库中没有与整段输入相同的编号。' +
      (result.restricted ? '没有记录需要核对归属。' : '') }
  if (expanded) return { tone: 'warn', title: '查询条件仍被改变',
    note: '商品名也参与了匹配。本次没有返回他人订单，但仍需参数化查询来固定结构。' }
  if (!matches.length) return { tone: 'neutral', title: '没有匹配的订单', note: '订单号需要完整匹配。普通文本不会触发模拟注入。' }
  return { tone: 'neutral', title: '只返回本人的订单', note: actor + ' 查到自己的 ' + shown[0].id + '，订单号与输入一致。' }
}

export function layerStatus(result: Outcome, layer: Layer) {
  if (layer === 'length') return result.stopped ? '超长，已拒绝' : result.size + ' / 16 字符，放行'
  if (result.stopped) return '未执行'
  if (layer === 'binding') return '已按完整订单号匹配'
  if (layer === 'readOnly') return '允许本次读取'
  if (!result.matches.length) return '无记录可核对'
  return result.denied.length ? '拦下 ' + result.denied.length + ' 笔他人订单' : '均为本人订单'
}
