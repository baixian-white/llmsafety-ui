import Fastify, { type FastifyRequest, type FastifyReply } from 'fastify'
import cookie from '@fastify/cookie'
import { z, ZodError } from 'zod'
import type { ServerConfig } from './config'
import { openDatabase, transaction, type ExperimentRow, type SessionRow } from './database'
import { ApiError, decrypt, encrypt, hashSession, newId } from './security'
import { IlabClient, type IlabResult } from './ilab'
import { ExperimentService, operationSchema, renderReport } from './experiment'
import { createInitialState } from '../src/features/experiment/engine'
import type { ExperimentState } from '../src/features/experiment/types'

const COOKIE = 'llmsafety_session'
const SESSION_SECONDS = 7 * 24 * 60 * 60
const idSchema = z.string().regex(/^[a-f0-9]{32}$/)

export async function createServer(config: ServerConfig, options: { fetch?: typeof fetch; logger?: boolean } = {}) {
  const app = Fastify({
    logger: options.logger ? { redact: ['req.headers.cookie', 'res.headers["set-cookie"]'] } : false,
    bodyLimit: 2 * 1024 * 1024,
  })
  await app.register(cookie)
  const db = openDatabase(config.databasePath, true)
  const service = new ExperimentService(db, config.caseDir)
  const ilab = new IlabClient(config, options.fetch)
  app.addHook('onClose', async () => { db.close() })
  app.addHook('onRequest', async (request, reply) => {
    reply.header('Cache-Control', 'no-store').header('X-Content-Type-Options', 'nosniff')
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      if (request.headers['x-experiment-client'] !== '1'
        || (request.headers.origin && request.headers.origin !== config.publicOrigin)
        || request.headers['sec-fetch-site'] === 'cross-site') throw new ApiError(403, '请求来源无效')
    }
  })
  app.setErrorHandler((error: unknown, _request, reply) => {
    if (error instanceof ZodError) return reply.code(400).send({ error: '请求字段不符合要求', fields: error.issues.map((item) => item.path.join('.')) })
    if (error instanceof ApiError) return reply.code(error.statusCode).send({ error: error.message })
    const code = (error as { statusCode?: number }).statusCode
    if (code && code >= 400 && code < 500) return reply.code(code).send({ error: '请求格式无效或内容过大' })
    app.log.error({ error: error instanceof Error ? error.name : 'unknown' }, 'API request failed')
    return reply.code(500).send({ error: '服务器暂时无法处理请求' })
  })

  function session(request: FastifyRequest, required = true): SessionRow | undefined {
    const value = request.cookies[COOKIE]
    const found = value && db.prepare(`SELECT sessions.*, users.username, users.display_name, users.provider
      FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.id=? AND sessions.expires_at>?`).get(hashSession(value), Date.now()) as SessionRow | undefined
    if (!found && required) throw new ApiError(401, '请重新建立实验会话')
    return found || undefined
  }
  const publicUser = (current?: SessionRow) => current ? { id: current.user_id, username: current.username, displayName: current.display_name, provider: current.provider } : null
  function createSession(request: FastifyRequest, reply: FastifyReply, username: string, name: string, provider: 'guest' | 'ilab', token?: { access_token: string; expires_time: number }) {
    const now = Date.now()
    const value = newId() + newId()
    transaction(db, () => {
      db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now)
      if (request.cookies[COOKIE]) db.prepare('DELETE FROM sessions WHERE id=?').run(hashSession(request.cookies[COOKIE]!))
      db.prepare(`INSERT INTO users(id,username,display_name,provider,created_at) VALUES(?,?,?,?,?)
        ON CONFLICT(provider,username) DO UPDATE SET display_name=excluded.display_name`).run(newId(), username, name, provider, now)
      const user = db.prepare('SELECT id FROM users WHERE provider=? AND username=?').get(provider, username) as { id: string }
      const encrypted = token ? encrypt(token.access_token, config.encryptionKey) : null
      db.prepare('INSERT INTO sessions(id,user_id,access_token,original_token,token_expires_at,expires_at,created_at) VALUES(?,?,?,?,?,?,?)')
        .run(hashSession(value), user.id, encrypted, encrypted, token?.expires_time ?? null, now + SESSION_SECONDS * 1000, now)
    })
    reply.setCookie(COOKIE, value, { path: '/api', httpOnly: true, sameSite: 'lax', secure: config.secureCookie, maxAge: SESSION_SECONDS })
    return publicUser(db.prepare(`SELECT sessions.*, users.username, users.display_name, users.provider FROM sessions
      JOIN users ON users.id=sessions.user_id WHERE sessions.id=?`).get(hashSession(value)) as unknown as SessionRow)
  }
  function owned(request: FastifyRequest) {
    const current = session(request)!
    const id = idSchema.parse((request.params as { id: string }).id)
    const record = db.prepare('SELECT * FROM experiments WHERE id=? AND user_id=?').get(id, current.user_id) as unknown as ExperimentRow | undefined
    if (!record) throw new ApiError(404, '实验记录不存在')
    return { current, record }
  }
  function view(record: ExperimentRow) {
    const report = db.prepare('SELECT uploaded FROM reports WHERE experiment_id=?').get(record.id) as { uploaded: number } | undefined
    return {
      id: record.id, state: JSON.parse(record.state_json), revision: record.revision, createdAt: record.created_at,
      updatedAt: record.updated_at, submissionStatus: record.submission_status, receiptId: record.receipt_id,
      submissionError: record.submission_error, reportUploaded: Boolean(report?.uploaded),
      ilabQueryUrl: `${config.ilabBaseUrl}/declare/wiki/v2#${config.ilabBaseUrl === 'http://39.105.173.29' ? '2-1' : '2-2'}`,
    }
  }

  app.get('/api/health', async () => { db.prepare('SELECT 1').get(); return { status: 'ok' } })
  app.get('/api/auth/session', async (request) => ({ user: publicUser(session(request, false)), ilabConfigured: Boolean(config.ilabAppId && config.ilabSecret) }))
  app.post('/api/auth/guest', async (request, reply) => {
    const existing = session(request, false)
    return { user: existing ? publicUser(existing) : createSession(request, reply, `guest_${newId()}`, '访客', 'guest') }
  })
  app.post('/api/auth/ilab', async (request, reply) => {
    const { ticket } = z.object({ ticket: z.string().min(1).max(8000) }).strict().parse(request.body)
    const token = await ilab.login(ticket)
    return { user: createSession(request, reply, token.un!, typeof token.dis === 'string' ? token.dis : token.un!, 'ilab', token) }
  })
  app.post('/api/auth/logout', async (request, reply) => {
    if (request.cookies[COOKIE]) db.prepare('DELETE FROM sessions WHERE id=?').run(hashSession(request.cookies[COOKIE]!))
    reply.clearCookie(COOKIE, { path: '/api' })
    return { success: true }
  })
  app.get('/api/experiments/latest', async (request) => {
    const current = session(request)!
    const record = db.prepare('SELECT * FROM experiments WHERE user_id=? ORDER BY updated_at DESC, rowid DESC LIMIT 1').get(current.user_id) as unknown as ExperimentRow | undefined
    return { experiment: record ? { ...view(record), operations: service.operations(record.id) } : null }
  })
  app.post('/api/experiments', async (request, reply) => {
    const current = session(request)!
    const id = newId(), now = Date.now()
    const state = { ...createInitialState(), sessionId: id, startedAt: new Date(now).toISOString() }
    db.prepare('INSERT INTO experiments(id,user_id,state_json,created_at,updated_at) VALUES(?,?,?,?,?)').run(id, current.user_id, JSON.stringify(state), now, now)
    reply.code(201)
    return { experiment: view(db.prepare('SELECT * FROM experiments WHERE id=?').get(id) as unknown as ExperimentRow) }
  })
  app.get('/api/experiments/:id', async (request) => {
    const { record } = owned(request)
    return { experiment: { ...view(record), operations: service.operations(record.id) } }
  })
  app.put('/api/experiments/:id', async (request) => {
    const { record } = owned(request)
    const body = z.object({ revision: z.number().int().nonnegative(), state: z.unknown(), operations: z.array(operationSchema).max(400).default([]) }).strict().parse(request.body)
    if (!['draft', 'failed'].includes(record.submission_status)) throw new ApiError(409, '该记录已提交或正在核验，继续实验请创建新记录')
    if (record.revision !== body.revision) throw new ApiError(409, '实验记录已由其他窗口更新，请刷新后继续')
    const state = service.normalize(body.state, record)
    service.validateOperations(body.operations, record)
    transaction(db, () => {
      for (const op of body.operations) {
        const existing = db.prepare('SELECT stage,kind,started_at,ended_at,detail_json FROM operations WHERE experiment_id=? AND id=?').get(record.id, op.id) as Record<string, unknown> | undefined
        if (existing && (existing.stage !== op.stage || existing.kind !== op.kind || existing.started_at !== op.startedAt || existing.ended_at !== op.endedAt || existing.detail_json !== JSON.stringify(op.detail))) throw new ApiError(409, '已保存的操作记录不可覆盖')
        db.prepare('INSERT OR IGNORE INTO operations(id,experiment_id,stage,kind,started_at,ended_at,detail_json) VALUES(?,?,?,?,?,?,?)')
          .run(op.id, record.id, op.stage, op.kind, op.startedAt, op.endedAt, JSON.stringify(op.detail))
      }
      const count = db.prepare('SELECT COUNT(*) AS n FROM operations WHERE experiment_id=?').get(record.id) as { n: number }
      if (count.n > 5000) throw new ApiError(422, '本次实验操作记录已达上限，请开始新实验')
      db.prepare(`UPDATE experiments SET state_json=?, updated_at=?, revision=revision+1,
        submission_status='draft', submission_error=NULL WHERE id=?`).run(JSON.stringify(state), Date.now(), record.id)
      db.prepare('DELETE FROM reports WHERE experiment_id=? AND uploaded=0').run(record.id)
    })
    return { experiment: view(db.prepare('SELECT * FROM experiments WHERE id=?').get(record.id) as unknown as ExperimentRow) }
  })

  function reportFile(record: ExperimentRow, current: SessionRow) {
    let report = db.prepare('SELECT * FROM reports WHERE experiment_id=?').get(record.id) as { filename: string; content: Uint8Array; uploaded: number; receipt_id: string | null } | undefined
    if (!report) {
      const state = JSON.parse(record.state_json) as ExperimentState
      if (state.status !== 'completed') throw new ApiError(409, '请先完成实验后生成报告')
      report = { filename: `experiment_${record.id}.html`, content: renderReport(state, current.display_name), uploaded: 0, receipt_id: null }
      db.prepare('INSERT INTO reports(experiment_id,filename,content) VALUES(?,?,?)').run(record.id, report.filename, report.content)
    }
    return report
  }
  app.get('/api/experiments/:id/report', async (request, reply) => {
    const { record, current } = owned(request)
    const report = reportFile(record, current)
    return reply.header('Content-Type', 'text/html; charset=utf-8').header('Content-Disposition', `attachment; filename="${report.filename}"`)
      .header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'").send(Buffer.from(report.content))
  })

  async function activeToken(current: SessionRow) {
    if (current.provider !== 'ilab' || !current.access_token || !current.original_token) throw new ApiError(403, '请从实验空间进入后回传成绩')
    if (current.token_expires_at && current.token_expires_at > Date.now() + 10000) return decrypt(current.access_token, config.encryptionKey)
    const refreshed = await ilab.refresh(decrypt(current.original_token, config.encryptionKey))
    db.prepare('UPDATE sessions SET access_token=?,token_expires_at=? WHERE id=?').run(encrypt(refreshed.access_token, config.encryptionKey), refreshed.expires_time, current.id)
    return refreshed.access_token
  }
  function log(id: string, kind: string, status: string, response: unknown) {
    db.prepare('INSERT INTO submissions(experiment_id,kind,status,response_json,created_at) VALUES(?,?,?,?,?)').run(id, kind, status, JSON.stringify(response), Date.now())
  }
  async function reconcile(record: ExperimentRow, current: SessionRow, token: string) {
    const result = await ilab.getResult(token, record.id, current.username)
    if (result.code !== 0 || !Array.isArray(result.data)) throw new ApiError(502, '无法核验 ilab 回传状态，请稍后重试')
    const found = result.data.find((item: unknown) => item && typeof item === 'object'
      && (item as Record<string, unknown>).originId === record.id && (item as Record<string, unknown>).username === current.username
      && (item as Record<string, unknown>).status === 1) as Record<string, unknown> | undefined
    if (found) {
      db.prepare("UPDATE experiments SET submission_status='submitted', receipt_id=?, submission_error=NULL WHERE id=?").run(String(found.id ?? record.id), record.id)
      if (found.attachment) db.prepare('UPDATE reports SET uploaded=1 WHERE experiment_id=?').run(record.id)
      log(record.id, 'reconcile', 'success', { originId: record.id })
    }
    return Boolean(found)
  }
  async function sendReport(record: ExperimentRow, current: SessionRow, token: string) {
    const report = reportFile(record, current)
    if (report.uploaded) return
    try {
      const result = await ilab.uploadReport(token, record.id, report.filename, report.content)
      log(record.id, 'report', result.code === 0 ? 'success' : 'failed', result)
      if (result.code === 6) {
        await reconcile(record, current, token)
        const saved = db.prepare('SELECT uploaded FROM reports WHERE experiment_id=?').get(record.id) as { uploaded: number }
        if (saved.uploaded) return
      }
      if (result.code !== 0) throw new ApiError(502, `成绩已回传，报告上传未成功（${result.code}），可重试报告上传`)
      db.prepare('UPDATE reports SET uploaded=1,receipt_id=? WHERE experiment_id=?').run(String(result.id ?? ''), record.id)
    } catch (error) {
      db.prepare('UPDATE experiments SET submission_error=? WHERE id=?').run('成绩已回传，报告尚未确认上传，请重试', record.id)
      throw error
    }
    db.prepare('UPDATE experiments SET submission_error=NULL WHERE id=?').run(record.id)
  }
  app.post('/api/experiments/:id/submit', async (request) => {
    const { current, record } = owned(request)
    const token = await activeToken(current)
    if (record.submission_status === 'sending') throw new ApiError(409, '成绩正在回传，请稍后查询')
    if (record.submission_status === 'uncertain') {
      if (await reconcile(record, current, token)) record.submission_status = 'submitted'
    }
    if (record.submission_status !== 'submitted') {
      const payload = record.payload_json && record.submission_status === 'uncertain' ? JSON.parse(record.payload_json) : service.payload(record, current, config.ilabAppId)
      const claim = db.prepare(`UPDATE experiments SET submission_status='sending', payload_json=?, submission_error=NULL
        WHERE id=? AND revision=? AND submission_status IN ('draft','failed','uncertain')`).run(JSON.stringify(payload), record.id, record.revision)
      if (Number(claim.changes) !== 1) throw new ApiError(409, '成绩已在其他请求中提交，请稍后查询')
      let result: IlabResult
      try { result = await ilab.upload(token, payload) }
      catch (error) {
        db.prepare("UPDATE experiments SET submission_status='uncertain',submission_error=? WHERE id=?").run('回传结果待核验，重试时将先查询平台记录', record.id)
        log(record.id, 'result', 'uncertain', { error: 'upstream response unavailable' })
        throw error
      }
      log(record.id, 'result', result.code === 0 ? 'success' : 'failed', result)
      if (result.code === 15) {
        db.prepare("UPDATE experiments SET submission_status='uncertain' WHERE id=?").run(record.id)
        if (!await reconcile(record, current, token)) throw new ApiError(502, '平台提示记录已存在，尚未核验成功，请稍后重试')
      } else if (result.code !== 0) {
        db.prepare("UPDATE experiments SET submission_status='failed',submission_error=? WHERE id=?").run(`ilab 返回错误码 ${result.code}`, record.id)
        throw new ApiError(502, `ilab 未接收本次成绩（${result.code}），记录已保存，可修正后重试`)
      } else {
        db.prepare("UPDATE experiments SET submission_status='submitted',receipt_id=?,submission_error=NULL WHERE id=?").run(String(result.id ?? record.id), record.id)
      }
    }
    await sendReport(record, current, token)
    return { experiment: view(db.prepare('SELECT * FROM experiments WHERE id=?').get(record.id) as unknown as ExperimentRow) }
  })
  return { app, db, service }
}
