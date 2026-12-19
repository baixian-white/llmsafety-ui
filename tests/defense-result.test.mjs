import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectScope } from 'vue'
import { useOrderLesson } from '../src/pages/web-lab/order-lesson/useOrderLesson.ts'
import { useCampusLesson } from '../src/pages/web-lab/sql-cases/useCampusLesson.ts'

const layers = { orders: 'owner', grades: 'readOnly', enrollment: 'view', library: 'redact' }
function open(t, id) {
  const scope = effectScope()
  t.after(() => scope.stop())
  const lab = scope.run(() => id === 'orders' ? useOrderLesson() : useCampusLesson(id))
  lab.selectPhase('defense')
  return lab
}

for (const [id, limit] of Object.entries(layers)) {
  test(id + ' reports the actual harm separately from the state of SQL for all switch combinations', t => {
    const lab = open(t, id)
    const keys = lab.strategies.value.map(s => s.key)
    for (let mask = 0; mask < 16; mask++) {
      const list = keys.filter((_, i) => mask & (1 << i))
      for (const sequence of [list, [...list].reverse()]) {
        lab.reset()
        lab.selectPhase('defense')
        for (const key of sequence) lab.toggle(key)
        assert.equal(lab.pending.value, true)
        assert.equal(lab.result.value, undefined)
        assert.deepEqual(lab.metrics.value, [])
        lab.submit()
        const { tone, title, query } = lab.summary.value
        const impact = lab.metrics.value.at(-1).at(-1)
        assert.equal(tone, impact ? 'risk' : 'safe')
        if (!mask) {
          assert.equal(query, undefined)
          assert.equal(impact > 0, true)
        } else if (sequence.includes('format')) {
          assert.equal(query.tone, 'neutral')
          assert.match(query.title, /未执行/)
        } else if (sequence.includes('binding')) {
          assert.equal(query.tone, 'safe')
          assert.match(title, /已阻止注入/)
        } else if (sequence.includes(limit)) {
          assert.equal(query.tone, 'warn')
          assert.match(title, /本次防御成功/)
          assert.match(query.note, /参数化/)
        } else {
          assert.equal(query.tone, 'risk')
          assert.match(title, /未能阻止/)
        }
        lab.checkNormal()
        assert.equal(lab.pending.value, true)
        lab.submit()
        assert.equal(lab.summary.value.query, undefined)
        assert.equal(lab.summary.value.tone, 'neutral')
        lab.checkNormal()
        assert.equal(lab.pending.value, true)
        lab.submit()
        assert.equal(lab.summary.value.title, title)
      }
    }
  })
}

test('enrollment uses the selected activity and distinguishes filtering, binding and replay', t => {
  const lab = open(t, 'enrollment')
  lab.toggle('view')
  lab.submit()
  assert.match(lab.summary.value.title, /阻止误计/)
  assert.match(lab.summary.value.note, /2 条.*2 个名额/)
  assert.deepEqual(lab.metrics.value.at(-1), ['误计', 2, 0])
  lab.edit({ input: '版画小课' })
  assert.equal(lab.pending.value, true)
  lab.submit()
  assert.match(lab.summary.value.note, /3 条.*3 个名额/)
  lab.seek(2)
  assert.equal(lab.summary.value.query, undefined)
  lab.seek(3)
  assert.equal(lab.summary.value.query.tone, 'warn')
  lab.toggle('binding')
  lab.submit()
  assert.match(lab.summary.value.note, /不显示名额/)
  assert.equal(lab.summary.value.query.tone, 'safe')
  assert.deepEqual(lab.metrics.value[1], ['剩余', 0, '—'])
  assert.deepEqual(lab.strategies.value.filter(s => s.on && s.effective).map(s => s.key), ['binding'])
})

test('ordinary inputs and unconfirmed risks do not earn a success verdict', t => {
  const orders = open(t, 'orders')
  orders.selectPhase('practice')
  orders.edit({ product: '键盘' })
  orders.toggle('owner')
  orders.submit()
  assert.equal(orders.summary.value.tone, 'neutral')
  assert.equal(orders.summary.value.query.tone, 'warn')
  orders.edit({ id: 'B201', product: null })
  orders.toggle('owner')
  orders.toggle('binding')
  orders.submit()
  assert.equal(orders.summary.value.tone, 'risk')
  assert.match(orders.summary.value.query.note, /访问授权/)
  orders.toggle('owner')
  orders.submit()
  assert.match(orders.summary.value.title, /阻止越权/)
  for (const id of ['grades', 'enrollment', 'library']) {
    const lab = open(t, id)
    lab.selectPhase('practice')
    lab.toggle(layers[id])
    lab.edit({input: '不存在'})
    lab.submit()
    assert.equal(lab.summary.value.query, undefined)
    assert.equal(lab.summary.value.tone, 'neutral')
    lab.edit({input: ''})
    assert.equal(lab.done.value, false)
    assert.match(lab.summary.value.title, /等待输入/)
  }
})
