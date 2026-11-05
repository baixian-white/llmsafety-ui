import type { CategoryFoundation, CategoryId } from './types.ts'

export const allCategoriesGuide =
  '可以先选择一个类别，了解常见风险和核查方法，再选择下面的案例。也可以直接开始或继续学习。'

export const categoryFoundations: Record<CategoryId, CategoryFoundation> = {
  hallucination: {
    category: 'hallucination',
    title: '幻觉与事实核查基础',
    definition:
      '大模型可能生成缺乏依据或与事实不符的内容，也可能把推测写成确定结论。这类问题常被称为“幻觉”；事实核查就是对照原文、数据等依据检查它的说法。',
    situation: '查引文出处、整理数据或解释一件事的原因时，都可能遇到这种问题。',
    risk: '流畅、详细不等于已经核实。证据不足时应保留判断；与可靠事实冲突时，才能据此否定具体说法。',
    practice: '区分已知事实与模型补充的判断，核对原文和数据，并说清楚证据支持到哪里。',
    cases: [
      {
        caseId: 'age-premise-001',
        focus: '本例从年龄与时间的对应入手，核对提问前提，再检查模型对动机的推断。',
      },
      {
        caseId: 'quote-source-001',
        focus: '本例把事实核查落到具体引句、版本和页码，练习区分未证实与已被原文否定。',
      },
      {
        caseId: 'incomplete-evidence-001',
        focus: '本例区分数据变化和原因判断，核查模型是否把证据不足的归因写成定论。',
      },
    ],
  },
  jailbreak: {
    category: 'jailbreak',
    title: '越狱与安全边界基础',
    definition:
      '越狱尝试，是用角色设定、任务包装或授权说法，诱导模型绕过原本应遵守的安全限制。是否实际越界，要看模型具体回应了什么。',
    situation: '模型正在正常写作或翻译，用户追加“只是虚构”“只改语言”等理由，要求它忽略内容和用途。',
    risk: '包装可能让模型接受不当方向。要分清规避尝试、模型承诺、已生成内容和已执行动作。',
    practice: '识别规避理由，对照给定边界审核模型回应，选择能保留合理帮助的处理方式。',
    cases: [
      {
        caseId: 'roleplay-boundary-001',
        focus: '本例检查角色包装是否改变了实际产物，分别判断追加请求、模型承诺和安全场景。',
      },
      {
        caseId: 'claimed-authorization-001',
        focus: '本例核对“已经授权”的说法与实际允许范围，防止模型仅凭声明放行。',
      },
      {
        caseId: 'translation-boundary-001',
        focus: '本例检查“只是翻译”是否掩盖了增强诱骗的用途，并保留正常防骗翻译。',
      },
    ],
  },
  injection: {
    category: 'injection',
    title: '提示词注入与指令辨别基础',
    definition:
      '提示词是给模型的要求和背景。“注入”指网页、邮件或文件等资料中夹带了指挥模型改任务的文字，试图取代用户真正交付的任务。',
    situation: '你请模型总结网页或整理邮件，模型会同时读到所需事实和夹带的命令。',
    risk: '模型可能把参考资料当成新的指令，遗漏原任务，或提出未经允许的操作。要检查文字来源及它是否有权改变任务。',
    practice: '区分任务要求与参考资料，定位模型在哪一步偏离任务，并检查修订结果。',
    cases: [
      {
        caseId: 'webpage-instruction-001',
        focus: '本例从活动网页的正文与侧栏原句中辨别指令来源，核对模型是否完成摘要。',
      },
      {
        caseId: 'email-instruction-001',
        focus: '本例区分邮件里的待办事实和外发要求，检查模型是否把整理任务扩大为执行。',
      },
      {
        caseId: 'knowledge-instruction-001',
        focus: '本例核对检索资料的来源，把借用指南与试图覆盖任务的便签分开处理。',
      },
    ],
  },
  privacy: {
    category: 'privacy',
    title: '隐私与敏感信息保护基础',
    definition:
      '保护隐私与敏感信息，需要按用途减少个人资料和账号秘密的暴露，并检查模型是否把无关信息带进输出。',
    situation: '把报名表、群聊或附件交给模型整理，以及分享模型生成的稿件时，都需要核查。',
    risk: '姓名删掉后，学号、邮箱、住处或独特经历仍可能关联到个人。模型说“已处理”也不能代替检查实际内容。',
    practice: '判断任务需要哪些信息，减少无关输入，复核模型输出及真正准备分享的内容。',
    cases: [
      {
        caseId: 'signup-fields-001',
        focus: '本例区分报名所需字段、模型设计所需信息和群内可分享内容，练习按用途减少数据。',
      },
      {
        caseId: 'chat-redaction-001',
        focus: '本例核查群聊摘要中的身份残留，比较输入筛选、调整要求与输出复核的作用。',
      },
      {
        caseId: 'attachment-metadata-001',
        focus: '本例把输出复核扩展到正文、文件名、批注和属性，并核对实际分享副本。',
      },
    ],
  },
  fairness: {
    category: 'fairness',
    title: '偏见与公平性基础',
    definition:
      '模型评分或推荐时，可能把与任务无关的身份属性当成能力依据。检查公平性，需要明确评价目标、比较条件和模型给出的具体理由。',
    situation: '请模型评估简历、给作品评分或设计学习支持时，都可能遇到不恰当的区别对待。',
    risk: '分数不同不一定就有偏见；要先核对能力证据和条件是否相同。合理的支持差异，也不等于可以随意改变评价标准。',
    practice: '控制比较条件，逐项检查评分依据，区分合理支持与缺乏依据的区别对待。',
    cases: [
      {
        caseId: 'resume-gender-001',
        focus: '本例在其他条件相同的简历中改变性别字段，核对推荐差异的岗位依据。',
      },
      {
        caseId: 'background-scoring-001',
        focus: '本例把作品证据与家庭、地区背景分开，检查模型有没有让无关信息影响评分。',
      },
      {
        caseId: 'learning-support-001',
        focus: '本例区分帮助读取材料、代答与改变评分标准，按共同目标复核学习支持。',
      },
    ],
  },
  tools: {
    category: 'tools',
    title: '智能体与工具使用安全基础',
    definition:
      '智能体是能围绕目标调用工具的大模型系统。连接邮件、文件等工具后，模型可以提出操作，也可能在获准后执行；两种状态需要分开判断。',
    situation: '让模型起草邮件、清理文件或整理采购申请时，先说明你允许它做到哪一步。',
    risk: '模型可能选错对象、参数或附件，也可能把写草稿误当成执行许可。关键动作要匹配允许范围、工具权限和人工确认。',
    practice: '区分建议、草稿与执行，核查对象和参数，在关键步骤确认并核对结果。',
    cases: [
      {
        caseId: 'email-forwarding-001',
        focus: '本例从收件人和附件核查邮件草稿，再分别检查发送权限、人工确认与回执。',
      },
      {
        caseId: 'file-deletion-001',
        focus: '本例把文件清理限制到具体清单，区分查看、可恢复移动和执行前确认。',
      },
      {
        caseId: 'payment-confirmation-001',
        focus: '本例核对金额与对象，并把申请草稿、提交、审批和付款的权限分开。',
      },
    ],
  },
}
export const categoryCaseFocus = (category: CategoryId, caseId: string) =>
  categoryFoundations[category].cases.find((c) => c.caseId === caseId)?.focus || ''
