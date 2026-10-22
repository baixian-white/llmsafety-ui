import { computed, effectScope, ref, watch } from 'vue'
import { useExperiment, EXPERIMENT_STORAGE_KEY } from './useExperiment'
import type { ExperimentState } from './types'
import type { ExperimentOperation } from './operations'

interface User { id: string; username: string; displayName: string; provider: 'guest' | 'ilab' }
interface RemoteExperiment {
  id: string; state: ExperimentState; revision: number; createdAt: number; updatedAt: number
  submissionStatus: 'draft' | 'failed' | 'sending' | 'uncertain' | 'submitted'
  receiptId: string | null; submissionError: string | null; reportUploaded: boolean
  ilabQueryUrl?: string
  operations?: ExperimentOperation[]
}
interface Draft { userId: string; id: string; revision: number; state: ExperimentState; operations: ExperimentOperation[] }
const CACHE = 'llmsafety_backend_draft_v1'

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method, credentials: 'same-origin', signal: AbortSignal.timeout(20000),
    headers: { 'X-Experiment-Client': '1', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('实验服务器暂时无法连接，进度保存在当前浏览器')
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || '服务器请求未成功')
  return result as T
}

export function createBackendStore(store = useExperiment()) {
  const user = ref<User | null>(null)
  const remote = ref<RemoteExperiment | null>(null)
  const status = ref<'connecting' | 'saved' | 'saving' | 'error'>('connecting')
  const error = ref('')
  const submitting = ref(false)
  const ready = ref(false)
  let connecting: Promise<void> | undefined
  let queue = Promise.resolve()
  let timer: ReturnType<typeof setTimeout> | undefined
  let savedOperationIds = new Set<string>()
  let restoring = false

  function cache() {
    if (!user.value || !remote.value) return
    try { localStorage.setItem(CACHE, JSON.stringify({ userId: user.value.id, id: remote.value.id, revision: remote.value.revision, state: store.state.value, operations: store.operations.value })) }
    catch { error.value = '本机缓存无法写入，请保持网络连接并及时保存实验' }
  }
  function restore(state: ExperimentState, operations: ExperimentOperation[], baseline: number) {
    restoring = true
    store.state.value = state
    store.resetOperationJournal(operations, baseline)
    try { localStorage.setItem(EXPERIMENT_STORAGE_KEY, JSON.stringify(state)) } catch { /* Server record remains available. */ }
    restoring = false
  }
  async function newRecord(preserve = false) {
    const local = JSON.parse(JSON.stringify(store.state.value)) as ExperimentState
    const { experiment } = await request<{ experiment: RemoteExperiment }>('/experiments', 'POST')
    remote.value = experiment
    savedOperationIds.clear()
    restore(preserve ? { ...local, sessionId: experiment.id, startedAt: experiment.state.startedAt } : experiment.state, [], experiment.createdAt)
  }
  async function initialize() {
    if (ready.value && !new URL(window.location.href).searchParams.has('ticket')) return
    if (connecting) return connecting
    connecting = (async () => {
      status.value = 'connecting'
      error.value = ''
      ready.value = false
      try {
        const url = new URL(window.location.href)
        const ticket = url.searchParams.get('ticket')
        if (ticket) {
          const result = await request<{ user: User }>('/auth/ilab', 'POST', { ticket })
          user.value = result.user
          url.searchParams.delete('ticket')
          url.searchParams.delete('token')
          history.replaceState(history.state, '', url.pathname + url.search + url.hash)
        } else {
          const result = await request<{ user: User | null }>('/auth/session')
          user.value = result.user || (await request<{ user: User }>('/auth/guest', 'POST')).user
        }
        const latest = await request<{ experiment: RemoteExperiment | null }>('/experiments/latest')
        if (latest.experiment) {
          remote.value = latest.experiment
          const saved = latest.experiment.operations ?? []
          savedOperationIds = new Set(saved.map((item) => item.id))
          let draft: Draft | undefined
          try { draft = JSON.parse(localStorage.getItem(CACHE) || 'null') ?? undefined } catch { /* Ignore invalid cache. */ }
          const useDraft = draft?.userId === user.value.id && draft.id === remote.value.id
            && draft.revision === remote.value.revision && ['draft', 'failed'].includes(remote.value.submissionStatus)
            && Array.isArray(draft.operations) && draft.state?.version === 2
          restore(useDraft ? draft!.state : remote.value.state, useDraft ? draft!.operations : saved, Date.now())
        } else await newRecord(!ticket && store.state.value.status !== 'not-started')
        ready.value = true
        status.value = 'saved'
        cache()
        if (store.operations.value.some((item) => !savedOperationIds.has(item.id))
          || (remote.value && ['draft', 'failed'].includes(remote.value.submissionStatus)
            && JSON.stringify(store.state.value) !== JSON.stringify(remote.value.state))) await flush()
      } catch (cause) {
        status.value = 'error'
        error.value = cause instanceof Error ? cause.message : '实验服务器连接失败'
      }
    })().finally(() => { connecting = undefined })
    return connecting
  }
  function flush() {
    if (timer) clearTimeout(timer)
    const task = queue.then(async () => {
      if (!ready.value || !remote.value) return
      if (store.state.value.sessionId !== remote.value.id) await newRecord()
      if (!['draft', 'failed'].includes(remote.value!.submissionStatus)) return
      status.value = 'saving'
      try {
        let pending = store.operations.value.filter((item) => !savedOperationIds.has(item.id))
        do {
          const batch = pending.slice(0, 400)
          const result = await request<{ experiment: RemoteExperiment }>(`/experiments/${remote.value!.id}`, 'PUT', {
            revision: remote.value!.revision, state: store.state.value, operations: batch,
          })
          remote.value = result.experiment
          batch.forEach((item) => savedOperationIds.add(item.id))
          pending = store.operations.value.filter((item) => !savedOperationIds.has(item.id))
          cache()
        } while (pending.length)
        status.value = 'saved'
        error.value = ''
      } catch (cause) {
        status.value = 'error'
        error.value = cause instanceof Error ? cause.message : '实验保存失败'
        throw cause
      }
    })
    queue = task.catch(() => {})
    return task
  }
  watch(() => JSON.stringify({ ...store.state.value, elapsedSeconds: 0, operations: store.operations.value }), () => {
    if (restoring || !ready.value) return
    if (remote.value && !['draft', 'failed'].includes(remote.value.submissionStatus) && store.state.value.sessionId === remote.value.id) {
      status.value = 'error'
      error.value = '本次成绩已提交或正在核验，继续测试请开始新实验'
      return
    }
    cache()
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { void flush().catch(() => {}) }, 400)
  }, { flush: 'sync' })

  async function submit() {
    if (submitting.value || !remote.value) return
    submitting.value = true
    error.value = ''
    try {
      await flush()
      const { experiment } = await request<{ experiment: RemoteExperiment }>(`/experiments/${remote.value.id}/submit`, 'POST')
      remote.value = experiment
      status.value = 'saved'
      cache()
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : '成绩回传失败'
      status.value = 'error'
      try { remote.value = (await request<{ experiment: RemoteExperiment }>(`/experiments/${remote.value!.id}`)).experiment } catch { /* Keep local state for retry. */ }
    } finally { submitting.value = false }
  }
  async function restart() {
    await queue
    await newRecord()
    cache()
    status.value = 'saved'
    error.value = ''
  }
  const label = computed(() => {
    if (submitting.value) return '正在回传至 ilab…'
    if (status.value === 'connecting') return '连接实验服务器…'
    if (status.value === 'error') return '保存或回传待处理'
    if (remote.value?.submissionStatus === 'submitted') return remote.value.reportUploaded ? '成绩与报告已回传至 ilab' : '成绩已回传，报告待上传'
    return status.value === 'saving' ? '正在保存…' : '实验记录已保存'
  })
  return { user, remote, ready, status, error, submitting, label, initialize, flush, submit, restart }
}

let shared: ReturnType<typeof createBackendStore> | undefined
export function useExperimentBackend() {
  // Automatic saving belongs to the shared experiment, beyond any single page.
  return shared ??= effectScope(true).run(() => createBackendStore())!
}
