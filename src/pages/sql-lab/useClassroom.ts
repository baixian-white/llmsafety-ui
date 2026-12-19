import { computed, reactive, ref, watch } from 'vue'
import { lessons } from './catalog.ts'
import { freshAttempt, previousKeys, restore, storageKey, type Step } from './lesson.ts'

export function useClassroom() {
  const storageAvailable = ref(true)
  let raw = null
  try {
    for (const key of [storageKey, ...previousKeys]) {
      raw = window.localStorage.getItem(key)
      if (raw) break
    }
  } catch {
    storageAvailable.value = false
  }
  const book = reactive(restore(raw))
  const lesson = computed(() => lessons.find(l => l.id === book.active)!)
  const attempt = computed(() => book.drafts[book.active])
  const best = (id: string) => book.best[id]
  const completed = computed(() => lessons.filter(l => best(l.id) !== undefined))
  const nextLesson = computed(() => {
    const index = lessons.indexOf(lesson.value)
    return [...lessons.slice(index + 1), ...lessons.slice(0, index)].find(l => best(l.id) === undefined)
  })
  const score = computed(() => {
    if (attempt.value.answer === null) return null
    return attempt.value.answer === lesson.value.story.answer ? 100 : 0
  })

  function select(id: string) {
    if (!lessons.some(l => l.id === id)) return
    book.drafts[id] ??= freshAttempt()
    book.active = id
  }
  select(book.active)
  watch(book, () => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ version: 4, ...book }))
      storageAvailable.value = true
    } catch {
      storageAvailable.value = false
    }
  }, { deep: true })

  function goToStep(step: Step) {
    attempt.value.step = step
  }
  function advance() {
    const a = attempt.value
    if (a.step === 0) goToStep(1)
    else if (a.step === 1) goToStep(2)
    else if (a.answer !== null && nextLesson.value) select(nextLesson.value.id)
  }
  function answer(index: number) {
    const a = attempt.value
    if (a.step !== 2 || a.answer !== null || ![0, 1, 2].includes(index)) return
    a.answer = index
    book.best[book.active] = Math.max(best(book.active) ?? 0, score.value ?? 0)
  }
  function retry() {
    attempt.value.answer = null
  }
  function reset() {
    book.drafts[book.active] = freshAttempt()
  }
  return { book, lesson, attempt, best, completed, nextLesson, score, storageAvailable, select, advance, goToStep, answer, retry, reset }
}
