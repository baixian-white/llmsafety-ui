import { afterEach, describe, expect, it, vi } from 'vitest'
import { portalUser, signIn, signOut } from './portalSession'
import { sceneLink } from './scene'

afterEach(() => {
  signOut()
  vi.unstubAllGlobals()
})

describe('统一入口演示身份', () => {
  it('教师进入九案控制台，分案实战仍能进入同屏，退出后清除身份', () => {
    const storage = { setItem: vi.fn(), removeItem: vi.fn() }
    vi.stubGlobal('sessionStorage', storage)
    expect(signIn('teacher', 'teacher1', '123456')).toBe(true)
    expect(portalUser.value).toEqual({ role: 'teacher', label: '教师', username: 'teacher1' })
    expect(storage.setItem).toHaveBeenCalledWith('wanan:portal:demo-role', 'teacher')
    expect(sceneLink(undefined, 'http://127.0.0.1:5638/#stage')).toBe('http://127.0.0.1:5638/')
    expect(sceneLink(7, '/wanan/')).toBe('/wanan/#civic-stage')
    expect(sceneLink(8, '/wanan/')).toBe('/wanan/?source=practice#ai-stage')
    signOut()
    expect(portalUser.value).toBeNull()
    expect(storage.removeItem).toHaveBeenCalledWith('wanan:portal:demo-role')
  })

  it.each(['student1', '001'])('学生用 %s 登录同一身份，链接指向学生界面', id => {
    expect(signIn('student', id, '123456')).toBe(true)
    expect(portalUser.value).toMatchObject({ role: 'student', username: 'student1', studentId: '001' })
    expect(sceneLink(undefined, 'http://127.0.0.1:5637/')).toBe('http://127.0.0.1:5637/')
    expect(sceneLink(7, '/student/')).toBe('/student/#civic')
    expect(sceneLink(8, '/student/')).toBe('/student/#ai')
    expect(sceneLink(1, '/student/')).toBe('/student/#case-1')
  })

  it('演示账号进入三阶九案的城市同屏，分案跳转保留教学场景', () => {
    expect(signIn('demo', 'yanshi', '123456')).toBe(true)
    expect(portalUser.value).toEqual({ role: 'demo', label: '演示', username: 'yanshi' })
    expect(sceneLink(undefined, '/wanan/')).toBe('/wanan/#stage')
    expect(sceneLink(7, '/wanan/')).toBe('/wanan/#civic-stage')
  })

  it('演示账号不能混用师生入口，密码错误时保持未登录', () => {
    expect(signIn('teacher', 'yanshi', '123456')).toBe(false)
    expect(signIn('student', 'yanshi', '123456')).toBe(false)
    expect(signIn('demo', 'teacher1', '123456')).toBe(false)
    expect(signIn('demo', '001', '123456')).toBe(false)
    expect(signIn('demo', 'yanshi', 'wrong')).toBe(false)
    expect(portalUser.value).toBeNull()
  })

  it('拒绝身份错配、错误密码和缺少前导零的学号', () => {
    expect(signIn('teacher', 'student1', '123456')).toBe(false)
    expect(signIn('teacher', '001', '123456')).toBe(false)
    expect(signIn('student', 'teacher1', '123456')).toBe(false)
    expect(signIn('student', '1', '123456')).toBe(false)
    expect(signIn('student', '001', 'wrong')).toBe(false)
    expect(signIn('teacher', 'teacher1', '')).toBe(false)
    expect(portalUser.value).toBeNull()
  })
})
