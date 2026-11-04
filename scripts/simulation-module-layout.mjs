import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import {getLesson} from '../src/simulation/module/registry.ts'
import {freshLessonProgress,recordAnswer,chooseLessonBranch,storageKey} from '../src/simulation/module/progress.ts'
const {chromium}=await import(process.env.SIMULATION_PLAYWRIGHT_PATH?pathToFileURL(process.env.SIMULATION_PLAYWRIGHT_PATH).href:'playwright')
const browser=await chromium.launch({channel:'msedge',headless:true}),origin=process.env.SIMULATION_URL||'http://127.0.0.1:5173'
const out=path.resolve(process.env.SIMULATION_QA_OUTPUT||'docs/simulation-module'),checks=[],failures=[],errors=[]
await mkdir(path.join(out,'screenshots'),{recursive:true})
function fixture(l,state){const p=freshLessonProgress(l);for(const s of l.analysis)recordAnswer(l,p,s.question,s.question.correctOptionId);p.analysisStep=l.analysis.length-1;p.stage=state==='analysis'?'analysis':'experiment';if(state!=='analysis'){const b=l.branches[1];chooseLessonBranch(l,p,b.id);if(state==='result'){for(const [i,s]of b.steps.entries()){p.step=i;recordAnswer(l,p,s.question,s.question.correctOptionId)}p.summary=true;recordAnswer(l,p,l.finalQuestion,l.finalQuestion.correctOptionId)}else{recordAnswer(l,p,b.steps[0].question,b.steps[0].question.correctOptionId);p.step=1;const q=b.steps[1].question;recordAnswer(l,p,q,q.options.find(o=>o.id!==q.correctOptionId).id)}}return p}
function inspect() {
  const root = document.querySelector('.simulation-page')
  const visible = e => { const closed=e.closest('details:not([open])'); return e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && (!closed || closed.querySelector(':scope>summary')?.contains(e)) }
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1
  const c = canvas.getContext('2d', { willReadFrequently: true })
  const rgb = v => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); const a = c.getImageData(0, 0, 1, 1).data; return [...a].map((x, i) => i === 3 ? x / 255 : x) }
  const composite = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3]))
  const bg = e => { const colors = []; for (let el = e; el; el = el.parentElement) colors.push(rgb(getComputedStyle(el).backgroundColor)); let result = [255,255,255]; for (const x of colors.reverse()) result = composite(x, result); return result }
  const luminance = a => a.map(x => { const v = x / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((n, x, i) => n + x * [.2126,.7152,.0722][i], 0)
  const contrast = (a,b) => { const x=luminance(a),y=luminance(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05) }
  let minContrast = 100, textNodes = 0
  const contrastIssues = [], clips = [], wrappedControls = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n; n=walker.nextNode();) {
    const e=n.parentElement
    if (!n.textContent.trim() || !visible(e) || e.closest('script,style,[disabled]') || (e.closest('.sim-material-table thead') && getComputedStyle(e.closest('thead')).clipPath!=='none')) continue
    const s=getComputedStyle(e), background=bg(e), color=composite(rgb(s.color),background)
    const ratio=contrast(color,background), size=parseFloat(s.fontSize), required=size>=24 || (size>=18.66 && parseFloat(s.fontWeight)>=700) ? 3 : 4.5
    textNodes++; minContrast=Math.min(minContrast,ratio)
    if (ratio + .02 < required) contrastIssues.push({text:n.textContent.trim().slice(0,45),ratio,required})
    const range=document.createRange(); range.selectNodeContents(n)
    for (const r of range.getClientRects()) if (r.right>innerWidth+1 || r.left < -1) clips.push({text:n.textContent.trim().slice(0,45),left:r.left,right:r.right})
  }
  for (const e of root.querySelectorAll('button')) if (visible(e) && (e.scrollWidth>e.clientWidth+2 || e.getBoundingClientRect().right>innerWidth+1)) wrappedControls.push({text:e.innerText,width:e.clientWidth,scroll:e.scrollWidth})
  const bodyText=root.innerText
  return {minContrast:Number(minContrast.toFixed(2)),textNodes,contrastIssues,clips,wrappedControls,overflow:document.documentElement.scrollWidth>innerWidth,metadataLeak:/(TUTOR_API_KEY|src[\\/]simulation|source_file_sha256|生成参数|awaiting_parameter)/.test(bodyText)}
}
try {
 for(const mode of ['light','dark']){
  const c=await browser.newContext({colorScheme:mode,reducedMotion:'reduce'}),page=await c.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/simulation');await page.locator('[data-case]').first().waitFor()
  for(const width of [320,390,1440]){
   await page.setViewportSize({width,height:900})
   const ids=width===320?['age-premise-001','payment-confirmation-001','file-deletion-001','attachment-metadata-001']:['age-premise-001','roleplay-boundary-001','webpage-instruction-001','signup-fields-001','resume-gender-001','payment-confirmation-001']
   for(const id of ids){const l=getLesson(id);for(const state of ['analysis','branch','result']){
    const p=fixture(l,state);await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:storageKey(id),value:JSON.stringify(p)});await page.goto(`${origin}/simulation/${id}`);await page.locator('[data-question]').waitFor();if(state==='result')await page.locator('.sim-completion').waitFor()
    const result=await page.evaluate(inspect);checks.push({mode,width,id,state,...result});if(result.contrastIssues.length||result.clips.length||result.wrappedControls.length||result.overflow||result.metadataLeak)failures.push({mode,width,id,state,...result})
    if(width===390&&['payment-confirmation-001','signup-fields-001','webpage-instruction-001'].includes(id))await page.screenshot({path:path.join(out,'screenshots',`phone-${mode}-${state}-${id}.png`),fullPage:true})
   }}
  }
  await page.setViewportSize({width:375,height:812});const l=getLesson('payment-confirmation-001'),saved=fixture(l,'result');await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:storageKey(l.id),value:JSON.stringify(saved)});await page.goto(`${origin}/simulation/${l.id}`);await page.locator('.sim-completion').waitFor()
  await page.locator('.sim-tutor>summary').click();await page.getByRole('button',{name:'收起帮助',exact:true}).waitFor();const bounds=await page.locator('.sim-tutor>summary').boundingBox();assert.ok(await page.evaluate(b=>{const e=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return !!e?.closest('.sim-tutor>summary')},bounds));await page.screenshot({path:path.join(out,'screenshots',`review-help-fixed-${mode}.png`),fullPage:true});await page.getByRole('button',{name:'收起帮助',exact:true}).click();assert.equal(await page.locator('.sim-tutor').getAttribute('open'),null)
  await page.locator('.sim-tutor>summary').focus();await page.keyboard.press('Enter');assert.notEqual(await page.locator('.sim-tutor').getAttribute('open'),null);await page.keyboard.press('Escape');assert.equal(await page.locator('.sim-tutor').getAttribute('open'),null)
  const before=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey(l.id));await page.getByRole('button',{name:'重新开始',exact:true}).click();await page.getByRole('button',{name:'撤销重新开始',exact:true}).waitFor();assert.equal(await page.locator('[data-question]').count(),0);await page.screenshot({path:path.join(out,'screenshots',`review-reset-undo-${mode}.png`),fullPage:true});await page.getByRole('button',{name:'撤销重新开始',exact:true}).click();await page.locator('.sim-completion').waitFor();const after=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey(l.id));assert.deepEqual(after.answers,before.answers);assert.deepEqual(after.completedBranches,before.completedBranches);assert.equal(after.completedAt,before.completedAt)
  checks.push({mode,width:375,id:l.id,state:'help close, Escape and restart undo',passed:true});await c.close()
 }
 assert.deepEqual(errors,[]);assert.equal(failures.length,0,JSON.stringify(failures.map(f=>({mode:f.mode,width:f.width,id:f.id,state:f.state,contrast:f.contrastIssues,clips:f.clips,controls:f.wrappedControls}))));console.log(`PASS ${checks.length} focused material/layout/contrast states and review repairs`)
}catch(e){console.error(e);process.exitCode=1;failures.push({error:e.stack})}finally{await writeFile(path.join(out,'layout-report.json'),JSON.stringify({checks,failures,errors},null,2));await browser.close()}
