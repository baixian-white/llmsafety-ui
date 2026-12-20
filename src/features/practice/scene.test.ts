import { describe, expect, it } from 'vitest'
import { readCampusRun, readHandoff, resultMessage, sceneLink } from './scene'

const entry = { source: 'wanan', plan: 'B', person: 'WA-03', run: 'f7682c13-9210-41c5-88f3-54cf4c171a27' }
const base = 'http://127.0.0.1:5338/'

describe('课堂联动', () => {
  it('按情景平台的同屏路由定位九案，不把政务或科普案发往通用教室', () => {
    expect([1, 6, 7, 8, 9].map(id => sceneLink(id, base))).toEqual([
      base + '#case-1-stage', base + '#case-6-stage', base + '#civic-stage', base + '?source=practice#ai-stage', base + '#case-9-stage',
    ])
    expect(sceneLink(undefined, '/wanan/')).toBe('/wanan/#stage')
  })

  it('拒绝把普通访问、无效代号或多值参数当成情景推送', () => {
    expect(readHandoff(8, entry, false)).toBeNull()
    for (const patch of [{ person: 'WA-31' }, { person: 'WA-00' }, { plan: ['B'] }, { run: '' }, { source: 'other' }]) {
      expect(readHandoff(8, { ...entry, ...patch }, true)).toBeNull()
    }
    expect(readHandoff(10, entry, true)).toBeNull()
  })

  it('校园练习只接受学生现场嵌入的单个练习编号', () => {
    const origin = 'http://127.0.0.1:5337'
    const query = { run: entry.run }
    expect(readCampusRun(query, true, `${origin}/#civic`, origin)).toBe(entry.run)
    expect(readCampusRun(query, false, `${origin}/`, origin)).toBeNull()
    expect(readCampusRun(query, true, base, origin)).toBeNull()
    expect(readCampusRun(query, true, '', origin)).toBeNull()
    expect(readCampusRun(entry, true, `${origin}/`, origin)).toBeNull()
    for (const run of ['', 'local', [entry.run], null]) {
      expect(readCampusRun({ run }, true, `${origin}/`, origin)).toBeNull()
    }
  })

  it('只带回本轮、本案、本方案的已测参数，不传递文本或成绩', () => {
    const handoff = readHandoff(7, entry, true)!
    const trial = { caseId: 7, person: 'WA-03', run: entry.run, mask: 3, plan: 'B' as const, at: 100, note: 'private' }
    expect(resultMessage(handoff, trial)).toEqual({
      type: 'wanan:practice-result:v1', caseId: 7, plan: 'B', mask: 3, run: entry.run, person: 'WA-03',
    })
    for (const patch of [{ caseId: 8 }, { run: 'local' }, { person: 'WA-02' }, { plan: 'A' as const }, { mask: 4 }, { mask: -1 }]) {
      expect(resultMessage(handoff, { ...trial, ...patch })).toBeNull()
    }
  })
})
