import {getLesson} from './registry.ts'
import type {LessonCase,LessonStage} from './types.ts'
export interface LessonTutorContext {stage:LessonStage;branch:string|null;step:string;selections:Record<string,string>}
const base=(import.meta.env.VITE_SIMULATION_API_BASE||'/api/simulations').replace(/\/$/,'')
export async function loadLesson(id:string):Promise<LessonCase|null>{
 try{const r=await fetch(`${base}/${encodeURIComponent(id)}`,{signal:AbortSignal.timeout(4000)});if(r.ok){const d=await r.json();if(d.id===id&&Array.isArray(d.branches)&&Array.isArray(d.analysis))return d}}
 catch{/* The same controlled lesson is bundled for local learning. */}
 return getLesson(id)||null
}
export async function tutorStatus(id:string):Promise<'configured'|'unconfigured'|'unavailable'>{
 try{const r=await fetch(`${base}/${encodeURIComponent(id)}/tutor/status`,{signal:AbortSignal.timeout(4000)});if(!r.ok)return 'unavailable';return (await r.json()).status==='configured'?'configured':'unconfigured'}catch{return 'unavailable'}
}
export async function tutorAnswer(id:string,question:string,context:LessonTutorContext):Promise<string>{
 const r=await fetch(`${base}/${encodeURIComponent(id)}/tutor`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,context}),signal:AbortSignal.timeout(35000)})
 if(!r.ok)throw new Error(r.status===429?'提问较频繁，请稍后重试。':'暂时无法回答，请重试。')
 const d=await r.json();if(typeof d.answer!=='string'||!d.answer.trim())throw new Error('没有收到答复，请重试。');return d.answer
}
