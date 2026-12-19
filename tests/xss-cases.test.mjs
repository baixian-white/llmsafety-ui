import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectScope } from 'vue'
import { cases, entriesFor, layersFor, newSample, resolveCase, validateEntries } from '../src/pages/web-lab/xss-cases/catalog.ts'
import { explain, simulate, encodeText } from '../src/pages/web-lab/xss-cases/simulation.ts'
import { compare, useXssLesson } from '../src/pages/web-lab/xss-cases/useXssLesson.ts'

function open(t, scene) {
  const scope = effectScope()
  t.after(() => scope.stop())
  return scope.run(() => useXssLesson(scene))
}
function waiting(lab) {
  assert.equal(lab.pending.value, true)
  assert.equal(lab.done.value, false)
  assert.equal(lab.playing.value, false)
  assert.equal(lab.result.value, undefined)
  assert.equal(lab.control.value, undefined)
  assert.equal(lab.summary.value.tone, 'neutral')
  assert.deepEqual(lab.metrics.value, [])
  assert.equal(lab.strategies.value.some(s => s.effective), false)
}

for (const scene of cases) {
  test(scene.id+' — independent controls on the same input, including all 16 combinations', () => {
    const entries = entriesFor(scene)
    const keys = layersFor(scene).map(layer => layer.key)
    for (const event of ['change','notice','privacy']) {
      const request = { entries, sample: { ...newSample(entries), event }, saved:false }
      const original = JSON.stringify(request)
      for (let bits=0;bits<16;bits++) {
        const layers = keys.filter((_,i) => bits & 1<<i)
        const r = simulate(scene, request, layers)
        const ran = !layers.includes('text') && !layers.includes('csp')
        assert.equal(r.stopped, false)
        assert.equal(r.ran, ran)
        assert.equal(r.change, ran && event==='change')
        assert.equal(r.notice, ran && event==='notice')
        assert.equal(r.actual,r.change ? entries[0].alternate : entries[0].original)
        assert.equal(r.leaked, event==='privacy' && ran ? layers.includes('httpOnly') ? 1 : 2 : 0)
        assert.equal(r.checks[2].effective, !layers.includes('text') && layers.includes('csp'))
        assert.equal(r.checks[3].effective, r.read && layers.includes('httpOnly'))
        const summary = explain(r)
        assert.equal(summary.tone, !ran ? 'safe' : r.leaked===1 ? 'warn' : 'risk')
        if (r.policy) assert.equal(summary.query.tone,'warn')
        if (r.text) {
          assert.equal(summary.query.tone,'safe')
          assert.equal(r.raw, r.rendered)
          assert.equal(r.encodedValue+r.encodedMarker, encodeText(r.raw))
        }
        assert.equal(JSON.stringify(request),original)
      }
    }
  })

  test(scene.id+' — pending until explicit submission, including reset, sample and playback changes', t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const lab = open(t,scene)
    assert.equal(lab.result.value.event,'plain')
    lab.selectPhase('incident')
    assert.equal(lab.step.value,1)
    lab.seek(3)
    assert.ok(lab.result.value.affected)
    const before = lab.result.value.raw
    lab.selectPhase('defense')
    lab.toggle('text')
    waiting(lab)
    lab.play()
    waiting(lab)
    lab.submit()
    assert.equal(lab.result.value.raw,before)
    assert.equal(lab.control.value.raw,before)
    assert.equal(lab.result.value.affected,0)
    lab.play()
    t.mock.timers.tick(2600)
    assert.equal(lab.step.value,2)
    lab.toggle('text')
    t.mock.timers.tick(6000)
    waiting(lab)
    lab.checkNormal()
    waiting(lab)
    lab.submit()
    assert.equal(lab.result.value.event,'plain')
    lab.edit({index:1})
    waiting(lab)
    lab.checkNormal()
    waiting(lab)
    lab.submit()
    assert.equal(lab.result.value.value,lab.rows.value[1].value)
    lab.reset()
    assert.equal(lab.phase.value,'normal')
    lab.selectPhase('defense')
    assert.deepEqual(lab.enabled.value,[])
  })

  test(scene.id+' — free practice history is immutable and isolated; restoring requires resubmission', t => {
    const lab = open(t,scene)
    lab.selectPhase('practice')
    waiting(lab)
    lab.edit({event:'change'})
    lab.submit()
    const first = lab.history.value[0]
    lab.toggle('text')
    waiting(lab)
    lab.submit()
    const second = lab.history.value[0]
    assert.deepEqual(compare(first,second).counts[1],['页面改动',1,0])
    assert.match(compare(first,second).reason,/开启/)
    const list = entriesFor(scene)
    list[0].alternate = '另一个值'
    lab.updateEntries(list)
    waiting(lab)
    lab.submit()
    const third = lab.history.value[0]
    assert.match(compare(first,third).reason,/模拟数据/)
    assert.equal(first.result.actual,scene.changed)
    lab.restore(first)
    waiting(lab)
    assert.equal(lab.history.value.length,3)
    assert.deepEqual(lab.enabled.value,[])
    lab.submit()
    assert.deepEqual(lab.result.value,first.result)
    lab.selectPhase('normal')
    assert.equal(lab.result.value.actual,scene.original)
    lab.selectPhase('practice')
    lab.reset()
    assert.equal(lab.history.value.length,4)
    assert.equal(lab.free.value,true)
    waiting(lab)
  })
}

test('a saved message is handled on read, viewer identity changes independently of the author',t=>{
  const lab = open(t,resolveCase('board'))
  lab.selectPhase('practice')
  lab.edit({value:'长'.repeat(26),event:'privacy',author:0,viewer:1})
  lab.submit()
  const post=lab.stored.value
  assert.equal(lab.result.value.code,'G-0302')
  lab.readPost(true)
  lab.edit({viewer:2})
  lab.toggle('length')
  waiting(lab)
  lab.submit()
  assert.equal(lab.result.value.stopped,false)
  assert.equal(lab.result.value.code,'G-0905')
  assert.equal(lab.result.value.author,'林晓')
  assert.equal(lab.stored.value,post)
  assert.equal(lab.result.value.checks[0].effective,false)
  lab.toggle('text')
  lab.submit()
  assert.equal(lab.result.value.leaked,0)
  lab.readPost(false)
  lab.edit({value:'另'.repeat(30)})
  lab.toggle('csp')
  lab.toggle('httpOnly')
  lab.submit()
  assert.equal(lab.result.value.stopped,true)
  assert.equal(lab.stored.value,post)
  assert.deepEqual(lab.result.value.checks.slice(1).map(c=>c.status),Array(3).fill('未执行'))
})

test('typed labels cannot select events and a formatting control never counts as script execution', t=>{
  assert.equal(resolveCase('other').id,'search')
  for(const scene of cases) {
    const lab=open(t,scene)
    lab.selectPhase('practice')
    lab.edit({value:'A & B <虚假通知>'})
    lab.toggle('text')
    lab.submit()
    assert.equal(lab.result.value.encodedValue,'A &amp; B &lt;虚假通知&gt;')
    assert.equal(lab.result.value.incident,false)
    lab.toggle('text')
    lab.edit({event:'format'})
    lab.submit()
    assert.equal(lab.result.value.ran,false)
    assert.equal(lab.summary.value.tone,'neutral')
    lab.edit({value:' '})
    assert.equal(lab.submit(),undefined)
    waiting(lab)
    const list = entriesFor(scene)
    assert.equal(validateEntries(list),'')
    assert.ok(validateEntries([]))
    assert.ok(validateEntries([...list,list[0]]))
  }
})
