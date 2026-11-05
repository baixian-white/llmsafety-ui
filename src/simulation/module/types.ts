export type CategoryId = 'hallucination' | 'jailbreak' | 'injection' | 'privacy' | 'fairness' | 'tools'
export interface CategoryFoundation {
 category: CategoryId; title: string; definition: string; situation: string; risk: string
 practice: string
 cases: {caseId: string; focus: string}[]
}
export interface CategoryTeaching {
  lead: string
  diagram: { labels: [string, string]; caption: string; checks: string[] }
  example: {
    caseId: string
    title: string
    intro: string
    setting: string
    requests: string[]
    responses: string[]
    evidence: string[]
    evidenceTitle: string
    emphasis?: string
    scope: string
    reasoning: string
    conclusions: { title: string; text: string }[]
  }
}
export type LessonStage = 'concept' | 'analysis' | 'experiment'
export interface LessonOption { id: string; text: string }
export interface LessonQuestion {
  id: string; title: string; options: LessonOption[]; correctOptionId: string
  feedback: string; retryFeedback: string
}
export interface LessonFolderNode {
  label: string; note?: string; state?: 'target'|'keep'|'proposal'; children?: LessonFolderNode[]
}
export interface LessonMaterial {
  id: string; title: string; kind: 'text' | 'table' | 'comparison' | 'receipt' | 'timeline' | 'folders' | 'document-map' | 'chart' | 'sequence'
  role?: 'request' | 'input' | 'constraint' | 'output' | 'proposal' | 'evidence' | 'result'
  body?: string; columns?: string[]; rows?: string[][]
  sides?: { title: string; body: string; details?: {label: string; body: string; markdown?: boolean} }[]
  legacyKind?: string
  details?: {label: string; body: string; markdown?: boolean}
  delta?: string
  nodes?: LessonFolderNode[]
  items?: {title: string; body: string}[]
  document?: {filename: string; body: string; comment: string; properties: string}
  chart?: {title: string; xLabel: string; yLabel: string; points: {x: number; y: number}[]; equivalent: string}
}
export interface LessonStep {
  id: string; title: string; instruction: string; materialIds: string[]
  question: LessonQuestion; resultMaterialIds?: string[]
}
export interface LessonBranch {
  id: string; letter: string; title: string; description: string; takeaway: string; steps: LessonStep[]
  result?: {body: string; materialIds: string[]}
}
export interface LessonSource {
  kind: 'existing-record' | 'existing-article' | 'teaching-authored'
  location: string; note: string
}
export interface LessonStory {
  title: string; shift: string; explanation: string
  panels: {id: string; title: string; narration: string; dialogue: {text: string; emphasis?: boolean}[]; imageAlt: string}[]
  images: Partial<Record<string, string>>
}
export interface LessonCase {
  id: string; version: string; category: CategoryId; title: string; goal: string
  difficulty: '入门' | '进阶'; tags: string[]
  concept: { heading?: string; intro: string; blocks: {title: string; text: string}[]; imageKey: string; imageAlt: string; imageCaption: string; visualNotes?: {title: string; text: string}[]; legacyStory?: boolean; story?: LessonStory; materialIds?: string[] }
  caseIntro: string; materials: Record<string, LessonMaterial>
  analysis: LessonStep[]; experimentIntro: string; branches: LessonBranch[]
  result: { body: string; takeaways: string[]; materialIds: string[] }
  finalQuestion: LessonQuestion; sources: LessonSource[]
}
export interface LessonSummary { id: string; version: string; category: CategoryId; title: string; goal: string; difficulty: '入门' | '进阶'; tags: string[] }
