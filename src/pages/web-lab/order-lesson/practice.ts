import { computed, shallowRef } from 'vue'
import { historyLimit, people } from '../workbench.ts'
import { evaluate, orders, safeguards, type Layer, type Order, type Sample } from './lesson.ts'

export type EditableOrder = Omit<Order, 'amount'> & { amount: string }
export function validateRows(rows: readonly EditableOrder[]) {
  const seen = new Set<string>()
  const database: Order[] = []
  for (const [index, row] of rows.entries()) {
    const id = row.id.trim()
    const product = row.product.trim()
    const amount = row.amount.trim()
    const prefix = '第 ' + (index + 1) + ' 行，'
    if (!/^[a-zA-Z0-9_-]{1,16}$/.test(id)) return { error: prefix + '订单号请用 1–16 个字母、数字、短横线或下划线。' }
    if (seen.has(id)) return { error: prefix + '订单号 ' + id + ' 重复，请换一个。' }
    if (!Number.isInteger(row.owner) || !people[row.owner]) return { error: prefix + '请选择购买人。' }
    if (!product || product.length > 24) return { error: prefix + '请填写商品名，最多 24 个字符。' }
    if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(amount)) return { error: prefix + '金额应为非负数，整数不超过 8 位，最多两位小数。' }
    seen.add(id)
    database.push({ id, product, owner: row.owner, amount: Number(amount) })
  }
  return { database }
}

export function recordTrial(number: number, sample: Sample, enabled: readonly Layer[], source: readonly Order[]) {
  const input = { ...sample, id: sample.id.trim() }
  const database = source.map(row => ({ ...row }))
  const layers = safeguards.map(s => s.key).filter(key => enabled.includes(key))
  const control = evaluate(input, [], database)
  const result = layers.length ? evaluate(input, layers, database) : control
  return { number, input, database, layers, control, result }
}
export type Trial = ReturnType<typeof recordTrial>
export const strategyNames = (trial: Trial) => safeguards.filter(s => trial.layers.includes(s.key)).map(s => s.title).join('、') || '未开启'
export const queryLabel = (trial: Trial) => trial.result.stopped ? '入口拒绝' : trial.result.expanded ? '条件扩大'
  : trial.result.query.bound ? '参数绑定' : '按编号查询'

export function compareTrials(a: Trial, b: Trial) {
  const oldRows = new Map(a.database.map(row => [row.id, row]))
  const newRows = new Map(b.database.map(row => [row.id, row]))
  const changes: { id: string; before?: Order; after?: Order }[] = []
  for (const id of new Set([...oldRows.keys(), ...newRows.keys()])) {
    const before = oldRows.get(id)
    const after = newRows.get(id)
    if (!before || !after || before.owner !== after.owner || before.amount !== after.amount || before.product !== after.product)
      changes.push({ id, before, after })
  }
  const different = []
  if (a.input.actor !== b.input.actor) different.push('登录人')
  if (a.input.id !== b.input.id) different.push('订单号')
  if (a.input.product !== b.input.product) different.push('模拟事件')
  if (changes.length) different.push('订单表')
  const toggled = safeguards.filter(s => a.layers.includes(s.key) !== b.layers.includes(s.key))
  const counts = ['匹配', '返回', '泄露'].map((label, i) => {
    const count = (t: Trial) => [t.result.matches, t.result.shown, t.result.leaks][i].length
    return { label, before: count(a), after: count(b), diff: count(b) - count(a) }
  })
  const delta = counts[2].diff
  const conclusion = delta ? '泄露' + (delta > 0 ? '增加 ' : '减少 ') + Math.abs(delta) + ' 笔' : '泄露数量不变'
  let reason = '两次实验的输入、订单和防御设置相同。'
  if (different.length) {
    reason = different.join('、') + '发生变化。' + (toggled.length ? '防御设置也不同，不能只凭结果判断策略效果。' : '两次防御设置相同。')
  } else if (toggled.length) {
    reason = '输入和订单表相同。' + toggled.map(s => (b.layers.includes(s.key) ? '开启' : '关闭') + s.title).join('，') + '。'
  }
  return { changes, counts, conclusion, reason }
}

export function useOrderPractice() {
  const database = shallowRef<readonly Order[]>(orders)
  const products = computed(() => [...new Set(database.value.map(row => row.product))])
  const history = shallowRef<Trial[]>([])
  let number = 0
  function submit(sample: Sample, layers: Layer[]) {
    const trial = recordTrial(++number, sample, layers, database.value)
    history.value = [trial, ...history.value].slice(0, historyLimit)
    return trial
  }
  function reset() {
    database.value = orders
  }
  return { database, products, history, submit, reset }
}
