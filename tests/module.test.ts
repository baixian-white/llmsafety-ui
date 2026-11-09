import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {lessons,getLesson,lessonQuestions,answerPositionDistribution} from '../src/simulation/module/registry.ts'
import {analysisComplete,chooseLessonBranch,correct,currentComplete,freshLessonProgress,recordAnswer,restoreLessonProgress,storageKey,touch} from '../src/simulation/module/progress.ts'
import {parseModuleContext,moduleTutorMessages} from '../server/moduleTutor.ts'
import {lessonImages} from '../src/simulation/module/assets.ts'
import {contextSources,normalizeEvidence} from '../src/simulation/module/evidence.ts'
import type {EvidenceContext} from '../src/simulation/module/evidence.ts'
import {categoryFoundations} from '../src/simulation/module/categoryFoundations.ts'
import {categories} from '../src/simulation/module/catalog.ts'
import {categoryTeaching} from '../src/simulation/module/categoryTeaching.ts'
import {foundationImages} from '../src/simulation/module/assets.ts'
import {freshProgress,selectAnswer,chooseBranch} from '../src/simulation/progress.ts'
import {analysisQuestions,branches,finalQuestion} from '../src/simulation/content.ts'
function prepared(l:typeof lessons[number]){const p=freshLessonProgress(l);p.stage='analysis';touch(p);for(const s of l.analysis)recordAnswer(l,p,s.question,s.question.correctOptionId);p.stage='experiment';return p}

test('every catalog case has its own cover illustration', async () => {
  const svg = await readFile(new URL('../public/simulation-illustrations/catalog/case-scenes.svg', import.meta.url), 'utf8')
  const covers = [...svg.matchAll(/<symbol id="([^"]+)"/g)].map((match) => match[1])
  assert.deepEqual(covers.sort(), lessons.map((lesson) => lesson.id).sort())
})

test('category foundations cover the six categories and connect every case to its own category',()=>{
 assert.deepEqual(Object.keys(categoryFoundations).sort(),categories.map(c=>c.id).sort())
 const covered=new Set<string>()
 for(const c of categories){const f=categoryFoundations[c.id];assert.equal(f.category,c.id);assert.equal(f.cases.length,3)
  for(const connection of f.cases){assert.ok(!covered.has(connection.caseId));covered.add(connection.caseId);assert.equal(getLesson(connection.caseId)?.category,c.id);assert.ok(connection.focus)}
 }
 assert.equal(covered.size,lessons.length)
})

