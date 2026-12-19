import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectScope } from 'vue'
import { useOrderLesson } from '../src/pages/web-lab/order-lesson/useOrderLesson.ts'
import { compareTrials, validateRows, recordTrial } from '../src/pages/web-lab/order-lesson/practice.ts'
import { orders, example } from '../src/pages/web-lab/order-lesson/lesson.ts'
import { historyLimit } from '../src/pages/web-lab/workbench.ts'

function setup(t) {
  const scope = effectScope()
  t.after(() => scope.stop())
  const lab = scope.run(useOrderLesson)
  lab.selectPhase('practice')
  return lab
}
const clone = () => orders.map(r => ({...r}))

test('only explicit practice submissions create a record and edits hide stale output', t => {
  const lab = setup(t)
  assert.equal(lab.pending.value, true)
  lab.play()
  assert.equal(lab.playing.value, false)
  lab.edit({product:'手机'})
  assert.equal(lab.done.value, false)
  assert.equal(lab.active.value, undefined)
  assert.equal(lab.history.value.length, 0)
  assert.equal(lab.submit().result.leaks.length, 1)
  assert.equal(lab.done.value, true)
  lab.play()
  lab.seek(3)
  assert.equal(lab.history.value.length, 1)
  lab.toggle('owner')
  assert.equal(lab.pending.value, true)
  assert.match(lab.display.value.title, /等待提交/)
  assert.equal(lab.strategies.value.some(item => item.effective), false)
  const trial = lab.submit()
  assert.equal(trial.result.denied.length, 1)
  assert.equal(lab.history.value.length, 2)
  assert.equal(lab.display.value.tone, 'safe')
  lab.edit({id:' '})
  assert.equal(lab.submit(), undefined)
  assert.equal(lab.history.value.length, 2)
  lab.selectPhase('normal')
  assert.equal(lab.submit(), undefined)
})

test('orders with duplicate products count separately; authorization filters both outsiders', t => {
  const lab = setup(t)
  const rows = clone()
  rows[3].product = '手机'
  lab.changeDatabase(rows)
  lab.edit({product:'手机'})
  assert.deepEqual(lab.products.value, ['耳机','键盘','手机'])
  const first = lab.submit()
  lab.toggle('owner')
  const second = lab.submit()
  const diff = compareTrials(first,second)
  assert.deepEqual(diff.counts.map(c=>[c.before,c.after]), [[3,3],[3,1],[2,0]])
  assert.match(diff.reason,/开启访问授权/)
  assert.equal(compareTrials(second,first).counts[2].diff,2)
  assert.deepEqual(first.result.leaks.map(r=>r.id), ['B201','C301'])
  assert.deepEqual(second.result.shown.map(r=>r.id), ['A101'])
  lab.selectPhase('incident')
  lab.seek(3)
  assert.equal(lab.result.value.leaks.length, 1)
  assert.equal(orders[3].product, '电脑')
  lab.selectPhase('practice')
  assert.equal(lab.active.value, second)
})

test('order editor rejects duplicates, invalid values and malformed currency and trims data', () => {
  const row = {id:' D123 ', owner:1, product:' 新商品 ', amount:'29.85'}
  assert.deepEqual(validateRows([row]).database, [{id:'D123', owner:1, product:'新商品', amount:29.85}])
  assert.match(validateRows([row,{...row, id:'D123'}]).error, /重复/)
  for (const change of [{id:''},{id:' '},{owner:5},{product:' '},{amount:'1.999'},{amount:'-2'},{amount:''},{amount:'1e2'},{amount:'NaN'}]) {
    assert.ok(validateRows([{...row,...change}]).error)
  }
  assert.deepEqual(validateRows([]).database, [])
})

test('removing all orders clears stale options and an account without records stays usable', t => {
  const lab = setup(t)
  lab.edit({ product:'手机' })
  lab.submit()
  lab.changeDatabase([])
  assert.equal(lab.pending.value, true)
  assert.equal(lab.sample.value.product, null)
  assert.equal(lab.submit().result.matches.length, 0)
  lab.edit({actor:2})
  assert.equal(lab.empty.value,true)
  lab.changeDatabase([{id:'D102',owner:2,product:'书包',amount:29.9}])
  lab.edit({id:'D102'})
  assert.equal(lab.submit().result.shown[0].amount,29.9)
  assert.deepEqual(lab.products.value,['书包'])
})

test('a changed database or identity is called out, and restore does not submit or mutate history', t => {
  const lab = setup(t)
  const first = lab.submit()
  const rows = clone()
  rows.splice(2,1)
  rows[0].amount = 5.2
  rows.push({id:'D001',owner:2,product:'雨伞',amount:25})
  lab.changeDatabase(rows)
  lab.edit({actor:2})
  lab.toggle('owner')
  const second = lab.submit()
  rows[0].amount = 200
  assert.equal(second.database[0].amount, 5.2)
  const diff = compareTrials(first,second)
  assert.deepEqual(diff.changes.map(c=>c.id), ['A101','B201','D001'])
  assert.match(diff.reason,/登录人.*订单表.*不能只凭结果/)
  lab.restore(first)
  assert.deepEqual(lab.database.value,orders)
  assert.deepEqual(lab.enabled.value,[])
  assert.deepEqual(lab.sample.value,first.input)
  assert.equal(lab.history.value.length,2)
  assert.equal(lab.done.value,false)
  assert.deepEqual(lab.submit().result,first.result)
  lab.restore(second)
  assert.deepEqual(lab.enabled.value,['owner'])
  assert.equal(lab.submit().input.actor,2)
  assert.equal(second.database[0].amount,5.2)
})

test('history retains the latest runs and reset preserves the snapshots', t => {
  const lab = setup(t)
  lab.edit({id:'编号'.repeat(10)})
  lab.toggle('length')
  for(let i=0;i<historyLimit+2;i++) assert.equal(lab.submit().result.stopped,true)
  lab.reset()
  assert.equal(lab.history.value.length,historyLimit)
  assert.equal(lab.history.value.at(-1).number,3)
  assert.equal(lab.active.value,undefined)
  assert.equal(lab.free.value,true)
  assert.equal(lab.submit().number,historyLimit+3)
})

test('typed text never acts as the classroom marker, including after order edits', () => {
  const rows = clone()
  rows[3].product = '随身杯'
  const sample = { ...example(), product:'随身杯' }
  const trial = recordTrial(1, sample, [], rows)
  assert.equal(trial.result.leaks.length, 1)
  const typed = recordTrial(2, { ...sample,id:trial.result.query.submitted, product:null }, [], rows)
  assert.equal(typed.result.expanded,false)
  assert.equal(typed.result.shown.length,0)
  assert.equal(recordTrial(3, sample, ['binding'], rows).result.shown.length,0)
})
