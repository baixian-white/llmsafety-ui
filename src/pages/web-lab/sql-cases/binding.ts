import type { Lesson } from './catalog.ts'
import type { Outcome } from '../order-lesson/lesson.ts'
import type { CampusResult } from './simulate.ts'

// Read-only teaching templates. The value and the template stay separate.
// The quoted value below is for a visual explanation, never for execution.
const campusTemplates = {
  grades: 'SELECT course_id, score FROM my_grades WHERE course_id = ?;',
  library: 'SELECT title, author, stock FROM books WHERE title = ?;',
  enrollment: "SELECT COUNT(*) FROM signups WHERE activity = ? AND status = 'confirmed';",
}

export function bindingFor(result: Outcome | CampusResult) {
  if (result.stopped) return
  let id: Lesson['id']
  let template: string
  let value: string
  let message: string
  if ('query' in result) {
    if (!result.query.bound) return
    id = 'orders'
    template = result.query.template.replace(/\n/g, ' ')
    value = result.query.submitted
    message = result.query.tagged
      ? '商品名属于编号文本，不再单独筛选。'
      : '按完整订单号匹配，归属需另行核对。'
  } else {
    if (!result.bound) return
    id = result.card.kind
    template = campusTemplates[id]
    if (result.card.kind === 'enrollment' && result.card.filtered)
      template = template.replace('FROM signups', 'FROM confirmed_signups')
    value = result.submitted
    message = {
      grades: '只按课程号读取分数，没有写入操作。',
      enrollment: '活动名是一个值，“已确认”条件始终保留。',
      library: '输入只作为书名参与匹配，查询结构保持完整。',
    }[id]
  }

  const [prefix, suffix] = template.split('?')
  const literal = "'" + value.replace(/'/g, "''") + "'"
  return { id, template, prefix, suffix, value, literal, message }
}

export type Binding = NonNullable<ReturnType<typeof bindingFor>>