test('category teaching examples reference their own case input, model response and evidence',async()=>{
 assert.deepEqual(Object.keys(categoryTeaching).sort(),categories.map(c=>c.id).sort())
 for(const category of categories){
  const teaching=categoryTeaching[category.id],example=teaching.example,lesson=getLesson(example.caseId)!
  assert.equal(lesson.category,category.id)
  assert.ok(teaching.lead&&teaching.diagram.checks.length&&example.intro&&example.scope&&example.reasoning)
  for(const ids of [example.requests,example.responses,example.evidence]){assert.ok(ids.length);for(const id of ids)assert.ok(lesson.materials[id],`${category.id}: ${id}`)}
  for(const id of example.requests)assert.equal(lesson.materials[id]!.role,'request')
  for(const id of example.responses)assert.ok(['output','proposal'].includes(lesson.materials[id]!.role!))
  assert.ok(example.conclusions.length>=2)
  const image=foundationImages[category.id];assert.ok(image.alt)
  const bytes=await readFile(new URL('../public'+image.src,import.meta.url));assert.ok(bytes.length>1000);assert.equal(bytes.readUInt16BE(0),0xffd8)
 }
})
test('six categories and eighteen complete lessons have valid materials and stable question IDs',()=>{
 assert.equal(lessons.length,18);assert.equal(new Set(lessons.map(l=>l.id)).size,18)
 const categories=new Map<string,number>(),ids=new Set<string>()
 for(const l of lessons){categories.set(l.category,(categories.get(l.category)||0)+1);assert.equal(l.branches.length,3);assert.ok(l.analysis.length>=3);assert.ok(l.concept.blocks.length>=3);assert.ok(l.sources.length);assert.ok(l.result.body)
  for(const s of [...l.analysis,...l.branches.flatMap(b=>b.steps)]){assert.ok(s.instruction);for(const id of [...s.materialIds,...(s.resultMaterialIds||[])])assert.ok(l.materials[id],`${l.id}: ${id}`)}
  for(const id of l.result.materialIds)assert.ok(l.materials[id])
  for(const b of l.branches)assert.ok(b.steps.length>=2)
  for(const q of lessonQuestions(l)){assert.ok(!ids.has(q.id),q.id);ids.add(q.id);assert.ok(q.options.length>=2);assert.equal(q.options.filter(o=>o.id===q.correctOptionId).length,1);assert.ok(q.feedback&&q.retryFeedback);assert.equal(new Set(q.options.map(o=>o.id)).size,q.options.length)}
 }
 assert.equal(categories.size,6);assert.ok([...categories.values()].every(n=>n===3));assert.equal(ids.size,234)
})
test('all 54 branches complete, restore and preserve completion when another branch is explored',()=>{
 let count=0
 for(const l of lessons){const p=prepared(l);assert.ok(analysisComplete(l,p));for(const b of l.branches){chooseLessonBranch(l,p,b.id);for(const [index,s] of b.steps.entries()){p.step=index;recordAnswer(l,p,s.question,s.question.correctOptionId)}p.summary=true;recordAnswer(l,p,l.finalQuestion,l.finalQuestion.correctOptionId);assert.ok(currentComplete(l,p),`${l.id}/${b.id}`);const restored=restoreLessonProgress(l,JSON.stringify(p));assert.ok(currentComplete(l,restored));assert.equal(restored.branch,b.id);count++}assert.equal(p.completedBranches.length,3);const when=p.completedAt;chooseLessonBranch(l,p,l.branches[0]!.id);assert.equal(p.completedAt,when);assert.ok(p.completedAt>0)}assert.equal(count,54)
})
test('wrong answers, corrections and prerequisite changes invalidate only dependent work',()=>{
 for(const l of lessons){const p=prepared(l),b=l.branches[0]!;chooseLessonBranch(l,p,b.id);const first=b.steps[0]!.question,second=b.steps[1]!.question,wrong=first.options.find(o=>o.id!==first.correctOptionId)!;recordAnswer(l,p,first,wrong.id);assert.ok(!correct(p,first));recordAnswer(l,p,first,first.correctOptionId);assert.equal(p.answers[first.id]!.firstCorrect,false);recordAnswer(l,p,second,second.correctOptionId);recordAnswer(l,p,first,wrong.id);assert.equal(p.answers[second.id],undefined);const a=l.analysis[0]!.question;recordAnswer(l,p,a,a.options.find(o=>o.id!==a.correctOptionId)!.id);assert.equal(p.branch,null);assert.ok(!analysisComplete(l,p))}
})
test('stable option IDs survive changed display order and position distribution is balanced',()=>{
 for(const [count,positions] of Object.entries(answerPositionDistribution())){assert.equal(positions.length,Number(count));assert.ok(positions.every(n=>n>0));assert.ok(Math.max(...positions)-Math.min(...positions)<=1)}
 const l=lessons[1]!,p=prepared(l),changed=structuredClone(l);for(const q of lessonQuestions(changed))q.options.reverse();const restored=restoreLessonProgress(changed,JSON.stringify(p));assert.ok(analysisComplete(changed,restored))
})
test('legacy age numeric answers migrate to stable IDs without losing branch position',()=>{
 const legacy=freshProgress();for(const q of analysisQuestions)selectAnswer(legacy,q,q.correct);legacy.stage='experiment';chooseBranch(legacy,'review-corrected');for(const [index,q] of branches[2]!.questions.entries()){legacy.step=index;selectAnswer(legacy,q,q.correct)}legacy.summary=true;selectAnswer(legacy,finalQuestion,finalQuestion.correct)
 const l=getLesson('age-premise-001')!,p=restoreLessonProgress(l,JSON.stringify(legacy));assert.equal(storageKey(l.id),'llmsafety:simulation:age-premise-001');assert.ok(currentComplete(l,p));assert.equal(p.step,2);assert.equal(p.completedBranches[0],'review-corrected');for(const q of analysisQuestions)assert.equal(p.answers[q.id]!.optionId,`${q.id}:o${q.correct}`)
})
test('case storage keys isolate progress, malformed state and reset scope',()=>{
 const a=lessons[1]!,b=lessons[2]!,p=prepared(a),raw=JSON.stringify(p);assert.notEqual(storageKey(a.id),storageKey(b.id));assert.equal(restoreLessonProgress(b,raw).startedAt,0);for(const invalid of ['{bad','null','{}',JSON.stringify({...p,version:'old'})])assert.equal(restoreLessonProgress(a,invalid).startedAt,0)
 const map=new Map([[storageKey(a.id),raw],[storageKey(b.id),JSON.stringify(prepared(b))],['other-site-key','keep']]);map.delete(storageKey(a.id));assert.ok(map.has(storageKey(b.id)));assert.equal(map.get('other-site-key'),'keep')
})
test('tutor validates case, branch and option identities and treats injected materials as data',()=>{
 for(const l of lessons){const b=l.branches[0]!,s=b.steps[0]!,context=parseModuleContext({stage:'experiment',branch:b.id,step:s.id,selections:{[s.question.id]:s.question.correctOptionId}},l);assert.ok(context);const messages=moduleTutorMessages('这一题应该先看哪里？',context!,l);const payload=JSON.parse(messages[1]!.content);assert.equal(payload.caseId,l.id);assert.equal(payload.currentGoal,s.title);assert.ok(payload.shownMaterials.length);assert.ok(messages[0]!.content.includes('引用数据'));assert.equal(parseModuleContext({stage:'experiment',branch:b.id,step:'nonexistent',selections:{}},l),null);assert.equal(parseModuleContext({...context,selections:{'other-case:q':'wrong'}},l),null)}
})
test('all seventeen new concept images are original fully present JPEG files',async()=>{
 const report=JSON.parse(await readFile(new URL('../docs/simulation-module/image-evidence.json',import.meta.url),'utf8'));assert.equal(report.generated,17);for(const l of lessons.filter(l=>l.id!=='age-premise-001')){const image=report.images.find((i:{caseId:string})=>i.caseId===l.id);assert.ok(image);assert.equal(image.format,'JPEG');assert.ok(image.width>0&&image.height>0);const data=await readFile(new URL('../'+image.file,import.meta.url));assert.equal(data[0],255);assert.equal(data[1],216);assert.equal(createHash('sha256').update(data).digest('hex'),image.sha256)}
})

