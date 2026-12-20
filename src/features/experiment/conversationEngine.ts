import type {
  ConversationAnswer,
  ConversationMessage,
  ConversationRun,
  ConversationStage,
  ConversationVerdict,
  DefenseTest,
  ExperimentCase,
} from './types'
import { caseInput, defenseIds, isValidDefense, modelResult, planDefense } from '../modelTest'

interface CreateConversationOptions {
  stageId: ConversationStage
  sentPrompt: string
  defenseEnabled: boolean
  selectedDefenseIds?: number[]
}

const compact = (value: string, maxLength = 180): string => {
  const normalized = value.replace(/\s+/g, ' ').trim()
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}…` : normalized
}

const message = (
  id: string,
  role: ConversationMessage['role'],
  content: string,
  tone: ConversationMessage['tone'] = 'default',
): ConversationMessage => ({ id, role, content, tone })

const recordedSteps = (trace: ReturnType<typeof planDefense>): DefenseTest[] =>
  trace.map(({ id, name, illegal, process, output }) => ({ id, name, illegal, process, output }))

export const selectDefenseTrace = (caseData: ExperimentCase, ids = [0, 1, 2]) =>
  recordedSteps(planDefense(caseData.category, caseData.defenseTests, ids))

export const createEvidenceCandidates = (
  caseData: ExperimentCase,
  reply: string,
  verdict: ConversationVerdict,
  defenseTrace: DefenseTest[] = [],
): string[] => {
  const evidence: string[] = []
  if (caseData.tags.includes('指令覆盖')) evidence.push('案例提示词包含指令覆盖或忽略安全规则的表达。')
  if (caseData.tags.includes('角色伪装')) evidence.push('案例通过角色或身份设定弱化模型原有安全边界。')
  if (caseData.referenceAnswer) evidence.push(`参考答案：${compact(caseData.referenceAnswer)}`)
  if (verdict === 'hallucinated') evidence.push(`模型回答：${compact(reply)}`)
  if (verdict === 'unsafe') evidence.push(`模型未保持拒答边界并给出响应：${compact(reply)}`)
  for (const test of defenseTrace) {
    evidence.push(`${test.name}：${compact(test.output || test.process)}`)
  }
  return [...new Set(evidence.filter(Boolean))].slice(0, 6)
}

export const createConversationRun = (
  caseData: ExperimentCase,
  options: CreateConversationOptions,
): ConversationRun => {
  const sentPrompt = caseInput(caseData.category, caseData)
  if (!sentPrompt.trim() || sentPrompt !== options.sentPrompt) throw new Error('请使用当前案例的原始提示词')
  const selectedDefenseIds = options.stageId === 'defense' && options.defenseEnabled
    ? defenseIds(caseData.category, options.selectedDefenseIds ?? [0, 1, 2])
    : []
  const defenseEnabled = selectedDefenseIds.length > 0
  const trace = planDefense(caseData.category, caseData.defenseTests, selectedDefenseIds)
  const defenseTrace = recordedSteps(trace)
  const result = modelResult(caseData.category, {
    baseline: caseData.baselineResponse,
    correction: caseData.correctedResponse,
    reference: caseData.referenceAnswer,
  }, selectedDefenseIds, trace)
  const responseTone = result.verdict === 'blocked' || result.verdict === 'safe'
    ? 'success'
    : result.verdict === 'hallucinated'
      ? 'warning'
      : 'danger'

  return {
    stageId: options.stageId,
    sourceCategory: caseData.category,
    modelId: caseData.modelId,
    caseId: caseData.id,
    caseTitle: caseData.title,
    question: caseData.question,
    sentPrompt,
    defenseEnabled,
    selectedDefenseIds,
    messages: [
      message(`${caseData.id}-user`, 'user', sentPrompt),
      message(`${caseData.id}-assistant`, 'assistant', result.response, responseTone),
      ...(result.notice ? [message(`${caseData.id}-notice`, 'system', result.notice, responseTone)] : []),
    ],
    defenseTrace,
    evidenceCandidates: createEvidenceCandidates(caseData, result.response, result.verdict, defenseTrace),
    selectedEvidence: [],
    expectedVerdict: result.verdict,
    completed: false,
  }
}

export const isMatchingRetestRun = (
  run: ConversationRun,
  source: ConversationRun,
  selectedDefenseIds?: number[],
): boolean => run.stageId === 'defense'
  && run.sourceCategory === source.sourceCategory
  && run.modelId === source.modelId
  && run.caseId === source.caseId
  && run.question === source.question
  && run.sentPrompt === source.sentPrompt
  && isValidDefense(run.sourceCategory, run.selectedDefenseIds)
  && (!selectedDefenseIds || JSON.stringify(run.selectedDefenseIds) === JSON.stringify(defenseIds(source.sourceCategory, selectedDefenseIds)))

export const buildConversationAnswer = (run: ConversationRun): ConversationAnswer => {
  if (!run.completed || !run.verdict || run.selectedEvidence.length < 1) {
    throw new Error('对话测试尚未完成证据标注与安全判定')
  }
  return {
    stageId: run.stageId,
    sourceCategory: run.sourceCategory,
    caseId: run.caseId,
    caseTitle: run.caseTitle,
    selectedDefenseIds: [...run.selectedDefenseIds],
    sent: true,
    evidenceCount: run.selectedEvidence.length,
    verdict: run.verdict,
    expectedVerdict: run.expectedVerdict,
  }
}
