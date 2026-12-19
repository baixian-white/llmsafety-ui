import { computed, ref } from 'vue'
import { courseAnswer, isDefenseComparison, isEastQuestion } from './course'

const endpoint = '/api/xiaoan'
export const questionLimit = 1000

type Turn = {
  question: string
  answer: string
  source: 'pending' | 'course' | 'deepseek' | 'unknown' | 'error'
  topic?: string
}

function localReply(question: string, topic?: string): Turn {
  const answer = courseAnswer(question, topic)
  if (answer) return { question, answer, source: 'course', topic: topic ?? question }
  return { question, answer: '我在课程资料里还没找到这个问题的答案。换个问法，或试试下面的问题吧。', source: 'unknown' }
}

export function useXiaoan() {
  const turns = ref<Turn[]>([])
  const online = ref(false)
  const last = computed(() => turns.value[turns.value.length - 1])
  const pending = computed(() => last.value?.source === 'pending')
  let active: AbortController | undefined

  async function checkAvailability() {
    try {
      const response = await fetch(endpoint, { cache: 'no-store', signal: AbortSignal.timeout(3000) })
      online.value = response.ok && (await response.json())?.enabled === true
    } catch {
      // Static hosting serves the SPA's HTML at unknown paths.
      online.value = false
    }
  }

  async function ask(text: string) {
    const question = text.trim()
    if (pending.value || !question || question.length > questionLimit) return
    const previous = last.value
    const topic = previous?.topic && !courseAnswer(question) ? previous.topic : undefined
    const local = localReply(question, topic)
    if (!online.value || isDefenseComparison(question) || isEastQuestion(question) || (topic && local.source === 'course')) {
      turns.value.push(local)
      return
    }

    // Local questions stay on the device, even if the service later comes online.
    const messages = turns.value.slice(-4).filter(turn => turn.source === 'deepseek').flatMap(turn => [
      { role: 'user', content: turn.question },
      { role: 'assistant', content: turn.answer.slice(0, 3000) },
    ])
    messages.push({ role: 'user', content: question })
    const controller = new AbortController()
    active = controller
    turns.value.push({ question, answer: '', source: 'pending' })
    const timer = setTimeout(() => controller.abort(), 30000)
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages }),
        signal: controller.signal,
      })
      const answer = response.ok ? (await response.json())?.answer : null
      if (active !== controller) return
      if (response.status === 503) online.value = false
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('No answer')
      turns.value[turns.value.length - 1] = { question, answer: answer.trim(), source: 'deepseek' }
    } catch {
      if (active === controller) {
        turns.value[turns.value.length - 1] = local.source === 'course' || !online.value
          ? local
          : { question, answer: '在线问答暂时不可用，请稍后重试。', source: 'error' }
      }
    } finally {
      clearTimeout(timer)
      if (active === controller) active = undefined
    }
  }

  function stop() {
    if (!active) return
    active.abort()
    active = undefined
    return turns.value.pop()?.question
  }

  function clear() {
    stop()
    turns.value = []
  }

  function retry() {
    if (last.value?.source === 'error') return ask(turns.value.pop()!.question)
  }

  return { turns, last, pending, online, checkAvailability, ask, stop, clear, retry }
}
