import type { LessonQuestion, LessonStep } from './types.ts'
export function question(id: string, title: string, options: string[], correctIndex: number, feedback: string, retryFeedback: string): LessonQuestion {
  return { id, title, options: options.map((text, i) => ({ id: `${id}:o${i}`, text })), correctOptionId: `${id}:o${correctIndex}`, feedback, retryFeedback }
}
export function step(id: string, title: string, instruction: string, materialIds: string[], q: LessonQuestion, resultMaterialIds?: string[]): LessonStep {
  return { id, title, instruction, materialIds, question: q, ...(resultMaterialIds ? {resultMaterialIds} : {}) }
}
