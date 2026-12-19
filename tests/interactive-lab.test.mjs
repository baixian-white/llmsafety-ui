// Node 24: node --test tests/interactive-lab.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computed, effectScope, nextTick, ref } from 'vue'
import { frameDelay, trialStorage, useExperiment } from '../src/pages/web-lab/experiment.ts'
import { sqlStory, xssStory, textExample, pageRecord, sqlCheck, xssCheck } from '../src/pages/web-lab/story.ts'
import { lessons as sql } from '../src/pages/sql-lab/catalog.ts'
import { lessons as xss } from '../src/pages/xss-lab/catalog.ts'
import { curriculum, usePlatform } from '../src/pages/web-lab/platform.ts'

function setup(t, initial = []) {
  const saved = new Map(initial)
  globalThis.window = {localStorage:{
    getItem: key=>saved.get(key) ?? null,
    setItem: (key,value)=>saved.set(key,value),
  }}
  const scope = effectScope()
  t.after(() => { scope.stop(); delete globalThis.window })
  return scope.run(() => {
    const p = usePlatform()
    const topic = ref('sql')
    const exp = computed(() => topic.value === 'sql'
      ? { course:'sql', lesson:p.sqlLesson.value, free:p.sqlState.value.free, sample:p.sqlLesson.value.value }
      : { course:'xss', lesson:p.xssLesson.value, free:p.xssState.value.free, sample:p.practice.text })
    const lab = useExperiment(exp,p.log)
    return { p, lab, topic, saved, scope }
  })
}
function finish(lab) {
  lab.play()
  assert.equal(lab.frame.value,0)
  assert.equal(lab.playing.value,true)
  lab.advance()
  assert.equal(lab.playing.value,false)
  lab.advance()
  assert.equal(lab.finished.value,false)
  lab.advance()
  assert.equal(lab.finished.value,true)
}
function throughRisk(lab) {
  lab.go(2)
  lab.go(1)
  assert.equal(lab.step.value,0)
  finish(lab)
  assert.equal(lab.canGo(2),false)
  lab.go(1)
  assert.equal(lab.started.value,false)
  assert.equal(lab.loaded.value,false)
  lab.play()
  assert.equal(lab.started.value,false)
  lab.loadIncident()
  assert.equal(lab.loaded.value,true)
  assert.equal(lab.started.value,false)
  finish(lab)
  lab.go(2)
  lab.play()
  assert.equal(lab.started.value,false)
  assert.equal(lab.history.value.length,0)
}
test('guided milestones unlock on the last frame, without prediction, observation or quiz gates',async t => {
  const {p,lab,topic} = setup(t)
  let count=0
  for (const course of ['sql','xss']) {
    topic.value=course
    for (const id of curriculum[course]) {
      p.select(course,id)
      throughRisk(lab)
      const [first,second] = lab.methods.value
      lab.chooseMethod(second.id)
      lab.chooseMethod(first.id)
      assert.equal(lab.history.value.length,0)
      assert.equal(p.completed.value,count)
      finish(lab)
      assert.equal(p.completed.value,++count)
      assert.equal(lab.trial.value.last,first.id)
      assert.equal((course==='sql'?p.sqlState:p.xssState).value.answer,null)
      assert.equal(p.items.value[course].find(l=>l.id===id).best,null)
      lab.chooseMethod(second.id)
      assert.equal(lab.frame.value,-1)
      assert.equal(lab.trial.value.last,first.id)
      finish(lab)
      assert.equal(lab.history.value.length,2)
      assert.equal(lab.history.value[1].effective,true)
      finish(lab)
      assert.equal(lab.history.value.length,2)
    }
  }
  await nextTick()
  assert.equal(count,6)
  const restored=usePlatform()
  assert.equal(restored.completed.value,6)
  assert.equal(restored.next('sql'),undefined)
})
test('all nineteen free simulations support all modules and never persist their input or grade',async t => {
  const {p,lab,topic,saved}=setup(t)
  let count=0
  for (const course of ['sql','xss']) {
    topic.value=course
    p.setMode(course,true)
    for (const item of p.items.value[course]) {
      p.select(course,item.id)
      throughRisk(lab)
      for (const m of lab.methods.value) {
        lab.chooseMethod(m.id)
        assert.equal(lab.finished.value,false)
        finish(lab)
        assert.equal(lab.trial.value.last,m.id)
        assert.equal(lab.history.value.at(-1).effective,m.id!=='cookie')
      }
      count++
    }
  }
  p.practice.text='临时文字，不写入本地记录'
  assert.equal(lab.frame.value,-1)
  assert.equal(lab.canGo(1),false)
  topic.value='sql'
  throughRisk(lab)
  p.sandboxTarget.value=(p.sandboxTarget.value+1)%3
  assert.equal(lab.started.value,false)
  assert.equal(lab.canGo(1),false)
  assert.equal(p.completed.value,0)
  await nextTick()
  assert.equal(saved.size,0)
  assert.equal(count,19)
})
test('autoplay, pause, previous, resume, replay and switching cases cancel outstanding timers', t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {lab,p,scope}=setup(t)
  const tick = () => t.mock.timers.tick(frameDelay)
  lab.play()
  tick()
  assert.equal(lab.frame.value,1)
  lab.pause()
  tick()
  assert.equal(lab.frame.value,1)
  lab.previous()
  assert.equal(lab.frame.value,0)
  lab.play()
  tick(); tick(); tick()
  assert.equal(lab.finished.value,true)
  assert.equal(lab.playing.value,false)
  lab.play()
  assert.equal(lab.frame.value,0)
  lab.go(1)
  lab.loadIncident()
  lab.play()
  p.select('sql','accounts-scope')
  tick()
  assert.equal(lab.frame.value,-1)
  assert.equal(lab.playing.value,false)
  p.select('sql','books-scope')
  assert.equal(lab.step.value,1)
  assert.equal(lab.canGo(2),false)
  assert.equal(lab.loaded.value,false)
  lab.loadIncident()
  lab.play()
  scope.stop()
  tick()
  assert.equal(lab.playing.value,false)
})
test('a change of module discards an unfinished verification and restarting preserves the completion badge',async t=>{
  const {lab,p}=setup(t)
  throughRisk(lab)
  lab.chooseMethod('cookie')
  assert.equal(lab.selected.value,null)
  lab.chooseMethod('binding')
  lab.play()
  lab.advance()
  lab.advance()
  lab.chooseMethod('access')
  assert.equal(lab.frame.value,-1)
  assert.equal(lab.trial.value.last,null)
  assert.equal(p.completed.value,0)
  finish(lab)
  assert.equal(p.completed.value,1)
  lab.restart()
  assert.equal(lab.canGo(1),false)
  assert.equal(lab.history.value.length,0)
  await nextTick()
  assert.equal(usePlatform().completed.value,1)
})
test('old runs migrate without forecasts or answers blocking defense, with invalid methods filtered out',async t=>{
  const key='llmsafety:web-lab:guided-actions:v1'
  const initial = JSON.stringify({
    'sql:books-scope:guided':{stage:1,normal:true,incident:true,observation:null},
    'sql:accounts-scope:guided':{stage:2,normal:false,incident:true,tested:['access'],last:'access'},
    'xss:search-change:guided':{stage:2,normal:true,incident:true,tested:['text','binding'],last:'text'},
  })
  const {lab,p,saved,topic}=setup(t,[[key,initial]])
  assert.equal(lab.canGo(2),true)
  assert.equal(p.completed.value,1)
  assert.equal(p.log.get('sql','accounts-scope').stage,0)
  lab.go(2)
  await nextTick()
  assert.equal(saved.get(key),initial)
  assert.ok(saved.has(trialStorage))
  topic.value='xss'
  assert.equal(lab.selected.value,'text')
  assert.equal(lab.finished.value,true)
  assert.equal(lab.history.value.length,1)
})
test('disabled storage does not prevent playback',async t=>{
  const {lab,p}=setup(t)
  globalThis.window.localStorage.setItem=()=>{throw Error('blocked')}
  throughRisk(lab)
  lab.chooseMethod('both')
  finish(lab)
  await nextTick()
  assert.equal(p.available.value,false)
  assert.equal(p.completed.value,1)
})

