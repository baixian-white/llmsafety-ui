import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { createBackendStore, useExperimentBackend } from './useExperimentBackend'
import { createExperimentStore, useExperiment } from './useExperiment'
import { createInitialState } from './engine'

class MemoryStorage implements Storage {
  values = new Map<string, string>()
  get length() { return this.values.size }
  clear() { this.values.clear() }
  getItem(key: string) { return this.values.get(key) ?? null }
  key(index: number) { return [...this.values.keys()][index] ?? null }
  removeItem(key: string) { this.values.delete(key) }
  setItem(key: string, value: string) { this.values.set(key, value) }
}
const scopes: ReturnType<typeof effectScope>[] = []
afterEach(() => { scopes.splice(0).forEach((scope) => scope.stop()); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals() })

function setup() {
  vi.useFakeTimers()
  const storage = new MemoryStorage()
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('window', { location: { href: 'http://127.0.0.1:5173/experiment' } })
  vi.stubGlobal('history', { state: null, replaceState: vi.fn() })
  const state = { ...createInitialState(), sessionId: 'a'.repeat(32), startedAt: new Date().toISOString() }
  const experiment = { id: state.sessionId, state, revision: 0, createdAt: Date.now(), updatedAt: Date.now(), submissionStatus: 'draft', receiptId: null, submissionError: null, reportUploaded: false, operations: [] }
  const user = { id: 'user1', username: 'student1', displayName: '学生甲', provider: 'ilab' }
  let fail = false
  const saves: Array<Record<string, unknown>> = []
  const fetcher = vi.fn(async (path: string, init?: RequestInit) => {
    if (fail) throw new Error('network offline')
    const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
    if (path.endsWith('/auth/session')) return json({ user })
    if (path.endsWith('/experiments/latest')) return json({ experiment })
    if (init?.method === 'PUT') {
      const body = JSON.parse(String(init.body))
      saves.push(body)
      return json({ experiment: { ...experiment, state: body.state, revision: body.revision + 1 } })
    }
    throw new Error(`Unexpected path: ${path}`)
  })
  vi.stubGlobal('fetch', fetcher)
  const makeStore = () => {
    const store = createExperimentStore(new MemoryStorage())
    const scope = effectScope()
    scopes.push(scope)
    const backend = scope.run(() => createBackendStore(store))!
    return { store, backend }
  }
  return { storage, experiment, user, saves, makeStore, setOffline: (value: boolean) => { fail = value } }
}

describe('browser backend persistence', () => {
  it('shows the persisted ilab outcome after reopening a submitted experiment', async () => {
    const test = setup()
    test.experiment.submissionStatus = 'submitted'
    test.experiment.reportUploaded = true
    const { backend } = test.makeStore()
    await backend.initialize()
    expect(backend.label.value).toBe('成绩与报告已回传至 ilab')
    backend.remote.value!.reportUploaded = false
    expect(backend.label.value).toBe('成绩已回传，报告待上传')
    expect(test.saves).toHaveLength(0)
  })

  it('continues automatically saving the shared experiment after its first page scope is stopped', async () => {
    const test = setup()
    const page = effectScope()
    scopes.push(page)
    const { store, backend } = page.run(() => ({ store: useExperiment(), backend: useExperimentBackend() }))!
    await backend.initialize()
    expect(test.saves).toHaveLength(0)
    page.stop()
    expect(useExperimentBackend()).toBe(backend)
    store.setGuideEnabled(false)
    store.recordOperation('case-selected', { caseId: 'case1' }, 'jailbreak')
    await vi.advanceTimersByTimeAsync(401)
    expect(test.saves).toHaveLength(1)
    expect((test.saves[0].state as { guideEnabled: boolean }).guideEnabled).toBe(false)
    expect(test.saves[0].operations).toHaveLength(1)
    expect(backend.status.value).toBe('saved')
  })

  it('restores only the authenticated user record, ignoring another user cache', async () => {
    const test = setup()
    test.storage.setItem('llmsafety_backend_draft_v1', JSON.stringify({ userId: 'other', id: test.experiment.id, revision: 0,
      state: { ...test.experiment.state, guideEnabled: false }, operations: [] }))
    const { store, backend } = test.makeStore()
    await backend.initialize()
    expect(backend.ready.value).toBe(true)
    expect(store.state.value.guideEnabled).toBe(true)
    expect(store.state.value.sessionId).toBe(test.experiment.id)
  })

  it('restores and saves a pending snapshot even when there are no new operation IDs', async () => {
    const test = setup()
    test.storage.setItem('llmsafety_backend_draft_v1', JSON.stringify({ userId: test.user.id, id: test.experiment.id, revision: 0,
      state: { ...test.experiment.state, guideEnabled: false }, operations: [] }))
    const { store, backend } = test.makeStore()
    await backend.initialize()
    expect(store.state.value.guideEnabled).toBe(false)
    expect(test.saves).toHaveLength(1)
    expect(backend.remote.value?.revision).toBe(1)
  })

  it('keeps unsaved operations in browser cache after a network failure and replays them on reconnect', async () => {
    const test = setup(), first = test.makeStore()
    await first.backend.initialize()
    first.store.recordOperation('case-selected', { caseId: 'case1' }, 'jailbreak')
    test.setOffline(true)
    await expect(first.backend.flush()).rejects.toThrow('network offline')
    const cache = JSON.parse(test.storage.getItem('llmsafety_backend_draft_v1')!)
    expect(cache.operations).toHaveLength(1)
    test.setOffline(false)
    const second = test.makeStore()
    await second.backend.initialize()
    expect(second.store.operations.value).toHaveLength(1)
    expect(test.saves).toHaveLength(1)
    expect(test.saves[0].operations).toHaveLength(1)
  })
})
