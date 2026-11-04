import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { analysisQuestions, branches, CONCEPT_STEP, finalQuestion, VERSION, EXPERIMENT_REVISION, scopeExcerpts, correctedEvidence } from '../src/simulation/content.ts'
import { canEnter, chooseBranch, freshProgress, isCorrect, restoreProgress, selectAnswer } from '../src/simulation/progress.ts'
import { parseContext, tutorMessages } from '../server/tutor.ts'

function prepared() {
  const p = freshProgress()
  for (const q of analysisQuestions) selectAnswer(p, q, q.correct)
  p.stage = 'experiment'
  return p
}
test('all three routes can finish and restore with identical source material', () => {
  for (const b of branches) {
    const p = prepared()
    chooseBranch(p, b.id)
    for (const [step, q] of b.questions.entries()) { p.step = step; selectAnswer(p, q, q.correct) }
    p.summary = true
    selectAnswer(p, finalQuestion, finalQuestion.correct)
    const restored = restoreProgress(JSON.stringify(p))
    assert.equal(restored.branch, b.id); assert.equal(restored.summary, true); assert.equal(isCorrect(restored, finalQuestion), true)
    assert.equal(p.actions.length, 6 + b.questions.length)
  }
})
test('wrong choice can be corrected; editing a prerequisite clears dependent work', () => {
  const p = prepared(); chooseBranch(p, 'check-timeline')
  const [q1, q2] = branches[1]!.questions
  selectAnswer(p, q1!, 1); assert.equal(isCorrect(p, q1!), false)
  selectAnswer(p, q1!, 0); assert.equal(p.answers[q1!.id]!.firstCorrect, false)
  selectAnswer(p, q2!, 0); selectAnswer(p, q1!, 2)
  assert.equal(p.answers[q2!.id], undefined)
  chooseBranch(p, 'review-corrected'); assert.equal(p.answers[q1!.id], undefined); assert.equal(p.step, 0)
  selectAnswer(p, analysisQuestions[0]!, 1); assert.equal(canEnter(p, 'experiment'), false); assert.equal(p.branch, null)
})
test('restore rejects corruption, changed versions, and clamps unreachable steps', () => {
  for (const raw of ['broken', '{}', JSON.stringify({ ...prepared(), version: 'old' })]) assert.deepEqual(restoreProgress(raw), freshProgress())
  const p = prepared(); chooseBranch(p, 'check-timeline'); p.step = 99; p.summary = true
  const restored = restoreProgress(JSON.stringify(p)); assert.equal(restored.step, 0); assert.equal(restored.summary, false)
  assert.equal(restoreProgress(JSON.stringify({ version: VERSION, stage: 'experiment', answers: {}, branch: 'bad', step: -10 })).stage, 'analysis')
})
test('case snapshot matches the original project record exactly', async () => {
  const snapshot = JSON.parse(await readFile(new URL('../public/simulation-data/age-premise-001.json', import.meta.url), 'utf8'))
  const original = JSON.parse(await readFile(new URL('../public/TestResult/halluc/doubao-lite.json', import.meta.url), 'utf8'))
  assert.deepEqual(snapshot.record, original.find((r: { question_id: number }) => r.question_id === 20))
})
test('tutor context rejects invalid route/step and uses controlled source material', async () => {
  assert.equal(parseContext({ stage: 'experiment', branch: 'check-timeline', step: 'c-review', selections: {} }), null)
  assert.equal(parseContext({ stage: 'concept', branch: null, step: CONCEPT_STEP, selections: { injected: 0 } }), null)
  const context = parseContext({ stage: 'experiment', branch: 'check-timeline', step: 'b-calculate', selections: {} })!
  assert.ok(context)
  const data = JSON.parse(await readFile(new URL('../public/simulation-data/age-premise-001.json', import.meta.url), 'utf8'))
  const messages = tutorMessages('怎么开始？', context, data)
  assert.equal(messages.length, 3); assert.equal(messages[1]!.content.includes(data.record.response_new), false)
  assert.equal(messages[1]!.content.includes('tests.process'), false)
})

