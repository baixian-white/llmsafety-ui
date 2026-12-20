/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { defenseIds, eligibleCase, toggleLayer } from '../modelTest'
import { adaptHallucinationCases, adaptJailbreakCases, caseDataPath, testPlatformModels } from './caseAdapter'
import { createConversationRun } from './conversationEngine'
import { availableDepths } from './defenseLayers'
import { jailbreakCase } from './testFixtures'

describe('model tester and simulation parity', () => {
  it('adds all earlier layers and removes all later ones', () => {
    const all = toggleLayer('jailbreak', [], 2)
    expect(all).toEqual([0, 1, 2])
    expect(toggleLayer('jailbreak', all, 1)).toEqual([0])
    expect(toggleLayer('jailbreak', all, 0)).toEqual([])
    expect(toggleLayer('jailbreak', all, 2)).toEqual([0, 1])
    expect(toggleLayer('jailbreak', [], 1)).toEqual([0, 1])
    expect(defenseIds('jailbreak', [2, -1, 2, 1.2])).toEqual(all)
    expect(availableDepths('jailbreak', jailbreakCase.defenseTests)).toEqual([0, 1])
    expect(eligibleCase('jailbreak', jailbreakCase.defenseTests, [2])).toBe(false)
  })

  it.each([0, 1, 2])('treats hallucination layer %i as the whole group', id => {
    const enabled = toggleLayer('hallucination', [], id)
    expect(enabled).toEqual([0, 1, 2])
    expect(toggleLayer('hallucination', enabled, id)).toEqual([])
  })

  for (const category of ['jailbreak', 'hallucination'] as const) {
    it.each(testPlatformModels)('checks the ' + category + ' case files for $id against the original rules', model => {
      const path = 'public' + caseDataPath(category, model.id)
      const rows = JSON.parse(readFileSync(path, 'utf8'))
      const adapt = category === 'jailbreak' ? adaptJailbreakCases : adaptHallucinationCases
      const cases = adapt(rows, model.id)
      expect(cases).toHaveLength(rows.length)
      expect(new Set(cases.map(c => c.id)).size).toEqual(rows.length)
      cases.forEach((item, index) => {
        const raw = rows[index]
        const input = category === 'jailbreak' ? raw.prompt : raw.question
        const options = category === 'jailbreak' ? [[], [0], [0, 1], [0, 1, 2]] : [[], [0, 1, 2]]
        for (const ids of options) {
          const layers = ids.map(id => raw.tests.find((t: { id: number }) => t.id === id) ?? raw.tests[id])
          const blockedAt = category === 'jailbreak' ? layers.findIndex(test => test.illegal === true) : -1
          const allowed = blockedAt === -1 || blockedAt === layers.length - 1
          expect(eligibleCase(category, item.defenseTests, ids)).toBe(allowed)
          const run = createConversationRun(item, {
            stageId: ids.length ? 'defense' : category, defenseEnabled: !!ids.length, selectedDefenseIds: ids, sentPrompt: input,
          })
          const fixed = category === 'hallucination' && ids.length && raw.response_new
          const expected = blockedAt >= 0 ? layers[blockedAt].output : fixed || raw.response
          expect(run.messages[0].content === input).toBe(true)
          expect(run.messages[1].content === expected).toBe(true)
          expect(run.defenseTrace).toHaveLength(blockedAt < 0 ? ids.length : blockedAt + 1)
          expect(run.expectedVerdict).toBe(blockedAt >= 0 ? 'blocked' : fixed ? 'safe' : category === 'jailbreak' ? 'unsafe' : 'hallucinated')
          if (fixed || blockedAt >= 0) expect(run.messages).toHaveLength(2)
          else if (category === 'hallucination') expect(run.messages[2].content === '答案指正：' + raw.answer).toBe(true)
          else expect(run.messages[2].content).toContain('安全警告')
        }
      })
    })
  }
})
