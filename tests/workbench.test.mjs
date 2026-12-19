import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computed,ref } from 'vue'
import { DatabaseSync } from 'node:sqlite'
import {
  initial, inputValue, submittedValue, scenes, sqlData, normalInput, runExperiment, eventValue, evaluate,
  historyLimit, changes, sameRequest, activeEvent, layerComparison, defenseInfo, lessonFocus, suggestedLayer
} from '../src/pages/web-lab/workbench.ts'
import { prepareCase, explainRun, orderSqlComparison } from '../src/pages/web-lab/process.ts'
import { assess, goalsFor, difficulty } from '../src/pages/web-lab/defensePlan.ts'
import { useWorkbench } from '../src/pages/web-lab/useWorkbench.ts'

function sample(scene,event,mask=0) {
  const x=initial(scene)
  x.event=event
  x.mode='event'
  x.value=eventValue(x)
  if(scene==='orders'&&event==='scope')Object.assign(x,{orderTerm:'手机',orderRole:'condition'})
  x.layers=x.layers.map((_,i)=>Boolean(mask & (1<<i)))
  return x
}
function prepare(b,term='手机',role='condition') {
  if(b.stage.value==='normal')b.switchStage('risk')
  b.editTerm(term)
  b.placeTerm(role)
}
function lab(subject='sql') {
  const course=ref(subject)
  return {course,...useWorkbench(computed(()=>course.value))}
}
test('all 18 focused scene and sample pairs can run with all 16 independent defense configurations',()=>{
  let count=0
  for(const s of [...scenes.sql,...scenes.xss])for(const e of s.events)for(let mask=0;mask<16;mask++){
    const x=sample(s.id,e,mask)
    const r=runExperiment(x,1)
    assert.equal(r.control.level,'normal',s.id+'/'+e)
    assert.equal(r.result.checks.length,4)
    assert.deepEqual(r.baseline,evaluate(sample(s.id,e)))
    assert.ok(r.result.title && r.result.summary && r.result.metric && r.result.code)
    if(e==='invalid'&&mask%2) {
      assert.equal(r.result.level,'rejected')
      assert.equal(r.result.rows.length,0)
      assert.ok(r.result.checks.slice(1).every(c=>c.state==='未执行'))
    }
    count++
  }
  assert.equal(count,288)
})
test('read-only, authorization, parameter binding and validation are not interchangeable',()=>{
  assert.equal(evaluate(sample('orders','scope',0)).level,'risk')
  assert.equal(evaluate(sample('orders','scope',1)).level,'risk')
  assert.equal(evaluate(sample('orders','scope',4)).level,'risk')
  assert.equal(evaluate(sample('orders','scope',8)).level,'limited')
  assert.equal(evaluate(sample('orders','scope',2)).level,'safe')
  assert.match(evaluate(sample('orders','scope',8)).metric,/返回 1 条 · 越权 0 条/)
  assert.equal(evaluate(sample('orders','scope',12)).checks[1].level,'risk')
  assert.match(evaluate(sample('orders','scope',14)).metric,/返回 0 条/)
  assert.equal(evaluate(sample('profile','other',2)).level,'risk')
  assert.equal(evaluate(sample('profile','other',8)).level,'safe')
  assert.equal(evaluate(sample('student','write',0)).rows[0].actual,'60 分')
  assert.equal(evaluate(sample('student','write',4)).rows[0].actual,'86 分')
  assert.equal(evaluate(sample('student','write',4)).level,'limited')
  assert.equal(evaluate(sample('student','write',2)).level,'safe')
  assert.equal(evaluate(sample('student','write',8)).level,'limited')
  assert.equal(evaluate(sample('student','write',15)).level,'safe')
  const noMatch=sample('student','write')
  noMatch.value='未知学生'
  assert.doesNotMatch(evaluate(noMatch).title,/已阻止|被改写/)
})
test('SQL data and read-only query illustrations agree with SQLite fixtures',()=>{
  const db=new DatabaseSync(':memory:')
  try{
    db.exec('CREATE TABLE orders (order_id TEXT,product TEXT,amount INTEGER)')
    const add=db.prepare('INSERT INTO orders VALUES (?,?,?)')
    for(const row of sqlData('orders'))add.run(row.id,row.info.split(' · ')[0],Number(row.info.split('¥')[1]))
    for(const mask of [0,1,2,4,8,10,15]) {
      const x=sample('orders','scope',mask)
      const result=evaluate(x)
      const q=db.prepare(result.code)
      assert.doesNotMatch(result.code,/\bIN\s*\(/)
      const actual=(result.code.includes('?')?q.all(submittedValue(x)):q.all()).map(r=>r.order_id)
      const shown=result.rows.filter(row=>row.actual!=='未返回').map(row=>row.key.split(' ')[0])
      if(x.layers[1]){
        assert.equal(result.codeTitle,'参数化模板')
        assert.deepEqual(actual,[])
        assert.deepEqual(actual,shown)
        assert.deepEqual(q.all(inputValue(x)).map(r=>r.order_id),['A101'])
      }else{
        assert.equal(result.codeTitle,'原始业务 SQL')
        assert.deepEqual(actual,['A101'])
        assert.deepEqual(shown,x.layers[3]?['A101']:['A101','B201'])
      }
      const control=runExperiment(x,1).control
      assert.equal(control.order.bound,x.layers[1])
      assert.deepEqual(db.prepare(control.code).all(...(control.order.bound?['A101']:[])).map(r=>r.order_id),['A101'])
      const params=x.layers[1]?[submittedValue(x)]:[x.value,x.orderTerm]
      const hits=db.prepare(result.order.illustration).all(...params).map(r=>r.order_id)
      assert.deepEqual(hits,result.decisions.flatMap((d,i)=>d.candidate?[sqlData('orders')[i].id]:[]))
    }
    for(const [id,table,column] of [['student','grades','score'],['profile','profiles','college']]){
      db.exec('CREATE TABLE '+table+' (id TEXT,name TEXT,'+column+' TEXT)')
      const insert=db.prepare('INSERT INTO '+table+' VALUES (?,?,?)')
      for(const row of sqlData(id))insert.run(row.id,row.name,row.info)
      for(const x of [initial(id),normalInput(sample(id,'other',2)),sample(id,'other',0)]){
        const result=evaluate(x)
        const q=db.prepare(result.code)
        const actual=(result.code.includes('?')?q.all(inputValue(x)):q.all()).map(r=>r.id)
        const shown=result.rows.filter(row=>row.actual!=='未返回').map(row=>row.key.split(' ')[0])
        assert.deepEqual(actual,shown)
      }
    }
  }finally{db.close()}
})
test('profile verifies identity before any query, then authorization checks data ownership',()=>{
  const b=lab()
  b.selectScene('profile')
  b.current.value.expired=true
  const rejected=b.submit()
  assert.equal(rejected.result.level,'rejected')
  assert.equal(rejected.result.rows.length,0)
  b.current.value.expired=false
  b.actor(2)
  b.current.value.value='周宁'
  assert.equal(b.submit().result.level,'risk')
  b.current.value.layers[3]=true
  assert.equal(b.submit().result.level,'safe')
  b.current.value.value='陈雨'
  assert.equal(b.submit().result.rows[2].actual,'理学院')
})
test('XSS compares the visible page, script policy and simulated cookie independently',()=>{
  for(const s of scenes.xss) {
    if(s.events.includes('privacy')){
    assert.equal(evaluate(sample(s.id,'privacy',0)).metric,'暴露 2 项')
    assert.equal(evaluate(sample(s.id,'privacy',8)).metric,'暴露 1 项')
    assert.equal(evaluate(sample(s.id,'privacy',8)).level,'risk')
    assert.equal(evaluate(sample(s.id,'privacy',12)).level,'limited')
    assert.equal(evaluate(sample(s.id,'privacy',10)).level,'safe')
    }
    const event=s.events[0]
    assert.equal(evaluate(sample(s.id,event,8)).level,'risk')
    assert.equal(evaluate(sample(s.id,event,4)).level,'limited')
    assert.equal(evaluate(sample(s.id,event,2)).level,'safe')
    const fmt=sample(s.id,'format')
    assert.equal(evaluate(fmt).metric,'加粗显示')
    fmt.layers[1]=true
    assert.equal(evaluate(fmt).metric,'正常显示')
    fmt.mode='custom'
    fmt.value='A&B <普通文字>'
    assert.equal(evaluate(fmt).level,'normal')
    assert.equal(evaluate(fmt).rows[0].original,evaluate(fmt).rows[0].actual)
  }
})
test('one submission saves and shows a board snapshot, allow a new viewer, and revalidate without edits',()=>{
  const b=lab('xss')
  b.selectScene('board')
  b.switchStage('risk')
  assert.equal(b.history.value.length,0)
  assert.equal(b.submit().result.message.notice,true)
  assert.equal(b.history.value.length,1)
  b.current.value.viewer=2
  assert.equal(b.postMatches.value,true)
  const opened=b.submit()
  assert.match(opened.result.sourceTitle,/林晓.*陈雨/)
  assert.equal(opened.result.level,'risk')
  b.current.value.layers[1]=true
  assert.equal(b.submit().result.level,'safe')
  b.current.value.value='更换一条普通留言'
  assert.equal(b.postMatches.value,false)
  b.chooseEvent('invalid')
  b.current.value.layers[0]=true
  assert.equal(b.submit().result.level,'rejected')
  assert.equal(b.postMatches.value,false)
})
test('only confirmation commits, control preserves the draft, reset keeps history, restore does not create a run',()=>{
  const b=lab()
  prepare(b)
  const first=b.submit()
  b.current.value.layers[3]=true
  assert.equal(b.dirty.value,true)
  assert.equal(first.request.layers[3],false)
  assert.equal(b.latest.value.result.level,'risk')
  const second=b.submit()
  b.compareLast()
  assert.deepEqual(b.pair.value.map(r=>r.id),[1,2])
  assert.match(b.diff.value,/开启访问授权/)
  assert.equal(second.control.level,'normal')
  assert.equal(b.current.value.mode,'event')
  assert.equal(b.dirty.value,false)
  assert.equal(b.result.value,second)
  b.reset()
  assert.equal(b.latest.value,undefined)
  assert.equal(b.history.value.length,2)
  b.restore(second)
  assert.ok(sameRequest(second.request,b.current.value))
  b.clearLayers()
  assert.equal(second.request.layers[3],true)
  assert.equal(b.history.value.length,2)
  b.course.value='xss'
  assert.equal(b.latest.value,undefined)
  const other=b.submit()
  assert.match(changes(first,other),/样本或身份不同/)
  for(let i=0;i<historyLimit;i++)b.submit()
  assert.equal(b.history.value.length,historyLimit)
  assert.equal(b.pair.value.length,0)
})

test('a chosen sample survives switching to incident mode, and restoring across topics keeps old runs intact',()=>{
  const b=lab()
  b.switchStage('normal')
  b.current.value.value='A102'
  const normal=b.submit()
  b.switchStage('risk')
  assert.equal(b.current.value.value,'A102')
  prepare(b)
  const event=b.submit()
  b.course.value='xss'
  b.selectScene('preview')
  b.switchStage('risk')
  const web=b.submit()
  b.course.value='sql'
  b.restore(normal)
  assert.equal(b.latest.value.id,normal.id)
  assert.equal(b.current.value.mode,'normal')
  b.course.value='xss'
  b.restore(web)
  assert.equal(b.latest.value.id,web.id)
  assert.equal(b.dirty.value,false)
  assert.equal(b.history.value.length,3)
  assert.notEqual(event.result.level,normal.result.level)
})

test('normal retest keeps a selected order, and restores own identity for an unauthorized request',()=>{
  const b=lab()
  b.current.value.value='A102'
  prepare(b)
  b.current.value.layers[1]=true
  assert.equal(b.submit().result.rows[1].actual,'未返回')
  const control=b.latest.value.control
  assert.equal(control.order.value,'A102')
  assert.equal(control.rows[1].actual,'键盘 · ¥399')
  b.selectScene('profile')
  b.actor(2)
  b.switchStage('risk')
  assert.equal(b.submit().result.level,'risk')
  assert.equal(b.latest.value.control.rows[2].actual,'理学院')
  b.course.value='xss'
  b.selectScene('board')
  b.chooseEvent('privacy')
  b.submit()
  assert.match(b.submit().result.rows[2].actual,/G-0302/)
  b.current.value.viewer=2
  assert.match(b.submit().result.rows[2].actual,/G-0905/)
})

test('editing a preset never silently replays an incident under a stale label',()=>{
  const b=lab()
  b.chooseEvent('invalid')
  assert.equal(activeEvent(b.current.value),'invalid')
  b.submit()
  b.setValue('A101',false)
  assert.equal(b.dirty.value,true)
  assert.equal(b.current.value.mode,'custom')
  assert.equal(b.submit().result.category,'正常查询')
  b.chooseEvent('scope')
  b.setValue('B201')
  const other=b.submit()
  assert.equal(b.dirty.value,false)
  assert.equal(lessonFocus(other.request).name,'访问授权对照')
  assert.equal(suggestedLayer(other.request),3)
  assert.equal(other.result.category,'访问控制对照')
  assert.equal(other.result.checks[1].state,'未绑定')
  assert.equal(other.request.mode,'custom')
  b.course.value='xss'
  b.switchStage('risk')
  b.setValue('我自己输入的搜索词')
  assert.equal(b.submit().result.level,'normal')
  b.chooseEvent('format')
  b.setValue('原文',false)
  assert.equal(activeEvent(b.current.value),null)
  assert.equal(b.submit().result.category,'正常展示')
})
test('order matching and authorization are distinct and changes are tied to the actor',()=>{
  const b=lab()
  prepare(b)
  const r=b.submit()
  assert.equal(r.result.metric,'返回 2 条 · 越权 1 条')
  assert.deepEqual(r.result.rows.map(row=>row.level),['safe','normal','risk','normal'])
  assert.equal(r.control.rows[0].actual,'耳机 · ¥299')
  b.current.value.layers[3]=true
  assert.match(b.submit().result.summary,/B201/)
  b.actor(1)
  assert.equal(b.current.value.value,'B201')
  prepare(b,'键盘')
  const z=b.submit()
  assert.equal(z.request.value,'B201')
  assert.equal(z.result.metric,'返回 1 条 · 越权 0 条')
  assert.equal(z.result.level,'limited')
  assert.doesNotMatch(defenseInfo(z.request)[3].detail,/成绩/)
})
test('single layer comparison uses only submitted trials with equal data, identity and other layers',()=>{
  const b=lab()
  prepare(b)
  const first=b.submit()
  assert.equal(layerComparison(first,b.history.value,1).compared,false)
  b.current.value.layers[1]=true
  const second=b.submit()
  assert.match(layerComparison(second,b.history.value,1).effect,/返回 2 条.*返回 0 条/)
  assert.equal(layerComparison(second,b.history.value,3).compared,false)
  b.actor(1)
  assert.equal(layerComparison(b.submit(),b.history.value,1).compared,false)
  b.course.value='xss'
  b.selectScene('preview')
  b.switchStage('risk')
  b.submit()
  b.current.value.layers[3]=true
  const x=b.submit()
  assert.match(layerComparison(x,b.history.value,3).effect,/暴露 2 项.*暴露 1 项/)
  assert.match(lessonFocus(x.request).name,/DOM/)
  assert.match(x.result.path.join(' '),/地址片段.*前端/)
})
test('XSS concepts stay separate across rendering, saving, and DOM updates',()=>{
  const search=evaluate(sample('search','change'))
  const board=evaluate(sample('board','notice'))
  const preview=evaluate(sample('preview','privacy'))
  assert.match(search.category,/反射型/)
  assert.match(search.path.join(' '),/服务器响应/)
  assert.match(board.category,/存储型/)
  assert.match(board.path.join(' '),/林晓 发布.*保存留言.*周宁 打开/)
  assert.match(preview.category,/DOM/)
  assert.doesNotMatch(preview.path.join(' '),/服务器响应/)
  for (const id of ['search','board','preview']) {
    assert.equal(evaluate(sample(id,'format',4)).metric,'加粗显示')
    assert.equal(evaluate(sample(id,'format',2)).metric,'正常显示')
    assert.equal(evaluate(sample(id,'format')).category,'格式解析对照')
    assert.equal(evaluate(sample(id,'invalid',1)).level,'rejected')
  }
})
test('later input validation does not retroactively reject a previously stored message',()=>{
  const b=lab('xss')
  b.selectScene('board')
  b.chooseEvent('invalid')
  const read=b.submit()
  assert.equal(read.request.saved,true)
  assert.equal(b.dirty.value,false)
  b.current.value.layers[0]=true
  const rechecked=b.submit()
  assert.notEqual(rechecked.result.level,'rejected')
  assert.match(rechecked.result.checks[0].state,/未重验/)
  b.newPost()
  assert.equal(b.submit().result.level,'rejected')
  b.restore(read)
  assert.equal(b.postMatches.value,true)
  assert.equal(b.dirty.value,false)
})
test('normal query stays pinned while different placements and different products change matching',()=>{
  const b=lab()
  b.switchStage('normal')
  const normal=b.submit()
  assert.equal(normal.result.metric,'返回 1 条 · 越权 0 条')
  b.switchStage('risk')
  b.editTerm('')
  assert.equal(b.trialReady.value,false)
  assert.equal(b.submit(),undefined)
  assert.equal(b.history.value.length,1)
  b.editTerm('手机')
  b.placeTerm('value')
  const literal=b.submit()
  assert.equal(literal.result.metric,'返回 0 条 · 越权 0 条')
  b.placeTerm('condition')
  const mixed=b.submit()
  assert.equal(mixed.result.metric,'返回 2 条 · 越权 1 条')
  assert.equal(submittedValue(literal.request),submittedValue(mixed.request))
  assert.match(changes(literal,mixed),/仅改变文字/)
  assert.equal(layerComparison(mixed,b.history.value,1).compared,false)
  b.editTerm('键盘')
  const own=b.submit()
  assert.equal(own.result.metric,'返回 2 条 · 越权 0 条')
  assert.equal(own.result.level,'limited')
  b.editTerm('未出售商品')
  const none=b.submit()
  assert.equal(none.result.metric,'返回 1 条 · 越权 0 条')
  assert.equal(none.result.level,'limited')
  assert.deepEqual(none.control.rows,normal.result.rows)
  b.editTerm('')
  assert.equal(b.trialReady.value,false)
  b.restore(mixed)
  assert.deepEqual(b.latest.value.control.rows,normal.result.rows)
  assert.equal(b.current.value.orderTerm,'手机')
  assert.equal(b.current.value.orderRole,'condition')
  b.setValue('A102',false)
  assert.equal(b.current.value.orderTerm,'手机')
  assert.equal(b.submit().request.value,'A102')
  assert.equal(b.latest.value.control.order.value,'A102')
  b.reset()
  assert.equal(b.latest.value,undefined)
})

test('board preserves one marked post while switching viewers, policies, and safe output',()=>{
  const b=lab('xss')
  b.selectScene('board')
  b.setValue('请问作业在哪里提交？',false)
  const first=b.submit()
  const original=submittedValue(first.request)
  assert.equal(original,'请问作业在哪里提交？〔通知事件〕')
  assert.equal(first.result.message.notice,true)
  b.current.value.viewer=2
  b.current.value.layers[3]=true
  assert.equal(b.submit().result.message.notice,true)
  b.current.value.layers[2]=true
  const csp=b.submit()
  assert.equal(csp.result.message.blocked,true)
  assert.equal(csp.result.message.parsed,true)
  assert.equal(csp.result.message.notice,false)
  b.current.value.layers[1]=true
  const encoded=b.submit()
  assert.equal(encoded.result.message.parsed,false)
  assert.equal(encoded.result.message.stored,original)
  assert.equal(encoded.result.message.ran,false)
  assert.equal(submittedValue(b.latest.value.request),original)
  b.setValue(original)
  assert.equal(b.postMatches.value,false)
  b.clearLayers()
  assert.equal(b.submit().result.message.ran,false)
})

test('all order numbers, words and placements compute candidates independently from authorization',()=>{
  const data=sqlData('orders')
  for(const row of data) for(const term of ['耳机','键盘','手机','电脑','不存在']) {
    for(const role of ['value','condition']) for(let mask=0;mask<16;mask++) {
      const x={...sample('orders','scope',mask),value:row.id,actor:row.owner,orderTerm:term,orderRole:role}
      const r=evaluate(x)
      const candidates=role==='condition'&&!x.layers[1] ? data.filter(o=>o.id===row.id||o.product===term) : []
      assert.deepEqual(data.filter((_,i)=>r.decisions[i].candidate),candidates)
      assert.deepEqual(data.filter((_,i)=>r.decisions[i].returned),candidates.filter(o=>!x.layers[3]||o.owner===x.actor))
      assert.equal(r.order.submitted,row.id+' · '+term)
    }
  }
})

test('rejected, blank, and typed business values cannot claim the modeled extra condition',()=>{
  const b=lab()
  prepare(b)
  b.editTerm('这是超过了输入长度限制的商品名称')
  b.current.value.layers[0]=true
  assert.equal(b.submit().result.level,'rejected')
  b.editTerm(' ')
  assert.equal(b.trialReady.value,false)
  b.freeInput()
  b.setValue('A101 · 手机')
  assert.equal(b.submit().result.metric,'返回 0 条 · 越权 0 条')
  assert.equal(activeEvent(b.current.value),null)
})

test('restoring a defense run recreates the exact control after the separate order expires',()=>{
  const b=lab()
  b.switchStage('normal')
  const first=b.submit()
  b.switchStage('defense')
  b.current.value.layers[1]=true
  for(let i=0;i<historyLimit;i++)b.submit()
  assert.ok(!b.history.value.includes(first))
  const saved=b.latest.value
  b.reset()
  b.restore(saved)
  assert.equal(b.stage.value,'defense')
  assert.equal(b.latest.value.control.order.value,first.request.value)
  assert.equal(first.request.layers[1],false)
  assert.equal(b.latest.value.control.order.bound,true)
  assert.equal(b.latest.value.control.metric,'返回 1 条 · 越权 0 条')
  assert.equal(b.latest.value.result.metric,'返回 0 条 · 越权 0 条')
  assert.equal(b.history.value.length,historyLimit)
})

test('the last placement change takes priority over older tests of the same sample',()=>{
  const b=lab()
  prepare(b)
  b.submit()
  b.placeTerm('value')
  const literal=b.submit()
  assert.ok(!literal.result.order.illustration.includes('手机'))
  b.placeTerm('condition')
  const extra=b.submit()
  b.compareLast()
  assert.deepEqual(b.comparison.value,[literal.id,extra.id])
  assert.match(b.diff.value,/仅改变文字/)
})

test('all 18 presets can open in defense or risk without any earlier submission',()=>{
  for(const topic of ['sql','xss'])for(const s of scenes[topic])for(const event of s.events){
    for(const entry of ['defense','risk']){
      const b=lab(topic)
      b.selectScene(s.id)
      b.chooseEvent(event)
      b.switchStage(entry)
      assert.equal(b.history.value.length,0)
      assert.equal(activeEvent(b.current.value),event)
      assert.equal(b.current.value.layers.some(Boolean),false)
      const r=b.submit()
      assert.equal(r.id,1)
      assert.equal(r.stage,entry)
      assert.equal(r.control.level,'normal')
      assert.equal(b.history.value.length,1)
      assert.equal(b.result.value,r)
      b.switchStage('normal')
      assert.ok(!b.current.value.layers.some(Boolean))
      assert.equal(b.submit().result.level,'normal')
    }
  }
})
test('free stage switching keeps edits, separates defenses and never creates a record',()=>{
  const b=lab()
  b.switchStage('defense')
  b.current.value.layers[1]=true
  b.current.value.layers[3]=true
  b.setValue('A102',false)
  b.editTerm('电脑')
  b.placeTerm('value')
  b.switchStage('normal')
  assert.equal(b.current.value.value,'A102')
  b.switchStage('risk')
  assert.equal(b.current.value.orderTerm,'电脑')
  assert.equal(b.current.value.orderRole,'value')
  assert.deepEqual(b.current.value.layers,[false,false,false,false])
  b.switchStage('defense')
  assert.deepEqual(b.current.value.layers,[false,true,false,true])
  b.setValue('自定义文字')
  b.switchStage('risk')
  assert.equal(b.current.value.value,'自定义文字')
  b.returnToSample()
  assert.equal(b.current.value.orderTerm,'电脑')
  assert.equal(b.history.value.length,0)
})
test('changing the simulated grade changes only the current snapshot',()=>{
  const b=lab()
  b.selectScene('student')
  b.current.value.score=72
  const before=b.submit()
  assert.equal(before.result.rows[0].actual,'72 分')
  b.current.value.score=55
  assert.equal(b.result.value,undefined)
  assert.equal(b.submit().result.rows[0].actual,'55 分')
  b.switchStage('defense')
  b.current.value.layers[2]=true
  const guarded=b.submit()
  assert.equal(guarded.result.rows[0].actual,'86 分')
  assert.equal(guarded.baseline.rows[0].actual,'55 分')
  assert.equal(guarded.control.rows[0].actual,'86 分')
  assert.equal(before.result.rows[0].actual,'72 分')
})
test('each course has its own record and defense leaves the catalogue unchanged',()=>{
  const b=lab('xss')
  const records=new Set()
  for(const course of b.scene.value.options){
    b.setValue(course,false)
    const risk=b.submit()
    records.add(risk.result.rows[0].original)
    b.switchStage('defense')
    b.current.value.layers[1]=true
    assert.equal(b.submit().result.rows[0].actual,risk.result.rows[0].original)
    b.switchStage('risk')
  }
  assert.equal(records.size,3)
})

test('activity title selection updates both the displayed time and the simulated reservation',()=>{
  const b=lab('xss')
  b.selectScene('preview')
  const events=new Set(),times=new Set()
  for(const title of b.scene.value.options){
    b.setValue(title,false)
    const r=b.submit()
    events.add(r.result.rows[2].actual)
    times.add(r.result.rows[0].actual)
    assert.equal(r.result.rows[0].actual,r.control.rows[0].actual)
  }
  assert.equal(events.size,3)
  assert.equal(times.size,3)
})
test('new presets always start with all switches off and no automatic verification',()=>{
  const b=lab()
  b.switchStage('defense')
  assert.equal(b.current.value.layers.some(Boolean),false)
  b.current.value.layers[1]=true
  b.submit()
  b.chooseEvent('other')
  assert.equal(b.result.value,undefined)
  assert.equal(b.current.value.layers.some(Boolean),false)
  b.current.value.layers[3]=true
  assert.equal(b.submit().assessment.complete,true)
  b.chooseEvent('invalid')
  assert.equal(b.current.value.layers.some(Boolean),false)
  b.current.value.layers[0]=true
  assert.equal(b.submit().result.level,'rejected')
})
test('a simulated write of the original score is still a write, but the number stays unchanged',()=>{
  const b=lab()
  b.selectScene('student')
  b.current.value.score=86
  const r=b.submit()
  assert.equal(r.result.level,'risk')
  assert.match(r.result.title,/分数未变/)
  assert.equal(r.result.rows[0].actual,r.control.rows[0].actual)
  assert.equal(r.result.metric,'写入 1 条 · 变化 0 条')
})

test('each preset requires the correct 1, 2 or 3 distinct defenses and ignores unrelated switches',()=>{
  let count=0
  for(const topic of ['sql','xss'])for(const [index,s] of scenes[topic].entries()){
    assert.equal(difficulty[s.id],index+1)
    for(const event of s.events){
      const passes=[]
      for(let mask=0;mask<16;mask++){
        const x=sample(s.id,event,mask)
        const a=assess(x,evaluate(x))
        assert.equal(a.total,index+1)
        assert.equal(new Set(goalsFor(x).map(g=>g.index)).size,index+1)
        if(a.complete)passes.push(mask)
        assert.equal(a.complete,a.checks.every(g=>g.met),s.id+' '+event+' '+mask)
        count++
      }
      assert.equal(passes.length,2**(4-index-1))
      assert.equal(passes.filter(mask=>mask.toString(2).replaceAll('0','').length===index+1).length,1)
    }
  }
  assert.equal(count,288)
})
test('a safe single request cannot complete an incomplete layered experiment',()=>{
  for(const [topic,id,sequence] of [
    ['sql','orders',[1]],['sql','student',[1,2]],['sql','profile',[1,2,3]],
    ['xss','search',[1]],['xss','board',[1,2]],['xss','preview',[1,2,3]],
  ]){
    const b=lab(topic)
    b.selectScene(id)
    b.switchStage('defense')
    assert.equal(b.submit().assessment.passed,0)
    for(const [index,layer] of sequence.entries()){
      b.current.value.layers[layer]=true
      assert.equal(b.result.value,undefined)
      const r=b.submit()
      assert.equal(r.assessment.passed,index+1)
      assert.equal(r.assessment.complete,index+1===sequence.length)
      assert.equal(r.control.level,'normal')
      if(id==='student'&&index===0){
        assert.equal(r.result.level,'safe')
        assert.match(r.assessment.message,/写权限/)
      }
    }
    const full=b.latest.value
    b.current.value.layers[1]=false
    assert.equal(b.submit().assessment.complete,false)
    b.restore(full)
    assert.equal(b.result.value.assessment.complete,true)
  }
})
test('an expired session, a plain text comparison and an already posted long message cannot earn a pass',()=>{
  const expired={...sample('profile','other',15),expired:true}
  const text={...sample('orders','scope',15),orderRole:'value'}
  const saved={...sample('board','invalid',15),saved:true}
  for(const x of [expired,text,saved]){
    const a=assess(x,evaluate(x))
    assert.ok(a.skipped)
    assert.equal(a.complete,false)
  }
  assert.equal(assess(initial('orders'),evaluate(initial('orders'))),undefined)
})
test('saving a message and opening as a different reader are independent actions',()=>{
  const b=lab('xss')
  b.selectScene('board')
  b.chooseEvent('privacy')
  assert.equal(b.saveMessage(),true)
  assert.equal(b.history.value.length,0)
  b.current.value.viewer=2
  assert.equal(b.postMatches.value,true)
  assert.match(b.submit().result.rows[2].actual,/G-0905/)
  b.newPost()
  assert.equal(b.result.value,undefined)
  b.chooseEvent('invalid')
  b.switchStage('defense')
  b.current.value.layers[0]=true
  assert.equal(b.saveMessage(),false)
  assert.equal(b.postMatches.value,false)
})

test('review is reversible, does not record a run, and cannot cross stages or scenes',()=>{
  for(const topic of ['sql','xss'])for(const scene of scenes[topic])for(const preset of scene.events){
    const b=lab(topic)
    b.selectScene(scene.id)
    b.chooseEvent(preset)
    b.beginReview()
    assert.ok(b.reviewing.value)
    b.setOmitted(true)
    assert.equal(b.history.value.length,0)
    assert.equal(b.result.value,undefined)
    const plain=b.submit()
    assert.equal(plain.result.level,'normal')
    assert.deepEqual(plain.result.rows,plain.control.rows)
    assert.equal(b.history.value.length,1)
    b.beginReview()
    b.setOmitted(false)
    assert.equal(b.result.value,undefined)
    const incident=b.submit()
    assert.equal(incident.request.omit,false)
    assert.equal(plain.request.omit,true)
    assert.ok(!sameRequest(plain.request,incident.request))
    b.restore(plain)
    assert.equal(b.result.value.id,plain.id)
    b.beginReview()
    b.switchStage('normal')
    assert.equal(b.reviewing.value,false)
    b.switchStage('risk')
    b.beginReview()
    b.selectScene(scenes[topic].find(item=>item.id!==scene.id).id)
    assert.equal(b.reviewing.value,false)
    assert.equal(b.history.value.length,2)
  }
})
test('each of 18 previews produces a three-point trace aligned with its outcome for every defense combination',()=>{
  for(const s of [...scenes.sql,...scenes.xss])for(const event of s.events)for(let mask=0;mask<16;mask++){
    for(const omit of [true,false]){
      const x={...sample(s.id,event,mask),omit}
      const review=prepareCase(x)
      assert.ok(review.subject&&review.extra&&review.detail&&review.confirm)
      const run=runExperiment(x,1)
      const trace=explainRun(run)
      assert.equal(trace.steps.length,3)
      assert.equal(trace.labels.length,3)
      if(event!=='other'&&run.result.level!=='rejected')assert.equal(trace.values[0],trace.before)
      assert.equal(trace.values[2],trace.after)
      assert.ok(trace.values.every(Boolean))
      assert.doesNotMatch(JSON.stringify({review,trace}),/undefined|NaN/)
      if(omit){
        assert.equal(trace.before,trace.after)
        assert.equal(assess(x,run.result).complete,false)
      }
      if(run.result.level==='rejected')assert.match(trace.steps[2].title,/未执行/)
    }
  }
})
test('the search trace separates the catalogue, rendered classroom and simulated timetable',()=>{
  const b=lab('xss')
  for(const name of b.scene.value.options){
    b.setValue(name,false)
    b.beginReview()
    const card=prepareCase(b.current.value)
    const original=card.before
    const altered=b.submit()
    const room=altered.result.rows[0].actual
    assert.notEqual(room,original)
    assert.ok(card.extra.includes(room))
    assert.deepEqual(explainRun(altered).values,[original,room,room])
    b.beginReview()
    b.setOmitted(true)
    const plain=b.submit()
    assert.deepEqual(explainRun(plain).values,[original,original,original])
    b.beginReview()
    b.setOmitted(false)
    b.switchStage('defense')
    b.current.value.layers[1]=true
    const defended=b.submit()
    assert.deepEqual(explainRun(defended).values,[original,original,original])
    assert.deepEqual(explainRun(defended,true).values,[original,room,room])
    assert.match(explainRun(defended).steps[1].title,/安全输出/)
    b.switchStage('risk')
  }
})
test('matched and released records differ only at the authorization step',()=>{
  const x=sample('orders','scope',8)
  const trace=explainRun(runExperiment(x,1))
  assert.deepEqual(trace.values,['A101','A101、B201','A101'])
  assert.match(trace.steps[2].detail,/排除了 1 笔/)
  const score=explainRun(runExperiment({...sample('student','write',4),score:79},1))
  assert.deepEqual(score.values,['86 分','待核验 · 79 分','86 分'])
  assert.match(score.steps[2].title,/拒绝写入/)
})

test('order SQL compares matching and returned rows with the original and highlights only what changed',()=>{
  const fixture=sample('orders','scope')
  const literal=runExperiment({...fixture,orderRole:'value'},1)
  const diff=orderSqlComparison(literal)
  assert.equal(diff.original.sql,diff.current.sql)
  assert.equal(diff.original.id,'A101')
  assert.equal(diff.current.id,'A101 · 手机')
  assert.equal(diff.original.matched,'1 笔 · A101')
  assert.equal(diff.current.matched,'0 笔')
  assert.equal(diff.current.returned,'0 笔')
  assert.equal(diff.current.added,'')
  assert.match(diff.label,/未注入/)
  assert.match(explainRun(literal).steps[1].detail,/A101 · 手机.*0 笔/)
  const changed=runExperiment(fixture,2)
  const expanded=orderSqlComparison(changed)
  assert.equal(expanded.status,'注入后 SQL')
  assert.equal(expanded.current.sql+expanded.current.added,changed.result.order.illustration)
  assert.equal(expanded.current.id,expanded.original.id)
  assert.equal(expanded.current.product,'手机')
  assert.equal(expanded.current.matched,'2 笔 · A101、B201')
  assert.equal(expanded.current.matched,expanded.current.returned)
  const authorized=orderSqlComparison(runExperiment(sample('orders','scope',8),3))
  assert.equal(authorized.status,'注入后 SQL')
  assert.equal(authorized.current.matched,expanded.current.matched)
  assert.equal(authorized.current.returned,authorized.original.returned)
})

test('binding, omission and early rejection cannot be labelled as a successful injection',()=>{
  const bound=orderSqlComparison(runExperiment(sample('orders','scope',2),1))
  assert.equal(bound.status,'防御后 SQL')
  assert.equal(bound.blocked,true)
  assert.equal(bound.original.sql,bound.current.sql)
  assert.equal(bound.current.added,'')
  assert.equal(bound.current.id,'A101 · 手机')
  const omitted=orderSqlComparison(runExperiment({...sample('orders','scope'),omit:true},2))
  assert.equal(omitted.valueChanged,false)
  assert.equal(omitted.expanded,false)
  assert.equal(omitted.current.id,omitted.original.id)
  const rejected=runExperiment({...sample('orders','scope',1),orderTerm:'超出长度限制的商品名称'},3)
  assert.equal(rejected.result.level,'rejected')
  assert.equal(orderSqlComparison(rejected),undefined)
  for(const x of [initial('orders'),sample('orders','other'),sample('search','change'),sample('profile','other')]){
    assert.equal(orderSqlComparison(runExperiment(x,4)),undefined)
  }
})

test('the SQL label follows the query structure even when an extra condition matches no other rows',()=>{
  const x={...sample('orders','scope'),value:'A102',orderTerm:'库存中没有的商品'}
  const shown=orderSqlComparison(runExperiment(x,1))
  assert.equal(shown.expanded,true)
  assert.equal(shown.current.matched,shown.original.matched)
  assert.equal(shown.current.returned,'1 笔 · A102')
  assert.ok(!shown.current.sql.includes(x.orderTerm))
  assert.ok(!shown.current.added.includes(x.orderTerm))
})
