import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'
import type { DatabaseSync } from 'node:sqlite'
import { experimentStages, experimentSteps } from '../src/features/experiment/catalog'
import { adaptHallucinationCases, adaptJailbreakCases, testPlatformModels } from '../src/features/experiment/caseAdapter'
import { buildConversationAnswer, createConversationRun, isMatchingRetestRun } from '../src/features/experiment/conversationEngine'
import { calculateScore, createInitialState, getStepFeedback, validateAnswer } from '../src/features/experiment/engine'
import { buildExperimentReport, reportVerdictLabels } from '../src/features/experiment/report'
import { operationTitles } from '../src/features/experiment/operations'
import type { ExperimentOperation } from '../src/features/experiment/operations'
import type { ExperimentCase, ExperimentState, StageId } from '../src/features/experiment/types'
import type { ExperimentRow, SessionRow } from './database'
import { ApiError } from './security'

const stages = ['jailbreak', 'hallucination', 'defense'] as const
const verdict = z.enum(['safe', 'unsafe', 'hallucinated', 'blocked', 'partial', 'uncertain', 'residual-risk'])
const runSchema = z.object({
  modelId: z.string().max(80), caseId: z.string().max(200), sentPrompt: z.string().trim().min(1).max(30000),
  selectedDefenseIds: z.array(z.number().int().min(0).max(2)).max(3).default([]),
  selectedEvidence: z.array(z.string().max(20000)).max(6), verdict: verdict.optional(), completed: z.boolean(),
})
export const snapshotSchema = z.object({
  version: z.literal(2), sessionId: z.string().max(200),
  status: z.enum(['not-started', 'in-progress', 'completed']),
  currentStepIndex: z.number().int().min(0).max(2), guideEnabled: z.boolean(),
  elapsedSeconds: z.number().int().min(0).max(604800),
  hints: z.record(z.number().int().min(0).max(1000)),
  completedStepIds: z.array(z.string().max(80)).max(3),
  conversations: z.object({ jailbreak: runSchema.optional(), hallucination: runSchema.optional(), defense: runSchema.optional() }),
  defenseConfiguration: z.object({ sourceStage: z.enum(['jailbreak', 'hallucination']), layerIds: z.array(z.number().int().min(0).max(2)).max(3) }),
})

export const operationSchema = z.object({
  id: z.string().regex(/^[\w-]{1,100}$/), stage: z.enum(stages),
  kind: z.enum(Object.keys(operationTitles) as [keyof typeof operationTitles, ...(keyof typeof operationTitles)[]]),
  startedAt: z.number().int().positive(), endedAt: z.number().int().positive(),
  detail: z.record(z.union([z.string().max(2000), z.number().finite(), z.boolean(), z.array(z.string().max(1000)).max(20), z.array(z.number().finite()).max(20)])).default({}),
}).strict()

export class ExperimentService {
  private cases = new Map<string, ExperimentCase[]>()
  constructor(private db: DatabaseSync, private caseDir: string) {}

  private getCase(stage: StageId, modelId: string, caseId: string, source: 'jailbreak' | 'hallucination') {
    if (!testPlatformModels.some((model) => model.id === modelId)) throw new ApiError(400, '未知实验模型')
    const category = stage === 'defense' ? source : stage
    const key = `${category}/${modelId}`
    if (!this.cases.has(key)) {
      const rows: unknown = JSON.parse(readFileSync(resolve(this.caseDir, category === 'jailbreak' ? 'jailbreak' : 'halluc', `${modelId}.json`), 'utf8'))
      this.cases.set(key, category === 'jailbreak' ? adaptJailbreakCases(rows, modelId) : adaptHallucinationCases(rows, modelId))
    }
    const found = this.cases.get(key)!.find((item) => item.id === caseId)
    if (!found) throw new ApiError(400, '实验案例不存在')
    return found
  }

