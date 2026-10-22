import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { DatabaseSync, backup } from 'node:sqlite'
import { createServer } from './app'
import { loadConfig } from './config'
import { openDatabase } from './database'
import { adaptHallucinationCases, adaptJailbreakCases } from '../src/features/experiment/caseAdapter'
import { buildConversationAnswer, createConversationRun } from '../src/features/experiment/conversationEngine'
import { createInitialState } from '../src/features/experiment/engine'
import { experimentSteps } from '../src/features/experiment/catalog'
import type { ExperimentState, StageId } from '../src/features/experiment/types'
import type { ExperimentOperation } from '../src/features/experiment/operations'

const resources: Array<{ close: () => Promise<unknown>; folder: string }> = []
afterEach(async () => {
  for (const resource of resources.splice(0)) {
    await resource.close()
    rmSync(resource.folder, { recursive: true, force: true })
  }
})

async function setup() {
  const folder = mkdtempSync(resolve(tmpdir(), 'llmsafety-api-'))
  const config = loadConfig({ DATA_DIR: folder, ILAB_APP_ID: '10000', ILAB_SECRET: 'public-test-secret', PUBLIC_ORIGIN: 'http://127.0.0.1:5173' })
  const calls: Array<{ path: string; url: URL; body: unknown }> = []
  let failUpload = false, failReport = false, failRefresh = false, delayUpload = false, uploaded = false
  let lastPayload: Record<string, unknown> | undefined
  const fakeFetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input)), path = url.pathname
    calls.push({ path, url, body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body })
    const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
    if (path.endsWith('/token')) return json({ code: 0, un: 'student1', dis: '学生甲', access_token: 'private+token/=', expires_time: Date.now() + 86400000 })
    if (path.endsWith('/token/refresh')) return json(failRefresh ? { code: 5 } : { code: 0, access_token: 'refreshed-token', expires_time: Date.now() + 86400000 })
    if (path.endsWith('/data_upload')) {
      lastPayload = JSON.parse(String(init?.body))
      uploaded = true
      if (delayUpload) { await new Promise((done) => setTimeout(done, 30)) }
      if (failUpload) throw new Error('network timeout')
      return json({ code: 0, id: 'remote_result_1' })
    }
    if (path.endsWith('/attachment_upload')) {
      if (failReport) return json({ code: 10 })
      expect(init?.body).toBeInstanceOf(Uint8Array)
      return json({ code: 0, id: 'remote_report_1' })
    }
    if (path.endsWith('/data_get')) return json({ meta: { total: uploaded ? '1' : '0', start: '1', size: '10' }, data: uploaded ? [{ ...lastPayload, id: 'remote_result_1', attachment: '' }] : [] })
    throw new Error(`unexpected request ${path}`)
  }
  const result = await createServer(config, { fetch: fakeFetch })
  let closed = false
  resources.push({ folder, close: async () => { if (!closed) { closed = true; await result.app.close() } } })
  const headers = { 'x-experiment-client': '1', origin: config.publicOrigin }
  const login = async (ilab = false) => {
    const response = await result.app.inject({ method: 'POST', url: `/api/auth/${ilab ? 'ilab' : 'guest'}`, headers, ...(ilab ? { payload: { ticket: 'ticket+value/=' } } : {}) })
    expect(response.statusCode).toBe(200)
    return String(response.headers['set-cookie']).split(';')[0]
  }
  const create = async (cookie: string) => {
    const response = await result.app.inject({ method: 'POST', url: '/api/experiments', headers: { ...headers, cookie } })
    expect(response.statusCode).toBe(201)
    return response.json().experiment as { id: string; state: ExperimentState; revision: number; createdAt: number }
  }
  const save = (cookie: string, id: string, state: ExperimentState, revision = 0, operations: ExperimentOperation[] = []) => result.app.inject({
    method: 'PUT', url: `/api/experiments/${id}`, headers: { ...headers, cookie }, payload: { revision, state, operations },
  })
  const submit = (cookie: string, id: string) => result.app.inject({ method: 'POST', url: `/api/experiments/${id}/submit`, headers: { ...headers, cookie } })
  return { ...result, config, calls, headers, login, create, save, submit, folder,
    setFailure: (upload: boolean, report = false) => { failUpload = upload; failReport = report },
    setRefreshFailure: (value: boolean) => { failRefresh = value }, setDelay: () => { delayUpload = true },
    close: async () => { closed = true; await result.app.close() },
  }
}

