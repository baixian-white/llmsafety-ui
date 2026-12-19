import { computed, reactive, ref } from 'vue'
import { useSession, waitingForQuery, type Attempt } from '../sql-cases/useSession.ts'
import { useOrderPractice, type Trial } from './practice.ts'
import { orderDefense, type Summary } from '../sql-cases/defenseResult.ts'
import { evaluate, example, explain, orders, ownOrders, safeguards, layerStatus, type Layer, type Sample, type Order, type Outcome } from './lesson.ts'

export function useOrderLesson() {
  const lab = useOrderPractice()
  const session = useSession<Layer, Outcome>((): boolean => empty.value, (layers): Attempt<Outcome> => {
    if (free.value) return lab.submit(sample.value, layers)
    const control = evaluate(sample.value)
    return { control, result: layers.length ? evaluate(sample.value, layers) : control }
  })
  const { phase, free, checkingNormal, enabled, step, pending, result, control, done } = session
  const guidedId = ref(orders[0].id)
  const practice = reactive<Sample>({ ...example(), product: null })
  const sample = computed<Sample>(() => {
    if (free.value) return { ...practice }
    const preset = example(guidedId.value)
    return phase.value === 'normal' || checkingNormal.value ? { ...preset, product: null } : preset
  })
  const empty = computed(() => !sample.value.id.trim())
  const active = computed(() => free.value && !pending.value ? lab.history.value[0] : undefined)
  function submit() {
    const attempt = session.submit()
    return attempt && free.value ? active.value : attempt
  }
  function changeDatabase(rows: readonly Order[]) {
    if (!free.value) return
    lab.database.value = rows.map(row => ({ ...row }))
    if (practice.product && !lab.products.value.includes(practice.product)) practice.product = null
    session.changed()
  }
  function restore(trial: Trial) {
    if (!free.value) return
    changeDatabase(trial.database)
    Object.assign(practice, trial.input)
    session.setPracticeLayers(trial.layers)
  }
  function edit(changes: Partial<Sample>) {
    if (free.value) {
      if (changes.actor !== undefined) practice.id = lab.database.value.find(r => r.owner === changes.actor)?.id ?? ''
      Object.assign(practice, changes)
    } else if (changes.id && ownOrders(0).some(r => r.id === changes.id)) {
      guidedId.value = changes.id
    }
    session.changed()
  }
  function reset() {
    lab.reset()
    Object.assign(practice, example(), { product: null })
    if (free.value) session.setPracticeLayers([])
    else {
      guidedId.value = orders[0].id
      session.reset()
    }
  }
  const strategies = computed(() => safeguards.map(item => ({
    ...item, on: enabled.value.includes(item.key),
    effective: !!result.value && ((item.key === 'binding' && !!control.value?.expanded && !result.value.stopped) ||
      (item.key === 'owner' && result.value.denied.length > 0) || (item.key === 'length' && result.value.stopped)),
    status: result.value ? layerStatus(result.value, item.key) : item.hint,
    toggle: () => session.toggle(item.key),
  })))
  const metrics = computed(() => {
    const before = control.value
    const after = result.value
    if (!before || !after || !done.value) return []
    return [
      ['匹配', before.matches.length, after.matches.length],
      ['返回', before.shown.length, after.shown.length],
      ['泄露', before.leaks.length, after.leaks.length],
    ]
  })
  const summary = computed<Summary>(() => {
    if (empty.value) return { tone: 'neutral', title: '等待输入', note: '请填写一个模拟订单号。' }
    if (!result.value || !control.value) return waitingForQuery(enabled.value.length)
    if (step.value === 1 && result.value.query.bound) return { tone: 'neutral', title: '固定查询模板', note: '只按订单号筛选，下一步把完整输入绑定到问号。' }
    if (step.value === 1) return { tone: 'neutral', title: '生成查询', note: result.value.query.reason }
    if (step.value === 2) return { tone: 'neutral', title: '数据库匹配了 ' + result.value.matches.length + ' 笔',
      note: result.value.restricted ? '接下来，服务端将按登录身份核对每笔订单。' : '还没检查订单归属，看看哪些记录会发给用户。' }
    if (checkingNormal.value) return { tone: 'neutral', title: '正常订单仍可查询',
      note: '沿用当前防御设置。只提交 ' + guidedId.value + '，商城仍能返回林晓的订单。' }
    if (enabled.value.length) {
      const assessment = orderDefense(result.value, control.value, enabled.value.includes('readOnly'))
      if (assessment) return assessment
    }
    return explain(result.value)
  })
  const display = computed<Summary>(() => {
    if (!free.value || !pending.value || empty.value) return summary.value
    if (!lab.database.value.length) return { tone: 'neutral', title: '模拟订单表为空', note: '新增订单后再试，或直接提交，观察空表的查询结果。' }
    return { tone: 'neutral', title: lab.history.value.length || enabled.value.length ? '设置已更改，等待提交' : '开始一轮实验',
      note: '点击「提交查询」，在实验记录中对比两次结果。' }
  })
  return { ...session, sample, empty, summary, display, edit, reset, strategies, metrics,
    database: lab.database, products: lab.products, history: lab.history, active, submit, restore, changeDatabase }
}
