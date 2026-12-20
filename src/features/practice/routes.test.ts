import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { practiceRoutes } from './routes'

describe('双平台门户', () => {
  it('总站不套用实战导航，实战中心和原有案例、报告深链保持独立', () => {
    const router = createRouter({ history: createMemoryHistory(), routes: practiceRoutes })
    expect(router.resolve('/').meta.portal).toBe(true)
    expect(router.resolve('/').meta.practice).toBeUndefined()
    expect(router.resolve('/practice').name).toBe('Home')
    expect(router.resolve({ name: 'Home' }).path).toBe('/practice')
    expect(router.resolve('/practice/8?source=wanan').name).toBe('PracticeCase')
    expect(router.resolve('/practice/reports/7').name).toBe('Reports')
    expect(router.resolve('/practice/course').name).toBe('Course')
  })
})
