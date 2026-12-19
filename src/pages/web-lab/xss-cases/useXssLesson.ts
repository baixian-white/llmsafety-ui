import { computed, reactive, ref, shallowRef } from 'vue'
import { useSession, type Attempt } from '../sql-cases/useSession.ts'
import type { Summary } from '../sql-cases/defenseResult.ts'
import { historyLimit } from '../workbench.ts'
import { entriesFor, layersFor, newSample, type Entry, type Layer, type Lesson, type Sample } from './catalog.ts'
import { explain, simulate, type Request, type Result } from './simulation.ts'

export interface RecordItem extends Attempt<Result> {
  number: number; request: Request; layers: Layer[]
}

export function compare(a: RecordItem, b: RecordItem) {
  const changes: string[] = []
  const x = a.request, y = b.request
  if (x.sample.value !== y.sample.value) changes.push('输入')
  if (x.sample.event !== y.sample.event) changes.push('事件')
  if (x.sample.viewer !== y.sample.viewer) changes.push('查看者')
  if (x.sample.author !== y.sample.author) changes.push('发布者')
  if (x.saved !== y.saved) changes.push('发布或读取阶段')
  if (x.sample.index !== y.sample.index || JSON.stringify(x.entries) !== JSON.stringify(y.entries)) changes.push('模拟数据')
  const toggled = layersFor(a.result.scene).filter(l => a.layers.includes(l.key) !== b.layers.includes(l.key))
  const strategy = toggled.map(l => (b.layers.includes(l.key) ? '开启' : '关闭') + l.title).join('，')
  const reason = changes.length ? changes.join('、') + '有变化。' + (strategy ? '策略也有变化，需用相同条件复测。' : '防御设置相同。')
    : strategy ? '输入与数据相同，' + strategy + '。' : '输入、数据和策略相同。'
  const counts = [
    ['模拟执行', Number(a.result.ran), Number(b.result.ran)],
    ['页面改动', Number(a.result.change || a.result.notice), Number(b.result.change || b.result.notice)],
    ['暴露项', a.result.leaked, b.result.leaked],
  ]
  return { counts, reason }
}

export function useXssLesson(scene: Lesson) {
  const presets = entriesFor(scene)
  const entries = shallowRef(entriesFor(scene))
  const history = shallowRef<RecordItem[]>([])
  const guided = reactive(newSample(presets))
  const practice = reactive(newSample(entries.value))
  const stored = shallowRef<Sample>()
  const reading = ref(false)
  let serial = 0
  const session = useSession<Layer, Result>((): boolean => empty.value, (layers): Attempt<Result> => {
    const request: Request = {
      sample: { ...sample.value }, saved: saved.value,
      entries: rows.value.map(row => ({ ...row })),
    }
    const control = simulate(scene, request, [])
    const result = layers.length ? simulate(scene, request, layers) : control
    if (free.value) {
      if (scene.id === 'board' && !result.stopped && !request.saved) stored.value = { ...request.sample }
      history.value = [{ number:++serial, request, control, result, layers }, ...history.value].slice(0, historyLimit)
    }
    return { control, result }
  })
  const { phase, checkingNormal, free, enabled, step, result, control, done } = session
  const saved = computed(() => free.value && reading.value && !!stored.value)
  const rows = computed(() => free.value ? entries.value : presets)
  const sample = computed<Sample>(() => {
    if (free.value) return saved.value ? { ...stored.value!, viewer:practice.viewer } : { ...practice }
    return { ...guided, event:phase.value === 'normal' || checkingNormal.value ? 'plain' : scene.primary }
  })
  const empty = computed(() => !sample.value.value.trim())
  const action = computed(() => saved.value ? '查看留言' : scene.action)
  function edit(change: Partial<Sample>) {
    const target = free.value ? practice : guided
    if (change.index !== undefined) {
      if (!rows.value[change.index]) return
      target.value = rows.value[change.index].value
    }
    if (change.value !== undefined && scene.id !== 'board') {
      const index = rows.value.findIndex(item => item.value === change.value?.trim())
      if (index !== -1) target.index = index
    }
    Object.assign(target, change)
    session.changed()
  }
  function readPost(useSaved: boolean) {
    if (scene.id !== 'board' || !free.value || (useSaved && !stored.value)) return
    reading.value = useSaved
    session.changed()
  }
  function updateEntries(list: Entry[]) {
    if (!free.value || !list.length) return
    entries.value = list.map(item => ({...item}))
    reading.value = false
    stored.value = undefined
    edit({ index: Math.min(practice.index, list.length - 1) })
  }
  function restore(record: RecordItem) {
    if (!free.value) return
    updateEntries(record.request.entries)
    Object.assign(practice, record.request.sample)
    if (record.request.saved) {
      stored.value = { ...record.request.sample }
      reading.value = true
    }
    session.setPracticeLayers(record.layers)
  }
  function reset() {
    if (!free.value) {
      Object.assign(guided, newSample(presets))
      session.resetGuided()
      return
    }
    updateEntries(entriesFor(scene))
    Object.assign(practice, newSample(entries.value))
    session.setPracticeLayers([])
  }
  const strategies = computed(() => layersFor(scene).map((l,i) => ({
    ...l, on:enabled.value.includes(l.key),
    effective:done.value && !!result.value?.checks[i].effective,
    status:done.value ? result.value?.checks[i].status : l.hint,
  })))
  const summary = computed<Summary>(() => {
    const r = result.value
    if (empty.value) return { tone:'neutral', title:'等待输入', note:'请填写' + scene.field + '。' }
    if (!r) return { tone:'neutral', title:enabled.value.length ? '已选 ' + enabled.value.length + ' 项防御策略，待提交' : '未开启防御，待提交',
      note:'点击「' + action.value + '」，查看当前输入的处理过程和结果。' }
    if (step.value === 1) return { tone:'neutral', title:scene.source, note:r.sourceNote }
    if (step.value === 2) return { tone:'neutral', title:'浏览器处理', note:r.text ? scene.defense : r.policy ? '策略拒绝未授权的模拟脚本。' : '下一步核对页面与原始记录。' }
    if (checkingNormal.value && !r.stopped) return { tone:'neutral', title:'正常内容可以展示', note:explain(r).note }
    return explain(r)
  })
  const metrics = computed(() => {
    const a = control.value, b = result.value
    if (!a || !b || !done.value) return []
    return Object.keys(a.counts).map(key => [key, a.counts[key], b.counts[key]])
  })
  return { ...session, scene, rows, sample, empty, action, strategies, summary, metrics, stored, saved, history,
    edit, readPost, updateEntries, restore, reset }
}
export type Lab = ReturnType<typeof useXssLesson>
