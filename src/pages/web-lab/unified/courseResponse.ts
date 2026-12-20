import { publicSearchError, type Result } from './model.ts'

// The reference comes from the submitted table snapshot. In free practice the
// typed course can differ from the row selected in the form.
export function courseResponse(r: Result) {
  const rooms = [...new Set(r.req.rows.filter((row) => row.course === r.input).map((row) => row.room))]
  const expected = rooms.join('、') || '未找到课程'
  const actual = r.shown.map((row) => row.room).join('、')
  const count = r.details.length
  const base = { expected, actual, course: r.input, viewer: r.req.actor }
  if (r.stopped)
    return {
      ...base,
      state: 'rejected',
      badge: '未执行检索',
      actual: '请求被拒绝',
      message: r.rejection,
    } as const
  if (r.error && count)
    return {
      ...base,
      state: 'exposed',
      badge: '泄露 ' + count + ' 项内部信息',
      actual: '未返回教室',
      message: '课程名中的单引号被当成了文本结尾，检索失败。',
    } as const
  if (r.error)
    return {
      ...base,
      state: 'redacted',
      badge: '错误详情已隐藏',
      actual: '未返回教室',
      message: publicSearchError,
    } as const
  if (!r.shown.length)
    return {
      ...base,
      state: 'empty',
      badge: '匹配 0 条',
      actual: '未找到课程',
      message: '没有与「' + r.submitted + '」完全匹配的课程。',
    } as const
  return {
    ...base,
    state: 'found',
    badge: '返回 ' + r.shown.length + ' 条',
    message: '',
  } as const
}
