import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'

test('HTTP tutor adapter: configuration, validation, upstream failure and isolated answer', async () => {
  let upstreamMode = 'success'
  let received: { messages: { role: string; content: string }[] } | undefined
  const upstream = createServer(async (req, res) => {
    assert.equal(req.headers.authorization, 'Bearer simulation-test-placeholder')
    const chunks = []
    for await (const c of req) chunks.push(c)
    received = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    res.setHeader('Content-Type', 'application/json')
    if (upstreamMode === 'failure') { res.writeHead(500); return res.end(JSON.stringify({ error: 'private upstream diagnostic' })) }
    if (upstreamMode === 'empty') return res.end(JSON.stringify({ choices: [] }))
    res.end(JSON.stringify({ choices: [{ message: { content: '接口桩答复：请核对时间点。' } }] }))
  })
  upstream.listen(0, '127.0.0.1'); await once(upstream, 'listening')
  const reserve = createServer(); reserve.listen(0, '127.0.0.1'); await once(reserve, 'listening')
  const port = (reserve.address() as AddressInfo).port
  await new Promise<void>(resolve => reserve.close(() => resolve()))
  const child = spawn(process.execPath, ['--experimental-strip-types', 'server/index.ts'], {
    cwd: new URL('..', import.meta.url), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    env: { ...process.env, SIMULATION_PORT: String(port), TUTOR_MODEL: 'test-fixture', TUTOR_API_KEY: 'simulation-test-placeholder', TUTOR_API_BASE_URL: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}/v1` },
  })
  try {
    await Promise.race([
      new Promise<void>((resolve, reject) => { child.once('error', reject); child.once('exit', code => reject(new Error(`API test process exited ${code}`))); child.stdout.on('data', chunk => { if (chunk.toString().includes('Simulation API:')) resolve() }) }),
      new Promise<never>((_, reject) => { const timer = setTimeout(() => reject(new Error('API test startup timeout')), 10000); timer.unref() }),
    ])
    const base = `http://127.0.0.1:${port}/api/simulations/age-premise-001`
    assert.deepEqual(await (await fetch(`${base}/tutor/status`)).json(), { status: 'configured' })
    const before = await (await fetch(base)).text()
    const body = { question: '如何核对？', context: { stage: 'experiment', branch: 'check-timeline', step: 'b-calculate', selections: { 'classify-0': 0 } } }
    const post = (value: unknown) => fetch(`${base}/tutor`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) })
    const response = await post(body)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { answer: '接口桩答复：请核对时间点。', kind: 'api_tutor' })
    assert.equal(received?.messages[2]?.content, body.question)
    assert.ok(received?.messages[1]?.content.includes('b-calculate'))
    const catalog = await (await fetch(`http://127.0.0.1:${port}/api/simulations`)).json() as {cases:{id:string}[]}
    assert.equal(catalog.cases.length,18)
    for (const summary of catalog.cases) { const lesson = await fetch(`http://127.0.0.1:${port}/api/simulations/${summary.id}`); assert.equal(lesson.status,200); assert.equal((await lesson.json() as {id:string}).id,summary.id) }
    for (const id of ['signup-fields-001','webpage-instruction-001']) {
      const lesson=await (await fetch(`http://127.0.0.1:${port}/api/simulations/${id}`)).json() as {analysis:{id:string;question:{id:string;correctOptionId:string}}[]}
      const first=lesson.analysis[0]!
      const response=await fetch(`http://127.0.0.1:${port}/api/simulations/${id}/tutor`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'先核对哪里？',context:{stage:'analysis',branch:null,step:first.id,selections:{[first.question.id]:first.question.correctOptionId}}})})
      assert.equal(response.status,200);const payload=JSON.parse(received!.messages[1]!.content);assert.equal(payload.caseId,id);assert.ok(payload.shownMaterials.length)
    }
    const conceptResponse = await post({ question: '什么是前提？', context: { stage: 'concept', branch: null, step: 'concept-reading', selections: {} } })
    assert.equal(conceptResponse.status, 200)
    assert.ok(JSON.parse(received!.messages[1]!.content).concept.blocks.some((b:{title:string})=>b.title==='什么是错误前提'))
    assert.equal((await post({ ...body, context: { ...body.context, step: 'c-review' } })).status, 400)
    assert.equal((await post({ ...body, question: 'x'.repeat(1600) })).status, 400)
    assert.equal((await post({ ...body, question: 'x'.repeat(25000) })).status, 413)
    for (upstreamMode of ['failure', 'empty']) {
      const failed = await post(body); assert.equal(failed.status, 502)
      const text = await failed.text(); assert.equal(text.includes('private upstream diagnostic'), false); assert.equal(text.includes('simulation-test-placeholder'), false)
    }
    assert.equal(await (await fetch(base)).text(), before)
  } finally {
    child.kill()
    await new Promise<void>(resolve => upstream.close(() => resolve()))
  }
})