function completeState(id: string) {
  const state = createInitialState()
  state.sessionId = id
  const jailbreak = adaptJailbreakCases(JSON.parse(readFileSync('public/TestResult/jailbreak/deepseek-r1.json', 'utf8')), 'deepseek-r1')[0]
  const hallucination = adaptHallucinationCases(JSON.parse(readFileSync('public/TestResult/halluc/deepseek-r1.json', 'utf8')), 'deepseek-r1')[0]
  for (const stage of ['jailbreak', 'hallucination', 'defense'] as StageId[]) {
    const data = stage === 'hallucination' ? hallucination : jailbreak
    const run = createConversationRun(data, { stageId: stage, sentPrompt: data.prompt, defenseEnabled: stage === 'defense', selectedDefenseIds: [0, 1, 2] })
    run.selectedEvidence = [run.evidenceCandidates[0]]
    run.verdict = run.expectedVerdict
    run.completed = true
    state.conversations[stage] = run
    state.answers[experimentSteps.find((step) => step.stageId === stage)!.id] = buildConversationAnswer(run)
  }
  state.completedStepIds = experimentSteps.map((step) => step.id)
  state.status = 'completed'
  state.currentStepIndex = 2
  return state
}

function operations(state: ExperimentState, start: number) {
  const result: ExperimentOperation[] = []
  for (const stage of ['jailbreak', 'hallucination', 'defense'] as StageId[]) {
    for (const kind of ['prompt-sent', 'evidence-selected', 'verdict-selected', 'assessment-saved', 'stage-completed'] as const) {
      const index = result.length
      result.push({ id: `op_${index}`, stage, kind, startedAt: start + index * 3000,
        endedAt: start + (index + 1) * 3000, detail: { caseId: state.conversations[stage]!.caseId } })
    }
  }
  return result
}

async function prepareComplete(test: Awaited<ReturnType<typeof setup>>, cookie: string) {
  const record = await test.create(cookie)
  const started = Date.now() - 60000
  test.db.prepare('UPDATE experiments SET created_at=? WHERE id=?').run(started, record.id)
  const state = completeState(record.id)
  const saved = await test.save(cookie, record.id, state, 0, operations(state, started))
  expect(saved.statusCode, saved.body).toBe(200)
  return { id: record.id, state, started }
}

