import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectScope } from 'vue'
import { useSession } from '../src/pages/web-lab/sql-cases/useSession.ts'
import { useOrderLesson } from '../src/pages/web-lab/order-lesson/useOrderLesson.ts'
import { cases } from '../src/pages/web-lab/xss-cases/catalog.ts'
import { useXssLesson } from '../src/pages/web-lab/xss-cases/useXssLesson.ts'
import { useCampusLesson } from '../src/pages/web-lab/sql-cases/useCampusLesson.ts'

function open(t, init) {
  const scope = effectScope()
  t.after(() => scope.stop())
  return scope.run(init)
}

function waiting(lab) {
  assert.equal(lab.pending.value, true)
  assert.equal(lab.done.value, false)
  assert.equal(lab.playing.value, false)
  assert.equal(lab.control.value, undefined)
  assert.equal(lab.result.value, undefined)
  assert.deepEqual(lab.metrics.value, [])
  assert.equal(lab.summary.value.query, undefined)
  assert.equal(lab.summary.value.tone, 'neutral')
  assert.ok(lab.strategies.value.every(s => !s.effective && s.status === s.hint))
}

test('each defense retains its purpose across submissions, then clears the run-specific status on edit', t => {
  const labs = [
    open(t, useOrderLesson),
    ...['grades','enrollment','library'].map(id => open(t, () => useCampusLesson(id))),
    ...cases.map(scene => open(t, () => useXssLesson(scene))),
  ]
  for (const lab of labs) {
    lab.selectPhase('defense')
    for (const initial of lab.strategies.value) {
      const strategy = () => lab.strategies.value.find(s => s.key === initial.key)
      assert.ok(initial.hint.length > 5)
      lab.toggle(initial.key)
      waiting(lab)
      lab.submit()
      assert.equal(strategy().hint,initial.hint)
      assert.notEqual(strategy().status,initial.hint)
      lab.toggle(initial.key)
      waiting(lab)
    }
  }
})

test('switches and playback never run a comparison before form submission', t => {
  const requests = []
  const session = open(t, () => useSession(() => false, layers => {
    requests.push(layers)
    return { control:{ stopped:false }, result:{ stopped:false } }
  }))
  session.selectPhase('defense')
  session.toggle('owner')
  session.toggle('binding')
  session.toggle('owner')
  session.play(true)
  session.seek(3)
  assert.equal(session.done.value, false)
  assert.deepEqual(requests, [])
  session.submit()
  assert.deepEqual(requests, [['binding']])
  session.toggle('binding')
  session.toggle('binding')
  assert.equal(session.result.value, undefined)
  assert.deepEqual(requests, [['binding']])
  session.submit()
  assert.deepEqual(requests, [['binding'],['binding']])
})

for (const id of ['orders','enrollment','grades','library']) {
  test(id + ' invalidates a submitted run and its replay on every strategy or sample change', t => {
    t.mock.timers.enable({ apis:['setTimeout'] })
    const lab = open(t, () => id === 'orders' ? useOrderLesson() : useCampusLesson(id))
    lab.selectPhase('defense')
    waiting(lab)
    lab.toggle('binding')
    waiting(lab)
    lab.submit()
    assert.equal(lab.done.value, true)
    assert.equal(lab.summary.value.tone, 'safe')
    lab.play(true)
    t.mock.timers.tick(2600)
    assert.equal(lab.step.value, 2)
    lab.toggle('binding')
    waiting(lab)
    lab.seek(3)
    lab.play()
    t.mock.timers.tick(8000)
    waiting(lab)
    lab.submit()
    assert.equal(lab.summary.value.tone, 'risk')
    lab.checkNormal()
    waiting(lab)
    lab.submit()
    assert.equal(lab.summary.value.tone, 'neutral')
    lab.checkNormal()
    waiting(lab)
    lab.selectPhase('practice')
    waiting(lab)
    lab.toggle('binding')
    waiting(lab)
    lab.submit()
    assert.equal(lab.done.value, true)
    lab.edit(id === 'orders' ? {id:'A102'} : {input:'待查'})
    waiting(lab)
    lab.edit(id === 'orders' ? {id:''} : {input:''})
    assert.equal(lab.submit(), undefined)
    waiting(lab)
    lab.reset()
    if (id === 'orders') assert.equal(lab.history.value.length, 1)
  })
}

test('a rejected submission still requires an explicit query and cannot be replayed after a switch', t => {
  const lab = open(t, () => useCampusLesson('grades'))
  lab.selectPhase('defense')
  lab.toggle('format')
  waiting(lab)
  assert.equal(lab.submit().result.stopped, true)
  lab.play()
  assert.equal(lab.playing.value, false)
  assert.equal(lab.done.value, true)
  lab.toggle('format')
  waiting(lab)
  assert.equal(lab.submit().result.stopped, false)
})