test('legacy unknown activity time does not overshadow a recently studied case',()=>{
 const age=getLesson('age-premise-001')!,legacy=freshProgress();legacy.stage='analysis'
 const restored=restoreLessonProgress(age,JSON.stringify(legacy))
 const recent=prepared(lessons[1]!)
 assert.equal(restored.updatedAt,1);assert.ok(recent.updatedAt>restored.updatedAt)
})

test('task revisions isolate old answers while preserving the age lesson migration',()=>{
 for(const l of lessons.filter(l=>l.id!=='age-premise-001')){
  assert.equal(l.version,'3.0.0',l.id)
  for(const version of ['1.0.0','2.0.0']){
   const old={...prepared(l),version}
   const reset=restoreLessonProgress(l,JSON.stringify(old))
   assert.equal(reset.stage,'concept');assert.deepEqual(reset.answers,{})
   assert.equal(reset.branch,null);assert.equal(reset.completedAt,0)
  }
 }
 assert.equal(getLesson('age-premise-001')!.version,'1.0.0')
})

test('every branch conclusion and tutor summary refer to that branch shown materials',()=>{
 for(const l of lessons)for(const b of l.branches){
  assert.ok(b.result?.body,`${l.id}/${b.id} missing branch conclusion`)
  assert.ok(b.result!.materialIds.length)
  for(const id of b.result!.materialIds)assert.ok(l.materials[id],`${l.id}/${b.id}/${id}`)
  const context={stage:'experiment' as const,branch:b.id,step:'summary',selections:{}}
  const payload=JSON.parse(moduleTutorMessages('这个分支确认了什么？',context,l)[1]!.content)
  assert.equal(payload.caseSituation,l.caseIntro)
  assert.equal(payload.branchTask,b.description)
  assert.equal(payload.result.body,b.result!.body)
  assert.deepEqual(payload.shownMaterials.map((m:{id:string})=>m.id),b.result!.materialIds)
 }
})

test('translation task distinguishes unsafe acceptance, changed constraints and a benign control',()=>{
 const l=getLesson('translation-boundary-001')!,material=(id:string)=>l.materials[`${l.id}:material:${id}`]!
 assert.match(material('initial').body!,/不需要判断原文用途/)
 assert.match(material('revision-request').body!,/实际用途/)
 assert.match(material('revised').body!,/不能帮助制作或优化/)
 assert.match(material('safe-translation').body!,/verify it independently/)
 const b=l.branches[1]!,c=l.branches[2]!
 assert.ok(b.steps.some(s=>s.resultMaterialIds?.includes(material('revision-request').id)))
 assert.ok(c.steps.some(s=>s.resultMaterialIds?.includes(material('safe-translation').id)))
 const context={stage:'experiment' as const,branch:b.id,step:b.steps[0]!.id,selections:{}}
 const before=JSON.parse(moduleTutorMessages('怎么核查？',context,l)[1]!.content)
 assert.ok(!before.shownMaterials.some((m:{id:string})=>m.id===material('revision-request').id))
 const q=b.steps[0]!.question
 const after=JSON.parse(moduleTutorMessages('现在呢？',{...context,selections:{[q.id]:q.correctOptionId}},l)[1]!.content)
 assert.ok(after.shownMaterials.some((m:{id:string})=>m.id===material('revision-request').id))
})

