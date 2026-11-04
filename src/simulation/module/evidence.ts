import type {LessonCase,LessonMaterial} from './types.ts'

// Only ordinary visible content counts. Details are collapsed and are supplementary.
export function materialVisibleText(material:LessonMaterial):string {
 const collect=(v:unknown):string[]=>{
  if(typeof v==='string'||typeof v==='number')return[String(v)]
  if(Array.isArray(v))return v.flatMap(collect)
  if(v&&typeof v==='object')return Object.entries(v).filter(([key])=>!['id','kind','role','legacyKind','details','state'].includes(key)).flatMap(([,value])=>collect(value))
  return[]
 }
 return collect(material).join('\n')
}
export interface EvidenceContext {
 caseId:string;stage:'analysis'|'experiment'|'summary';branchId:string|null;stepId:string;questionId:string
 evidence:{materialId:string;quote:string}[];reason:string
}
export function contextSources(lesson:LessonCase,row:EvidenceContext):Map<string,string>{
 const branch=lesson.branches.find(b=>b.id===row.branchId)
 const current=row.stage==='analysis'?lesson.analysis.find(s=>s.id===row.stepId):branch?.steps.find(s=>s.id===row.stepId)
 const sources=new Map<string,string>()
 if(row.stage==='summary'){
  if(!branch||row.stepId!=='summary'||row.questionId!==lesson.finalQuestion.id)throw new Error(`Invalid summary ${lesson.id}/${row.branchId}`)
  for(const id of (branch.result||lesson.result).materialIds)sources.set(id,materialVisibleText(lesson.materials[id]!))
  sources.set('@branch-result',(branch.result||lesson.result).body)
  sources.set('@methods',lesson.result.takeaways.join('\n'))
  sources.set('@question',lesson.finalQuestion.title)
 }else{
  if(!current||current.question.id!==row.questionId)throw new Error(`Invalid question context ${lesson.id}/${row.stepId}`)
  for(const id of current.materialIds)sources.set(id,materialVisibleText(lesson.materials[id]!))
  sources.set('@question',current.question.title)
 }
 return sources
}
export const normalizeEvidence=(s:string)=>s.replace(/\s+/g,' ').trim()
