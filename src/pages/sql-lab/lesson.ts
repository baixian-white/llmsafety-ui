import { lessons, startId, type Lesson } from './catalog.ts'

export type Step = 0 | 1 | 2
export interface Attempt {
  step: Step
  answer: number | null
}
export interface Notebook {
  active: string
  drafts: Record<string, Attempt>
  best: Record<string, number>
  history: Record<string, number>
}

export const storageKey = 'llmsafety.sql-classroom.v4'
export const previousKeys = ['llmsafety.sql-classroom.v3', 'llmsafety.sql-classroom.v2', 'llmsafety.sql-classroom.v1']
export const freshAttempt = (): Attempt => ({ step: 0, answer: null })

// The incident query reproduces the visible rows, or inspects a post-event snapshot.
// It is not a reconstruction of the input or of a database log.
export function example(l: Lesson) {
  const { table, column, rows, field } = l.scene
  const quote = (value: string) => "'" + value.replace(/'/g, "''") + "'"
  const targetId = rows[l.target][0]
  const select = 'SELECT id, ' + column + ' FROM ' + table
  const where = 'WHERE ' + column + ' = '
  const condition = where + quote(l.value)
  const normal = select + '\n' + condition + ';'
  const parameterized = select + '\n' + where + '?;'
  const scope = l.topic.id === 'scope'
  const inspect = 'WHERE id = ' + quote(targetId)
  const returnedIds = rows.map(([id])=>id)
  // Replay only a fixed list of observed identifiers. No submitted text is parsed as SQL.
  const incident = select + '\n' + (scope
    ? 'WHERE id IN (' + returnedIds.map(quote).join(', ') + ')'
    : inspect) + ';'
  const extraIds = rows.filter(([,name]) => name !== l.value).map(([id]) => id)
  const explanation = scope
    ? '原请求按' + field + '精确匹配。事件中，输入改变了筛选逻辑。这里按响应中记录的编号复查结果，IN 表示匹配列表中的任一编号。'
    : '原查询只读。模拟事件后，用不变的编号 ' + targetId + ' 复查，避免按旧' + field + '查询时漏掉改名的记录。'
  const evidence = scope
    ? '「' + l.value + '」只匹配 ' + targetId + '。返回清单中还出现了 ' + extraIds.join('、') + '。'
    : l.topic.id === 'tamper'
      ? targetId + ' 仍在，' + field + '从「' + l.value + '」变成了「' + l.scene.altered + '」。'
      : '按编号 ' + targetId + ' 复查返回 0 条。本次模拟已确认删除，真实排查还需核对权限和日志。'
  return { select, where, condition, normal, parameterized, incident, explanation, evidence, targetId, extraIds, returnedIds }
}

export const steps = ['正常查询', '注入对比', '防御验证'] as const
export const safeguards = ['binding', 'access', 'both'] as const
export type Safeguard = typeof safeguards[number]
export type RecordState = 'expected' | 'extra' | 'absent' | 'changed' | 'missing'

export interface Outcome {
  title: string
  rows: RecordState[]
  result: string
  tone: 'normal' | 'risk' | 'safe'
}

// These are projections of a fixed incident, not executable database operations.
// One control protects the query structure, the other limits the account's scope.
export function comparison(l: Lesson, safeguard: Safeguard = 'both'): [Outcome, Outcome, Outcome] {
  const scope = l.topic.id === 'scope'
  const normal: RecordState[] = l.scene.rows.map(([,name]) => name === l.value ? 'expected' : 'absent')
  const affected: RecordState[] = normal.map(state => {
    if (scope) return state === 'expected' ? state : 'extra'
    if (state === 'absent') return state
    return l.topic.id === 'tamper' ? 'changed' : 'missing'
  })
  // Replay the same incident from the original snapshot. A bound value with
  // extra text has no exact match. Read-only protection preserves stored rows.
  const filtered = scope && safeguard !== 'access'
  const protectedRows: RecordState[] = filtered ? normal.map(() => 'absent') : [...normal]
  return [
    { title: '正常查询', rows: normal, tone: 'normal', result: scope ? '1 条' : '原记录' },
    { title: '注入后', rows: affected, tone: 'risk',
      result: scope ? l.scene.rows.length + ' 条' : l.topic.id === 'tamper' ? '内容改变' : '记录丢失' },
    { title: '有防护', rows: protectedRows, tone: 'safe', result: scope ? (filtered ? '0 条' : '1 条') : '保持原样' },
  ]
}

export function protection(l: Lesson, safeguard: Safeguard) {
  const scope = l.topic.id === 'scope'
  const binding = scope
    ? '整段异常输入只作为一个值，没有' + l.scene.field + '与它完全相同。原查询「' + l.value + '」仍可查到 ' + l.scene.rows[l.target][0] + '。'
    : '参数绑定把指令和值分开，输入无法改变这次查询的结构。'
  const access = scope
    ? '本例假定账号只可读取目标记录。即使筛选范围扩大，另外两条记录也不可见。'
    : '查询账号只有读取权限，不能修改或删除记录。'
  if (safeguard === 'access') return { title: l.topic.method, text: access }
  if (safeguard === 'binding') return { title: '参数化查询', text: binding }
  return {
    title: '参数化查询 + 最小权限',
    text: scope
      ? '绑定整段异常输入后匹配 0 条。授权范围只包含 ' + l.scene.rows[l.target][0] + '，查询原' + l.scene.field + '仍能返回这条记录。'
      : '把输入绑定为参数，防止查询结构变化。查询账号也只授予读取权限，不能改写或删除记录。',
  }
}

function validScore(score: unknown): score is number {
  return typeof score === 'number' && Number.isInteger(score) && score >= 0 && score <= 100
}

export function restore(raw: string | null): Notebook {
  const state: Notebook = { active: startId, drafts: {}, best: {}, history: {} }
  if (!raw) return state
  try {
    const data = JSON.parse(raw)
    const current = data?.version === 4
    for (const l of lessons) {
      const { id, scene, topic } = l
      const oldId = scene.id + '-' + (topic.id === 'tamper' ? 'quote' : topic.id === 'loss' ? 'normal' : 'scope')
      const oldScores = current ? data.history : data?.best
      for (const k of [oldId, 'basic:' + oldId, 'advanced:' + oldId]) {
        const score = oldScores?.[k]
        if (validScore(score)) state.history[oldId] = Math.max(score, state.history[oldId] ?? 0)
      }
      // Newly introduced incident categories must not inherit a pass from an unrelated task.
      const score = current ? data.best?.[id] : state.history[id]
      if (validScore(score)) state.best[id] = score
      if (!current) continue
      const a = data.drafts?.[id]
      if (!a || ![0, 1, 2].includes(a.step)) continue
      if (a.answer !== null && ![0, 1, 2].includes(a.answer)) continue
      state.drafts[id] = { step: a.step, answer: a.answer }
    }
    if (current && lessons.some(l => l.id === data.active)) state.active = data.active
  } catch {
    // A malformed browser record must never block the classroom.
  }
  return state
}
