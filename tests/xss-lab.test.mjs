// Run with Node 24: node --test tests/xss-lab.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextTick } from 'vue'
import { lessons, scenes, impacts } from '../src/pages/xss-lab/catalog.ts'
import { simulate } from '../src/pages/xss-lab/simulation.ts'
import { storageKey, useXssLab } from '../src/pages/xss-lab/useXssLab.ts'

function setup(t, raw) {
  const saved = new Map([[storageKey, raw], ['unrelated', 'original']])
  globalThis.window = { localStorage: {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  } }
  t.after(() => { delete globalThis.window })
  return { saved, lab: useXssLab() }
}

test('nine unique cases have one quiz each and a scenario-specific defense', () => {
  assert.equal(lessons.length, scenes.length * impacts.length)
  assert.equal(new Set(lessons.map(l => l.id)).size, 9)
  assert.equal(new Set(lessons.map(l => l.quiz.question)).size, 9)
  for (const { scene, quiz } of lessons) {
    assert.equal(new Set(quiz.choices).size, 3)
    assert.ok(quiz.choices[quiz.correct] && quiz.why && scene.fix && scene.code)
    assert.notEqual(scene.original, scene.changed)
  }
})

test('each preview changes only the selected outcome, and controls act at separate stages', () => {
  for (const lesson of lessons) {
    for (const defense of ['text', 'cookie', 'policy']) {
      const normal = simulate(lesson, 0, defense)
      assert.equal(normal.risk, false)
      assert.equal(normal.output, lesson.scene.output)
      const event = simulate(lesson, 1, defense)
      assert.equal(event.risk, true)
      assert.equal(event.changed, lesson.impact.id === 'change')
      assert.equal(event.notice, lesson.impact.id === 'notice')
      assert.equal(event.exposed, lesson.impact.id === 'privacy')
      const review = simulate(lesson, 2, defense)
      assert.equal(review.risk, defense === 'cookie')
      assert.equal(review.before === review.after, defense === 'cookie')
      assert.equal(review.blocked,defense==='policy')
      assert.equal(review.protectedText,defense==='text')
      if (defense === 'policy') assert.equal(review.changed||review.notice||review.exposed,false)
      if (defense === 'text') {
        assert.equal(review.explanation, lesson.scene.defense)
        assert.equal(review.changed || review.notice || review.exposed, false)
      }
    }
  }
})

test('quiz locks until retry, preserves best score and restores the current step after refresh', async t => {
  const { lab } = setup(t)
  const right = lab.lesson.value.quiz.correct
  const wrong = (right + 1) % 3
  lab.answer(right)
  assert.equal(lab.completed.value, 0)
  lab.show(2)
  lab.answer(-1)
  assert.equal(lab.attempt.value.answer, null)
  lab.answer(wrong)
  lab.answer(right)
  assert.equal(lab.attempt.value.best, 0)
  assert.equal(lab.completed.value, 1)
  lab.retry()
  lab.answer(right)
  lab.retry(true)
  assert.equal(lab.step.value, 0)
  lab.show(2)
  lab.answer(wrong)
  lab.select(lessons[4])
  lab.show(1)
  await nextTick()
  const resumed = useXssLab()
  assert.equal(resumed.lesson.value.id, lessons[4].id)
  assert.equal(resumed.step.value, 1)
  resumed.select(lessons[0])
  assert.deepEqual(resumed.attempt.value, { step: 2, answer: wrong, best: 100 })
})

test('next case wraps once and stops after every case has been completed', async t => {
  const { lab } = setup(t)
  lab.select(lessons.at(-1))
  for (let i = 0; i < lessons.length; i++) {
    lab.show(2)
    lab.answer(lab.lesson.value.quiz.correct)
    assert.equal(lab.completed.value, i + 1)
    if (lab.nextLesson.value) {
      assert.equal(lab.nextLesson.value.id, lessons[i].id)
      lab.select(lab.nextLesson.value)
    }
  }
  assert.equal(lab.nextLesson.value, undefined)
  await nextTick()
})

test('free practice never persists text, changes progress or overwrites another module', async t => {
  const { lab, saved } = setup(t)
  lab.show(1)
  await nextTick()
  const original = saved.get(storageKey)
  lab.setMode(true)
  lab.practice.text = '图书 <特别版> & 2027'
  lab.select(lessons[1])
  assert.equal(lab.practice.text, '图书 <特别版> & 2027')
  lab.show(2)
  lab.answer(0)
  lab.retry(true)
  lab.practice.defense = 'cookie'
  lab.select(lessons[8])
  assert.equal(lab.practice.text, lessons[8].scene.sample)
  lab.setMode(false)
  await nextTick()
  assert.equal(lab.lesson.value.id, lessons[0].id)
  assert.equal(lab.step.value, 1)
  assert.equal(lab.completed.value, 0)
  assert.equal(saved.get(storageKey), original)
  assert.equal(saved.get('unrelated'), 'original')
  assert.equal(saved.size, 2)
})

test('corrupt progress, unknown case IDs and blocked storage do not break the lesson', async t => {
  const { lab, saved } = setup(t, '{')
  assert.equal(lab.step.value, 0)
  saved.set(storageKey, JSON.stringify({ active: 'unknown', drafts: {
    [lessons[0].id]: { step: 4, answer: '2', best: -1 },
  } }))
  assert.deepEqual(useXssLab().attempt.value, { step: 0, answer: null, best: null })
  Object.defineProperty(window, 'localStorage', { get() { throw Error('storage disabled') } })
  const blocked = useXssLab()
  blocked.show(2)
  blocked.answer(blocked.lesson.value.quiz.correct)
  await nextTick()
  assert.equal(blocked.canSave.value, false)
  assert.equal(blocked.completed.value, 1)
})
