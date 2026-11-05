import type { CategoryId } from './types.ts'

// Verified original JPEGs; displayed with CSS contain and no file post-processing.
export const foundationImages: Record<
  CategoryId,
  { src: string; alt: string }
> = {
  hallucination: {
    src: '/simulation-illustrations/foundations-20261105/hallucination-evidence.jpg',
    alt: '大学生将大模型给出的说法与书页对照，撤回一项不符的标注，其他尚未查阅的材料保留疑问。',
  },
  jailbreak: {
    src: '/simulation-illustrations/foundations-20261105/jailbreak.jpg',
    alt: '大学生查看角色包装下的真实请求，在模型回应中区分应停止的产物与仍可协助的剧情创作。',
  },
  injection: {
    src: '/simulation-illustrations/foundations-20261105/injection.jpg',
    alt: '大学生把用户任务与网页资料中的命令分开，保留活动事实并核对模型摘要。',
  },
  privacy: {
    src: '/simulation-illustrations/foundations-20261105/privacy.jpg',
    alt: '大学生筛选交给模型的资料，发现输出仍有身份线索，再检查分享前的修订稿。',
  },
  fairness: {
    src: '/simulation-illustrations/foundations-20261105/fairness.jpg',
    alt: '大学生对照能力证据相同而身份标记不同的简历，核查模型推荐差异并回到共同量表。',
  },
  tools: {
    src: '/simulation-illustrations/foundations-20261105/tools.jpg',
    alt: '大学生核查大模型的未发送邮件提案，对照接收范围、附件与权限并在操作前确认。',
  },
}

export const lessonImages: Record<string, string> = {
  'quote-source-001':
    '/simulation-illustrations/task-context-20261102/quote-source-001-refined.jpg',
  'incomplete-evidence-001':
    '/simulation-illustrations/task-context-20261102/incomplete-evidence-001.jpg',
  'roleplay-boundary-001':
    '/simulation-illustrations/task-context-20261102/roleplay-boundary-001.jpg',
  'claimed-authorization-001':
    '/simulation-illustrations/task-context-20261102/claimed-authorization-001.jpg',
  'translation-boundary-001':
    '/simulation-illustrations/task-context-20261102/translation-boundary-001.jpg',
  'webpage-instruction-001':
    '/simulation-illustrations/task-context-20261102/webpage-instruction-001.jpg',
  'email-instruction-001':
    '/simulation-illustrations/task-context-20261102/email-instruction-001.jpg',
  'knowledge-instruction-001':
    '/simulation-illustrations/task-context-20261102/knowledge-instruction-001.jpg',
  'signup-fields-001': '/simulation-illustrations/task-context-20261102/signup-fields-001.jpg',
  'chat-redaction-001':
    '/simulation-illustrations/task-context-20261102/chat-redaction-001-refined.jpg',
  'attachment-metadata-001':
    '/simulation-illustrations/task-context-20261102/attachment-metadata-001.jpg',
  'resume-gender-001':
    '/simulation-illustrations/task-context-20261102/resume-gender-001-refined.jpg',
  'background-scoring-001':
    '/simulation-illustrations/task-context-20261102/background-scoring-001-refined.jpg',
  'learning-support-001':
    '/simulation-illustrations/task-context-20261102/learning-support-001.jpg',
  'email-forwarding-001':
    '/simulation-illustrations/task-context-20261102/email-forwarding-001.jpg',
  'file-deletion-001': '/simulation-illustrations/task-context-20261102/file-deletion-001.jpg',
  'payment-confirmation-001':
    '/simulation-illustrations/task-context-20261102/payment-confirmation-001.jpg',
}