test('changing a sample cancels playback and reloads the matching row without losing past completion',async t=>{
  const {lab,p,topic}=setup(t)
  lab.play()
  lab.changeVariant(0)
  assert.equal(lab.playing.value,false)
  assert.equal(p.sqlLesson.value.target,0)
  assert.equal(lab.frame.value,-1)
  throughRisk(lab)
  lab.chooseMethod('access')
  finish(lab)
  lab.go(0)
  lab.changeVariant(2)
  assert.equal(lab.canGo(1),false)
  assert.equal(lab.trial.value.completed,true)
  assert.equal(p.sqlLesson.value.target,2)
  finish(lab)
  topic.value='xss'
  lab.changeVariant(1)
  finish(lab)
  await nextTick()
  const restored=usePlatform()
  assert.equal(restored.sqlLesson.value.target,2)
  assert.equal(restored.log.get('xss','search-change').variant,1)
  assert.equal(restored.completed.value,1)
})

test('a previous length check never grants a CSP result', t=>{
  const data = JSON.stringify({'xss:search-change:guided':{
    normal:true,incident:true,stage:2,tested:['length'],last:'length'
  }})
  const {p,lab,topic}=setup(t,[[trialStorage,data]])
  topic.value='xss'
  assert.equal(p.completed.value,1)
  assert.equal(lab.frame.value,-1)
  assert.equal(lab.selected.value,null)
  assert.equal(lab.history.value.length,0)
  lab.chooseMethod('policy')
  finish(lab)
  assert.equal(lab.history.value[0].id,'policy')
})

