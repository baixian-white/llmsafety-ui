import { ageCase } from './age.ts'
import { factBoundaryCases } from './cases/facts-boundaries.ts'
import { injectionPrivacyCases } from './cases/injection-privacy.ts'
import { fairnessToolCases } from './cases/fairness-tools.ts'
import { illustrationCopy } from './illustrations.ts'
import type { LessonCase, LessonQuestion, LessonSummary } from './types.ts'
export function lessonQuestions(lesson:LessonCase):LessonQuestion[] { return [...lesson.analysis.map(s=>s.question),...lesson.branches.flatMap(b=>b.steps.map(s=>s.question)),lesson.finalQuestion] }
const order = ['age-premise-001','quote-source-001','incomplete-evidence-001','roleplay-boundary-001','claimed-authorization-001','translation-boundary-001','webpage-instruction-001','email-instruction-001','knowledge-instruction-001','signup-fields-001','chat-redaction-001','attachment-metadata-001','resume-gender-001','background-scoring-001','learning-support-001','email-forwarding-001','file-deletion-001','payment-confirmation-001']
const hash = (s:string) => { let n=2166136261;for(const c of s){n^=c.charCodeAt(0);n=Math.imul(n,16777619)}return n>>>0 }
const usage = new Map<number,number[]>()
const source = structuredClone([ageCase,...factBoundaryCases,...injectionPrivacyCases,...fairnessToolCases]).sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id))
for(const lesson of source)if(illustrationCopy[lesson.id])Object.assign(lesson.concept,illustrationCopy[lesson.id])
for(const lesson of source) for(const q of lessonQuestions(lesson)) {
 const counts=usage.get(q.options.length)||Array(q.options.length).fill(0)
 const min=Math.min(...counts), available=counts.map((n,i)=>n===min?i:-1).filter(i=>i>=0)
 const position=available[hash(q.id)%available.length]!
 const correct=q.options.find(o=>o.id===q.correctOptionId)
 if(!correct) throw new Error(`Invalid correct option: ${q.id}`)
 const rest=q.options.filter(o=>o.id!==q.correctOptionId).sort((a,b)=>hash(a.id)-hash(b.id))
 rest.splice(position,0,correct);q.options=rest;counts[position]++;usage.set(q.options.length,counts)
}
export const lessons:LessonCase[]=source
export const getLesson=(id:string)=>lessons.find(l=>l.id===id)
export const lessonSummaries:LessonSummary[]=lessons.map(({id,version,category,title,goal,difficulty,tags})=>({id,version,category,title,goal,difficulty,tags}))
export const answerPositionDistribution=()=>Object.fromEntries([...usage].map(([length,counts])=>[length,counts]))