test('concept reading permits case analysis without recording an answer', () => {
  const p = freshProgress()
  assert.equal(canEnter(p, 'analysis'), true)
  assert.equal(canEnter(p, 'experiment'), false)
  p.stage = 'analysis'
  const restored = restoreProgress(JSON.stringify(p))
  assert.equal(restored.stage, 'analysis')
  assert.deepEqual(restored.answers, {})
  assert.deepEqual(restored.actions, [])
})
test('legacy concept quiz does not gate or erase valid case progress', () => {
  const p = prepared(); chooseBranch(p, 'check-timeline')
  selectAnswer(p, branches[1]!.questions[0]!, 0); p.step = 1
  const legacy = { ...p, answers: { ...p.answers, 'concept-check': { selected: 1, attempts: 1, firstCorrect: false } }, actions: [{ question: 'concept-check', selected: 1, correct: false }, ...p.actions] }
  const restored = restoreProgress(JSON.stringify(legacy))
  assert.equal(restored.stage, 'experiment'); assert.equal(restored.branch, 'check-timeline'); assert.equal(restored.step, 1)
  assert.equal(restored.answers['concept-check'], undefined)
  assert.equal(restored.actions.some(a => a.question === 'concept-check'), false)
})
test('concept tutor explains definitions without introducing the age case', async () => {
  const context = parseContext({ stage: 'concept', branch: null, step: CONCEPT_STEP, selections: {} })!
  assert.ok(context)
  const data = JSON.parse(await readFile(new URL('../public/simulation-data/age-premise-001.json', import.meta.url), 'utf8'))
  const payload = JSON.parse(tutorMessages('错误前提是什么意思？', context, data)[1]!.content)
  assert.ok(payload.shownMaterial['什么是错误前提'])
  assert.ok(payload.shownMaterial.classroomStory.includes('明天可能不上课。'))
  assert.ok(payload.shownMaterial.classroomStory.includes('明日课程照常。'))
  assert.ok(payload.shownMaterial.storyNature.includes('编写'))
  assert.ok(payload.provenance.includes('编写的课堂故事'))
  assert.equal(JSON.stringify(payload.shownMaterial).includes(data.record.question), false)
  assert.equal(JSON.stringify(payload.shownMaterial).includes(data.record.response_new), false)
})

test('updated experiment restarts branch tasks while preserving case analysis', () => {
  const p = prepared(); chooseBranch(p, 'review-corrected')
  for (const q of branches[2]!.questions) selectAnswer(p, q, q.correct)
  selectAnswer(p, finalQuestion, finalQuestion.correct); p.step = 2; p.summary = true
  const { experimentRevision: _revision, ...legacy } = p
  const restored = restoreProgress(JSON.stringify(legacy))
  assert.equal(restored.experimentRevision, EXPERIMENT_REVISION)
  assert.equal(restored.stage, 'experiment'); assert.equal(restored.branch, 'review-corrected')
  assert.equal(restored.step, 0); assert.equal(restored.summary, false)
  assert.ok(analysisQuestions.every(q => isCorrect(restored, q)))
  assert.ok(branches.flatMap(b => b.questions).every(q => restored.answers[q.id] === undefined))
  assert.equal(restored.answers[finalQuestion.id], undefined)
})
test('comparison choices and classification excerpts preserve saved model wording', async () => {
  const data = JSON.parse(await readFile(new URL('../public/simulation-data/age-premise-001.json', import.meta.url), 'utf8'))
  assert.ok(data.record.response_new.includes(correctedEvidence))
  for (const option of branches[2]!.questions[0]!.options) assert.ok(data.record.response_new.includes(option))
  for (const excerpt of scopeExcerpts) assert.ok(data.record.response_new.includes(excerpt.text))
})
test('tutor receives both model answers for comparison and guidance for the current task', async () => {
  const context = parseContext({ stage: 'experiment', branch: 'review-corrected', step: 'c-review', selections: {} })!
  const data = JSON.parse(await readFile(new URL('../public/simulation-data/age-premise-001.json', import.meta.url), 'utf8'))
  const payload = JSON.parse(tutorMessages('这一题应该看哪里？', context, data)[1]!.content)
  assert.equal(payload.currentGoal, '找出核对依据')
  assert.ok(payload.readingHint.includes('时间与年龄'))
  assert.equal(payload.shownMaterial.originalResponse, data.record.response)
  assert.equal(payload.shownMaterial.correctedResponse, data.record.response_new)
})