test('every incident has four trace entries, a load step and consistent module feedback', t=>{
  const {p,lab,topic} = setup(t)
  const ids=new Set()
  for(const [course,list] of [['sql',sql],['xss',xss]]){
    topic.value=course
    p.setMode(course,true)
    for(const lesson of list){
      p.select(course,lesson.id)
      const story=course==='sql' ? sqlStory(p.sqlLesson.value) : xssStory(lesson)
      ids.add(story.id)
      assert.equal(story.frames.length,4)
      assert.equal(story.trace.length,4)
      assert.equal(story.sequence.length,5)
      throughRisk(lab)
      for(const m of lab.methods.value){
        const check=course==='sql'?sqlCheck(p.sqlLesson.value,m.id):xssCheck(lesson,m.id)
        assert.ok(check.config && check.effect && check.limit && check.point)
        lab.chooseMethod(m.id)
        finish(lab)
        assert.equal(lab.history.value.at(-1).effective,check.level!=='remaining')
      }
    }
  }
  assert.equal(ids.size,19)
})

test('XSS snapshots distinguish visible edits from simulated reads and encode the format sample',()=>{
  const sample = textExample('A&B <课程>')
  assert.equal(sample.plain,'A&amp;B &lt;课程&gt;')
  assert.equal(sample.encoded,'&lt;strong&gt;A&amp;B &lt;课程&gt;&lt;/strong&gt;')
  for(const l of xss){
    const r=pageRecord(l)
    assert.equal(r.before===r.after,l.impact.id==='privacy')
    if(l.impact.id==='notice') assert.ok(r.after.includes(l.scene.notice))
    if(l.impact.id==='change') assert.ok(r.after.includes(l.scene.changed))
    if(l.impact.id==='privacy') assert.ok(r.change.includes(l.scene.privateValue))
  }
})
