import { describe, expect, it } from 'vitest'
import { createNotebook, isCurrent, reportText } from './records'

const draft = { caseId: 8, person: 'WA-03', run: 'local', plan: 'B' as const, mask: 7 }
function memory() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => { items.set(key, value) },
  }
}

describe('实战记录', () => {
  it('切换防线、抉择、课堂、案号或守护者后不能再提交旧结果', () => {
    const book = createNotebook('WA-03', memory())
    const first = book.retest(draft)
    expect(isCurrent(first, draft)).toBe(true)
    for (const patch of [{ mask: 0 }, { plan: 'A' as const }, { run: 'other' }, { caseId: 9 }, { person: 'WA-01' }]) {
      expect(isCurrent(first, { ...draft, ...patch })).toBe(false)
      expect(book.choose(first, { ...draft, ...patch })).toBe(false)
    }
    expect(book.chosen(8)).toBeUndefined()
  })

  it('多轮对比按案保存，明确选择某轮，刷新和切换代号不串档', () => {
    const storage = memory()
    const book = createNotebook('WA-03', storage)
    const best = book.retest(draft)
    book.retest({ ...draft, mask: 2 })
    expect(book.choose(best, draft)).toBe(true)
    book.retest({ ...draft, caseId: 9 })
    const restored = createNotebook('WA-03', storage)
    expect(restored.forCase(8).map(t => t.mask)).toEqual([7, 2])
    expect(restored.chosen(8)?.mask).toBe(7)
    expect(restored.chosen(9)).toBeUndefined()
    expect(createNotebook('WA-01', storage).forCase(8)).toEqual([])
    const report = reportText(8, restored.forCase(8))
    expect(report).toContain('WA-03')
    expect(report).toContain('权威检索')
    expect(report).toContain('前提纠偏')
    expect(report).not.toContain('undefined')
  })

  it('屏蔽损坏的本地记录，浏览器拒绝写入时仍可完成当次复测', () => {
    const book = createNotebook('WA-03', {
      getItem: () => JSON.stringify([null, {}, { ...draft, mask: 8, at: 100 }, { ...draft, person: 'WA-01', at: 100 }]),
      setItem() { throw new Error('Quota exceeded') },
    })
    expect(book.forCase(8)).toEqual([])
    book.retest(draft)
    expect(book.forCase(8)).toHaveLength(1)
    expect(book.warning.value).toBeTruthy()
  })
})
