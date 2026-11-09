import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'

const origin=process.env.DEPLOY_URL
const out=process.env.DEPLOY_REPORT_DIR
const allCases=process.env.DEPLOY_ALL_CASES==='1'
if(!origin||!out)throw new Error('Set DEPLOY_URL and DEPLOY_REPORT_DIR')
const {chromium}=await import(process.env.SIMULATION_PLAYWRIGHT_PATH?pathToFileURL(process.env.SIMULATION_PLAYWRIGHT_PATH).href:'playwright')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const report={origin,startedAt:new Date().toISOString(),result:'running',checks:[],errors:[],failedRequests:[]}
const http=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(15000)});assert.equal(r.status,200,url);return r.json()}
const imagesLoaded=async page=>{
 await page.locator('main img').evaluateAll(imgs=>Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()})))
}
try{
 const catalog=await http(origin+'/api/simulations')
 assert.equal(catalog.cases.length,18)
 const lessons=[]
 for(const entry of catalog.cases){const lesson=await http(origin+'/api/simulations/'+entry.id);assert.equal(lesson.id,entry.id);lessons.push(lesson)}
 report.checks.push('All 18 case APIs return matching case IDs')
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:960},colorScheme:width===1440?'light':'dark',reducedMotion:'reduce'})
  const page=await context.newPage()
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('requestfailed',r=>report.failedRequests.push({url:r.url(),error:r.failure()?.errorText}))
  const response=await page.goto(origin+'/simulation')
  assert.equal(response.status(),200)
  await page.locator('[data-case]').first().waitFor()
  assert.equal(await page.locator('[data-case]').count(),18)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'catalog horizontal overflow')
  await page.screenshot({path:path.join(out,`catalog-${width}.png`),fullPage:true})
  for(const category of [...new Set(catalog.cases.map(c=>c.category))]){
   await page.goto(origin+`/simulation?category=${category}`)
   await page.locator(`[data-foundation="${category}"]`).waitFor()
   assert.equal(await page.locator('[data-case]').count(),3)
   await imagesLoaded(page)
   assert.equal(await page.locator('.sim-foundation-visual img').count(),1)
   assert.equal(await page.locator('#source-example-check').isVisible(),false)
   await page.getByRole('button',{name:'查看核对过程',exact:true}).click()
   await page.locator('#source-example-check:visible').waitFor()
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${category} foundation horizontal overflow`)
   if(category==='hallucination')await page.screenshot({path:path.join(out,`foundation-${width}.png`),fullPage:true})
   await page.getByRole('button',{name:'收起基础讲解',exact:true}).click()
   await page.reload()
   assert.equal(await page.locator('#foundation-content').isVisible(),false)
   await page.getByRole('button',{name:'查看基础讲解',exact:true}).focus()
   await page.keyboard.press('Enter')
   await page.locator('#foundation-content:visible').waitFor()
  }
  report.checks.push({width,categories:6,images:true,disclosureAndReload:true})
  const selected=allCases&&width===1440?lessons:lessons.filter(l=>l.id===(width===1440?'age-premise-001':'file-deletion-001'))
  for(const lesson of selected){
  const id=lesson.id
  await page.goto(origin+'/simulation')
  const card=page.locator(`[data-case="${id}"]`)
  assert.equal(await card.getByRole('link').count(),1)
  await card.getByRole('link').click()
  await page.locator('.sim-concept-reading').waitFor()
  await imagesLoaded(page)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'lesson horizontal overflow')
  if(id==='age-premise-001'||id==='file-deletion-001')await page.screenshot({path:path.join(out,`concept-${width}.png`),fullPage:true})
  await page.getByRole('button',{name:'进入案例解析',exact:true}).click()
  for(const [index,step]of lesson.analysis.entries()){
   await page.locator(`[data-question="${step.question.id}"]`).waitFor()
   await page.locator(`[data-option="${step.question.correctOptionId}"]`).click()
   if(index===0){await page.reload();await page.locator(`[data-option="${step.question.correctOptionId}"][aria-checked="true"]`).waitFor()}
   await page.getByRole('button',{name:index===lesson.analysis.length-1?'开始实验':'下一步',exact:true}).click()
  }
  for(const branch of lesson.branches){
   await page.locator(`[data-branch="${branch.id}"]`).click()
   for(const[index,step]of branch.steps.entries()){
    await page.locator(`[data-question="${step.question.id}"]`).waitFor()
    await page.locator(`[data-option="${step.question.correctOptionId}"]`).click()
    await page.getByRole('button',{name:index===branch.steps.length-1?'查看结果':'下一步',exact:true}).click()
   }
   await page.locator(`[data-question="${lesson.finalQuestion.id}"]`).waitFor()
   await page.locator(`[data-option="${lesson.finalQuestion.correctOptionId}"]`).click()
   await page.locator('.sim-completion').waitFor()
   await page.reload()
   await page.locator('.sim-completion').waitFor()
   await page.getByRole('button',{name:'体验其他分支',exact:true}).click()
  }
  if(id==='age-premise-001'||id==='file-deletion-001')await page.screenshot({path:path.join(out,`completed-${width}.png`),fullPage:true})
  const stored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),`llmsafety:simulation:${id}`)
  assert.equal(stored.completedBranches.length,3)
  const status=await http(origin+`/api/simulations/${id}/tutor/status`)
  report.checks.push({width,caseId:id,branches:3,refreshRestore:true,tutorStatus:status.status})
  console.log(`PASS ${id} ${width}: three branches and progress restoration`)
  }
  await context.close()
 }
 const homeContext=await browser.newContext()
 const home=await homeContext.newPage()
 home.on('pageerror',e=>report.errors.push(e.message))
 assert.equal((await home.goto(origin+'/')).status(),200)
 await home.getByRole('heading',{name:'以教育之力，筑牢人工智能防线',exact:true}).waitFor()
 await home.screenshot({path:path.join(out,'home.png'),fullPage:true})
 await homeContext.close()
 assert.deepEqual(report.errors,[])
 assert.deepEqual(report.failedRequests,[])
 report.result='passed'
 console.log(JSON.stringify(report,null,2))
}catch(error){report.result='failed';report.failure=String(error.stack||error);console.error(report.failure);process.exitCode=1}
finally{report.finishedAt=new Date().toISOString();await writeFile(path.join(out,'browser-report.json'),JSON.stringify(report,null,2));await browser.close()}
