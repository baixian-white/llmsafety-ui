import { describe, expect, it } from 'vitest'
import { createConversationRun } from '../experiment/conversationEngine'
import { hallucinationCase } from '../experiment/testFixtures'
import { createExperimentStore } from '../experiment/useExperiment'
import { localTrail } from './localTrail'

describe('本机学习轨迹', () => {
  it('只汇总实际发生的操作和有效答题，重做时移除旧判定，不复制学生输入', () => {
    const store = createExperimentStore()
    const read = () => localTrail(store.state.value)
    expect(read()).toEqual([])
    const sample = { ...hallucinationCase, question: '不应展示的原文' }
    const run = createConversationRun(sample, {
      stageId: 'hallucination', sentPrompt: sample.question, defenseEnabled: false,
    })
    store.setConversationRun('hallucination', run)
    expect(read().map(event => event.kind)).toEqual(['操作'])
    store.updateConversationAssessment('hallucination', [], 'uncertain')
    expect(read()).toHaveLength(1)
    store.updateConversationAssessment('hallucination', [run.evidenceCandidates[0]!], 'hallucinated')
    expect(read()).toMatchObject([
      { platform: '实战平台', kind: '操作' },
      { platform: '实战平台', kind: '答题', detail: expect.stringMatching(/1 条证据/) },
    ])
    expect(JSON.stringify(read())).not.toContain('不应展示的原文')
    store.setConversationRun('hallucination', run)
    expect(read().map(event => event.kind)).toEqual(['操作'])
    store.resetExperiment()
    expect(read()).toEqual([])
  })
})
