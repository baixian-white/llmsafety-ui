import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectScope } from 'vue'
import { lessonFromQuery, lessons, scenarios, markers, courses, activities } from '../src/pages/web-lab/sql-cases/catalog.ts'
import { evaluateCase } from '../src/pages/web-lab/sql-cases/simulate.ts'
import { useCampusLesson } from '../src/pages/web-lab/sql-cases/useCampusLesson.ts'

const preset = id => ({ input: scenarios[id].options[0].value, event: scenarios[id].events[0] })
function combinations(id, callback) {
  const { layers } = scenarios[id]
  assert.equal(layers.length, 4)
  for (let mask = 0; mask < 16; mask++) {
    const enabled = layers.filter((_, i) => mask & 1 << i)
    const sample = preset(id)
    const result = evaluateCase(id, sample, enabled)
    assert.equal(result.submitted, evaluateCase(id, sample).submitted)
    assert.equal(evaluateCase(id, { ...sample, event: null }, enabled).summary.tone, 'neutral')
    callback(result, key => enabled.includes(key))
  }
}

test('lesson links are unique and invalid query values use the original order case', () => {
  assert.equal(lessons.length, 4)
  for (const lesson of lessons) assert.equal(lessonFromQuery(lesson.id), lesson)
  for (const unknown of [null, undefined, ['grades'], 'other', 'xss']) assert.equal(lessonFromQuery(unknown).id, 'orders')
})

test('grades: validation, query binding, write permission, and audit act at different stages', () => {
  combinations('grades', (r, on) => {
    const requested = !on('format') && !on('binding')
    const changed = requested && !on('readOnly')
    assert.equal(r.stopped, on('format'))
    assert.equal(r.card.requested, requested)
    assert.equal(r.card.denied, requested && on('readOnly'))
    assert.equal(r.card.changed, changed)
    assert.equal(r.card.score, !requested ? undefined : changed ? 58 : 86)
    assert.equal(r.metrics.审计, Number(requested && on('audit')))
    assert.equal(r.metrics.改分, Number(changed))
    assert.equal(r.rows[0].outcome, changed ? '58' : '86')
    assert.equal(r.effects.audit.effective, false)
    if (on('format')) assert.equal(r.effects.binding.status, '未执行')
  })
  const upper = evaluateCase('grades', { input: 'K102', event: 'raise' })
  assert.equal(upper.card.score, 96)
  assert.deepEqual(courses.map(c => c.score), [86, 92, 78, 88])
  assert.equal(evaluateCase('grades', {input: 'K102', event: null}).card.score, 92)
})

test('enrollment: filtered views remove canceled records, read-only access does not change counts', () => {
  combinations('enrollment', (r, on) => {
    assert.equal(r.card.extra, on('view') || on('binding') ? 0 : 2)
    assert.equal(r.rows.filter(row => row.state === 'leak').length, r.card.extra)
    assert.equal(r.metrics.剩余, on('binding') ? '—' : on('view') ? 2 : 0)
    assert.equal(r.effects.readOnly.effective, false)
    assert.equal(r.altered, !on('binding'))
    assert.equal(r.effects.view.effective, !on('binding') && on('view'))
  })
  for (const a of activities) {
    const sample = { input: a.title, event: 'canceled' }
    assert.equal(evaluateCase('enrollment', sample).card.extra, 4 - a.confirmed)
    assert.equal(evaluateCase('enrollment', sample, ['view']).card.count, a.confirmed)
  }
})

test('library: an internal log, a generic public response and prevention are independent', () => {
  combinations('library', (r, on) => {
    const error = !on('binding')
    const leaked = error && !on('redact')
    assert.equal(r.card.error, error)
    assert.equal(r.card.logged, error && on('log'))
    assert.equal(r.metrics.泄露, leaked ? 3 : 0)
    assert.equal(Boolean(r.card.message), leaked)
    assert.equal(r.card.visibleDetails.length, r.metrics.泄露)
    if (leaked) {
      assert.match(r.card.message, /书名缺少结束标记/)
      assert.deepEqual(r.card.visibleDetails, r.rows.map(row => row.cells))
    } else {
      assert.deepEqual(r.card.visibleDetails, [])
    }
    assert.equal(r.rows.filter(row => row.state === 'leak').length, leaked ? 3 : 0)
    assert.equal(r.effects.log.effective, false)
  })
  const borrowed = evaluateCase('library', { input: '边城', event: null })
  assert.equal(borrowed.card.book.stock, 0)
  assert.equal(borrowed.card.error, false)
})

test('library separates the reader response from diagnostic logging and valid empty searches', () => {
  const sample = preset('library')
  const run = (...layers) => evaluateCase('library', sample, layers)
  const unprotected = run()
  const logged = run('log')
  const redacted = run('redact', 'log')
  const bound = run('binding', 'redact', 'log')
  assert.deepEqual(logged.card.visibleDetails, unprotected.card.visibleDetails)
  assert.equal(logged.card.logged, true)
  assert.equal(redacted.card.error, true)
  assert.equal(redacted.card.message, '')
  assert.deepEqual(redacted.card.visibleDetails, [])
  assert.equal(redacted.rows.filter(row => row.outcome === '隐藏').length, 3)
  assert.equal(bound.card.error, false)
  assert.equal(bound.card.logged, false)
  assert.equal(bound.card.book, undefined)
  assert.equal(bound.card.visibleDetails.length, 0)
})

