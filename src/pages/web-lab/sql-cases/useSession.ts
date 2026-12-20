import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import type { Phase } from '../order-lesson/lesson.ts'

export const phases = [
  { id: 'normal', title: '正常查询' },
  { id: 'incident', title: '模拟注入' },
  { id: 'defense', title: '防御对比' },
] as const

export type Attempt<R> = { control: R; result: R }

export function useSession<K extends string, R extends { stopped: boolean }>(
  empty: () => boolean,
  run: (layers: K[]) => Attempt<R>,
  options: { manual?: boolean } = {},
) {
  const phase = ref<Phase>('normal')
  const checkingNormal = ref(false)
  const free = computed(() => phase.value === 'practice')
  const comparing = computed(() => phase.value === 'defense' || free.value)
  const defense = shallowRef<K[]>([])
  const practice = shallowRef<K[]>([])
  const enabled = computed(() => free.value ? practice.value : comparing.value ? defense.value : [])
  // Manual labs keep a submitted snapshot even for the two introductory phases.
  // The other consumers retain their existing guided playback.
  const comparison = shallowRef<Attempt<R>>()
  const exercise = shallowRef<Attempt<R>>()
  const attempt = computed(() => {
    if (options.manual || comparing.value) return free.value ? exercise.value : comparison.value
    return run([])
  })
  const pending = computed(() => !attempt.value)
  const result = computed(() => attempt.value?.result)
  const control = computed(() => attempt.value?.control)
  const step = ref(3)
  const playing = ref(false)
  const done = computed(() => step.value === 3 && !pending.value && !empty())
  let timer: ReturnType<typeof setTimeout> | undefined
  function pause() {
    clearTimeout(timer)
    playing.value = false
  }
  onScopeDispose(pause)
  function seek(next: number) {
    pause()
    step.value = !result.value || result.value.stopped ? 3 : Math.max(1, Math.min(next, 3))
  }
  function play(restart = false) {
    pause()
    if (!result.value || empty() || result.value.stopped) return
    if (restart || step.value === 3) step.value = 1
    playing.value = true
    const advance = () => {
      step.value++
      if (step.value === 3) pause()
      else timer = setTimeout(advance, 2200)
    }
    timer = setTimeout(advance, 2600)
  }
  function submit() {
    if ((!options.manual && !comparing.value) || empty() || playing.value) return
    const target = free.value ? exercise : comparison
    target.value = run([...enabled.value])
    seek(3)
    return target.value
  }
  function selectPhase(next: Phase) {
    pause()
    checkingNormal.value = false
    comparison.value = undefined
    if (options.manual) exercise.value = undefined
    phase.value = next
    step.value = 3
    if (!options.manual && next === 'incident') play(true)
  }
  function changed() {
    pause()
    if (free.value) exercise.value = undefined
    else comparison.value = undefined
    step.value = 3
  }
  function checkNormal() {
    if (phase.value !== 'defense') return
    checkingNormal.value = !checkingNormal.value
    changed()
  }
  function toggle(key: K) {
    if (!comparing.value) return
    changed()
    const list = free.value ? practice : defense
    const on = list.value.includes(key)
    list.value = on ? list.value.filter(k => k !== key) : [...list.value, key]
  }
  function setPracticeLayers(layers: readonly K[]) {
    practice.value = [...layers]
    changed()
  }
  function resetGuided() {
    defense.value = []
    selectPhase('normal')
  }
  function reset() {
    practice.value = []
    exercise.value = undefined
    resetGuided()
  }
  return { phase, free, comparing, checkingNormal, enabled, step, playing, pending, result, control, done,
    pause, play, seek, selectPhase, checkNormal, toggle, changed, reset, resetGuided, setPracticeLayers, submit }
}

export function waitingForQuery(count: number) {
  return {
    tone: 'neutral' as const, title: count ? '已选 ' + count + ' 项防御策略，待查询' : '未开启防御，待查询',
    note: count ? '点击「查询」，用当前输入验证所选策略。' : '可直接查询作为对照，也可以先选择防御策略。',
  }
}
