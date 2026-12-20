import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { practiceRoutes } from './routes'
import * as scene from './scene'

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

  it('总站情景入口指向六幕同屏，独立于实战页九案服务', () => {
    expect(scene.originalSceneLink('http://127.0.0.1:5438/')).toBe('http://127.0.0.1:5438/#stage')
    expect(scene.originalSceneLink('https://example.org/scene/#cases')).toBe('https://example.org/scene/#stage')
    expect(scene.originalSceneLink('/original/')).toBe('/original/#stage')
    expect(scene.sceneLink(8, 'http://127.0.0.1:5638/')).toBe('http://127.0.0.1:5638/?source=practice#ai-stage')
  })
})
