import type { Plan } from './catalog'
import type { Trial } from './records'
import { portalUser } from './portalSession'

export interface Handoff {
  caseId: number
  person: string
  plan: Plan
  run: string
}

const classroom = import.meta.env.VITE_SCENE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5338/' : '/wanan/')
const studentClassroom = import.meta.env.VITE_SCENE_STUDENT_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5337/' : classroom)
const original = import.meta.env.VITE_ORIGINAL_SCENE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5438/' : '/original/')
const originalStudent = import.meta.env.VITE_ORIGINAL_SCENE_STUDENT_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5437/' : '/original-student/')

export function originalSceneLink(base?: string) {
  return sceneLink(undefined, base ?? (portalUser.value?.role === 'student' ? originalStudent : original))
}

export function sceneLink(id?: number, base?: string) {
  const student = portalUser.value?.role === 'student'
  const slug = id === 7 ? 'civic' : id === 8 ? 'ai' : id ? `case-${id}` : ''
  const url = new URL(base ?? (student ? studentClassroom : classroom), 'https://local.invalid')
  // The original #ai-stage bookmark without a source opens the city instead.
  if (!student && id === 8) url.searchParams.set('source', 'practice')
  url.hash = student ? slug : slug ? `${slug}-stage` : 'stage'
  return url.origin === 'https://local.invalid' ? url.pathname + url.search + url.hash : url.href
}

// The stage and its embedded student classroom use different origins in local mode.
export function studentOrigin() {
  return new URL(studentClassroom, location.href).origin
}

export const validPerson = (value: unknown): value is string =>
  typeof value === 'string' && /^WA-(0[1-9]|[12]\d|30)$/.test(value)
export const validRun = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value)
export const validCase = (id: number) => Number.isInteger(id) && id >= 1 && id <= 9
export const validMask = (id: number, mask: number) =>
  Number.isInteger(mask) && mask >= 0 && mask <= (id === 7 ? 3 : 7)

export function readHandoff(caseId: number, query: Record<string, unknown>, embedded: boolean): Handoff | null {
  const { source, plan, person, run } = query
  if (!embedded || source !== 'wanan' || !validCase(caseId) || !validPerson(person)
    || !validRun(run) || (plan !== 'A' && plan !== 'B')) return null
  return { caseId, person, run, plan }
}

export function resultMessage(handoff: Handoff, trial: Trial) {
  const { caseId, person, run, plan } = handoff
  if (trial.caseId !== caseId || trial.person !== person || trial.run !== run ||
    trial.plan !== plan || !validMask(caseId, trial.mask)) return null
  return { type: 'wanan:practice-result:v1', caseId, person, run, plan, mask: trial.mask }
}
