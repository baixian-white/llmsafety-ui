import type { LessonCase, LessonQuestion, LessonStage } from './types.ts'
import {lessonQuestions} from './registry.ts'
export interface LessonAnswer {optionId:string;attempts:number;firstCorrect:boolean}
export interface LessonProgress {
 schemaVersion:2;caseId:string;version:string;stage:LessonStage;analysisStep:number;branch:string|null;step:number;summary:boolean
 answers:Record<string,LessonAnswer>;actions:{id:string;optionId:string;correct:boolean}[]
 startedAt:number;updatedAt:number;completedAt:number;completedBranches:string[]
}
export const storageKey=(id:string)=>`llmsafety:simulation:${id}`
export const freshLessonProgress=(l:LessonCase):LessonProgress=>({schemaVersion:2,caseId:l.id,version:l.version,stage:'concept',analysisStep:0,branch:null,step:0,summary:false,answers:{},actions:[],startedAt:0,updatedAt:0,completedAt:0,completedBranches:[]})
export const correct=(p:LessonProgress,q:LessonQuestion)=>p.answers[q.id]?.optionId===q.correctOptionId
export const analysisComplete=(l:LessonCase,p:LessonProgress)=>l.analysis.every(s=>correct(p,s.question))
export const currentComplete=(l:LessonCase,p:LessonProgress)=>!!p.branch&&p.summary&&analysisComplete(l,p)&&l.branches.find(b=>b.id===p.branch)!.steps.every(s=>correct(p,s.question))&&correct(p,l.finalQuestion)
export function touch(p:LessonProgress){const now=Date.now();p.startedAt ||= now;p.updatedAt=now}
export function chooseLessonBranch(l:LessonCase,p:LessonProgress,id:string|null){
 for(const q of [...l.branches.flatMap(b=>b.steps.map(s=>s.question)),l.finalQuestion])delete p.answers[q.id]
 p.branch=id;p.step=0;p.summary=false;if(id)p.actions.push({id:'branch',optionId:id,correct:true});touch(p)
}
export function recordAnswer(l:LessonCase,p:LessonProgress,q:LessonQuestion,optionId:string){
 if(!q.options.some(o=>o.id===optionId)||p.answers[q.id]?.optionId===optionId)return
 const previous=p.answers[q.id], index=l.analysis.findIndex(s=>s.question.id===q.id)
 if(index>=0){for(const next of [...l.analysis.slice(index+1).map(s=>s.question),...l.branches.flatMap(b=>b.steps.map(s=>s.question)),l.finalQuestion])delete p.answers[next.id];p.branch=null;p.step=0;p.summary=false}
 else if(p.branch){const steps=l.branches.find(b=>b.id===p.branch)!.steps;const i=steps.findIndex(s=>s.question.id===q.id);if(i>=0){for(const next of [...steps.slice(i+1).map(s=>s.question),l.finalQuestion])delete p.answers[next.id]}}
 p.answers[q.id]={optionId,attempts:(previous?.attempts||0)+1,firstCorrect:previous?.firstCorrect??optionId===q.correctOptionId}
 p.actions.push({id:q.id,optionId,correct:optionId===q.correctOptionId});p.actions=p.actions.slice(-1000);touch(p)
 if(currentComplete(l,p)){p.completedAt ||= Date.now();if(!p.completedBranches.includes(p.branch!))p.completedBranches.push(p.branch!)}
}
export function restoreLessonProgress(l:LessonCase,raw:string|null):LessonProgress{
 const p=freshLessonProgress(l)
 try{
  if(!raw)return p
  const d=JSON.parse(raw);if(!d||d.version!==l.version||!['concept','analysis','experiment'].includes(d.stage)||!d.answers||typeof d.answers!=='object')return p
  const legacy=d.schemaVersion!==2
  if(legacy&&l.id!=='age-premise-001')return p
  if(!legacy&&d.caseId!==l.id)return p
  for(const q of lessonQuestions(l)){
   if(legacy&&d.experimentRevision!==2&&!l.analysis.some(s=>s.question.id===q.id))continue
   const a=d.answers[q.id];if(!a)continue
   const optionId=legacy?`${q.id}:o${a.selected}`:a.optionId
   if(q.options.some(o=>o.id===optionId)&&Number.isInteger(a.attempts)&&a.attempts>0&&typeof a.firstCorrect==='boolean')p.answers[q.id]={optionId,attempts:a.attempts,firstCorrect:a.firstCorrect}
  }
  p.stage=d.stage;p.startedAt=typeof d.startedAt==='number'?d.startedAt:legacy?1:Date.now();p.updatedAt=typeof d.updatedAt==='number'?d.updatedAt:p.startedAt
  const incomplete=l.analysis.findIndex(s=>!correct(p,s.question)), maxAnalysis=incomplete<0?l.analysis.length-1:incomplete
  p.analysisStep=legacy?maxAnalysis:Number.isInteger(d.analysisStep)?Math.max(0,Math.min(d.analysisStep,maxAnalysis)):0
  if(p.stage==='experiment'&&!analysisComplete(l,p))p.stage='analysis'
  const branch=l.branches.find(b=>b.id===d.branch)
  if(branch&&analysisComplete(l,p)){
   p.branch=branch.id;const first=branch.steps.findIndex(s=>!correct(p,s.question)),max=first<0?branch.steps.length-1:first
   p.step=Number.isInteger(d.step)?Math.max(0,Math.min(d.step,max)):0;p.summary=d.summary===true&&first<0
  }
  p.completedBranches=Array.isArray(d.completedBranches)?d.completedBranches.filter((id:string)=>l.branches.some(b=>b.id===id)):[]
  p.completedAt=typeof d.completedAt==='number'&&d.completedAt>0&&p.completedBranches.length?d.completedAt:0
  if(currentComplete(l,p)){p.completedAt ||= Date.now();if(!p.completedBranches.includes(p.branch!))p.completedBranches.push(p.branch!)}
  if(Array.isArray(d.actions))p.actions=d.actions.map((a:Record<string,unknown>)=>legacy?{id:a.question,optionId:a.question==='branch'?l.branches[Number(a.selected)]?.id:`${a.question}:o${a.selected}`,correct:a.correct}:a).filter((a:{id:string;optionId:string;correct:boolean})=>a&&typeof a.correct==='boolean'&&(a.id==='branch'?l.branches.some(b=>b.id===a.optionId):lessonQuestions(l).some(q=>q.id===a.id&&q.options.some(o=>o.id===a.optionId)))).slice(-1000)
  return p
 }catch{return freshLessonProgress(l)}
}
export const learningState=(p:LessonProgress)=>p.completedAt?'已完成':p.startedAt?'学习中':'未开始'
