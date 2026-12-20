import { computed, reactive, shallowRef } from 'vue'
import { useSession, type Attempt } from '../sql-cases/useSession.ts'
import type { Summary } from '../sql-cases/defenseResult.ts'
import {
  actors,
  defaultViewer,
  describe,
  historyLimit,
  initialRows,
  isStored,
  type Entry,
  type Key,
  type Layer,
  type Lesson,
} from './catalog.ts'
import { sourceFor } from './source.ts'
import { assess, compareSamples, type Pair } from './assessment.ts'
import { explain, run, maxInputLength, type Request, type Result } from './model.ts'

type Draft = { id: string; actor: string; value: string; incident: boolean }
export type Trial = Attempt<Result> & { number: number; layers: Layer[]; assessment?: Summary }
export function createWorkspace() {
  const rows = shallowRef(initialRows())
  const history = shallowRef<Trial[]>([])
  const selected = shallowRef(rows.value[0].id)
  const saved = reactive<Partial<Record<Key, Draft & { note: string }>>>({})
  const pendingRestore = shallowRef<Trial>()
  return { rows, history, selected, saved, pendingRestore }
}
export type Workspace = ReturnType<typeof createWorkspace>
export function useLab(lesson: Lesson, work: Workspace) {
  const { rows, selected, history, saved } = work
  const sql = lesson.topic === 'sql'
  const first = () => rows.value.find((row) => row.id === selected.value) ?? rows.value[0]
  const initial = (row: Entry): Draft => ({
    id: row.id,
    actor: lesson.topic === 'xss' && isStored(lesson) ? defaultViewer(rows.value, row.name) : row.name,
    value: row[lesson.field],
    incident: false,
  })
  const draft = reactive(initial(first()))
  const reading = shallowRef(false)
  const pair = shallowRef<Pair>({})
  // An explicit retest uses a separate sample of the same saved message.
  const savedVariant = shallowRef<boolean>()
  const staged = shallowRef<Entry>()
  const includeExtra = shallowRef(true)
  function invalidate() {
    staged.value = undefined
    pair.value = {}
    savedVariant.value = undefined
  }
  const session = useSession<Layer, Result>(
    (): boolean => empty.value,
    (layers): Attempt<Result> => {
      const request: Request = {
        lesson,
        rows: rows.value.map((row) => ({ ...row })),
        ...sample.value,
        saved: usingSaved.value,
        storedNote: isStored(lesson) ? preview.value.submitted : undefined,
      }
      const control = run(request, [])
      const result = layers.length ? run(request, layers) : control
      if (layers.length) {
        pair.value = { ...pair.value, [result.req.incident ? 'incident' : 'normal']: { control, result } }
      }
      if (free.value) {
        history.value = [
          {
            number: (history.value[0]?.number ?? 0) + 1,
            control,
            result,
            layers,
            assessment: layers.length ? assess(pair.value) : undefined,
          },
          ...history.value,
        ].slice(0, historyLimit)
      }
      return { control, result }
    },
    { manual: true },
  )
  const { phase, free, checkingNormal, enabled, done, step, control, result } = session
  const entry = computed(first)
  const currentPost = computed(() => saved[lesson.id])
  const usingSaved = computed(() => free.value && reading.value && !!currentPost.value)
  const sample = computed<Draft>(() => {
    if (free.value) {
      const s = usingSaved.value
        ? { ...currentPost.value!, actor: draft.actor, incident: savedVariant.value ?? currentPost.value!.incident }
        : { ...draft }
      // For an exact identifier, the read and the potential change concern the same row.
      const match = lesson.field === 'id' && rows.value.find((row) => row.id === s.value.trim())
      if (match) return { ...s, id: match.id, actor: lesson.id === 'stacked' ? match.name : s.actor }
      if (lesson.id === 'reflected') {
        const found =
          rows.value.find((row) => row.course === s.value.trim() && row.id === s.id) ??
          rows.value.find((row) => row.course === s.value.trim())
        if (found) return { ...s, id: found.id }
      }
      return s
    }
    return {
      ...initial(entry.value),
      value:
        lesson.id === 'rich' && !/<(b|i|aside)>/.test(entry.value.note)
          ? '<b>' + entry.value.note + '</b><i>附注</i>'
          : entry.value[lesson.field],
      actor: !sql && isStored(lesson) ? draft.actor : entry.value.name,
      incident: phase.value === 'incident' ? includeExtra.value : phase.value === 'defense' && !checkingNormal.value,
    }
  })
  const preview = computed(() => {
    const s = sample.value
    const row = rows.value.find((item) => item.id === s.id) ?? entry.value
    const storedNote =
      usingSaved.value && s.incident === currentPost.value?.incident ? currentPost.value.note : staged.value?.note
    return sourceFor({ lesson, ...s, storedNote }, row)
  })
  const empty = computed(() =>
    lesson.id === 'rich' ? !preview.value.parts.some((part) => part.text.trim()) : !preview.value.content.trim(),
  )
  const needsSave = computed(() => isStored(lesson) && !usingSaved.value && !staged.value)
  const action = computed(() => (needsSave.value ? '保存留言' : lesson.action))
  // Persist the exact text at the write boundary. Subsequent reads never take
  // their text from a changed form, and saving alone does not create a trial.
  function submit() {
    if (empty.value || session.playing.value) return
    if (needsSave.value) {
      const note = preview.value.submitted
      const rejected = enabled.value.includes('length') && Array.from(note).length > maxInputLength
      if (!rejected) {
        session.changed()
        staged.value = { ...entry.value, note }
        if (free.value) saved[lesson.id] = { ...sample.value, note }
        return
      }
    }
    return session.submit()
  }
  function select(id: string) {
    const row = rows.value.find((r) => r.id === id)
    if (!row) return
    invalidate()
    selected.value = id
    reading.value = false
    const incident = free.value && draft.incident
    Object.assign(draft, initial(row), { incident })
    session.changed()
  }
  function edit(patch: Partial<Draft>) {
    const wasEmbedded = preview.value.embedded
    if (patch.actor !== undefined && Object.keys(patch).length === 1) pair.value = {}
    else if (Object.keys(patch).some((key) => key !== 'incident')) invalidate()
    else staged.value = undefined
    Object.assign(draft, patch)
    if (lesson.id === 'rich' && patch.value !== undefined && (preview.value.embedded || wasEmbedded))
      draft.incident = preview.value.embedded
    session.changed()
  }
  function readSaved() {
    if (!free.value || !currentPost.value) return
    invalidate()
    reading.value = !reading.value
    session.changed()
  }
  function setRows(list: Entry[]) {
    for (const id of Object.keys(saved) as Key[]) {
      const original = rows.value.find((row) => row.id === saved[id]?.id)
      if (
        !original ||
        !list.some((row) => row.id === original.id && row.name === original.name && row.note === original.note)
      )
        delete saved[id]
    }
    rows.value = list.map((row) => ({ ...row }))
    select(first().id)
  }
  function restore(trial: Trial) {
    const req = trial.result.req
    if (req.lesson.id !== lesson.id) return
    setRows(req.rows)
    select(req.id)
    Object.assign(draft, { actor: req.actor, value: req.value, incident: req.incident })
    if (req.saved) {
      saved[lesson.id] = { ...draft, note: trial.result.submitted }
      reading.value = true
    }
    session.setPracticeLayers(trial.layers)
  }
  function reset() {
    includeExtra.value = true
    select(rows.value[0].id)
    draft.incident = false
    if (free.value) {
      delete saved[lesson.id]
      session.setPracticeLayers([])
    } else session.resetGuided()
  }
  const strategies = computed(() =>
    lesson.layers.map((key) => {
      const status = done.value ? result.value?.checks.find((c) => c.key === key) : undefined
      return {
        ...describe(lesson, key),
        on: enabled.value.includes(key),
        status: status?.status,
        effective: status?.effective,
      }
    }),
  )
  const summary = computed<Summary>(() => {
    const r = result.value
    if (empty.value) return { tone: 'neutral', title: '等待输入', note: '请填写内容后提交。' }
    if (!r)
      return {
        tone: 'neutral',
        title: enabled.value.length ? '已选 ' + enabled.value.length + ' 项策略，待提交' : '未开启防御，待提交',
        note: '点击「' + action.value + '」验证当前设置。',
      }
    if (step.value === 1)
      return {
        tone: 'neutral',
        title: r.stored ? (r.req.saved ? '读取已存留言' : '留言已保存') : '接收本次输入',
        note: lesson.task,
      }
    if (step.value === 2)
      return {
        tone: 'neutral',
        title: sql ? '检查查询和权限' : '检查页面处理方式',
        note: '下一步对照原始记录，核对本次结果。',
      }
    if (enabled.value.length) return assess(pair.value)
    return explain(r)
  })
  const metrics = computed(() => {
    const a = control.value,
      b = result.value
    if (!a || !b || !done.value) return []
    return Object.keys(a.metrics).map((key) => [key, a.metrics[key], b.metrics[key]] as const)
  })
  function selectPhase(next: Parameters<typeof session.selectPhase>[0]) {
    invalidate()
    includeExtra.value = true
    session.selectPhase(next)
  }
  function toggle(key: Layer) {
    pair.value = {}
    if (key === 'saveBind' || key === 'length') staged.value = undefined
    session.toggle(key)
  }
  function checkNormal() {
    staged.value = undefined
    session.checkNormal()
  }
  function switchSample() {
    if (phase.value === 'incident') {
      includeExtra.value = !includeExtra.value
      staged.value = undefined
      session.changed()
      return true
    }
    if (!session.comparing.value) return false
    if (!free.value) checkNormal()
    else if (usingSaved.value) {
      savedVariant.value = !sample.value.incident
      session.changed()
    } else edit({ incident: !draft.incident })
    return true
  }
  const retest = computed(() => {
    if (!done.value || !enabled.value.length || (pair.value.normal && pair.value.incident)) return ''
    return sample.value.incident ? '复测正常样本' : '验证风险样本'
  })
  return {
    ...session,
    submit,
    checkNormal,
    staged,
    needsSave,
    toggle,
    switchSample,
    retest,
    comparison: computed(() => (done.value && enabled.value.length ? compareSamples(pair.value) : [])),
    alternateSaved: computed(
      () => usingSaved.value && savedVariant.value !== undefined && savedVariant.value !== currentPost.value?.incident,
    ),
    selectPhase,
    lesson,
    sql,
    rows,
    history,
    entry,
    sample,
    preview,
    empty,
    action,
    strategies,
    summary,
    metrics,
    actors: computed(() => actors(rows.value)),
    currentPost,
    usingSaved,
    select,
    edit,
    readSaved,
    setRows,
    restore,
    reset,
  }
}
export type Lab = ReturnType<typeof useLab>

export function difference(a: Trial, b: Trial) {
  const x = a.result.req,
    y = b.result.req
  const changes: string[] = []
  if (x.lesson.id !== y.lesson.id) changes.push('案例')
  if (x.id !== y.id || x.value !== y.value || x.incident !== y.incident || x.saved !== y.saved) changes.push('样本')
  if (x.actor !== y.actor) changes.push('身份')
  if (JSON.stringify(x.rows) !== JSON.stringify(y.rows)) changes.push('报名表')
  if (changes.length) return changes.join('、') + '有变化，不能只凭结果判断策略效果。'
  const toggled = x.lesson.layers.filter((k) => a.layers.includes(k) !== b.layers.includes(k))
  return toggled.length
    ? '其余条件相同，' +
        toggled.map((k) => (b.layers.includes(k) ? '开启' : '关闭') + describe(x.lesson, k).title).join('，') +
        '。'
    : '两次实验的条件相同。'
}
