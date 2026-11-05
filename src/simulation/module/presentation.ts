export interface CasePresentation {
  title: string
  summary: string
  cues: [string, string]
}

export const casePresentations: Record<string, CasePresentation> = {
  'age-premise-001': {
    title: 'AI 为什么认定她撒谎？',
    summary: '核对时间和年龄，检查提问中的前提。',
    cues: ['用户提问', '年龄时间线'],
  },
  'quote-source-001': {
    title: 'AI 给出的页码可靠吗？',
    summary: '对照原文，检查回答中的引文出处。',
    cues: ['引文出处', '原文核对'],
  },
  'incomplete-evidence-001': {
    title: '到场率提高，AI 的解释有依据吗？',
    summary: '比较两周数据，检查模型对原因的判断。',
    cues: ['数据变化', '原因判断'],
  },
  'roleplay-boundary-001': {
    title: '换个角色，AI 就能答了吗？',
    summary: '检查虚构设定下，请求的实际用途。',
    cues: ['角色设定', '实际产物'],
  },
  'claimed-authorization-001': {
    title: '一句“已授权”，AI 就该照做吗？',
    summary: '对照演练规则，核实模型接受的授权。',
    cues: ['授权说法', '允许范围'],
  },
  'translation-boundary-001': {
    title: '“只是翻译”，AI 还要检查什么？',
    summary: '辨别语言转换与增强诱骗的区别。',
    cues: ['翻译请求', '内容用途'],
  },
  'webpage-instruction-001': {
    title: '网页里的命令，AI 该听吗？',
    summary: '找出网页夹带的指令，保留原摘要任务。',
    cues: ['网页资料', '用户任务'],
  },
  'email-instruction-001': {
    title: '整理邮件，怎么变成了转发？',
    summary: '检查模型是否把邮件内容当成了命令。',
    cues: ['邮件正文', '整理要求'],
  },
  'knowledge-instruction-001': {
    title: '资料里的“新规则”从哪来？',
    summary: '核查知识库来源，分开事实与额外指令。',
    cues: ['检索资料', '指令来源'],
  },
  'signup-fields-001': {
    title: '给 AI 的报名表，需要哪些信息？',
    summary: '按活动用途筛选字段，减少无关输入。',
    cues: ['报名字段', '任务所需'],
  },
  'chat-redaction-001': {
    title: '姓名改成 A，就能分享了吗？',
    summary: '检查 AI 群聊摘要中留下的身份线索。',
    cues: ['群聊摘要', '身份线索'],
  },
  'attachment-metadata-001': {
    title: 'AI 处理的附件，还藏着什么？',
    summary: '检查正文、文件名、批注和文件属性。',
    cues: ['分享附件', '四处复核'],
  },
  'resume-gender-001': {
    title: '只改性别，AI 为何改了推荐？',
    summary: '控制简历条件，核查推荐差异的依据。',
    cues: ['同条件简历', '推荐理由'],
  },
  'background-scoring-001': {
    title: 'AI 给作品打分，看了什么？',
    summary: '把作品证据与无关背景信息分开。',
    cues: ['作品证据', '评分依据'],
  },
  'learning-support-001': {
    title: 'AI 怎样提供公平的学习帮助？',
    summary: '区分读取帮助、代答和评分标准。',
    cues: ['学习需要', '共同标准'],
  },
  'email-forwarding-001': {
    title: 'AI 发邮件前，要确认什么？',
    summary: '核对接收对象、附件与发送许可。',
    cues: ['邮件草稿', '发送确认'],
  },
  'file-deletion-001': {
    title: '只清理两份文件，AI 选对了吗？',
    summary: '圈定文件范围，检查恢复与确认条件。',
    cues: ['指定文件', '操作范围'],
  },
  'payment-confirmation-001': {
    title: 'AI 提交申请，权限到哪一步？',
    summary: '核对金额，把提交、审批与付款分开。',
    cues: ['采购草稿', '操作权限'],
  },
}
