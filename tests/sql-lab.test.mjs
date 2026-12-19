// Run with Node 24: node --test tests/sql-lab.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { nextTick } from 'vue'
import { lessons, scenes, startId, withTarget } from '../src/pages/sql-lab/catalog.ts'
import { restore, previousKeys, storageKey, comparison, example, protection, safeguards } from '../src/pages/sql-lab/lesson.ts'
import { useClassroom } from '../src/pages/sql-lab/useClassroom.ts'

function start(initial = []) {
  const saved = new Map(initial)
  globalThis.window = { localStorage: {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  } }
  return { saved, lab: useClassroom() }
}

test('all displayed normal SQL statements match the reference rows in a local in-memory database', () => {
  const db = new DatabaseSync(':memory:')
  try {
    for (const scene of scenes) {
      db.exec('CREATE TABLE ' + scene.table + ' (id TEXT PRIMARY KEY, ' + scene.column + ' TEXT)')
      const insert = db.prepare('INSERT INTO ' + scene.table + ' VALUES (?, ?)')
      for (const [id, name] of scene.rows) insert.run(id, name)
    }
    for (const l of lessons) {
      const { normal, parameterized } = example(l)
      const normalRows = db.prepare(normal).all()
      assert.equal(normalRows.length, 1)
      assert.deepEqual(Object.values(normalRows[0]), l.scene.rows[l.target])
      const safe = db.prepare(parameterized)
      assert.deepEqual(safe.all(l.value), normalRows)
      assert.equal(safe.all(l.value + '（附加文字）').length, 0)

    }
  } finally {
    db.close()
  }
})

test('the red read-only SQL returns the same rows as every incident snapshot', () => {
  const db = new DatabaseSync(':memory:')
  try {
    for (const scene of scenes) {
      db.exec('CREATE TABLE ' + scene.table + ' (id TEXT PRIMARY KEY, ' + scene.column + ' TEXT)')
    }
    for (const source of lessons) for (const [target, [id, name]] of source.scene.rows.entries()) {
      const l = withTarget(source, target)
      const { table } = l.scene
      const { normal, incident, parameterized, evidence } = example(l)
      assert.match(incident, /^SELECT [^;]+;$/)
      assert.doesNotMatch(incident, /〔|〕/)
      db.exec('SAVEPOINT snapshot')
      const insert = db.prepare('INSERT INTO ' + table + ' VALUES (?, ?)')
      for (const [rowId, value] of l.scene.rows) {
        if (rowId === id && l.topic.id === 'loss') continue
        insert.run(rowId, rowId === id && l.topic.id === 'tamper' ? l.scene.altered : value)
      }
      const actual = db.prepare(incident).all().map(row => Object.values(row))
      if (l.topic.id === 'scope') {
        assert.deepEqual(db.prepare(normal).all().map(row => Object.values(row)), [[id,name]])
        assert.deepEqual(actual,l.scene.rows)
        assert.deepEqual(db.prepare(parameterized).all(name).map(row => Object.values(row)), [[id,name]])
        const extra = actual.filter(([rowId])=>rowId !== id).map(([rowId])=>rowId)
        assert.ok(evidence.includes(extra.join('、')))
        assert.deepEqual(comparison(l)[1].rows,actual.map(([rowId])=>rowId === id ? 'expected' : 'extra'))
      } else {
        assert.deepEqual(actual,l.topic.id === 'loss' ? [] : [[id,l.scene.altered]])
      }
      db.exec('ROLLBACK TO snapshot; RELEASE snapshot')
    }
  } finally {
    db.close()
  }
})

test('all catalogue entries include a distinct event with defence and quiz content', () => {
  assert.equal(new Set(lessons.map(l => l.id)).size, 10)
  for (const l of lessons) {
    const [normal, change, final] = comparison(l)
    assert.deepEqual(normal.rows.map((v,i) => v === 'expected' ? i : null).filter(v => v !== null), [l.target])
    if (l.topic.id === 'scope') {
      assert.equal(change.rows.filter(v => v === 'extra').length, 2)
      assert.ok(final.rows.every(v => v === 'absent'))
    } else {
      assert.equal(change.rows[l.target], l.topic.id === 'loss' ? 'missing' : 'changed')
      assert.deepEqual(final.rows, normal.rows)
    }
    assert.equal(new Set(l.story.choices).size, 3)
    assert.ok(l.story.choices[l.story.answer] && l.story.harm && l.story.takeaway)
  }
})

