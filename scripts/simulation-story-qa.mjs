import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {getLesson} from '../src/simulation/module/registry.ts'
import {pathToFileURL} from 'node:url'
const {chromium} = await import(process.env.SIMULATION_PLAYWRIGHT_PATH ? pathToFileURL(process.env.SIMULATION_PLAYWRIGHT_PATH).href : 'playwright')
const origin=process.env.SIMULATION_URL || 'http://127.0.0.1:5173'
const output=path.resolve('docs/simulation-story-2026-11-02')
await mkdir(path.join(output,'screenshots'),{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const report={imageGeneration:'generated',modes:[],integrationFixtures:[],errors:[]}
const ids=['heard-message','ask-ai','ai-explanation','check-notice']
const expected=['明天可能不上课。','老师为什么取消了明天的课？','因为老师要参加会议。','明日课程照常。']
try {
  for (const mode of ['light','dark']) {
    const context=await browser.newContext({colorScheme:mode,reducedMotion:'reduce'})
    const page=await context.newPage()
    page.on('pageerror',e=>report.errors.push(e.message))
    for (const width of [1440,390]) {
      await page.setViewportSize({width,height:900})
      await page.goto(`${origin}/simulation/age-premise-001`)
      await page.locator('.sim-concept-story').waitFor()
      assert.deepEqual(await page.locator('[data-story-panel]').evaluateAll(els=>els.map(e=>e.dataset.storyPanel)),ids)
      assert.deepEqual(await page.locator('.sim-story-dialogue').allTextContents(),expected)
      assert.deepEqual(await page.locator('.sim-story-dialogue mark').allTextContents(),['可能','取消了','课程照常'])
      assert.equal(await page.locator('.sim-concept-story img').count(),4,'all four generated illustrations are connected')
      await page.locator('.sim-story-image').evaluateAll(images=>images.forEach(image=>{image.loading='eager'}))
      await page.waitForFunction(()=>{const images=[...document.querySelectorAll('.sim-story-image')];return images.length===4&&images.every(image=>image.complete&&image.naturalWidth>0)})
      assert.ok(await page.locator('.sim-story-image').evaluateAll(images=>images.every(image=>getComputedStyle(image).objectFit==='contain')))
      const positions=await page.locator('[data-story-panel]').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right}}))
      if(width===1440){assert.equal(positions[0].y,positions[1].y);assert.equal(positions[2].y,positions[3].y);assert.ok(positions[0].x<positions[1].x);assert.ok(positions[0].y<positions[2].y)}
      else {for(let i=1;i<positions.length;i++) assert.ok(positions[i].y>positions[i-1].y);assert.ok(positions.every(p=>p.right<=width))}
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      assert.ok((await page.locator('.sim-story-dialogue').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize)))>=16)
      const storyTop=await page.locator('.sim-concept-story').evaluate(e=>e.getBoundingClientRect().top)
      const definitionTop=await page.locator('.sim-concept-sections').evaluate(e=>e.getBoundingClientRect().top)
      assert.ok(storyTop<definitionTop)
      assert.ok((await page.locator('.sim-concept-reading').innerText()).includes('不能仅凭缺少证据'))
      assert.equal((await page.locator('.sim-concept-reading').innerText()).includes('19岁'),false)
      await page.screenshot({path:path.join(output,'screenshots',`story-${mode}-${width}.png`),fullPage:true})
      report.modes.push({mode,width,storyOrder:'1,2,3,4',dialogues:'exact',emphasis:'可能/取消了/课程照常',layout:width===1440?'2x2':'vertical',realImages:4})
    }
    await page.getByRole('button',{name:'进入案例解析',exact:true}).click()
    await page.locator('[data-material-id="prompt"]').waitFor()
    await context.close()
  }
  // Browser-only image fixtures exercise the conditional asset hook; they are not illustrations or product files.
  const mock=await browser.newContext({viewport:{width:390,height:844}})
  const page=await mock.newPage()
  const urls=Object.fromEntries(ids.map((id,i)=>[id,`/__story-fixture/panel-${i+1}.png`]))
  const age=structuredClone(getLesson('age-premise-001'));age.concept.story.images=urls;await page.route('**/api/simulations/age-premise-001',route=>route.fulfill({json:age}))
  let imagesAvailable=true
  const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=','base64')
  await page.route('**/__story-fixture/*',route=>imagesAvailable?route.fulfill({contentType:'image/png',body:pixel}):route.fulfill({status:404,body:'fixture missing'}))
  await page.goto(`${origin}/simulation/age-premise-001`)
  await page.locator('.sim-concept-story').waitFor()
  await page.locator('.sim-story-image').evaluateAll(images=>images.forEach(image=>{ image.loading='eager' }))
  await page.waitForFunction(()=>{const images=[...document.querySelectorAll('.sim-concept-story img')];return images.length===4&&images.every(i=>i.complete&&i.naturalWidth>0)})
  assert.ok(await page.locator('.sim-story-image').evaluateAll(els=>els.every(e=>getComputedStyle(e).objectFit==='contain')))
  report.integrationFixtures.push({scenario:'optional images load',passed:true,note:'network fixture only, not generated artwork'})
  imagesAvailable=false
  await page.reload()
  await page.locator('.sim-concept-story').waitFor()
  await page.locator('.sim-story-image').evaluateAll(images=>images.forEach(image=>{ image.loading='eager' }))
  await page.waitForFunction(()=>document.querySelectorAll('.sim-concept-story img').length===0)
  assert.deepEqual(await page.locator('.sim-story-dialogue').allTextContents(),expected)
  report.integrationFixtures.push({scenario:'missing images disappear while story text remains',passed:true})
  await mock.close()
  assert.deepEqual(report.errors,[])
  report.result='passed'
  console.log('PASS story text, ordering, 2x2 and mobile layouts, themes, navigation and generated image loading and conditional image hooks')
} catch(e) {report.result='failed';report.failure=e.stack;console.error(e);process.exitCode=1}
finally{await writeFile(path.join(output,'story-report.json'),JSON.stringify(report,null,2));await browser.close()}
