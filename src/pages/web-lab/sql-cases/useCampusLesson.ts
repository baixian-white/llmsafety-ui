import { computed, reactive, ref } from 'vue'
import { scenarios, protections, protectionHint, type CampusCase, type Protection, type Sample } from './catalog.ts'
import { evaluateCase, type CampusResult } from './simulate.ts'
import { useSession, waitingForQuery, type Attempt } from './useSession.ts'
import { campusDefense, type Summary } from './defenseResult.ts'

export function useCampusLesson(id: CampusCase) {
  const config = scenarios[id]
  const session = useSession<Protection, CampusResult>((): boolean => empty.value, (layers): Attempt<CampusResult> => {
    const control = evaluateCase(id, sample.value)
    return { control, result: layers.length ? evaluateCase(id, sample.value, layers) : control }
  })
  const { step, phase, free, checkingNormal, enabled, result, control, done } = session
  const initial = config.options[0].value
  const guided = ref(initial)
  const practice = reactive<Sample>({ input: initial, event: null })
  const sample = computed<Sample>(() => free.value ? { ...practice } : {
    input: guided.value, event: phase.value === 'normal' || checkingNormal.value ? null : config.events[0],
  })
  const empty = computed(() => !sample.value.input.trim())
  const strategies = computed(() => config.layers.map(key => {
    const hint = protectionHint(id, key)
    const effect = done.value ? result.value?.effects[key] : undefined
    return {
      key, title: protections[key].title, hint, on: enabled.value.includes(key),
      effective: effect?.effective ?? false, status: effect?.status ?? hint,
      toggle: () => session.toggle(key),
    }
  }))
  const metrics = computed(() => {
    const before = control.value
    const after = result.value
    if (!before || !after || !done.value) return []
    return Object.entries(before.metrics).map(([label, value]) => [label, value, after.metrics[label]])
  })
  const summary = computed<Summary>(() => {
    const current = result.value
    if (empty.value) return { tone: 'neutral', title: '等待输入', note: '请填写' + config.field + '。' }
    if (!current) return waitingForQuery(enabled.value.length)
    if (step.value === 1 && current.bound) return { tone: 'neutral', title: '固定查询模板', note: '下一步将完整输入绑定为一个' + config.field + '。' }
    if (step.value === 1) return { tone: 'neutral', title: '生成查询', note: current.explanation }
    if (step.value === 2) return { tone: 'neutral', title: current.stage, note: current.hint + '。接下来查看页面结果。' }
    if (checkingNormal.value) return { tone: 'neutral', title: '正常查询仍然可用',
      note: '沿用当前防御设置，只提交「' + guided.value + '」。' + current.summary.note }
    if (enabled.value.length) return campusDefense(current, enabled.value.includes('readOnly')) ?? current.summary
    return current.summary
  })
  function edit(change: Partial<Sample>) {
    if (free.value) Object.assign(practice, change)
    else if (change.input && config.options.some(o => o.value === change.input)) guided.value = change.input
    session.changed()
  }
  function reset() {
    guided.value = initial
    Object.assign(practice, { input: initial, event: null })
    session.reset()
  }
  return { ...session, config, sample, empty, strategies, metrics, summary, edit, reset }
}
