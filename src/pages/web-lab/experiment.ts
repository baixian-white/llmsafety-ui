import { computed, onScopeDispose, reactive, ref, watch, type ComputedRef } from 'vue'
import { comparison, type Safeguard, type Step } from '../sql-lab/lesson.ts'
import type { Lesson as SqlLesson } from '../sql-lab/catalog.ts'
import type { Lesson as XssLesson } from '../xss-lab/catalog.ts'
import { simulate } from '../xss-lab/simulation.ts'
import type { Defense } from '../xss-lab/useXssLab.ts'
import type { Course } from './platform.ts'

export type Method = Safeguard | Defense
export type Experiment =
  | { course: 'sql'; lesson: SqlLesson; free: boolean; sample: string }
  | { course: 'xss'; lesson: XssLesson; free: boolean; sample: string }

export function methodsFor(input: Experiment) {
  if (input.course === 'sql') return [
    { id: 'binding', name: '参数化查询', detail: '应用层 · 固定查询结构' },
    { id: 'access', name: input.lesson.topic.method, detail: input.lesson.topic.id === 'scope'
      ? '授权层 · 限制可见记录' : '数据库 · 禁止写入' },
    { id: 'both', name: '组合防御', detail: '参数绑定 + 最小权限' },
  ] as const
  return [
    { id: 'text', name: input.lesson.scene.fix, detail: '展示层 · 保留文本含义' },
    { id: 'policy', name: '内容安全策略', detail: '浏览器 · 限制脚本执行' },
    { id: 'cookie', name: 'HttpOnly', detail: 'Cookie · 限制脚本读取' },
  ] as const
}

export function outcome(input: Experiment, method: Method) {
  if (input.course === 'sql') {
    const result = comparison(input.lesson, method as Safeguard)[2]
    return { effective:true, label: (method === 'access' ? '限制权限' : method === 'both' ? '双重保护' : '固定结构') + ' · ' + result.result }
  }
  const result = simulate(input.lesson, 2, method as Defense)
  return { effective: !result.risk, label: result.protectedText ? '安全输出' : result.blocked ? '拦截执行' : '正文仍有风险' }
}

interface Trial {
  variant: number | null
  stage: Step
  normal: boolean
  incident: boolean
  tested: Method[]
  last: Method | null
  completed: boolean
}
const fresh = (completed = false): Trial => ({
  variant:null, stage: 0, normal: false, incident: false, tested: [], last: null, completed,
})
export const trialStorage = 'llmsafety:web-lab:playback:v2'
const legacyStorage = 'llmsafety:web-lab:guided-actions:v1'
const keyOf = (course: Course, id: string) => course + ':' + id + ':guided'

// Accept only known milestones. Never copy free-form text, draft answers or timers.
function restore(raw: unknown, course: Course, previousScore: boolean): Trial {
  const t = fresh(previousScore)
  if (!raw || typeof raw !== 'object') return t
  const data = raw as Partial<Trial>
  if (data.variant === 0 || data.variant === 1 || data.variant === 2) t.variant = data.variant
  t.normal = data.normal === true
  t.incident = t.normal && data.incident === true
  t.completed ||= data.completed === true
  if (t.normal && (data.stage === 1 || data.stage === 2)) t.stage = 1
  if (!t.incident) return t
  if (data.stage === 2) t.stage = 2
  const allowed: Method[] = course === 'sql' ? ['binding','access','both'] : ['text','policy','cookie']
  if (Array.isArray(data.tested)) {
    t.tested = allowed.filter(id => data.tested!.includes(id))
    // Old length-only exercises retain their credit without crediting the new CSP module.
    if (course === 'xss' && data.tested.some(id => String(id) === 'length')) t.completed = true
  }
  if (data.last && t.tested.includes(data.last)) t.last = data.last
  t.completed ||= t.tested.length > 0
  return t
}

