import { computed, ref } from 'vue'
import { useTrialLog } from './experiment.ts'
import { lessons as sqlLessons, scenes as sqlScenes, withTarget } from '../sql-lab/catalog.ts'
import { steps as sqlSteps, type Step, type Safeguard } from '../sql-lab/lesson.ts'
import { useClassroom } from '../sql-lab/useClassroom.ts'
import { lessons as xssLessons, scenes as xssScenes } from '../xss-lab/catalog.ts'
import { useXssLab, steps as xssSteps } from '../xss-lab/useXssLab.ts'

export const courses = [
  { id: 'sql', title: 'SQL 注入' },
  { id: 'xss', title: 'XSS 攻击' },
] as const
export type Course = typeof courses[number]['id']

// Keep each course's existing storage format and grading logic. Sandbox edits are
// held in memory and do not touch the other course or either set of scores.
export const curriculum = {
  sql: ['books-scope', 'accounts-scope', 'courses-tamper'],
  xss: ['search-change', 'board-notice', 'preview-privacy'],
}

export function usePlatform() {
  const sql = useClassroom()
  const xss = useXssLab()
  const log = useTrialLog([
    ...sqlLessons.map(l => ({course:'sql' as const, id:l.id, previousScore:sql.best(l.id) != null})),
    ...xssLessons.map(l => ({course:'xss' as const, id:l.id, previousScore:xss.book.drafts[l.id].best !== null})),
  ])
  if (!curriculum.sql.includes(sql.lesson.value.id)) sql.select(curriculum.sql[0])
  if (!curriculum.xss.includes(xss.lesson.value.id)) xss.select(xssLessons.find(l => l.id === curriculum.xss[0])!)
  const sqlFree = ref(false)
  const sandboxId = ref<string | null>(null)
  const sandboxTarget = ref(0)
  const sandboxStep = ref<Step>(0)
  const safeguard = ref<Safeguard>('both')
  const sqlLesson = computed(() => sqlFree.value
    ? withTarget(sqlLessons.find(l => l.id === sandboxId.value)!, sandboxTarget.value)
    : withTarget(sql.lesson.value,log.get('sql',sql.lesson.value.id).variant ?? sql.lesson.value.target))
  const sqlStep = computed(() => sqlFree.value ? sandboxStep.value : sql.attempt.value.step)
  const scenes = {
    sql: sqlScenes.map(s => ({ id: s.id, title: s.title, hint: s.hint })),
    xss: xssScenes.map(s => ({ id: s.id, title: s.title, hint: s.type })),
  }
  const items = computed(() => ({
    sql: sqlLessons.map((l, index) => ({
      id: l.id, scene: l.scene.id, risk: l.topic.title, hint: l.topic.hint, title: l.story.title, index,
      best: sql.best(l.id) ?? null, done: log.get('sql',l.id).completed, started: log.get('sql',l.id).normal,
    })),
    xss: xssLessons.map((l, index) => ({
      id: l.id, scene: l.scene.id, risk: l.impact.title, hint: l.impact.hint, title: l.quiz.title, index,
      best: xss.book.drafts[l.id].best, done: log.get('xss',l.id).completed, started: log.get('xss',l.id).normal,
    })),
  }))
  const guided = computed(() => ({
    sql: curriculum.sql.map(id => items.value.sql.find(l => l.id === id)!),
    xss: curriculum.xss.map(id => items.value.xss.find(l => l.id === id)!),
  }))
  const counts = computed(() => ({
    sql: guided.value.sql.filter(l => l.done).length,
    xss: guided.value.xss.filter(l => l.done).length,
  }))
  const completed = computed(() => counts.value.sql + counts.value.xss)
  const total = curriculum.sql.length + curriculum.xss.length
  const available = computed(() => log.available.value && sql.storageAvailable.value && xss.canSave.value)
  const history = computed(() => sqlScenes.flatMap(s => [
    { label: s.title + ' · 原正常查询', score: sql.book.history[s.id + '-normal'] },
    { label: s.title + ' · 原特殊字符', score: sql.book.history[s.id + '-quote'] },
  ]).filter(l => l.score !== undefined).concat(courses.flatMap(c =>
    items.value[c.id].filter(l => !curriculum[c.id].includes(l.id) && l.best !== null)
      .map(l => ({label:l.title, score:l.best!})))))

  function setMode(course: Course, free: boolean) {
    if (course === 'xss') return xss.setMode(free)
    if (free && !sandboxId.value) {
      sandboxId.value = sql.lesson.value.id
      sandboxTarget.value = sqlLesson.value.target
    }
    sqlFree.value = free
  }

  function select(course: Course, id: string, guided = false) {
    if (course === 'xss') {
      const item = xssLessons.find(l => l.id === id)
      if (!item) return
      if (guided) xss.setMode(false)
      xss.select(item)
      return
    }
    const item = sqlLessons.find(l => l.id === id)
    if (!item) return
    if (guided) sqlFree.value = false
    if (!sqlFree.value) return sql.select(id)
    if (item.scene.id !== sqlLesson.value.scene.id) sandboxTarget.value = item.target
    sandboxId.value = id
  }

  function show(course: Course, n: Step) {
    if (course === 'xss') xss.show(n)
    else if (sqlFree.value) sandboxStep.value = n
    else sql.goToStep(n)
  }

  function answer(course: Course, index: number) {
    if (course === 'xss') xss.answer(index)
    else if (!sqlFree.value) sql.answer(index)
  }

  function retry(course: Course, restart = false) {
    if (course === 'xss') xss.retry(restart)
    else if (!sqlFree.value) restart ? sql.reset() : sql.retry()
  }

  function next(course: Course) {
    const list = guided.value[course]
    const current = course === 'sql' ? sql.lesson.value.id : xss.lesson.value.id
    const i = list.findIndex(l => l.id === current)
    const remaining = [...list.slice(i+1), ...list.slice(0,i)].find(l => !l.done)
    if (remaining) return { course, id: remaining.id }
    const other = course === 'sql' ? 'xss' : 'sql'
    const alternate = guided.value[other].find(l => !l.done)
    return alternate && { course: other as Course, id: alternate.id }
  }

  const sqlState = computed(() => {
    const l = sqlLesson.value
    return {
      id: l.id, scene: l.scene.id, risk: l.topic.title, step: sqlStep.value, steps: sqlSteps,
      free: sqlFree.value, answer: sql.attempt.value.answer, correct: l.story.answer,
      question: l.story.question, choices: l.story.choices, why: l.story.takeaway,
    }
  })
  const xssState = computed(() => {
    const l = xss.lesson.value
    return {
      id: l.id, scene: l.scene.id, risk: l.impact.title, step: xss.step.value, steps: xssSteps,
      free: xss.free.value, answer: xss.attempt.value.answer, correct: l.quiz.correct,
      question: l.quiz.question, choices: l.quiz.choices, why: l.quiz.why,
    }
  })

  return {
    scenes, items, guided, log, counts, completed, total, available, history, sqlState, xssState,
    sqlLesson, xssLesson: xss.lesson, practice: xss.practice, sandboxTarget, safeguard,
    setMode, select, show, answer, retry, next,
  }
}
