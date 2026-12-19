import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectScope } from 'vue'
import { evaluate, example, explain, layerStatus, orders } from '../src/pages/web-lab/order-lesson/lesson.ts'
import { useOrderLesson } from '../src/pages/web-lab/order-lesson/useOrderLesson.ts'

const ids = rows => rows.map(row => row.id)
const counts = result => [result.matches.length, result.shown.length, result.leaks.length]

test('normal order, classroom marker and typed copy have distinct meanings', () => {
  const base = { ...example(), product: null }
  const incident = evaluate(example())
  assert.deepEqual(ids(evaluate(base).shown), ['A101'])
  assert.deepEqual(ids(incident.shown), ['A101', 'B201'])
  assert.equal(incident.leaks[0].reason, '商品相同')
  assert.equal(incident.leaks[0].name, '周宁')
  const typed = evaluate({ ...base, id: incident.query.submitted })
  assert.equal(typed.query.submitted, incident.query.submitted)
  assert.equal(typed.expanded, false)
  assert.deepEqual(counts(typed), [0, 0, 0])
  assert.equal(evaluate({ ...base, product: '任意文字' }).expanded, false)
})

test('all sixteen defense combinations act at the right point on the same fixture', () => {
  const keys = ['length', 'binding', 'readOnly', 'owner']
  for (let mask = 0; mask < 16; mask++) {
    const active = keys.filter((_, i) => mask & 1 << i)
    const result = evaluate(example(), active)
    assert.equal(result.query.submitted, 'A101 · 手机')
    assert.equal(result.expanded, !active.includes('binding'))
    assert.deepEqual(counts(result), active.includes('binding') ? [0, 0, 0] :
      active.includes('owner') ? [2, 1, 0] : [2, 2, 1])
    assert.deepEqual(ids(evaluate({ ...example(), product: null }, active).shown), ['A101'])
    assert.ok(result.shown.every(row => row.matched))
    assert.ok(!result.denied.some(row => row.visible))
  }
})

test('limiting length only rejects a request over the limit and skips later checks', () => {
  const request = { ...example(), product: null, id: '单'.repeat(16) }
  assert.equal(evaluate(request, ['length']).stopped, false)
  const stopped = evaluate({ ...request, id: request.id + '号' }, ['length','binding','owner'])
  assert.ok(stopped.stopped)
  assert.deepEqual(counts(stopped), [0, 0, 0])
  assert.equal(layerStatus(stopped, 'binding'), '未执行')
  assert.match(explain(evaluate(example(), ['readOnly']), 'readOnly').note, /只读/)
  assert.match(explain(evaluate(example(), ['length']), 'length').note, /长度/)
})

test('an intact query still requires authorization, and an extra own order is not a leak', () => {
  for (const row of orders) {
    const request = { actor: 0, id: row.id, product: null }
    const foreign = row.owner !== 0
    assert.deepEqual(counts(evaluate(request, ['binding'])), [1, 1, Number(foreign)])
    assert.deepEqual(counts(evaluate(request, ['owner'])), [1, Number(!foreign), 0])
  }
  const own = evaluate({ ...example(), product: '键盘' }, ['owner'])
  assert.deepEqual(counts(own), [2, 2, 0])
  assert.equal(explain(own).tone, 'warn')
})

function setup(t) {
  const scope = effectScope()
  t.after(() => scope.stop())
  return scope.run(useOrderLesson)
}

test('changing defenses and checking a normal order keep the selected preset intact', t => {
  const lab = setup(t)
  lab.edit({ id: 'A102' })
  lab.selectPhase('incident')
  const incident = lab.result.value.query.submitted
  lab.selectPhase('defense')
  assert.equal(lab.playing.value, false)
  lab.toggle('owner')
  lab.submit()
  assert.deepEqual(ids(lab.result.value.shown), ['A102'])
  lab.toggle('binding')
  lab.submit()
  assert.equal(lab.result.value.query.submitted, incident)
  assert.deepEqual(counts(lab.control.value), [2, 2, 1])
  lab.checkNormal()
  lab.submit()
  assert.deepEqual(ids(lab.result.value.shown), ['A102'])
  assert.deepEqual(lab.enabled.value, ['owner','binding'])
  lab.checkNormal()
  lab.submit()
  assert.equal(lab.result.value.query.submitted, incident)
  assert.deepEqual(counts(lab.result.value), [0, 0, 0])
})

test('free practice and lesson switches are independent and reset together', t => {
  const lab = setup(t)
  lab.selectPhase('practice')
  lab.edit({ actor: 2 })
  assert.equal(lab.sample.value.id, 'C301')
  lab.edit({ id: 'A101', product: '手机' })
  lab.submit()
  assert.equal(lab.result.value.leaks.length, 2)
  lab.toggle('owner')
  lab.submit()
  assert.equal(lab.result.value.denied.length, 2)
  lab.selectPhase('defense')
  assert.deepEqual(lab.enabled.value, [])
  assert.equal(lab.sample.value.actor, 0)
  lab.selectPhase('practice')
  assert.equal(lab.sample.value.actor, 2)
  assert.deepEqual(lab.enabled.value, ['owner'])
  lab.edit({id:' '})
  lab.play()
  assert.equal(lab.playing.value, false)
  assert.equal(lab.done.value, false)
  lab.reset()
  lab.selectPhase('practice')
  assert.deepEqual(lab.sample.value, { actor: 0, id: 'A101', product: null })
  assert.deepEqual(lab.enabled.value, [])
})

test('playback can pause, seek, resume, finish and cancel without stale timers', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const lab = setup(t)
  lab.selectPhase('incident')
  assert.equal(lab.step.value, 1)
  t.mock.timers.tick(2600)
  assert.equal(lab.step.value, 2)
  lab.pause()
  t.mock.timers.tick(5000)
  assert.equal(lab.step.value, 2)
  lab.play()
  t.mock.timers.tick(2700)
  assert.ok(lab.done.value)
  assert.equal(lab.playing.value, false)
  lab.play()
  lab.seek(-2)
  assert.equal(lab.step.value, 1)
  lab.seek(8)
  assert.equal(lab.step.value, 3)
  lab.play()
  lab.reset()
  t.mock.timers.tick(6000)
  assert.equal(lab.phase.value, 'normal')
  assert.equal(lab.step.value, 3)
  assert.equal(lab.playing.value, false)
})
