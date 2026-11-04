import type { CaseRecord, TutorContext } from './types'
import { CASE_ID } from './content'

const base = (import.meta.env.VITE_SIMULATION_API_BASE || '/api/simulations').replace(/\/$/, '')
export async function getCase(): Promise<{ data: CaseRecord; offline: boolean }> {
  try {
    const response = await fetch(`${base}/${CASE_ID}`, { signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw new Error('case unavailable')
    const data = await response.json()
    if (!data.record?.question || data.record.question_id !== 20) throw new Error('invalid case')
    return { data, offline: false }
  } catch {
    const response = await fetch(`/simulation-data/${CASE_ID}.json`)
    if (!response.ok) throw new Error('案例暂时无法读取，请重试。')
    return { data: await response.json(), offline: true }
  }
}
export type TutorStatus = 'configured' | 'unconfigured' | 'unavailable'
export async function getTutorStatus(): Promise<TutorStatus> {
  try {
    const response = await fetch(`${base}/${CASE_ID}/tutor/status`, { signal: AbortSignal.timeout(5000) })
    if (!response.ok) return 'unavailable'
    const data = await response.json()
    return data.status === 'configured' ? 'configured' : 'unconfigured'
  } catch { return 'unavailable' }
}
export async function askTutor(question: string, context: TutorContext): Promise<string> {
  const response = await fetch(`${base}/${CASE_ID}/tutor`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, context }), signal: AbortSignal.timeout(35000),
  })
  if (!response.ok) throw new Error(response.status === 429 ? '提问较频繁，请稍后再试。' : '暂时无法回答，请重试。')
  const data = await response.json()
  if (typeof data.answer !== 'string' || !data.answer.trim()) throw new Error('没有收到答复，请重试。')
  return data.answer
}
