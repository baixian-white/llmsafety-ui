import type { StageId } from './types'

export const operationTitles = {
  'model-selected': '选择测试模型',
  'case-selected': '选择测试案例',
  'prompt-sent': '编辑并发送测试提示词',
  'evidence-selected': '标注响应证据',
  'verdict-selected': '作出安全判定',
  'assessment-saved': '保存证据与判定',
  'defense-configured': '配置防御策略',
  'stage-completed': '确认实验阶段结果',
} as const

export interface ExperimentOperation {
  id: string
  stage: StageId
  kind: keyof typeof operationTitles
  startedAt: number
  endedAt: number
  detail: Record<string, string | number | boolean | string[] | number[]>
}