test('only the preset event selector can affect the simulation, never a typed label or a foreign event', () => {
  for (const [id, config] of Object.entries(scenarios)) {
    const sample = preset(id)
    const copy = { input: evaluateCase(id, sample).submitted, event: null }
    const typed = evaluateCase(id, copy)
    assert.equal(typed.altered, false)
    assert.equal(typed.summary.tone, 'neutral')
    for (const event of Object.keys(markers).filter(token => !config.events.includes(token))) {
      assert.equal(evaluateCase(id, { ...sample, event }).altered, false)
    }
  }
  for (const id of ['enrollment', 'library']) {
    assert.equal(evaluateCase(id, { input: '图'.repeat(16), event: null }, ['length']).stopped, false)
    const stopped = evaluateCase(id, { input: '图'.repeat(17), event: null }, ['length','binding'])
    assert.ok(stopped.stopped)
    assert.equal(stopped.size,17)
    assert.equal(stopped.effects.binding.status, '未执行')
  }
})

test('preset selection, repeated normal checks, practice and reset have isolated state', t => {
  const scope = effectScope()
  t.after(() => scope.stop())
  for (const [id, config] of Object.entries(scenarios)) {
    const lab = scope.run(() => useCampusLesson(id))
    const input = config.options[1].value
    lab.edit({ input })
    lab.selectPhase('incident')
    lab.seek(3)
    const before = lab.result.value.submitted
    assert.equal(lab.summary.value.tone, 'risk')
    lab.selectPhase('defense')
    lab.strategies.value.find(option => option.key === 'binding').toggle()
    assert.equal(lab.result.value, undefined)
    lab.submit()
    assert.equal(lab.summary.value.tone, 'safe')
    assert.equal(lab.control.value.submitted, before)
    lab.checkNormal()
    lab.submit()
    assert.equal(lab.result.value.submitted, input)
    assert.equal(lab.summary.value.tone, 'neutral')
    lab.checkNormal()
    lab.submit()
    assert.equal(lab.result.value.submitted, before)
    lab.selectPhase('practice')
    assert.deepEqual(lab.enabled.value, [])
    lab.edit({input: ' '})
    lab.play()
    assert.equal(lab.playing.value, false)
    assert.equal(lab.done.value, false)
    lab.selectPhase('defense')
    assert.deepEqual(lab.enabled.value, ['binding'])
    assert.equal(lab.pending.value, true)
    lab.submit()
    assert.equal(lab.result.value.submitted, before)
    lab.reset()
    assert.equal(lab.result.value.submitted, config.options[0].value)
    lab.selectPhase('defense')
    assert.deepEqual(lab.enabled.value, [])
  }
})

test('changing the lesson disposes of in-flight playback', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const scope = effectScope()
  const lab = scope.run(() => useCampusLesson('library'))
  lab.selectPhase('incident')
  t.mock.timers.tick(2600)
  assert.equal(lab.step.value, 2)
  scope.stop()
  t.mock.timers.tick(8000)
  assert.equal(lab.step.value, 2)
  assert.equal(lab.playing.value, false)
})

test('grade trace separates the original read, proposed score and final decision for each course', () => {
  for (const course of courses) {
    for (const [event, score] of [['lower', 58], ['raise', 96]]) {
      const sample = { input: course.id, event }
      const written = evaluateCase('grades', sample)
      const denied = evaluateCase('grades', sample, ['readOnly', 'audit'])
      const bound = evaluateCase('grades', sample, ['binding', 'readOnly'])
      for (const result of [written, denied]) {
        const selected = result.rows.find(row => row.state)
        assert.deepEqual(selected.cells, [course.id, course.title, String(course.score), String(score)])
        assert.equal(result.card.proposed, score)
        assert.match(result.explanation, new RegExp(String(score)))
        assert.equal(result.rows.filter(row => row.state).length, 1)
        assert.equal(result.rows.every(row => row.state || row.cells[2] === row.outcome), true)
      }
      assert.equal(written.card.permission, 'allowed')
      assert.equal(written.card.score, score)
      assert.equal(denied.card.permission, 'denied')
      assert.equal(denied.card.score, course.score)
      assert.equal(bound.card.permission, 'unused')
      assert.equal(bound.card.proposed, score)
      assert.equal(bound.card.requested, false)
      assert.equal(bound.rows.every(row => row.cells[3] === '—'), true)
      assert.equal(bound.submitted, written.submitted)
    }
  }
  assert.equal(evaluateCase('grades', { input: 'K999', event: 'lower' }).card.permission, 'unused')
  assert.equal(evaluateCase('grades', { input: 'K101', event: null }).card.proposed, undefined)
})

test('the library stops before lookup and can hide diagnostics without changing the parse result', () => {
  for (const option of scenarios.library.options) {
    const sample = { input: option.value, event: 'error' }
    const failed = evaluateCase('library', sample)
    const hidden = evaluateCase('library', sample, ['redact', 'log'])
    assert.match(failed.explanation, /结束标记/)
    assert.equal(failed.card.book, undefined)
    assert.equal(failed.card.error, true)
    assert.deepEqual(failed.rows.map(row => row.cells), hidden.rows.map(row => row.cells))
    assert.equal(hidden.card.error, true)
    assert.equal(hidden.card.message, '')
    assert.equal(hidden.card.logged, true)
    const bound = evaluateCase('library', sample, ['binding', 'redact', 'log'])
    assert.equal(bound.submitted, failed.submitted)
    assert.equal(bound.card.error, false)
    assert.equal(bound.card.book, undefined)
    assert.equal(evaluateCase('library', { ...sample, event: null }, ['binding']).card.book.title, sample.input)
  }
})