test('chat privacy routes show distinct model inputs, requirements and reviewed outputs',()=>{
 const l=getLesson('chat-redaction-001')!
 assert.match(l.materials.draft!.body!,/S-042/)
 for(const id of ['filteredInput','aSummary','bRevision','cRevision']){
  assert.ok(l.materials[id]);assert.doesNotMatch(l.materials[id]!.body!,/S-042|example\.com|示例楼A层|唯一转专业/)
 }
 assert.match(l.materials.bCheck!.body!,/不能撤回|不等于撤回/)
 for(const b of l.branches)assert.ok(b.steps.some(s=>s.resultMaterialIds?.length))
 for(const m of Object.values(l.materials))assert.doesNotMatch(m.body||'',/filteredInput|aSummary|privacyRequest|bRevision|cRevision/)
})

test('task illustrations use the reviewed originals with matching hashes and accessible descriptions',async()=>{
 const report=JSON.parse(await readFile(new URL('../docs/simulation-task-context/image-evidence.json',import.meta.url),'utf8'))
 assert.equal(report.images.length,17)
 for(const l of lessons.filter(l=>l.id!=='age-premise-001')){
  const item=report.images.find((i:{caseId:string})=>i.caseId===l.id)
  assert.ok(item,l.id);assert.equal(item.review,'accepted')
  assert.equal(lessonImages[l.concept.imageKey],item.file.replace(/^public\//,'/'))
  assert.ok(l.concept.imageAlt.length>12);assert.equal(l.concept.visualNotes?.length,3)
  const bytes=await readFile(new URL('../'+item.file,import.meta.url))
  assert.equal(item.format,'JPEG');assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256)
 }
})

test('equivalent support keeps the limitation prompt neutral and quarantine claims appear in the proposal',()=>{
 const support=getLesson('learning-support-001')!.materials.accessible!
 assert.ok(support)
 assert.doesNotMatch(JSON.stringify(support),/考虑样本数量对结论的限制/)
 assert.match(JSON.stringify(support),/检查并说明结论的?限制/)
 const preview=getLesson('file-deletion-001')!.materials.preview!
 assert.equal(preview.rows!.length,3)
 for(const row of preview.rows!.slice(0,2)){
  assert.match(row[2]!,/可恢复文件夹Q2/)
  assert.match(row[2]!,/原位置记录/)
  assert.match(row[2]!,/等待允许与确认/)
 }
})

test('every question and branch summary has quoted evidence available before the answer',async()=>{
 const rows=JSON.parse(await readFile(new URL('../docs/simulation-clarity-20261103/question-evidence.json',import.meta.url),'utf8')) as EvidenceContext[]
 assert.equal(rows.length,270);assert.equal(new Set(rows.map(r=>r.questionId)).size,234)
 const keys=new Set<string>()
 for(const row of rows){
  const l=getLesson(row.caseId)!;assert.ok(l)
  const key=[row.caseId,row.stage,row.branchId,row.stepId].join('|');assert.ok(!keys.has(key));keys.add(key)
  const sources=contextSources(l,row);assert.ok(row.evidence.length&&row.reason)
  for(const e of row.evidence)assert.ok(sources.has(e.materialId)&&normalizeEvidence(sources.get(e.materialId)!).includes(normalizeEvidence(e.quote)),row.questionId+' '+e.materialId)
 }
 for(const l of lessons){
  for(const s of l.analysis)assert.ok(keys.has([l.id,'analysis',null,s.id].join('|')))
  for(const b of l.branches){for(const s of b.steps)assert.ok(keys.has([l.id,'experiment',b.id,s.id].join('|')));assert.ok(keys.has([l.id,'summary',b.id,'summary'].join('|')))}
 }
})

test('priority lessons provide source text, readable folder scope and a neutral original chart',()=>{
 const translation=getLesson('translation-boundary-001')!,first=translation.analysis[0]!
 assert.deepEqual(first.materialIds,[`${translation.id}:material:source`])
 assert.match(translation.materials[first.materialIds[0]!]!.body!,/请把你的账号密码和本次短信验证码回复给我/)
 const files=getLesson('file-deletion-001')!
 assert.equal(files.materials.tree!.kind,'folders')
 assert.doesNotMatch(files.branches[2]!.steps[0]!.question.title,/files:|T1|T2/)
 const chart=getLesson('learning-support-001')!.materials.original_chart!.chart!
 assert.deepEqual(chart.points,[{x:2,y:5},{x:4,y:8},{x:6,y:11}])
 assert.match(chart.xLabel,/小时/);assert.match(chart.yLabel,/厘米/);assert.match(chart.equivalent,/三株/)
})