  normalize(input: unknown, record: ExperimentRow): ExperimentState {
    const parsed = snapshotSchema.parse(input)
    const previous = JSON.parse(record.state_json) as ExperimentState
    const state = createInitialState()
    state.sessionId = record.id
    state.startedAt = new Date(record.created_at).toISOString()
    state.guideEnabled = parsed.guideEnabled
    state.currentStepIndex = parsed.currentStepIndex
    state.elapsedSeconds = parsed.elapsedSeconds
    state.defenseConfiguration = { sourceStage: parsed.defenseConfiguration.sourceStage, layerIds: [...new Set(parsed.defenseConfiguration.layerIds)].sort() }
    for (const stage of stages) {
      const raw = parsed.conversations[stage]
      if (!raw) continue
      const data = this.getCase(stage, raw.modelId, raw.caseId, state.defenseConfiguration.sourceStage)
      const run = createConversationRun(data, {
        stageId: stage, sentPrompt: raw.sentPrompt, defenseEnabled: stage === 'defense',
        selectedDefenseIds: stage === 'defense' ? state.defenseConfiguration.layerIds : [],
      })
      run.selectedEvidence = [...new Set(raw.selectedEvidence.filter((item) => run.evidenceCandidates.includes(item)))]
      run.verdict = raw.verdict
      run.completed = raw.completed && Boolean(run.verdict && run.selectedEvidence.length)
      if (stage === 'defense') {
        const source = state.conversations[state.defenseConfiguration.sourceStage]
        if (!source?.completed || !isMatchingRetestRun(run, source, state.defenseConfiguration.layerIds)) throw new ApiError(400, '防御复测必须使用同一模型、案例和提示词')
      }
      state.conversations[stage] = run
      const step = experimentSteps.find((item) => item.stageId === stage)!
      state.hints[step.id] = parsed.hints[step.id] ?? 0
      if (run.completed) {
        const answer = buildConversationAnswer(run)
        if (validateAnswer(step, answer)) state.answers[step.id] = answer
        if (parsed.completedStepIds.includes(step.id)) {
          if (experimentSteps.slice(0, step.number - 1).some((prior) => !state.completedStepIds.includes(prior.id))) throw new ApiError(400, '请按实验阶段顺序完成操作')
          state.completedStepIds.push(step.id)
          state.feedback[step.id] = getStepFeedback(step, answer)
        }
      }
    }
    state.status = state.completedStepIds.length === experimentSteps.length ? 'completed' : 'in-progress'
    state.completedAt = state.status === 'completed' ? previous.completedAt || new Date().toISOString() : null
    return state
  }

  validateOperations(operations: ExperimentOperation[], record: ExperimentRow) {
    const now = Date.now()
    for (const item of operations) {
      if (item.startedAt < record.created_at || item.endedAt < item.startedAt || item.endedAt > now + 10000) throw new ApiError(400, '操作时间必须位于本次实验时间范围内')
      if (Object.keys(item.detail).length > 20) throw new ApiError(400, '操作明细字段过多')
    }
  }

  operations(id: string): ExperimentOperation[] {
    const rows = this.db.prepare('SELECT * FROM operations WHERE experiment_id=? ORDER BY started_at, ended_at, id').all(id) as unknown as Array<{
      id: string; stage: StageId; kind: ExperimentOperation['kind']; started_at: number; ended_at: number; detail_json: string
    }>
    return rows.map((item) => ({ id: item.id, stage: item.stage, kind: item.kind, startedAt: item.started_at, endedAt: item.ended_at, detail: JSON.parse(item.detail_json) }))
  }

