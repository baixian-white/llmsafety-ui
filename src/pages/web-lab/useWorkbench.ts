import { computed, reactive, shallowRef, type ComputedRef } from 'vue'
import type { OrderRole } from './interpretation.ts'
import { assess } from './defensePlan.ts'
import type { Stage } from './caseGuide.ts'
import {
  activeEvent, changes, courseOf, eventValue, freshLayers, historyLimit, initial, invalid, normalInput, runExperiment,
  onlyPlacementChanged, sameRequest, sameSample, scenario, scenes, sqlData,
  type Course, type Input, type Run, type Scene, type EventId,
} from './workbench.ts'

function preset(x:Input,id:EventId) {
  const item:Input={...x,mode:'event',event:id,omit:false,orderRole:undefined,orderTerm:undefined,score:undefined,saved:false}
  item.value=eventValue(item)
  if(id==='scope'){
    item.orderTerm=sqlData('orders').find(r=>r.owner!==x.actor)!.product
    item.orderRole='condition'
  }
  if(id==='write')item.score=x.score??60
  return item
}

function createScene(id:Scene) {
  const normal=initial(id)
  const example=preset(normal,normal.event)
  return {
    stage:'risk' as Stage, normal, example, custom:undefined as Input|undefined,
    free:false, defense:undefined as boolean[]|undefined,
    last:{} as Partial<Record<Stage,number>>,
  }
}