test('all 90 sandbox combinations use the selected target and cannot mutate course data', () => {
  const before = JSON.stringify(lessons)
  let count = 0
  for (const original of lessons) for (const [i, row] of original.scene.rows.entries()) {
    for (const policy of safeguards) {
      const l = withTarget(original, i)
      const [normal, risk, safe] = comparison(l, policy)
      assert.equal(normal.rows[i], 'expected')
      assert.equal(l.value, row[1])
      assert.ok(protection(l, policy).text.length)
      assert.ok(!safe.rows.includes('extra') && !safe.rows.includes('missing') && !safe.rows.includes('changed'))
      if (l.topic.id === 'scope') {
        assert.equal(risk.rows.filter(v => v === 'extra').length, 2)
        assert.equal(safe.rows[i], policy === 'access' ? 'expected' : 'absent')
      } else {
        assert.equal(risk.rows[i], l.topic.id === 'loss' ? 'missing' : 'changed')
        assert.equal(safe.rows[i], 'expected')
      }
      count++
    }
  }
  assert.equal(count, 90)
  assert.equal(JSON.stringify(lessons), before)
})

test('optional SQL quiz records still use the original step and score format', async () => {
  const { lab, saved } = start()
  assert.equal(lab.book.active, 'books-scope')
  for (const lesson of lessons) {
    assert.equal(lab.book.active, lesson.id)
    const a = lab.attempt.value
    assert.equal(a.step, 0)
    lab.answer(lesson.story.answer)
    assert.equal(a.answer, null)
    lab.advance()
    assert.equal(a.step, 1)
    lab.advance()
    assert.equal(a.step, 2)
    lab.advance()
    assert.equal(lab.book.active, lesson.id)
    lab.answer(lesson.story.answer)
    assert.equal(lab.score.value, 100)
    lab.advance()
  }
  await nextTick()
  assert.deepEqual([...saved.keys()], [storageKey])
  const copy = useClassroom()
  assert.equal(copy.completed.value.length, 10)
  assert.equal(copy.nextLesson.value, undefined)
  assert.equal(copy.score.value, 100)
})

test('review, switching cases, reloads, wrong answers and retries preserve progress', async () => {
  const { lab } = start()
  lab.advance()
  lab.select('courses-tamper')
  lab.goToStep(2)
  lab.answer(1)
  assert.equal(lab.score.value, 0)
  lab.retry()
  assert.equal(lab.score.value, null)
  lab.answer(0)
  assert.equal(lab.best('courses-tamper'), 100)
  lab.goToStep(0)
  lab.select(startId)
  await nextTick()
  const copy = useClassroom()
  assert.equal(copy.attempt.value.step, 1)
  copy.select('courses-tamper')
  assert.equal(copy.attempt.value.step, 0)
  copy.goToStep(2)
  assert.equal(copy.score.value, 100)
  copy.reset()
  assert.equal(copy.score.value, null)
  assert.equal(copy.best('courses-tamper'), 100)
  assert.equal(copy.completed.value.length, 1)
})

test('previous versions preserve scores and keep retired tasks separate from new categories', async () => {
  const legacy = JSON.stringify({ level:'advanced', best:{'basic:books-scope':50,'advanced:books-scope':80} })
  assert.equal(start([[previousKeys[2], legacy]]).lab.best('books-scope'),80)
  for (const oldKey of previousKeys.slice(0,2)) {
    const old = JSON.stringify({ active:'authors-quote', best:{'books-normal':75, 'courses-scope':0, 'authors-quote':100},
      drafts:{ 'authors-quote':{direct:'error', answer:2, submitted:false} } })
    const { lab, saved } = start([[oldKey,old]])
    assert.equal(lab.book.active, startId)
    assert.equal(lab.attempt.value.step,0)
    assert.equal(lab.attempt.value.answer,null)
    assert.equal(lab.completed.value.length,1)
    lab.advance()
    await nextTick()
    assert.equal(saved.get(oldKey), old)
    assert.equal(useClassroom().book.history['books-normal'],75)
    assert.equal(useClassroom().book.history['authors-quote'],100)
    assert.equal(useClassroom().best('authors-tamper'),undefined)
  }
})

test('invalid or blocked browser storage leaves lessons usable', async () => {
  assert.deepEqual(restore('{invalid'),restore(null))
  assert.deepEqual(restore('{"version":4,"active":"x","drafts":{"books-scope":{"step":12,"answer":9}}}'),restore(null))
  globalThis.window = { get localStorage() { throw Error('unavailable') } }
  const lab = useClassroom()
  lab.advance()
  await nextTick()
  assert.equal(lab.attempt.value.step,1)
  assert.equal(lab.storageAvailable.value,false)
})
