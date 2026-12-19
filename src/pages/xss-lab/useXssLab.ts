import { computed, reactive, ref, watch } from 'vue'
import { lessons, type Lesson } from './catalog.ts'

export const storageKey = 'llmsafety:xss-lab:v1'
export const steps = ['正常展示', '风险对比', '防御验证'] as const
export type Step = 0 | 1 | 2
export type Defense = 'text' | 'policy' | 'cookie'
type Attempt = { step: Step; answer: number | null; best: number | null }
const fresh = (): Attempt => ({ step: 0, answer: null, best: null })
const validChoice = (n: unknown): n is number => n === 0 || n === 1 || n === 2

function restore(raw: string | null) {
  const drafts: Record<string, Attempt> = {}
  for (const l of lessons) drafts[l.id] = fresh()
  const initial = { active: lessons[0].id, drafts }
  if (!raw) return initial
  try {
    const saved = JSON.parse(raw)
    initial.active = lessons.find(l => l.id === saved?.active)?.id ?? initial.active
    for (const { id, quiz } of lessons) {
      const row = saved?.drafts?.[id]
      if (!row) continue
      const draft = drafts[id]
      if (row.step === 1 || row.step === 2) draft.step = row.step
      if (row.best === 0 || row.best === 100) draft.best = row.best
      if (validChoice(row.answer)) {
        draft.answer = row.answer
        draft.best = row.answer === quiz.correct ? 100 : draft.best ?? 0
      }
    }
  } catch {
    // A damaged entry should never block a fresh lesson.
  }
  return initial
}

export function useXssLab() {
  const canSave = ref(true)
  let raw = null
  try { raw = window.localStorage.getItem(storageKey) } catch { canSave.value = false }
  const book = reactive(restore(raw))
  watch(book, () => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(book))
      canSave.value = true
    } catch { canSave.value = false }
  }, { deep: true })

  // Keep all free text out of saved progress. No experiment can change a guided score.
  const free = ref(false)
  const practice = reactive({ id: book.active, step: 0 as Step, text: '', defense: 'text' as Defense })
  const attempt = computed(() => book.drafts[book.active])
  const lesson = computed(() => lessons.find(l => l.id === (free.value ? practice.id : book.active))!)
  const step = computed(() => free.value ? practice.step : attempt.value.step)
  const completed = computed(() => lessons.filter(l => book.drafts[l.id].best !== null).length)
  const nextLesson = computed(() => {
    const i = lessons.findIndex(l => l.id === book.active)
    return [...lessons.slice(i + 1), ...lessons.slice(0, i)].find(l => book.drafts[l.id].best === null)
  })

  function setMode(isFree: boolean) {
    if (free.value === isFree) return
    if (isFree) {
      practice.id = book.active
      practice.step = 0
      practice.text = lesson.value.scene.sample
      practice.defense = 'text'
    }
    free.value = isFree
  }

  function select(item: Lesson) {
    if (free.value) {
      if (item.scene.id !== lesson.value.scene.id) practice.text = item.scene.sample
      practice.id = item.id
      practice.step = 0
    } else book.active = item.id
  }

  function show(n: Step) {
    if (free.value) practice.step = n
    else attempt.value.step = n
  }

  function answer(n: number) {
    const a = attempt.value
    if (free.value || a.step !== 2 || a.answer !== null || !validChoice(n)) return
    a.answer = n
    a.best = n === lesson.value.quiz.correct ? 100 : a.best ?? 0
  }

  function retry(fromStart = false) {
    if (free.value) return
    attempt.value.answer = null
    if (fromStart) show(0)
  }

  return { book, canSave, free, practice, lesson, attempt, step, completed, nextLesson, setMode, select, show, answer, retry }
}