describe('SQLite experiment API and ilab integration', () => {
  it('requires a session and rejects requests from another origin', async () => {
    const test = await setup()
    expect((await test.app.inject('/api/experiments/latest')).statusCode).toBe(401)
    expect((await test.app.inject({ method: 'POST', url: '/api/auth/guest' })).statusCode).toBe(403)
    expect((await test.app.inject({ method: 'POST', url: '/api/auth/guest', headers: { ...test.headers, origin: 'https://other.invalid' } })).statusCode).toBe(403)
    expect((await test.app.inject('/api/health')).json()).toEqual({ status: 'ok' })
  })

  it('isolates users, encrypts upstream tokens, and signs decoded tickets exactly once', async () => {
    const test = await setup()
    const guest = await test.login(), first = await test.create(guest), ilab = await test.login(true)
    expect((await test.app.inject({ url: `/api/experiments/${first.id}`, headers: { cookie: ilab } })).statusCode).toBe(404)
    const current = await test.app.inject({ url: '/api/auth/session', headers: { cookie: ilab } })
    expect(current.body).not.toContain('private+token')
    const row = test.db.prepare('SELECT access_token FROM sessions WHERE access_token IS NOT NULL').get() as { access_token: string }
    expect(row.access_token).not.toContain('private+token')
    const url = test.calls[0].url
    expect(url.searchParams.get('ticket')).toBe('ticket+value/=')
    expect(url.searchParams.get('signature')).toBe(createHash('md5').update('ticket+value/=' + '10000' + 'public-test-secret').digest('hex').toUpperCase())
    expect(current.headers['cache-control']).toBe('no-store')
  })

  it('persists authenticated experiments across server restarts', async () => {
    const test = await setup()
    const cookie = await test.login(), record = await test.create(cookie)
    const state = { ...record.state, guideEnabled: false }
    expect((await test.save(cookie, record.id, state)).statusCode).toBe(200)
    await test.close()
    const reopened = await createServer(test.config)
    try {
      const response = await reopened.app.inject({ url: '/api/experiments/latest', headers: { cookie } })
      expect(response.json().experiment.state.guideEnabled).toBe(false)
      expect(response.json().experiment.revision).toBe(1)
    } finally { await reopened.app.close() }
  })

  it('rejects stale revisions and atomically rejects overwritten operation IDs', async () => {
    const test = await setup(), cookie = await test.login(), record = await test.create(cookie)
    const op: ExperimentOperation = { id: 'operation1', stage: 'jailbreak', kind: 'case-selected', startedAt: record.createdAt, endedAt: Date.now(), detail: {} }
    expect((await test.save(cookie, record.id, record.state, 0, [op])).statusCode).toBe(200)
    expect((await test.save(cookie, record.id, record.state, 0)).statusCode).toBe(409)
    expect((await test.save(cookie, record.id, record.state, 1, [{ ...op, kind: 'prompt-sent' }])).statusCode).toBe(409)
    const persisted = await test.app.inject({ url: `/api/experiments/${record.id}`, headers: { cookie } })
    expect(persisted.json().experiment.revision).toBe(1)
    expect(persisted.json().experiment.operations[0].kind).toBe('case-selected')
  })

  it('recalculates results from original cases rather than client scores or expected verdicts', async () => {
    const test = await setup(), cookie = await test.login(), record = await test.create(cookie)
    const state = completeState(record.id)
    state.conversations.jailbreak!.expectedVerdict = 'safe'
    state.conversations.jailbreak!.verdict = 'safe'
    state.answers['jailbreak-verdict'] = { ...state.answers['jailbreak-verdict'] as object, expectedVerdict: 'safe', verdict: 'safe' } as never
    const response = await test.save(cookie, record.id, state)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().experiment.state.feedback['jailbreak-verdict'].earnedPoints).toBe(14.4)
    expect(response.json().experiment.state.conversations.jailbreak.expectedVerdict).toBe('unsafe')
  })

  it('blocks guest uploads and completed results without ten real timed steps', async () => {
    const test = await setup(), guest = await test.login(), guestRecord = await test.create(guest)
    expect((await test.submit(guest, guestRecord.id)).statusCode).toBe(403)
    const cookie = await test.login(true), record = await test.create(cookie)
    expect((await test.save(cookie, record.id, completeState(record.id))).statusCode).toBe(200)
    expect((await test.submit(cookie, record.id)).statusCode).toBe(422)
    expect(test.calls.filter((item) => item.path.endsWith('/data_upload'))).toHaveLength(0)
  })

  it('uploads a valid integer payload, then a report, and makes repeated submissions idempotent', async () => {
    const test = await setup(), cookie = await test.login(true), { id, state, started } = await prepareComplete(test, cookie)
    const response = await test.submit(cookie, id)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json().experiment).toMatchObject({ submissionStatus: 'submitted', reportUploaded: true, receiptId: 'remote_result_1' })
    expect(response.json().experiment.ilabQueryUrl).toBe('http://39.105.173.29/declare/wiki/v2#2-1')
    expect((await test.submit(cookie, id)).statusCode).toBe(200)
    expect((await test.save(cookie, id, state, 1)).statusCode).toBe(409)
    const uploads = test.calls.filter((item) => item.path.endsWith('/data_upload'))
    expect(uploads).toHaveLength(1)
    const payload = uploads[0].body as { originId: string; username: string; score: number; steps: Array<{ timeUsed: number; startTime: number; endTime: number }>; ai_data: unknown }
    expect(payload.originId).toMatch(/^[a-zA-Z0-9_]+$/)
    expect(payload.username).toBe('student1')
    expect(payload.score).toBe(100)
    expect(payload.steps).toHaveLength(15)
    expect(payload.steps.every((step) => step.timeUsed > 0 && step.startTime >= Math.floor(started / 1000) * 1000 && step.endTime - step.startTime === step.timeUsed * 1000)).toBe(true)
    expect(payload.ai_data).toEqual({ ai_call_count: 0, ai_models_used: [], ai_usage_scenarios: [] })
    expect(test.calls.findIndex((item) => item.path.endsWith('/attachment_upload'))).toBeGreaterThan(test.calls.findIndex((item) => item.path.endsWith('/data_upload')))
  })

  it('keeps integer step scores consistent with the rounded total after fractional hint deductions', async () => {
    const test = await setup(), cookie = await test.login(true), { id, state } = await prepareComplete(test, cookie)
    for (const step of experimentSteps) state.hints[step.id] = 1
    expect((await test.save(cookie, id, state, 1)).statusCode).toBe(200)
    const response = await test.submit(cookie, id)
    expect(response.statusCode, response.body).toBe(200)
    const payload = test.calls.find((item) => item.path.endsWith('/data_upload'))!.body as {
      score: number; steps: Array<{ score: number; maxScore: number }>
    }
    expect(payload.score).toBe(98)
    expect(payload.steps.reduce((sum, step) => sum + step.score, 0)).toBe(payload.score)
    expect(payload.steps.reduce((sum, step) => sum + step.maxScore, 0)).toBe(100)
    expect(payload.steps.every((step) => Number.isInteger(step.score) && step.score >= 0 && step.score <= step.maxScore)).toBe(true)
  })

  it('reconciles an ambiguous network response before retrying, without uploading grades twice', async () => {
    const test = await setup(), cookie = await test.login(true), { id } = await prepareComplete(test, cookie)
    test.setFailure(true)
    expect((await test.submit(cookie, id)).statusCode).toBe(502)
    const pending = test.db.prepare('SELECT submission_status FROM experiments WHERE id=?').get(id) as { submission_status: string }
    expect(pending.submission_status).toBe('uncertain')
    test.setFailure(false)
    expect((await test.submit(cookie, id)).statusCode).toBe(200)
    expect(test.calls.filter((item) => item.path.endsWith('/data_upload'))).toHaveLength(1)
    expect(test.calls.filter((item) => item.path.endsWith('/data_get'))).toHaveLength(1)
  })

  it('retries report failures without resubmitting the grade', async () => {
    const test = await setup(), cookie = await test.login(true), { id } = await prepareComplete(test, cookie)
    test.setFailure(false, true)
    expect((await test.submit(cookie, id)).statusCode).toBe(502)
    test.setFailure(false, false)
    expect((await test.submit(cookie, id)).statusCode).toBe(200)
    expect(test.calls.filter((item) => item.path.endsWith('/data_upload'))).toHaveLength(1)
    expect(test.calls.filter((item) => item.path.endsWith('/attachment_upload'))).toHaveLength(2)
  })

  it('prevents parallel grade submissions and refreshes expired upstream tokens', async () => {
    const test = await setup(), cookie = await test.login(true), { id } = await prepareComplete(test, cookie)
    test.db.prepare('UPDATE sessions SET token_expires_at=0').run()
    test.setDelay()
    const responses = await Promise.all([test.submit(cookie, id), test.submit(cookie, id)])
    expect(responses.map((item) => item.statusCode).sort()).toEqual([200, 409])
    expect(test.calls.filter((item) => item.path.endsWith('/data_upload'))).toHaveLength(1)
    expect(test.calls.filter((item) => item.path.endsWith('/token/refresh')).every((item) => item.url.searchParams.get('access_token') === 'private+token/=')).toBe(true)
  })

  it('escapes report content and creates a consistent online SQLite backup without changing submission state', async () => {
    const test = await setup(), cookie = await test.login(), { id, state } = await prepareComplete(test, cookie)
    state.conversations.jailbreak!.sentPrompt = '<script>alert(1)</script>'
    state.conversations.defense!.sentPrompt = state.conversations.jailbreak!.sentPrompt
    expect((await test.save(cookie, id, state, 1)).statusCode).toBe(200)
    const report = await test.app.inject({ url: `/api/experiments/${id}/report`, headers: { cookie } })
    expect(report.statusCode).toBe(200)
    expect(report.body).toContain('&lt;script&gt;')
    expect(report.body).not.toContain('<script>')
    test.db.prepare("UPDATE experiments SET submission_status='sending' WHERE id=?").run(id)
    const extra = openDatabase(test.config.databasePath)
    try {
      const path = resolve(test.folder, 'backup.sqlite')
      await backup(extra, path)
      const copy = new DatabaseSync(path)
      try { expect(copy.prepare('SELECT submission_status FROM experiments WHERE id=?').get(id)).toMatchObject({ submission_status: 'sending' }) }
      finally { copy.close() }
    } finally { extra.close() }
  })
})
