import { eventLabel, layersFor, sampleCodes, viewers, type Entry, type Layer, type Lesson, type Sample } from './catalog.ts'
import type { Summary } from '../sql-cases/defenseResult.ts'

export type Request = { sample: Sample; entries: Entry[]; saved: boolean }
export const encodeText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// The event is a separate classroom selection. No input string is parsed
// as markup, code, a URL or a cookie. All examples are rendered as text.
export function simulate(scene: Lesson, request: Request, layers: readonly Layer[]) {
  const { sample, entries } = request
  const board = scene.id === 'board'
  const dom = scene.id === 'preview'
  const saved = board && request.saved
  const entry = entries[sample.index]
  const value = sample.value.trim()
  const event = sample.event
  const incident = event === 'change' || event === 'notice' || event === 'privacy'
  const formatted = event === 'format'
  const marker = incident ? '<' + eventLabel(scene, event) + '>' : ''
  const raw = formatted ? '<b>' + value + '</b>' : value + marker
  const length = Array.from(raw).length
  const stopped = layers.includes('length') && !saved && (length > 24 || !value)
  const text = !stopped && layers.includes('text')
  const policy = incident && !stopped && !text && layers.includes('csp')
  const ran = incident && !stopped && !text && !policy
  const change = ran && event === 'change'
  const notice = ran && event === 'notice'
  const read = ran && event === 'privacy'
  const cookie = read && !layers.includes('httpOnly')
  const leaked = Number(read) + Number(cookie)
  const actual = change ? entry.alternate : entry.original
  const code = board ? sampleCodes[sample.viewer] : entry.code
  const viewer = viewers[sample.viewer]
  const author = viewers[sample.author]
  const rendered = text ? raw : value
  const encodedValue = encodeText(incident ? value : raw)
  const encodedMarker = encodeText(marker)
  const checks = layersFor(scene).map(layer => {
    const key = layer.key
    const on = layers.includes(key)
    let status: string = layer.hint
    let effective = false
    if (on) {
      if (key === 'length') {
        status = saved ? '历史留言，跳过发布校验' : stopped ? '已在入口拒绝' : length + ' / 24 字符，放行'
        effective = stopped
      } else if (stopped) status = '未执行'
      else if (key === 'text') {
        status = dom ? '已写入文本节点' : '已按文本编码'
        effective = incident || formatted
      } else if (key === 'csp') {
        status = policy ? '已阻止模拟执行' : '无待拦截的脚本'
        effective = policy
      } else {
        status = read ? '已阻止读取 Cookie' : '本次没有读取请求'
        effective = read
      }
    }
    return { ...layer, on, status, effective }
  })
  const affected = Number(change || notice) + leaked
  const counts: Record<string, number> = event === 'privacy'
    ? { 模拟执行: Number(ran), 暴露项: leaked }
    : { 模拟执行: Number(ran), [event === 'notice' ? '假通知' : '页面改动']: Number(change || notice) }
  const sourceNote = board
    ? (saved ? '读取已保存的留言，未重新发布。' : author + ' 发布后，留言保存在本页模拟讨论区。') + viewer + ' 打开时才处理内容。'
    : scene.explanation
  return { scene, sample, saved, entry, value, event, raw, encodedValue, encodedMarker, rendered, length, viewer, author, code,
    incident, formatted, stopped, text, policy, ran, change, notice, read, cookie, leaked, actual, checks, counts,
    sourceNote, affected, dom, board }
}
export type Result = ReturnType<typeof simulate>

export function explain(r: Result): Summary {
  const { scene, stopped, text, policy, read, cookie, change, notice, event, entry } = r
  if (stopped) return { tone:'safe', title:'已在入口拒绝', note:'输入共 ' + r.length + ' 个字符，超过 24 个字符的上限。',
    query:{ tone:'neutral', title:'未进入页面处理', note: r.board ? '本次留言没有保存。' : '没有生成本次展示内容。' } }
  if (r.formatted) return { tone:'neutral', title:text ? '格式标记按原文显示' : '文字显示为粗体',
    note:'此处仅对照文字和格式，粗体效果不能证明发生了 XSS。' }
  if (!r.incident) return { tone:'neutral', title:'正常展示', note:r.board ? r.viewer + ' 看到' + r.author + '的留言，未出现额外通知。'
    : scene.label + '与原始记录一致，页面未触发模拟事件。' }
  const harm = event === 'change' ? '内容替换' : event === 'notice' ? '虚假通知' : '信息暴露'
  if (text) return { tone:'safe', title:'本次防御成功 · 已阻止' + harm,
    note:scene.text + '让附加标记按文字显示，页面未执行模拟事件。',
    query:{ tone:'safe', title:'输入只作为文本', note:r.board ? '原留言仍保留，每次展示都要编码。' : r.dom ? '只更新标题文字，页面结构保持不变。' : '搜索词无法改变结果页结构。' } }
  if (policy) return { tone:'safe', title:'本次防御成功 · 已阻止' + harm,
    note:'内容安全策略拦下本例中未获允许的模拟脚本。',
    query:{ tone:'warn', title:'输出方式仍有风险', note:'内容仍被当作页面结构处理，建议开启' + scene.text + '。' } }
  const risk = { tone:'warn' as const, title:'页面仍允许模拟执行', note:'开启' + scene.text + '，让输入仅作为文字显示。' }
  const protectedAttempt = r.checks.some(c => c.on)
  const reason = r.saved && r.checks[0].on ? '长度校验只检查新发布的留言。' :
    r.checks[3].on ? 'HttpOnly 只保护指定 Cookie。' : r.checks[0].on ? '长度合规仍需安全输出。' : ''
  if (change) return { tone:'risk', title:protectedAttempt ? '未能阻止内容替换' : scene.label + '被替换',
    note:scene.label + '从“' + entry.original + '”变为“' + r.actual + '”，原记录未改。' + reason,
    query:protectedAttempt ? risk : undefined }
  if (notice) return { tone:'risk', title:protectedAttempt ? '未能阻止虚假通知' : '页面出现虚假通知',
    note:(r.board ? r.viewer + ' 打开' + r.author + '的留言时看到假通知，教务系统没有发布这条消息。' : '页面多出一条没有发布记录的通知。') + reason,
    query:protectedAttempt ? risk : undefined }
  if (read && !cookie) return { tone:'warn', title:'部分防护生效 · 仍暴露 1 项', note:'HttpOnly 保护了模拟 Cookie，页面中的' + scene.privateLabel + '仍可被读取。', query:risk }
  return { tone:'risk', title:protectedAttempt ? '未能阻止信息暴露' : '2 项信息可被读取',
    note:(r.board ? r.viewer + '的' : '') + scene.privateLabel + '和模拟 Cookie 都可被读取。' + reason,
    query:protectedAttempt ? risk : undefined }
}