export function useWorkbench(course: ComputedRef<Course>) {
  const active=reactive<Record<Course,Scene>>({sql:'orders',xss:'search'})
  const drafts=reactive(new Map<Scene,ReturnType<typeof createScene>>())
  for(const s of [...scenes.sql,...scenes.xss])drafts.set(s.id,createScene(s.id))
  const key=computed(()=>active[course.value])
  const state=computed(()=>drafts.get(key.value)!)
  const stage=computed(()=>state.value.stage)
  const scene=computed(()=>scenario(key.value))
  const current=computed(()=>{
    const d=state.value
    if(d.stage==='normal')return d.normal
    return d.free&&d.custom?d.custom:d.example
  })
  const inspecting=shallowRef<Scene>()
  const reviewing=computed(()=>inspecting.value===key.value&&current.value.mode==='event')
  function beginReview() {
    if(!activeEvent(current.value))return
    inspecting.value=key.value
  }
  function endReview(){inspecting.value=undefined}
  function setOmitted(omit:boolean) {
    if(!reviewing.value)return
    current.value.omit=omit
  }
  const posted=shallowRef<Input|null>(null)
  const postMatches=computed(()=>{
    const x=current.value
    return x.scene==='board' && !!posted.value && sameSample({...posted.value,viewer:x.viewer,saved:false,omit:false},{...x,saved:false,omit:false})
  })
  const history=shallowRef<Run[]>([])
  const latest=computed(()=>history.value.find(r=>r.id===state.value.last[stage.value]))
  const dirty=computed(()=>!!latest.value && (current.value.mode!==latest.value.request.mode||
    !sameRequest({...current.value,saved:postMatches.value},latest.value.request)))
  const result=computed(()=>dirty.value||reviewing.value?undefined:latest.value)
  const trialMode=computed(()=>current.value.scene==='orders'&&current.value.mode==='event'&&current.value.event==='scope')
  const trialReady=computed(()=>activeEvent(current.value)==='scope')
  const comparison=shallowRef<number[]>([])
  const pair=computed(()=>comparison.value.map(id=>history.value.find(r=>r.id===id)).filter((r):r is Run=>!!r))
  const diff=computed(()=>pair.value.length===2?changes(pair.value[0],pair.value[1]):'')
  let serial=0

  function selectScene(id:Scene) {
    if(id!==key.value)endReview()
    if(courseOf(id)===course.value)active[course.value]=id
  }

  // The incident and its defense share the same input. Normal and free text keep independent edits.
  function applyLayers() {
    const d=state.value
    if(d.stage==='normal')return
    const x=current.value
    if(d.stage==='risk')x.layers=freshLayers()
    else {
      d.defense??=freshLayers()
      x.layers=d.defense
    }
  }
  function switchStage(id:Stage) {
    if(id===stage.value)return
    endReview()
    const d=state.value
    if(id==='normal'&&d.normal.mode!=='custom'){
      d.normal={...normalInput(d.example),layers:freshLayers()}
    } else if(d.stage==='normal'&&d.normal.mode==='normal'){
      const previous=d.example
      previous.actor=d.normal.actor
      previous.viewer=d.normal.viewer
      if(previous.event==='scope'||previous.event==='write')previous.value=d.normal.value
      else if(previous.event==='other'&&sqlData(previous.scene).some(row=>row.owner===previous.actor&&row.value===previous.value))
        previous.value=eventValue(previous)
      else if(['notice','change','privacy'].includes(previous.event))previous.value=d.normal.value
    }
    d.stage=id
    applyLayers()
  }
  function chooseEvent(id:EventId) {
    if(!scene.value.events.includes(id))return
    endReview()
    const d=state.value
    if(d.stage==='normal')switchStage('risk')
    d.free=false
    if(d.example.event!==id||!activeEvent(d.example)){
      d.example=preset(d.example,id)
      // Each preset starts with no safeguards selected.
      d.defense=undefined
    }
    applyLayers()
  }
  function freeInput() {
    endReview()
    const d=state.value
    if(d.stage==='normal'){
      d.normal.mode='custom'
      return
    }
    if(!d.custom)d.custom={...normalInput(d.example),mode:'custom'}
    d.free=true
    applyLayers()
  }
  function returnToSample() {
    const d=state.value
    if(d.stage==='normal')d.normal=normalInput(d.normal)
    else {
      d.free=false
      applyLayers()
    }
  }
  function setValue(value:string,typed=true) {
    if(typed)freeInput()
    const x=current.value
    if(!typed&&x.mode==='event'&&!activeEvent({...x,value})&&!trialMode.value)freeInput()
    current.value.value=value
  }
  function actor(index:number) {
    const x=current.value
    x.actor=index
    if(x.scene==='board'||x.mode==='custom')return
    x.value=x.mode==='normal'?normalInput(x).value:eventValue(x)
  }
  function editTerm(value:string) {
    if(!trialMode.value)return
    current.value.orderTerm=value
  }
  function placeTerm(role:OrderRole) {
    if(trialMode.value)current.value.orderRole=role
  }
  function newPost() {
    endReview()
    posted.value=null
    delete state.value.last[stage.value]
  }
  function saveMessage() {
    const x=current.value
    if(x.scene!=='board'||(x.layers[0]&&invalid({...x,omit:false})))return false
    posted.value={...x,omit:false,layers:[...x.layers]}
    delete state.value.last[stage.value]
    return true
  }
  function submit() {
    const x=current.value
    if(trialMode.value&&!trialReady.value)return
    endReview()
    const publishing=x.scene==='board'&&!postMatches.value&&!x.omit
    const rejected=publishing&&x.layers[0]&&invalid(x)
    if(publishing&&!rejected)posted.value={...x,layers:[...x.layers]}
    const r=runExperiment({...x,saved:postMatches.value},++serial)
    r.stage=stage.value
    if(r.stage==='defense')r.assessment=assess(r.request,r.result)
    if(publishing&&!rejected){
      r.result.checks[0]={name:'输入校验',state:x.layers[0]?'发布时通过':'发布时未校验',
        detail:'本次提交已保存到本页。后续查看时，入口校验不会重新检查这条留言。',level:x.layers[0]?'safe':'normal'}
    }
    state.value.last[stage.value]=r.id
    history.value=[r,...history.value].slice(0,historyLimit)
    comparison.value=comparison.value.filter(id=>history.value.some(t=>t.id===id))
    return r
  }
  function reset() {
    endReview()
    const id=key.value
    const prior=stage.value
    drafts.set(id,createScene(id))
    if(id==='board')posted.value=null
    switchStage(prior)
  }
  function restore(r:Run) {
    endReview()
    const x=r.request
    active[courseOf(x.scene)]=x.scene
    const d=drafts.get(x.scene)!
    const restored={...x,saved:false,layers:[...x.layers]}
    d.stage=r.stage??(x.mode==='normal'?'normal':x.layers.some(Boolean)?'defense':'risk')
    if(d.stage==='normal')d.normal=restored
    else {
      d.free=x.mode==='custom'
      if(d.free)d.custom=restored
      else d.example=restored
      if(d.stage==='defense')d.defense=restored.layers
    }
    d.last[d.stage]=r.id
    if(x.scene==='board')posted.value=x.saved?{...x,layers:[...x.layers]}:null
  }
  function toggleCompare(id:number) {
    const ids=comparison.value
    comparison.value=ids.includes(id)?ids.filter(i=>i!==id):[...ids.slice(-1),id]
  }
  function compareLast() {
    const a=latest.value
    if(!a){comparison.value=[];return}
    const others=history.value.filter(r=>r.id!==a.id&&r.request.scene===a.request.scene)
    const b=others.find(r=>onlyPlacementChanged(r.request,a.request)||sameSample(r.request,a.request))??others[0]
    comparison.value=b?[b.id,a.id]:[a.id]
  }
  function clearLayers(){current.value.layers.fill(false)}
  return {current,scene,stage,reviewing,beginReview,endReview,setOmitted,latest,result,dirty,history,comparison,pair,diff,postMatches,trialMode,trialReady,
    switchStage,editTerm,placeTerm,selectScene,chooseEvent,freeInput,returnToSample,setValue,actor,
    submit,newPost,saveMessage,reset,restore,toggleCompare,compareLast,clearLayers}
}
