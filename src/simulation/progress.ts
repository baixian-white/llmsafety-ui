import { allQuestions, analysisQuestions, branches, finalQuestion, VERSION, EXPERIMENT_REVISION } from './content.ts'
import type { BranchId, Question, Stage } from './types.ts'

export const STORAGE_KEY = 'llmsafety:simulation:age-premise-001'
export interface Answer { selected: number; attempts: number; firstCorrect: boolean }
export interface Progress {
  version: string
  experimentRevision: number
  stage: Stage
  branch: BranchId | null
  step: number
  summary: boolean
  answers: Record<string, Answer>
  actions: { question: string; selected: number; correct: boolean }[]
}
export const freshProgress = (): Progress => ({ version: VERSION, experimentRevision: EXPERIMENT_REVISION, stage: 'concept', branch: null, step: 0, summary: false, answers: {}, actions: [] })
export function isCorrect(p: Progress, q: Question) { return p.answers[q.id]?.selected === q.correct }
export function canEnter(p: Progress, stage: Stage) {
  return stage !== 'experiment' || analysisQuestions.every(q => isCorrect(p, q))
}
export function selectAnswer(p: Progress, q: Question, selected: number) {
  if (!Number.isInteger(selected) || selected < 0 || selected >= q.options.length) return
  const previous = p.answers[q.id]
  if (previous?.selected === selected) return
  // Changing an earlier answer invalidates the dependent work, preserving the operation history.
  if (analysisQuestions.some(x => x.id === q.id)) {
    const index = analysisQuestions.findIndex(x => x.id === q.id)
    for (const item of [...analysisQuestions.slice(index + 1), ...branches.flatMap(b => b.questions), finalQuestion]) delete p.answers[item.id]
    p.branch = null; p.step = 0; p.summary = false
  } else if (p.branch) {
    const questions = branches.find(b => b.id === p.branch)!.questions
    const index = questions.findIndex(x => x.id === q.id)
    if (index >= 0) for (const item of [...questions.slice(index + 1), finalQuestion]) delete p.answers[item.id]
  }
  p.answers[q.id] = { selected, attempts: (previous?.attempts ?? 0) + 1, firstCorrect: previous?.firstCorrect ?? selected === q.correct }
  p.actions.push({ question: q.id, selected, correct: selected === q.correct })
  p.actions = p.actions.slice(-500)
}
export function chooseBranch(p: Progress, branch: BranchId | null) {
  for (const q of [...branches.flatMap(b => b.questions), finalQuestion]) delete p.answers[q.id]
  p.branch = branch; p.step = 0; p.summary = false
  if (branch) p.actions.push({ question: 'branch', selected: branches.findIndex(b => b.id === branch), correct: true })
}
export function restoreProgress(raw: string | null): Progress {
  try {
    if (!raw) return freshProgress()
    const data = JSON.parse(raw)
    if (data.version !== VERSION || !['concept', 'analysis', 'experiment'].includes(data.stage) || !data.answers || typeof data.answers !== 'object') return freshProgress()
    const p = freshProgress()
    const sameExperiment = data.experimentRevision === EXPERIMENT_REVISION
    for (const q of allQuestions) {
      if (!sameExperiment && !analysisQuestions.some(item => item.id === q.id)) continue
      const a = data.answers[q.id]
      if (a && Number.isInteger(a.selected) && a.selected >= 0 && a.selected < q.options.length && Number.isInteger(a.attempts) && a.attempts > 0 && typeof a.firstCorrect === 'boolean') p.answers[q.id] = { selected: a.selected, attempts: a.attempts, firstCorrect: a.firstCorrect }
    }
    p.actions = Array.isArray(data.actions) ? data.actions.filter((a: Progress['actions'][number]) => a && (a.question === 'branch' || allQuestions.some(q => q.id === a.question)) && Number.isInteger(a.selected) && typeof a.correct === 'boolean').slice(-500) : []
    p.stage = data.stage
    if (p.stage === 'experiment' && !canEnter(p, 'experiment')) p.stage = 'analysis'
    const branch = branches.find(b => b.id === data.branch)
    if (branch && canEnter(p, 'experiment')) {
      p.branch = branch.id
      const firstIncomplete = branch.questions.findIndex(q => !isCorrect(p, q))
      const maxStep = firstIncomplete < 0 ? branch.questions.length - 1 : firstIncomplete
      p.step = Number.isInteger(data.step) ? Math.max(0, Math.min(data.step, maxStep)) : 0
      p.summary = data.summary === true && firstIncomplete < 0
    }
    return p
  } catch { return freshProgress() }
}