export function useTrialLog(lessons: {course:Course; id:string; previousScore:boolean}[]) {
  const available = ref(true)
  let saved: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(window.localStorage.getItem(trialStorage) ?? window.localStorage.getItem(legacyStorage) ?? '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) saved = parsed
  } catch { available.value = false }
  const records = reactive<Record<string, Trial>>({})
  for (const {course,id,previousScore} of lessons) {
    const key = keyOf(course, id)
    records[key] = restore(saved[key], course, previousScore)
  }
  function get(course: Course, id: string) { return records[keyOf(course,id)] }
  watch(records, () => {
    try {
      window.localStorage.setItem(trialStorage, JSON.stringify(records))
      available.value = true
    } catch { available.value = false }
  }, { flush: 'post' })
  return { get, available }
}

export const frameDelay = 2200

// A rehearsal can be paused or scrubbed. Only reaching the last frame commits a run.
export function useExperiment(input: ComputedRef<Experiment>, log: ReturnType<typeof useTrialLog>) {
  const practice = ref(fresh())
  const trial = computed(() => input.value.free ? practice.value : log.get(input.value.course, input.value.lesson.id))
  const step = computed(() => trial.value.stage)
  const methods = computed(() => methodsFor(input.value))
  const selected = ref<Method | null>(null)
  const loaded = ref(false)
  const frame = ref(-1)
  const playing = ref(false)
  const finished = computed(() => frame.value === 3)
  const started = computed(() => frame.value >= 0)
  const history = computed(() => trial.value.tested.map(id => ({ id, ...outcome(input.value,id) })))
  let timer: ReturnType<typeof setTimeout> | undefined
  function pause() {
    clearTimeout(timer)
    playing.value = false
  }
  onScopeDispose(pause)
  function restoreView() {
    pause()
    const t = trial.value
    selected.value = t.last
    loaded.value = t.incident
    frame.value = [t.normal, t.incident, !!t.last][t.stage] ? 3 : -1
  }
  const scope = computed(() => {
    const { course, lesson, free, sample } = input.value
    return free ? course + ':' + lesson.id + ':practice:' + sample : keyOf(course,lesson.id)
  })
  watch(scope, () => {
    if (input.value.free) practice.value = fresh()
    restoreView()
  }, { immediate:true, flush:'sync' })

  function canGo(n: Step) {
    return n === 0 || (n === 1 ? trial.value.normal : trial.value.incident)
  }
  function go(n: Step) {
    if (n === step.value || !canGo(n)) return
    trial.value.stage = n
    restoreView()
  }
  function chooseMethod(id: Method) {
    if (step.value !== 2 || selected.value === id || !methods.value.some(m => m.id === id)) return
    pause()
    selected.value = id
    frame.value = -1
  }
  function loadIncident() {
    if (step.value === 1 && !started.value && trial.value.normal) loaded.value = true
  }
  function schedule() {
    clearTimeout(timer)
    timer = setTimeout(() => advance(true), frameDelay)
  }
  function advance(auto = false) {
    if (!started.value || finished.value) return
    if (!auto) pause()
    frame.value++
    if (!finished.value) {
      if (playing.value) schedule()
      return
    }
    pause()
    const t = trial.value
    if (t.stage === 0) t.normal = true
    else if (t.stage === 1) t.incident = true
    else if (selected.value) {
      t.last = selected.value
      if (!t.tested.includes(t.last)) t.tested.push(t.last)
      t.completed = true
    }
  }
  function previous() {
    pause()
    if (frame.value > 0) frame.value--
  }
  function play() {
    if (step.value === 1 && !loaded.value) return
    if (step.value === 2 && !selected.value) return
    if (!started.value || finished.value) frame.value = 0
    playing.value = true
    schedule()
  }
  function restart() {
    Object.assign(trial.value, fresh(trial.value.completed), { variant:trial.value.variant })
    restoreView()
  }
  function changeVariant(index:number) {
    if (input.value.free || step.value !== 0 || ![0,1,2].includes(index)) return
    restart()
    trial.value.variant = index
  }
  return { trial, step, methods, history, selected, frame, playing, started, finished, loaded, loadIncident,
    canGo, go, chooseMethod, play, pause, previous, advance, restart, changeVariant }
}
