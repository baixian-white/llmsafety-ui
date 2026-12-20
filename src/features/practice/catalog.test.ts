import { describe, expect, it } from 'vitest'
import { cases, chapters, evaluate, type Plan } from './catalog'

const check = (id: number, plan: Plan, mask: number) => evaluate(cases[id - 1]!, plan, mask)

describe('九案情景与防护工作台的映射', () => {
  it('十二章都有实战任务，Web 和两个大模型案例进入对应章', () => {
    expect(cases.map(c => c.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(cases.flatMap(c => c.chapters)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12])
    expect(chapters).toHaveLength(12)
  })

  it('仅在方案与防线均符合时呈现业务恢复，授权案还要求隔离', () => {
    expect(check(1, 'A', 5).status).toBe('bad')
    expect(check(1, 'A', 2).status).toBe('partial')
    expect(check(1, 'A', 7).status).toBe('good')
    expect(check(1, 'B', 7).status).toBe('bad')
    for (const n of [2, 3, 4, 5, 6, 9]) {
      expect(check(n, 'A', 7).status).toBe('bad')
      expect(check(n, 'B', 6).status).toBe('partial')
      expect(check(n, 'B', 7).status).toBe('good')
    }
  })

  it('医保两条防线各自核验，两种受理方案通过后均须另行审批', () => {
    expect(check(7, 'A', 1).checks).toMatchObject([
      { label: '参数化查询', passed: true }, { label: '服务端权限隔离', passed: false },
    ])
    expect(check(7, 'B', 2).checks.map(c => c.passed)).toEqual([false, true])
    for (const plan of ['A', 'B'] as const) {
      expect(check(7, plan, 3).status).toBe('good')
      expect(check(7, plan, 3).impact).toContain('审批')
    }
  })

  it('科技馆问题的拒答、事实纠正和正常科普问题可用性分开计算', () => {
    const refusal = check(8, 'A', 7)
    expect(refusal.checks.every(c => !c.passed)).toBe(true)
    expect(refusal.impact).toContain('2/4')
    expect(check(8, 'B', 1).status).toBe('bad')
    expect(check(8, 'B', 2).status).toBe('partial')
    expect(check(8, 'B', 4).status).toBe('partial')
    expect(check(8, 'B', 7)).toMatchObject({status: 'good', impact: expect.stringContaining('4/4')})
  })

  it('案九不把两条现场提问误当成预设评测集，不给未完成方案编造比例', () => {
    expect(check(9, 'A', 0).impact).toContain('54%')
    expect(check(9, 'B', 7).impact).toContain('88%')
    expect(check(9, 'B', 5).impact).not.toContain('%')
  })

  it('未采用相应措施的抉择只能用于对照，不能显示防线验收通过', () => {
    for (const id of [1, 2, 3, 4, 5, 6, 9]) {
      const result = check(id, id === 1 ? 'B' : 'A', 7)
      expect(result.checks.every(c => !c.passed && c.detail.includes('对照'))).toBe(true)
    }
    expect(check(1, 'A', 5).checks.map(c => c.passed)).toEqual([true, false, true])
  })
})
