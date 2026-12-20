import { computed, ref, shallowRef } from 'vue'
import { cases, evaluate, type PracticeCase } from './catalog'
import { validCase, validMask, validRun, type Handoff } from './scene'

export interface Configuration extends Handoff {
  mask: number
}

export interface Trial extends Configuration {
  at: number
  chosen?: boolean
}

export type Notebook = ReturnType<typeof createNotebook>
export const activeNotebook = shallowRef<Notebook>()
export const caseNumber = (id: number) => String(id).padStart(2, '0')
export const chapterLabel = (item: PracticeCase) => `第 ${item.chapters.join('–')} 章`
export const timeLabel = (at: number) => new Date(at).toLocaleString('zh-CN', { hour12: false })
export const measureNames = (item: PracticeCase, mask: number) =>
  item.measures.filter((_, i) => mask & (1 << i)).map(m => m.label).join('、') || '未启用防线'

export function isCurrent(trial: Trial | undefined, draft: Configuration): trial is Trial {
  return !!trial && trial.caseId === draft.caseId && trial.person === draft.person &&
    trial.run === draft.run && trial.plan === draft.plan && trial.mask === draft.mask
}

function isValid(t: Trial, person: string) {
  return t && t.person === person && validCase(t.caseId) && validMask(t.caseId, t.mask) &&
    (t.run === 'local' || validRun(t.run)) && (t.plan === 'A' || t.plan === 'B') &&
    Number.isSafeInteger(t.at) && t.at > 0 && (t.chosen === undefined || typeof t.chosen === 'boolean')
}

type LocalStorage = Pick<Storage, 'getItem' | 'setItem'>
function browserStorage() {
  try { return window.localStorage } catch { return undefined }
}

export function createNotebook(person: string, storage: LocalStorage | undefined = browserStorage()) {
  const key = `wanan:practice:v1:${person}`
  const warning = ref('')
  const trials = ref<Trial[]>([])
  const temporary = '浏览器未能保存记录。本次复测仍有效，请在离开前导出报告。'

  function restore() {
    try {
      if (!storage) { warning.value = temporary; return }
      const saved = JSON.parse(storage.getItem(key) ?? '[]')
      if (!Array.isArray(saved)) throw new Error()
      trials.value = saved.filter(t => isValid(t, person))
    } catch {
      warning.value = '本机记录无法读取，当前仅保留本次操作。'
    }
  }
  restore()

  function persist() {
    try {
      if (!storage) throw new Error()
      storage.setItem(key, JSON.stringify(trials.value))
      warning.value = ''
    } catch {
      warning.value = temporary
    }
  }

  function retest(config: Configuration): Trial {
    const trial = { ...config, at: Date.now() }
    if (!isValid(trial, person)) throw new Error('复测配置无效')
    trials.value.push(trial)
    persist()
    return trials.value[trials.value.length - 1]!
  }

  const forCase = (caseId: number) => trials.value.filter(t => t.caseId === caseId)
  const chosen = (caseId: number) => forCase(caseId).find(t => t.chosen)
  function choose(trial: Trial, draft: Configuration) {
    if (!isCurrent(trial, draft) || !trials.value.includes(trial)) return false
    for (const t of forCase(trial.caseId)) t.chosen = t === trial
    persist()
    return true
  }

  const lastCase = computed(() => trials.value[trials.value.length - 1]?.caseId)
  return { person, key, warning, trials, lastCase, forCase, chosen, retest, choose, restore }
}

export function reportText(id: number, trials: Trial[]) {
  const item = cases.find(c => c.id === id)!
  const selected = trials.find(t => t.chosen)
  return [
    '《网络攻击与防护》实验报告',
    `案 ${caseNumber(id)} · ${item.title}    ${chapterLabel(item)}    ${item.weeks}`,
    `守护者 ${trials[0]?.person ?? ''}    教学模拟数据 · 不计入正式成绩`,
    '', '一、情景与目标', `${item.site}：${item.summary}`, item.objective,
    '', '二、核查范围', '仅使用本案的脱敏教学样本，不连接实际业务系统。',
    '', '三、方案与复测证据',
    ...trials.flatMap((t, index) => {
      const outcome = evaluate(item, t.plan, t.mask)
      return [
        `第 ${index + 1} 轮    ${timeLabel(t.at)}    ${t.run === 'local' ? '自主实训' : '情景课堂'}`,
        `${t.plan} · ${item.plans[t.plan]}    防线：${measureNames(item, t.mask)}`,
        ...outcome.checks.map(check => `${check.label}（${check.verdict}）：${check.detail}`),
        `${outcome.headline}：${outcome.impact}`, '',
      ]
    }),
    '四、选定方案与业务影响',
    ...(selected ? [
      `第 ${trials.indexOf(selected) + 1} 轮 · ${item.plans[selected.plan]} · ${measureNames(item, selected.mask)}`,
      evaluate(item, selected.plan, selected.mask).impact,
    ] : ['尚未选定方案']),
    '现场验收、反思及教师复核以情景平台记录为准。',
  ].join('\r\n')
}

export function downloadReport(id: number, trials: Trial[]) {
  const blob = new Blob(['\ufeff', reportText(id, trials)], { type: 'text/plain;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `网络攻击与防护-案${caseNumber(id)}-${trials[0]?.person}-实验报告.txt`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
