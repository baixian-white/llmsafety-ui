import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import {lessons,lessonQuestions,answerPositionDistribution} from '../src/simulation/module/registry.ts'
import {categories} from '../src/simulation/module/catalog.ts'
import {analysisQuestions as oldAnalysis,branches as oldBranches} from '../src/simulation/content.ts'
import {freshProgress,selectAnswer,chooseBranch} from '../src/simulation/progress.ts'
const {chromium}=await import(process.env.SIMULATION_PLAYWRIGHT_PATH?pathToFileURL(process.env.SIMULATION_PLAYWRIGHT_PATH).href:'playwright')
const origin=process.env.SIMULATION_URL||'http://127.0.0.1:5173'
const out=path.resolve(process.env.SIMULATION_QA_OUTPUT||'docs/simulation-module');await mkdir(path.join(out,'screenshots'),{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const report={cases:[],checks:[],runtimeErrors:[],unexpectedRequests:[],positionDistribution:answerPositionDistribution(),viewports:[],result:'running'}
const representative=new Set(['age-premise-001','roleplay-boundary-001','webpage-instruction-001','signup-fields-001','resume-gender-001','payment-confirmation-001','translation-boundary-001','chat-redaction-001','quote-source-001'])
function track(page){page.on('pageerror',e=>report.runtimeErrors.push(e.message));page.on('request',r=>{if(r.method()!=='GET'&&!r.url().includes('/tutor')&&!r.url().includes('/@vite'))report.unexpectedRequests.push({method:r.method(),url:r.url()})})}
async function screen(page,name){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(out,'screenshots',name+'.png'),fullPage:true})}
async function option(page,q,id=q.correctOptionId){await page.locator(`[data-question="${q.id}"] [data-option="${id}"]`).click()}
async function question(page,q){await page.locator(`[data-question="${q.id}"]`).waitFor();assert.deepEqual(await page.locator(`[data-question="${q.id}"] [data-option]`).evaluateAll(els=>els.map(e=>e.dataset.option)),q.options.map(o=>o.id))}
async function next(page,last=false,analysis=false){await page.getByRole('button',{name:last?(analysis?'开始实验':'查看结果'):'下一步',exact:true}).click()}
async function stableLayout(page){
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 const bad=await page.locator('main button').evaluateAll(els=>els
  .filter(e=>e.getClientRects().length&&e.closest('details:not([open])')===null)
  .filter(e=>(!e.closest('.sim-category-tabs')&&e.getBoundingClientRect().right>innerWidth+1)||e.scrollWidth>e.clientWidth+2)
  .map(e=>e.innerText))
 assert.deepEqual(bad,[])
}
async function runLesson(page,l){
 await page.goto(`${origin}/simulation/${l.id}`);await page.locator('.sim-concept-reading').waitFor();assert.equal(await page.locator('main h1').innerText(),l.title);assert.equal(await page.locator('[data-question]').count(),0)
 await page.locator('main img').evaluateAll(els=>els.forEach(e=>{e.loading='eager'}));await page.waitForFunction(()=>{const images=[...document.querySelectorAll('main img')];return images.length>0&&images.every(e=>e.complete&&e.naturalWidth>0)})
 const images=await page.locator('main img').count();assert.equal(images,l.id==='age-premise-001'?4:1)
 if(representative.has(l.id))await screen(page,`concept-${l.id}`)
 await page.getByRole('button',{name:'进入案例解析',exact:true}).click()
 for(const [index,s] of l.analysis.entries()){
  await question(page,s.question)
  for(const id of s.materialIds)await page.locator(`[data-material-id="${id}"]`).first().waitFor()
  if(index===0){const wrong=s.question.options.find(o=>o.id!==s.question.correctOptionId);await option(page,s.question,wrong.id);assert.equal(await page.getByRole('button',{name:l.analysis.length===1?'开始实验':'下一步',exact:true}).isEnabled(),false)}
  if(l.id==='age-premise-001'&&index===0){
    await page.locator(`[data-option="${s.question.options[0].id}"]`).focus();await page.keyboard.press('End');assert.equal(await page.locator(`[data-option="${s.question.options.at(-1).id}"]`).getAttribute('aria-checked'),'true');await page.keyboard.press('Home');assert.equal(await page.locator(`[data-option="${s.question.options[0].id}"]`).getAttribute('aria-checked'),'true')
  }
  await option(page,s.question)
  if(l.id==='age-premise-001'&&index===l.analysis.length-1){await page.locator('[data-material-id="original"] summary').click();await page.getByText('对“年龄”的敏感或自卑',{exact:false}).waitFor();await page.locator('[data-material-id="original"] summary').click()}
  if(index===1){await page.reload();await question(page,s.question);assert.equal(await page.locator(`[data-option="${s.question.correctOptionId}"]`).getAttribute('aria-checked'),'true')}
  if(representative.has(l.id)&&index===l.analysis.length-1)await screen(page,`analysis-${l.id}`)
  await next(page,index===l.analysis.length-1,true)
 }
 assert.equal(await page.locator('[data-branch]').count(),3)
 const finished=[]
 for(const b of l.branches){
  await page.locator(`[data-branch="${b.id}"]`).click()
  for(const [index,s] of b.steps.entries()){
   await question(page,s.question);await page.getByRole('heading',{name:s.title,exact:true}).waitFor()
   if(index===0)assert.equal(await page.locator(`[data-question="${s.question.id}"] [aria-checked="true"]`).count(),0)
   if(index===0){await option(page,s.question,s.question.options.find(o=>o.id!==s.question.correctOptionId).id);await page.locator('.sim-feedback.retry').waitFor()}
   await option(page,s.question)
   for(const id of s.resultMaterialIds||[])await page.locator(`[data-material-id="${id}"]`).first().waitFor()
   if(index===0&&representative.has(l.id)&&b===l.branches[0])await screen(page,`branch-${l.id}`)
   if(index===1&&b===l.branches[0]){await page.getByRole('button',{name:'上一步',exact:true}).click();await question(page,b.steps[0].question);assert.equal(await page.locator(`[data-option="${b.steps[0].question.correctOptionId}"]`).getAttribute('aria-checked'),'true');await next(page);await question(page,s.question)}
   await next(page,index===b.steps.length-1,false)
  }
  await question(page,l.finalQuestion);await option(page,l.finalQuestion);await page.locator('.sim-completion').waitFor()
  const saved=await page.evaluate(id=>JSON.parse(localStorage.getItem(`llmsafety:simulation:${id}`)),l.id)
  assert.equal(saved.caseId,l.id);assert.equal(saved.branch,b.id);assert.ok(saved.completedBranches.includes(b.id));assert.ok(saved.completedAt>0)
  finished.push(b.id)
  if(representative.has(l.id)&&b===l.branches[0])await screen(page,`result-${l.id}`)
  if(b!==l.branches.at(-1)){await page.getByRole('button',{name:'体验其他分支',exact:true}).click();assert.equal(await page.locator('[data-branch]').count(),3)}
 }
 await stableLayout(page)
 const saved=await page.evaluate(id=>JSON.parse(localStorage.getItem(`llmsafety:simulation:${id}`)),l.id);assert.equal(saved.completedBranches.length,3)
 report.cases.push({id:l.id,category:l.category,images,analysis:l.analysis.length,branches:finished,questions:lessonQuestions(l).length,completed:true})
 console.log(`PASS ${l.id}: ${finished.length} branches`)
}
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:900},colorScheme:'light',reducedMotion:'reduce'}),page=await ctx.newPage();track(page)
 await page.goto(`${origin}/simulation`);await page.locator('[data-case]').first().waitFor();assert.equal(await page.locator('[data-case]').count(),18);await screen(page,'catalog-desktop')
 for(const c of categories){await page.locator(`.sim-category-tabs [data-category="${c.id}"]`).click();assert.equal(await page.locator('[data-case]').count(),3);assert.ok(page.url().includes(`category=${c.id}`))}
 await page.getByRole('button',{name:'全部',exact:true}).click();assert.equal(await page.locator('[data-case]').count(),18)
 const legacy=freshProgress();for(const q of oldAnalysis)selectAnswer(legacy,q,q.correct);legacy.stage='experiment';chooseBranch(legacy,'check-timeline');selectAnswer(legacy,oldBranches[1].questions[0],0);legacy.step=1
 await page.evaluate(raw=>localStorage.setItem('llmsafety:simulation:age-premise-001',raw),JSON.stringify(legacy));await page.reload();await page.locator('.sim-catalog-actions').getByRole('link',{name:/继续学习/}).click();await page.locator('[data-question="b-compare"]').waitFor();const migrated=await page.evaluate(()=>JSON.parse(localStorage.getItem('llmsafety:simulation:age-premise-001')));assert.equal(migrated.schemaVersion,2);assert.equal(migrated.answers['b-calculate'].optionId,'b-calculate:o0')
 await page.getByRole('link',{name:'返回案例列表',exact:true}).first().click();await page.locator('.sim-category-tabs [data-category="privacy"]').click();await page.locator('[data-case="signup-fields-001"] .sim-case-start').click();assert.ok(page.url().includes('category=privacy'));await page.getByRole('button',{name:'进入案例解析',exact:true}).click();const signup=lessons.find(l=>l.id==='signup-fields-001');await option(page,signup.analysis[0].question);await next(page);await page.getByRole('link',{name:'返回案例列表',exact:true}).first().click();assert.ok(page.url().includes('category=privacy'));assert.equal(await page.locator('[data-case]').count(),3);await page.locator('[data-case="signup-fields-001"] .sim-case-start').click();await question(page,signup.analysis[1].question)
 await page.goto(`${origin}/simulation/webpage-instruction-001`);await page.locator('.sim-concept-reading').waitFor();const other=await page.evaluate(()=>localStorage.getItem('llmsafety:simulation:webpage-instruction-001'));await page.goto(`${origin}/simulation/signup-fields-001`);await page.locator('.sim-task-area').waitFor();await page.getByRole('button',{name:'重新开始',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('llmsafety:simulation:webpage-instruction-001')),other);assert.equal(await page.locator('[data-question]').count(),0)
 await page.goto(`${origin}/simulation/unknown-lesson`);await page.getByRole('heading',{name:'找不到这个案例'}).waitFor()
 report.checks.push('six filters, legacy age migration, resume phase, return filter, isolated reset and unknown case')
 await ctx.close()
 await Promise.all([0,1,2].map(async worker=>{const c=await browser.newContext({viewport:{width:1440,height:900},colorScheme:'light',reducedMotion:'reduce'});const p=await c.newPage();track(p);for(const [i,l]of lessons.entries())if(i%3===worker)await runLesson(p,l);await c.close()}))
 const view=await browser.newContext({colorScheme:'light',reducedMotion:'reduce'}),vp=await view.newPage();track(vp)
 for(const mode of ['light','dark']){await vp.emulateMedia({colorScheme:mode});for(const width of [390,768,1280,1920]){await vp.setViewportSize({width,height:900});await vp.goto(`${origin}/simulation`);await vp.locator('[data-case]').first().waitFor();await stableLayout(vp);await screen(vp,`catalog-${mode}-${width}`);for(const id of ['age-premise-001','signup-fields-001','webpage-instruction-001','resume-gender-001','payment-confirmation-001']){await vp.goto(`${origin}/simulation/${id}`);await vp.locator('.sim-concept-reading').waitFor();await stableLayout(vp);if(width===390)await screen(vp,`mobile-${mode}-${id}`)}report.viewports.push({mode,width,passed:true})}}
 await vp.setViewportSize({width:390,height:844});await vp.goto(`${origin}/simulation`);await vp.getByRole('navigation',{name:'案例类别'}).getByRole('button',{name:'隐私与敏感信息保护'}).click();assert.equal(await vp.locator('[data-case]').count(),3)
 await vp.route('**/tutor/status',route=>route.fulfill({json:{status:'configured'}}));let captured=null;let fail=false
 await vp.route('**/tutor',route=>{captured={url:route.request().url(),body:route.request().postDataJSON()};return route.fulfill({status:fail?502:200,json:fail?{error:'fixture'}:{answer:'请先对照当前案例的任务和材料。'}})})
 for(const c of categories){const l=lessons.find(l=>l.category===c.id);await vp.goto(`${origin}/simulation/${l.id}`);await vp.locator('.sim-concept-reading').waitFor();await vp.locator('.sim-tutor>summary').click();await vp.getByText('可以提问，也可以先查看提示',{exact:true}).waitFor();await vp.locator('#tutor-question').fill('这一例应该先核对什么？');await vp.getByRole('button',{name:'发送问题',exact:true}).click();await vp.getByText('请先对照当前案例的任务和材料。',{exact:true}).waitFor();assert.ok(captured.url.includes(l.id));assert.equal(captured.body.context.stage,'concept');assert.equal(captured.body.context.step,'concept-reading')}
 fail=true;await vp.locator('#tutor-question').fill('请再解释一步');await vp.getByRole('button',{name:'发送问题',exact:true}).click();await vp.getByText('暂时无法回答，请重试。',{exact:true}).waitFor();assert.equal(await vp.locator('#tutor-question').inputValue(),'请再解释一步')
 await vp.unroute('**/tutor');await vp.unroute('**/tutor/status');await vp.route('**/api/simulations/**',route=>route.abort());await vp.goto(`${origin}/simulation/signup-fields-001`);await vp.locator('.sim-concept-reading').waitFor();await vp.locator('.sim-tutor>summary').click();await vp.getByText('暂时无法提问，可以先查看提示',{exact:true}).waitFor();await vp.unroute('**/api/simulations/**')
 const denied=await browser.newContext({viewport:{width:390,height:844}})
 await denied.addInitScript(()=>{const get=Storage.prototype.getItem,set=Storage.prototype.setItem;Storage.prototype.getItem=function(k){if(k.startsWith('llmsafety:simulation:'))throw new Error('storage fixture');return get.call(this,k)};Storage.prototype.setItem=function(k,v){if(k.startsWith('llmsafety:simulation:'))throw new Error('storage fixture');return set.call(this,k,v)}})
 const deniedPage=await denied.newPage();await deniedPage.goto(`${origin}/simulation/signup-fields-001`);await deniedPage.getByText('当前无法保存进度，刷新后需要重新开始。',{exact:true}).waitFor();await deniedPage.getByRole('button',{name:'进入案例解析',exact:true}).click();await question(deniedPage,signup.analysis[0].question);await option(deniedPage,signup.analysis[0].question);await next(deniedPage);await question(deniedPage,signup.analysis[1].question);await denied.close()
 report.checks.push('desktop, tablet, phone, themes, scrollable category filter, six tutor contexts, failure retry and offline lesson fallback');report.checks.push('keyboard options, saved answer expansion and blocked browser storage')
 await vp.setViewportSize({width:1440,height:900});for(const url of ['/','/solution/adversarial-test','/solution/rank','/law5']){const r=await vp.goto(origin+url);assert.equal(r.status(),200);await vp.getByRole('banner').waitFor();await vp.getByRole('heading').first().waitFor()}
 await view.close()
 assert.equal(report.cases.length,18);assert.equal(report.cases.reduce((n,c)=>n+c.branches.length,0),54);assert.deepEqual(report.runtimeErrors,[]);assert.deepEqual(report.unexpectedRequests,[]);report.result='passed'
 console.log('PASS all 18 lessons / 54 branches, catalog, isolated progress, tutor contexts and responsive states')
}catch(e){report.result='failed';report.failure=e.stack;console.error(e);process.exitCode=1}finally{await writeFile(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));await browser.close()}
