import { scenes, type Scene } from '../../xss-lab/catalog.ts'

export type CaseId = Scene['id']
export type Event = 'plain' | 'change' | 'notice' | 'privacy' | 'format'
export type Layer = 'length' | 'text' | 'csp' | 'httpOnly'
export type Entry = { value: string; original: string; alternate: string; code: string }
export type Sample = { index: number; value: string; event: Event; viewer: number; author: number }
export const viewers = ['林晓', '周宁', '陈雨']
export const sampleCodes = ['G-0817', 'G-0302', 'G-0905']
export const events: Record<Event, string> = {
  plain: '普通文本', change: '内容替换', notice: '虚假通知', privacy: '资料读取', format: '加粗格式对照',
}
const config = {
  search: { heading: '校园搜索与反射型 XSS 防护', page: '课程搜索', action: '搜索', field: '搜索词', entry: '课程', label: '上课地点',
    primary: 'change', text: 'HTML 输出编码', hint: '转义搜索词中的标记，按原文显示', path: ['搜索请求','服务器响应','结果页'],
    explanation: '服务器把本次搜索词写回结果页，课程库里的教室保持原样。' },
  board: { heading: '课程留言与存储型 XSS 防护', page: '课程留言板', action: '发布并查看', field: '留言内容', entry: '留言', label: '作业截止',
    primary: 'notice', text: '留言文本编码', hint: '每次显示留言时转义标记，含旧留言', path: ['发布留言','保存原文','同学查看'],
    explanation: '留言先保存，查看时才由浏览器处理。' },
  preview: { heading: '活动预览与 DOM 型 XSS 防护', page: '活动预览', action: '更新预览', field: '预览标题', entry: '活动', label: '入场时间',
    primary: 'privacy', text: '文本节点写入', hint: '把标题写成纯文本，不解析标签', path: ['地址片段','前端读取','更新标题'],
    explanation: '标题来自模拟地址片段，浏览器直接更新当前页面。' },
} as const
export const cases = scenes.map(scene => ({ ...scene, ...config[scene.id] }))
export type Lesson = typeof cases[number]
export const resolveCase = (value: unknown) => cases.find(scene => scene.id === value) ?? cases[0]
export const phases = [
  { id: 'normal', title: '正常展示' },
  { id: 'incident', title: '风险模拟' },
  { id: 'defense', title: '防御对比' },
] as const
export function layersFor(scene: Lesson) {
  return [
    { key: 'length', title: '长度校验', hint: scene.id === 'board' ? '拒绝超过 24 个字符的新留言' : scene.id === 'search' ? '搜索词超过 24 个字符就拒绝搜索' : '标题超过 24 个字符就停止预览' },
    { key: 'text', title: scene.text, hint: scene.hint },
    { key: 'csp', title: '内容安全策略', hint: '浏览器拦截未获许可的内联脚本' },
    { key: 'httpOnly', title: 'HttpOnly', hint: scene.id === 'preview' ? '保护 Cookie，不隐藏预约编号' : '限制脚本读取 Cookie，不防页面改写' },
  ] as const
}
export function entriesFor(scene: Lesson): Entry[] {
  const first = { value: scene.sample, original: scene.original, alternate: scene.changed, code: scene.privateValue }
  if (scene.id === 'search') return [first,
    { value:'计算机网络', original:'明理楼 206', alternate:'体育馆 101', code:'K-2037' },
    { value:'数据结构', original:'信息楼 401', alternate:'博学楼 203', code:'K-2038' }]
  if (scene.id === 'board') return [first,
    { ...first, value:'本周需要交实验报告吗？' },
    { ...first, value:'请问作业在哪里提交？' }]
  return [first,
    { value:'校园读书会', original:'下午 14:30', alternate:'上午 09:00', code:'A-0613' },
    { value:'创新成果展', original:'上午 10:00', alternate:'下午 15:00', code:'A-0721' }]
}
export function newSample(rows: readonly Entry[]): Sample {
  return { index:0, value:rows[0].value, author:0, viewer:1, event:'plain' }
}
export function eventLabel(scene: Lesson, event: Event) {
  return event === 'change' ? '替换' + scene.label : events[event]
}
export function validateEntries(rows: Entry[]) {
  if (!rows.length) return '请至少保留一条示例。'
  const labels = new Set<string>()
  for (const [index, row] of rows.entries()) {
    const prefix = '第 ' + (index+1) + ' 行，'
    if (Object.values(row).some(value => !value.trim())) return prefix + '请补全所有内容。'
    if (labels.has(row.value.trim())) return prefix + '名称或留言重复，请换一个。'
    if (row.original.trim() === row.alternate.trim()) return prefix + '原值和模拟替换值需要不同。'
    labels.add(row.value.trim())
  }
  return ''
}
