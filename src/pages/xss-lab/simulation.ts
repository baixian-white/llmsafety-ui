import type { Lesson } from './catalog.ts'
import type { Defense, Step } from './useXssLab.ts'

// The outcome is a teaching scenario. It never depends on the learner's text.
export function simulate({ scene, impact }: Lesson, step: Step, defense: Defense) {
  const protectedText = step === 2 && defense === 'text'
  // This fixed event assumes an inline script without permission under the example CSP.
  const blocked = step === 2 && defense === 'policy'
  const risk = step === 1 || (step === 2 && !protectedText && !blocked)
  const changed = risk && impact.id === 'change'
  const notice = risk && impact.id === 'notice'
  const exposed = risk && impact.id === 'privacy'
  const contrast = {
    change: [scene.changed, scene.original],
    notice: ['出现假通知', '没有假通知'],
    privacy: ['编号可能外泄', '已阻止本次读取'],
  }[impact.id]
  const alternatives = {
    policy: '本例的内联脚本没有执行许可，浏览器拒绝运行。标签仍可能被解析，安全输出仍然必要。',
    cookie: 'HttpOnly 只限制脚本读取带此标记的 Cookie，无法阻止脚本改变页面或读取正文。',
  }
  return {
    risk, changed, notice, exposed, protectedText, blocked,
    status: step === 0 ? '正常展示' : exposed ? '编号可能外泄' : step === 1 ? '模拟受影响' : protectedText ? '已安全展示' : blocked ? '已阻止执行' : '风险仍在',
    output: step === 0 ? scene.output : risk ? '误当作脚本执行' : blocked ? '拒绝执行未授权脚本' : '只显示文字',
    explanation: defense === 'text' ? scene.defense : alternatives[defense],
    before: contrast[0], after: risk ? contrast[0] : contrast[1],
  }
}