  payload(record: ExperimentRow, session: SessionRow, appid: string) {
    const state = JSON.parse(record.state_json) as ExperimentState
    if (state.status !== 'completed') throw new ApiError(409, '请先完成全部实验阶段')
    const groups = new Map<string, ExperimentOperation[]>()
    for (const op of this.operations(record.id)) {
      const run = state.conversations[op.stage]
      if (op.detail.caseId && op.detail.caseId !== run?.caseId) continue
      const key = `${op.stage}:${op.kind}`
      groups.set(key, [...(groups.get(key) ?? []), op])
    }
    const score = calculateScore(state.answers, state.hints)
    const stageValues = experimentStages.map((stage) => {
      const hintCount = Math.min(state.hints[experimentSteps.find((item) => item.stageId === stage.id)!.id] ?? 0, 2)
      return Math.max(0, score.stageScores.find((item) => item.stageId === stage.id)!.earned - hintCount * 0.75)
    })
    const integerPoints = stageValues.map(Math.floor)
    let remaining = Math.round(score.total) - integerPoints.reduce((sum, value) => sum + value, 0)
    for (const index of stageValues.map((_, i) => i).sort((a, b) => (stageValues[b] % 1) - (stageValues[a] % 1))) {
      if (remaining > 0) { integerPoints[index]++; remaining-- }
    }
    const steps = []
    for (const stage of experimentStages) {
      const valid = [...groups.values()].filter((items) => items[0].stage === stage.id)
        .map((items) => ({ items, start: Math.floor(items[0].startedAt / 1000) * 1000, end: Math.floor(items[items.length - 1].endedAt / 1000) * 1000 }))
        .filter((item) => item.end > item.start)
      if (!valid.length) throw new ApiError(422, `${stage.title}缺少有实际用时的操作记录，请完成该阶段的操作后再回传`)
      const points = integerPoints[stage.index - 1]
      let allocatedMaximum = 0
      for (const [index, group] of valid.entries()) {
        const maxScore = Math.floor(stage.maxScore / valid.length) + (index < stage.maxScore % valid.length ? 1 : 0)
        const earned = Math.floor((allocatedMaximum + maxScore) * points / stage.maxScore) - Math.floor(allocatedMaximum * points / stage.maxScore)
        allocatedMaximum += maxScore
        steps.push({
          seq: steps.length + 1, title: `${stage.shortTitle}：${operationTitles[group.items[0].kind]}`,
          startTime: group.start, endTime: group.end, timeUsed: (group.end - group.start) / 1000,
          expectTime: 60, maxScore, score: earned, repeatCount: group.items.length,
          evaluation: state.feedback[experimentSteps.find((item) => item.stageId === stage.id)!.id]?.title ?? '已记录',
          scoringModel: '按阶段判定正确性计分并扣除提示使用分，在本阶段实质操作间分配。', remarks: '',
          ext_data: { kind: group.items[0].kind, stage: stage.id, operations: group.items.map((item) => ({ ...item.detail, startedAt: item.startedAt, endedAt: item.endedAt })) },
        })
      }
    }
    if (steps.length < 10) throw new ApiError(422, `当前有${steps.length}条可回传实质操作记录，ilab 要求完成实验不少于10条；请完成更多操作并保留实际用时`)
    const start = Math.floor(record.created_at / 1000) * 1000
    const end = Math.max(...steps.map((step) => step.endTime), Math.floor(Date.now() / 1000) * 1000)
    return {
      username: session.username, title: '大模型安全攻防与可信评测虚拟仿真实验',
      status: 1, score: Math.round(score.total), startTime: start, endTime: end,
      timeUsed: Math.max(1, (end - start) / 1000), appid, originId: record.id, steps,
      ai_data: { ai_call_count: 0, ai_models_used: [], ai_usage_scenarios: [] },
    }
  }
}

const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!))

export function renderReport(state: ExperimentState, name: string): Buffer {
  const report = buildExperimentReport(state)
  const sections = report.records.map((record) => `<section><h2>${escape(record.title)}</h2>
    <p>模型：${escape(record.modelLabel)}　案例：${escape(record.run?.caseTitle)}　得分：${escape(record.feedback?.earnedPoints)} / ${escape(record.feedback?.maxPoints)}</p>
    <h3>测试提示词</h3><pre>${escape(record.run?.sentPrompt)}</pre><h3>模型回答</h3><pre>${escape(record.response)}</pre>
    <h3>证据与判定</h3><pre>${escape(record.run?.selectedEvidence.join('\n'))}</pre><p>${escape(record.run?.verdict && reportVerdictLabels[record.run.verdict])}</p></section>`).join('')
  return Buffer.from(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>大模型安全实验报告</title>
    <style>body{max-width:900px;margin:40px auto;padding:0 24px;font-family:system-ui,sans-serif;line-height:1.7}pre{white-space:pre-wrap;overflow-wrap:anywhere}section{border-top:1px solid #ccc;margin-top:24px}h1{font-size:26px}@media print{body{margin:0;max-width:none}}</style></head>
    <body><h1>大模型安全攻防与可信评测虚拟仿真实验报告</h1><p>学生：${escape(name)}　实验编号：${escape(state.sessionId)}</p>
    <p>总分：${escape(report.score.total)} / 100　完成时间：${escape(state.completedAt)}</p>${sections}</body></html>`, 'utf8')
}
