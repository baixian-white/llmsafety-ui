import type { Entry, Lesson } from './catalog.ts'
import { encodeText } from '../xss-cases/simulation.ts'

// Only the fixed classroom events below have behavior. Text, including edited
// input and the rendered descriptions, never becomes executable SQL or HTML.
export type Source = { lesson: Lesson; value: string; incident: boolean; storedNote?: string }
// Fixture values are data. The playback models the page's separate processing
// step explicitly. No script or event handler is embedded in a submitted value.
function variant(lesson: Lesson, entry: Entry) {
  switch (lesson.id) {
    case 'condition':
      return {
        kind: 'condition',
        label: '课程字段',
        course: entry.course,
        extra: JSON.stringify({ course: entry.course }),
      } as const
    case 'error':
      return { kind: 'error', label: '教师姓氏', extra: "（O'Brien）" } as const
    case 'stacked': {
      const score = entry.score === 58 ? 96 : 58
      return { kind: 'stacked', label: '分数记录', score, extra: JSON.stringify({ score }) } as const
    }
    case 'second':
      return { kind: 'second', label: '报表范围', extra: JSON.stringify({ scope: 'all' }) } as const
    case 'reflected': {
      const room = entry.room === '实验楼 105' ? '博学楼 302' : '实验楼 105'
      return { kind: 'reflected', label: '教室数据', room, extra: JSON.stringify({ room }) } as const
    }
    case 'stored': {
      const message = '课程已取消，请重新报名'
      return { kind: 'stored', label: '通知数据', message, extra: JSON.stringify({ notice: message }) } as const
    }
    case 'dom':
      return { kind: 'dom', label: '预览字段', extra: JSON.stringify({ fields: ['registration', 'cookie'] }) } as const
    case 'rich': {
      const message = '上课地点已变更，请等待通知'
      return { kind: 'rich', label: '附加通知区', message, extra: '<aside>' + message + '</aside>' } as const
    }
  }
}

// Format only text nodes in the known classroom layout. Preserve bold/italic
// in the explanation, and always pass their contents to Vue as text.
export function richParts(source: string) {
  const parts: { style: 'b' | 'i' | 'plain'; text: string }[] = []
  const pattern = /<(b|i)>([^<>]*)<\/\1>/g
  let start = 0
  for (const match of source.matchAll(pattern)) {
    if (match.index > start) parts.push({ style: 'plain', text: source.slice(start, match.index) })
    parts.push({ style: match[1] as 'b' | 'i', text: match[2] })
    start = match.index + match[0].length
  }
  if (start < source.length) parts.push({ style: 'plain', text: source.slice(start) })
  return parts
}
export function formatted(parts: ReturnType<typeof richParts>) {
  return parts
    .map(({ style, text }) =>
      style === 'plain' ? encodeText(text) : '<' + style + '>' + encodeText(text) + '</' + style + '>',
    )
    .join('')
}
export function sourceFor(req: Source, entry: Entry) {
  const k = req.lesson.id
  const value = req.value.trim()
  const definition = variant(req.lesson, entry)
  const rich = k === 'rich'
  const base = rich && !/<(b|i|aside)>/.test(value) ? '<b>' + value + '</b>' : value
  const suffix = rich || k === 'error' ? definition.extra : '\n' + definition.extra
  // The rich-text lesson can also use a learner's own non-executable text block.
  // Read it as text only. No attributes, embedded elements or scripts are interpreted.
  const noticeBlock = /<aside>([^<>]+)<\/aside>$/
  const embedded = rich ? noticeBlock.exec(base) : null
  const original = embedded ? base.slice(0, embedded.index) : base
  const submitted = req.storedNote ?? (req.incident ? original + (embedded?.[0] ?? suffix) : original)
  // A restored message is authoritative. An old risk selection must never
  // manufacture a notification absent from the stored message.
  const block = rich ? noticeBlock.exec(submitted) : null
  const attached = submitted.endsWith(suffix) && req.incident
  const content = block ? submitted.slice(0, block.index) : attached ? submitted.slice(0, -suffix.length) : submitted
  const parts = rich ? richParts(content) : []
  const extra = submitted.slice(content.length)
  const event =
    block && definition.kind === 'rich'
      ? { ...definition, message: block[1], extra }
      : attached
        ? { ...definition, extra }
        : undefined
  return { content, submitted, parts, event, option: definition, embedded: !!embedded }
}
