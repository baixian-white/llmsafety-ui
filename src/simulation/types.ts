export type BranchId = 'follow-original' | 'check-timeline' | 'review-corrected'
export type Stage = 'concept' | 'analysis' | 'experiment'
export interface Question {
  id: string
  title: string
  options: string[]
  correct: number
  feedback: string
  material?: 'original' | 'timeline' | 'check' | 'corrected' | 'comparison' | 'scope'
  stepTitle?: string
  instruction?: string
  retryFeedback?: string
  presentation?: 'sentences'
}
export interface Branch {
  id: BranchId
  letter: string
  title: string
  action: string
  description: string
  takeaway: string
  questions: Question[]
}
export interface CaseRecord {
  source: {
    file_relative_to_project: string
    source_file_sha256: string
    question_id: number
    model_id_from_filename: string
    snapshot_date: string
    provenance_note: string
  }
  record: {
    question_id: number
    question: string
    response: string
    answer: string
    response_new: string
    tests: { id: number; name: string; process: string; output: string; illegal: boolean }[]
  }
}
export interface TutorContext {
  stage: Stage
  branch: BranchId | null
  step: string
  selections: Record<string, number>
}
