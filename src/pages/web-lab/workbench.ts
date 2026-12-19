import type { Assessment } from './defensePlan.ts'
import type { Stage } from './caseGuide.ts'
import { scenes as webScenes } from '../xss-lab/catalog.ts'
import { displaySamples, textExample } from './story.ts'
import { lessons as webLessons } from '../xss-lab/catalog.ts'
import { buildOrderQuery, matchOrder, readMessage, sampleToken, taggedValue, type OrderQuery, type OrderRole, type MessageTrace } from './interpretation.ts'

// The incident is a fixed teaching fixture, never derived from executable input.
export type Course = 'sql' | 'xss'
export type Scene = 'orders' | 'profile' | 'student' | 'search' | 'board' | 'preview'
export type Mode = 'normal' | 'event' | 'custom'
export type EventId = 'scope' | 'write' | 'other' | 'change' | 'notice' | 'privacy' | 'format' | 'invalid'
export type Level = 'safe' | 'risk' | 'limited' | 'rejected' | 'normal'
export type Input = {
  scene:Scene
  mode:Mode
  event:EventId
  value:string
  actor:number
  expired:boolean
  viewer:number
  saved?:boolean
  layers:boolean[]
  omit?:boolean
  score?:number
  orderTerm?:string
  orderRole?:OrderRole
}
export type Finding = { name:string; state:string; detail:string; level:Level }
export type RecordLine = { key:string; original:string; actual:string; note:string; level:Level }
export type View = {
  level:Level; title:string; summary:string; source:string; sourceTitle:string; code:string; codeTitle:string
  explanation:string; rows:RecordLine[]; checks:Finding[]; metric:string
  path:string[]; category:string
  order?:OrderQuery
  decisions?:ReturnType<typeof matchOrder>[]
  message?:MessageTrace
}
export type Run = { assessment?:Assessment; stage?:Stage; id:number; request:Input; result:View; baseline:View; control:View }

interface Scenario {
  id:Scene; title:string; hint:string; site:string; field:string; task:string
  options:string[]; events:EventId[]
}
export const people=['林晓','周宁','陈雨']
const orders=[
  {id:'A101',owner:0,product:'耳机',amount:299},
  {id:'A102',owner:0,product:'键盘',amount:399},
  {id:'B201',owner:1,product:'手机',amount:3999},
  {id:'C301',owner:2,product:'电脑',amount:5999},
]
export const scenes:Record<Course,Scenario[]> = {
  sql:[
    {id:'orders',title:'个人订单',hint:'SQL 注入 · 读取范围',site:'校园商城 · 我的订单',field:'订单编号',
      task:'按编号查自己的订单。区分多查到的本人订单和泄露的他人订单。',
      options:orders.map(o=>o.id),events:['scope','other','invalid']},
    {id:'student',title:'成绩查询',hint:'SQL 注入 · 写入影响',site:'教务系统 · 成绩单',field:'学生姓名',
      task:'学生只能查自己的成绩。比较参数绑定和只读权限分别在哪一步起作用。',
      options:people,events:['write','other','invalid']},
    {id:'profile',title:'个人中心',hint:'对照实验 · 身份与授权',site:'校园统一登录',field:'资料归属人',
      task:'登录成功后，能看谁的资料？核验身份、查询结构和访问授权是三个不同的检查。',
      options:people,events:['other','invalid']},
  ],
  xss:webScenes.map(s=>({
    id:s.id,title:s.title,hint:s.type,site:s.site,field:s.field,
    task:s.id==='board'?'发布一条留言，换一位同学查看。内容保存在讨论区，后来的访问者也会看到。'
      :s.id==='preview'?'用地址片段更新标题。前端直接写入页面，服务器无需返回新内容。':'搜索词随这次响应回到页面。观察打开结果页的人看到的地点。',
    options:displaySamples(webLessons.find(l=>l.scene.id===s.id)!),
    events:s.id==='board'?['notice','privacy','format','invalid']:[s.id==='search'?'change':'privacy','format','invalid'],
  })),
}
export const modes: {id:Mode; title:string; hint:string}[]=[
  {id:'normal',title:'正常样本',hint:'建立业务对照'},
  {id:'event',title:'预设案例',hint:'观察风险与防御效果'},
  {id:'custom',title:'自由输入',hint:'检验普通输入的处理'},
]
export const events:Record<EventId,{label:string;note:string}>={
  scope:{label:'订单查询对照',note:'用同一个订单编号，对比文字和筛选条件的不同作用。'},
  write:{label:'SQL 注入 · 异常写入',note:'在模拟快照中，异常指令产生了额外的写入请求。检查服务账号能否改动成绩。'},
  other:{label:'权限对照 · 读取他人资料',note:'输入是有效的业务值，查询结构未变。要判断的是当前身份有没有权读取目标记录。'},
  invalid:{label:'校验对照 · 超长输入',note:'只检查输入长度。超出业务上限本身不能证明发生了注入或脚本执行。'},
  change:{label:'反射型 XSS · 地点被替换',note:'预设事件随这次搜索响应返回。观察浏览器显示和教务系统原记录是否相同。'},
  notice:{label:'留言中的通知事件',note:'预设事件随留言保存，在查看者打开讨论区时处理。'},
  privacy:{label:'查看者资料读取',note:'模拟页面展示时触发读取事件。比较页面编号与模拟 Cookie 的读取权限。'},
  format:{label:'格式对照 · 加粗与纯文本',note:'无害的加粗标签可以改变样式。出现加粗只说明解析了标记，不能证明发生 XSS。'},
}
export const layers = {
  sql:[
    {title:'输入校验',hint:'检查业务长度',detail:'只接受 1–16 个字符。检查长度不能保护 SQL 结构，也不能决定访问权限。'},
    {title:'参数化查询',hint:'固定查询结构',detail:'先固定查询模板，再把输入作为一个值绑定。能保护查询结构，不能判断谁有权读这行数据。'},
    {title:'最小权限',hint:'数据库账号只读',detail:'数据库只授予 SELECT 权限。可以阻止写入，但不能阻止超范围读取。'},
    {title:'访问授权',hint:'按身份限制记录',detail:'根据已经核验的身份限制数据访问。即使查询匹配了更多记录，也只放行本人数据。'},
  ],
  xss:[
    {title:'输入校验',hint:'检查业务长度',detail:'只接受 1–24 个字符。符合长度要求的文本仍需安全输出。'},
    {title:'安全输出',hint:'按文本展示',detail:'在 HTML 正文中编码特殊字符，或用 textContent 更新普通文本节点。避免把文字解释为页面结构。'},
    {title:'内容安全策略',hint:'限制脚本执行',detail:"本例模拟 script-src 'self'，不允许未授权的内联脚本。它限制脚本执行，不能代替安全输出。"},
    {title:'HttpOnly',hint:'保护指定 Cookie',detail:'限制脚本读取带标记的 Cookie，无法阻止页面内容被改动或正文资料被读取。'},
  ],
}
export const courseOf=(id:Scene):Course=>scenes.sql.some(s=>s.id===id)?'sql':'xss'
export const scenario=(id:Scene)=>scenes[courseOf(id)].find(s=>s.id===id)!
export const freshLayers=()=>[false,false,false,false]
export function initial(scene:Scene):Input {
  const s=scenario(scene)
  return {scene,mode:'normal',event:s.events[0],value:s.options[0],actor:0,expired:false,viewer:1,layers:freshLayers()}
}
export function orderData() {
  return orders.map(o=>({...o,name:people[o.owner],value:o.id,info:o.product+' · ¥'+o.amount}))
}
export function sqlData(scene:Scene) {
  if(scene==='orders')return orderData()
  const profile=scene==='profile'
  const labels=profile?['计算机学院','外语学院','理学院']:['86 分','92 分','78 分']
  return people.map((name,i)=>({id:(profile?'U':'S')+'0'+(i+1),name,owner:i,value:name,info:labels[i],product:''}))
}
export function eventValue(x:Input) {
  const s=scenario(x.scene)
  if(x.event==='invalid')return s.options[0]+'（本条模拟输入用于演示超过业务规定的最大字符长度）'
  if(x.event==='format')return textExample(x.scene==='board'?'课程留言':s.options[0]).raw
  if(x.event==='other')return sqlData(x.scene).find(r=>r.owner===(x.actor+1)%people.length)!.value
  return normalInput(x).value
}
export function normalInput(x:Input):Input {
  const s=scenario(x.scene)
  const value=courseOf(x.scene)==='sql'
    ? sqlData(x.scene).find(r=>r.owner===x.actor&&r.value===x.value)?.value ?? sqlData(x.scene).find(r=>r.owner===x.actor)!.value
    : s.options.includes(x.value)?x.value:s.options[0]
  return {...x,mode:'normal',value,omit:false,expired:false,score:undefined,orderRole:undefined,orderTerm:undefined,saved:false}
}

export const inputValue=(x:Input)=>x.value.trim()
export const orderTrial=(x:Input)=>x.scene==='orders' && x.mode==='event' && x.event==='scope' &&
  !!x.orderTerm?.trim() && !!x.orderRole && orders.some(o=>o.id===inputValue(x)&&o.owner===x.actor)
export function submittedValue(x:Input) {
  if(x.omit&&x.mode==='event')return inputValue(normalInput(x))
  if(x.scene==='orders')return orderTrial(x)?inputValue(x)+' · '+x.orderTerm!.trim():inputValue(x)
  return taggedValue(inputValue(x),activeEvent(x)?sampleToken(x):null)
}
export function invalid(x:Input) {
  const n=Array.from(submittedValue(x)).length
  return n===0||n>(courseOf(x.scene)==='sql'?16:24)
}
export function activeEvent(x:Input):EventId|null {
  if(x.mode!=='event'||!scenario(x.scene).events.includes(x.event))return null
  if(x.scene==='orders'&&x.event==='scope')return orderTrial(x)?'scope':null
  if(x.event==='invalid')return Array.from(inputValue(x)).length>(courseOf(x.scene)==='sql'?16:24)?'invalid':null
  if(x.event==='format')return x.value===eventValue(x)?'format':null
  if(courseOf(x.scene)==='sql'){
    const row=sqlData(x.scene).find(r=>r.value===inputValue(x))
    if(!row || (x.event==='other')!==(row.owner!==x.actor))return null
    return x.event
  }
  return scenario(x.scene).options.includes(x.value)?x.event:null
}
export function nameOf(x:Input) {
  const event=activeEvent(x)
  if(event&&x.omit)return '移除附加内容 · '+events[event].label
  if(event==='write')return '模拟写入 '+(x.score??60)+' 分'
  if(event==='scope')return x.orderRole==='condition'?'订单 · 条件解析模拟':'订单 · 文字对照'
  return event?events[event].label:x.mode==='normal'?'正常样本':'自由输入'
}
export function layerNames(x:Input) {
  return defenseInfo(x).filter((_,i)=>x.layers[i]).map(l=>l.title).join(' + ')||'未开启防御'
}
export function sameSample(a:Input,b:Input) {
  return a.scene===b.scene && !!a.omit===!!b.omit && activeEvent(a)===activeEvent(b) && a.value===b.value &&
    (activeEvent(a)!=='write'||(a.score??60)===(b.score??60)) &&
    (a.scene!=='orders'||(a.orderTerm===b.orderTerm&&a.orderRole===b.orderRole)) &&
    a.actor===b.actor && a.expired===b.expired && (a.scene!=='board'||(a.viewer===b.viewer&&!!a.saved===!!b.saved))
}
export const sameRequest=(a:Input,b:Input)=>sameSample(a,b)&&a.layers.every((v,i)=>v===b.layers[i])
function finding(name:string,state:string,detail:string,level:Level='normal'):Finding {return {name,state,detail,level}}
function validation(x:Input) {
  if(x.scene==='board'&&x.saved)return finding('输入校验','已保存，未重验',
    '入口校验只在发布时执行，不能改变已保存的留言。每次读取历史留言时都需要安全输出。')
  const count=Array.from(submittedValue(x)).length
  const limit=courseOf(x.scene)==='sql'?16:24
  return finding('输入校验',!x.layers[0]?'未开启':invalid(x)?'长度不符':'长度合规',
    '输入共 '+count+' 个字符，要求 1–'+limit+' 个。该层只管长度。',!x.layers[0]?'normal':invalid(x)?'rejected':'safe')
}
function rejected(x:Input,source:string,identity=false):View {
  const first=identity?'身份已过期':'长度不合规'
  return {
    level:'rejected',category:identity?'身份核验':'长度校验',title:identity?'身份已过期':'输入不符合业务要求',
    summary:identity?'登录未通过，尚未发出数据请求。身份核验负责确认你是谁。':'请求在入口终止。不能据此判断后续防御是否有效。',
    source,sourceTitle:'提交内容',code:'后续处理未执行',codeTitle:'终止位置',
    explanation:identity?'模拟登录已失效，请切换为有效身份。':validation(x).detail,
    path:[identity?'核验身份':'提交内容',first,'请求终止'],rows:[],metric:identity?'登录被拒':'校验拒绝',
    checks:layers[courseOf(x.scene)].map((l,i)=>!identity&&i===0?validation(x):finding(l.title,'未执行',first+'，未进入这一层。')),
  }
}

function sqlView(x:Input):View {
  const [validate,bound,readOnly,authorized]=x.layers
  const ordersView=x.scene==='orders'
  const profile=x.scene==='profile'
  const table=ordersView?'orders':profile?'profiles':'grades'
  const fields=ordersView?'order_id, product, amount':profile?'id, name, college':'id, name, score'
  const key=ordersView?'order_id':'id'
  const column=ordersView?key:'name'
  const data=sqlData(x.scene)
  const value=inputValue(x)
  const source=JSON.stringify({[column]:submittedValue(x),身份:people[x.actor]})
  if(profile&&x.expired)return rejected(x,source,true)
  if(validate&&invalid(x))return rejected(x,source)
  const event=activeEvent(x)
  const paired=event==='scope'
  const expanded=paired&&x.orderRole==='condition'
  const write=event==='write'
  const proposed=(x.score??60)+' 分'
  const target=data.find(r=>r.value===value)
  const other=target!==undefined&&target.owner!==x.actor
  const order=ordersView?buildOrderQuery(value,paired?x.orderTerm!.trim():'',paired?x.orderRole!:null,bound):undefined
  const decisions=order?data.map(row=>matchOrder(order,row,x.actor,authorized)):undefined
  const altered=order?order.condition==='expanded':write&&!bound
  const changed=write&&altered&&!readOnly&&!authorized
  const sameScore=changed&&target?.info===proposed
  const candidate=(row:typeof data[number],index:number)=>decisions?decisions[index].candidate:row===target
  const permitted=(row:typeof data[number])=>row.owner===x.actor
  const matches=data.filter(candidate)
  const returned=decisions?data.filter((_,i)=>decisions[i].returned):matches.filter(r=>!authorized||permitted(r))
  const leaks=returned.filter(r=>!permitted(r))
  const extras=returned.filter(r=>r!==target)
  const additional=matches.filter(r=>r!==target)
  const original=data.filter(r=>r===target&&permitted(r))
  const level:Level=changed||leaks.length?'risk':altered?'limited':expanded||write||other?'safe':'normal'
  const rows:RecordLine[]=data.map((r,index)=>{
    const updated=changed&&r===target
    const present=returned.includes(r)
    const outsider=present&&!permitted(r)
    const extra=present&&r!==target
    const note=updated?'原成绩为 '+r.info+'，模拟写入后为 '+proposed+'。':
      outsider&&paired?'订单号不同，但商品名匹配。未检查归属，'+people[x.actor]+'看到了'+r.name+'的订单。':
      outsider?'属于'+r.name+'，当前身份为'+people[x.actor]+'。服务端没有限制记录归属。':
      extra?'这笔订单属于本人，编号不同。它因商品名「'+r.product+'」被额外选中。':
      present?'匹配本次请求，归属人也是当前用户。':
      candidate(r,index)&&!permitted(r)?'这条记录进入了候选集，服务端按身份把它排除。':
      paired&&!altered?'订单号 '+r.id+' 与完整输入「'+order!.submitted+'」不同。':'与本次查询条件不匹配。'
    return {key:r.id+' · '+r.name,original:original.includes(r)?r.info:'不应返回',
      actual:updated?proposed:present?r.info:'未返回',note,
      level:updated||outsider?'risk':extra?'limited':present?'safe':'normal'}
  })
  const select='SELECT '+fields+' FROM '+table
  const literal=(v:string)=>"'"+v.replace(/'/g,"''")+"'"
  const predicate=column+' = '+(target&&!bound?literal(target.value):'?')
  const template=select+'\nWHERE '+predicate+';'
  const code=order?.statement??template
  const codeTitle=bound?'参数化模板':altered?'原始业务 SQL':'查询示例'
  const explanation=order?order.reason:altered?'原查询只读，模拟注入另行产生写入请求。':
    bound?'参数 1 绑定「'+(value||'空文本')+'」，输入只能作为值参与匹配。':'按'+scenario(x.scene).field+'精确匹配。访问授权由服务端另行处理。'
  const category=expanded?'SQL 注入 · 查询范围':paired?'文字对照':write?'SQL 注入 · 数据完整性':other?'访问控制对照':invalid(x)?'输入校验对照':'正常查询'
  const path=expanded?['提交样本',bound?'绑定完整值':'解析出附加条件',matches.length+' 条候选',returned.length+' 条返回']:
    write?['查询 '+value,bound?'参数绑定':'产生额外写请求',bound?'没有写入':authorized?'业务拒绝':readOnly?'数据库拒绝':'允许写入',sameScore?'写入值相同':changed?'成绩改写':'成绩保留']:
    [profile?'身份有效':'接收请求',matches.length+' 条匹配',authorized?'核对归属':'未核对归属',returned.length+' 条返回']
  const title=expanded?(bound?'参数绑定阻止了条件变化':leaks.length?'额外返回了他人的订单':extras.length?'多查到本人的订单':additional.length?'授权拦下他人订单':'条件已改变，结果未增加'):
    paired?'整段内容只作为编号':
    write?(sameScore?'写入成功，分数未变':changed?'成绩被改写':bound?'未产生额外写入':'写入被拒，查询结构仍有风险'):
    other?(authorized?'已拒绝读取他人记录':'读取了他人记录'):
    invalid(x)?'长度不合规，未开启校验':returned.length?'查询完成':'没有匹配记录'
  const ownExtra=extras.filter(permitted).map(r=>r.id)
  const summary=paired?(!altered?'没有编号为「'+order!.submitted+'」的订单。只输入 '+value+' 仍能查到原单。':
    leaks.length?'商品名匹配了 '+leaks.map(r=>r.id).join('、')+'，'+people[x.actor]+'看到了'+leaks.map(r=>r.name+'的订单（'+r.info+'）').join('、')+'。':
    ownExtra.length?ownExtra.join('、')+' 是本人的另一单。商品名也参与了匹配，检查归属无法排除这笔订单。':
    additional.length?'授权拦下了他人的 '+additional.map(r=>r.id).join('、')+'，但商品名仍参与筛选。':
    '商品名没有命中其他订单。查询结构已改变，返回条数不变也不能证明防御有效。'):
    write?(sameScore?'写入值和原分数相同。服务账号仍允许写入，换一个分数即可观察变化。':changed?'服务账号允许写入，'+target!.name+'的成绩从 '+target!.info+' 变为 '+proposed+'。':
    bound?'输入作为参数处理，查询结构保持固定。写入请求没有产生。':
    (authorized?'服务端拒绝学生改分。':'只读账号不能修改成绩。')+'原成绩保留，查询结构仍需保护。'):
    other?'查询结构未变。'+(authorized?'服务端核对归属，阻止了'+people[x.actor]+'查看'+target!.name+'的记录。':people[x.actor]+'看到了'+target!.name+'的记录。服务端还需要检查记录归属。'):
    invalid(x)?'没有触发 SQL 注入。启用输入校验可以在查询前拒绝该请求。':
    '按'+scenario(x.scene).field+'精确匹配，未改变查询结构。'
  const checks=[
    validation(x),
    finding('参数化查询',bound?'已固定结构':altered?'结构被改变':'未绑定',
      bound?'模板固定，绑定值为「'+submittedValue(x)+'」。访问权限仍需单独核对。':
      altered?(expanded?'额外的文字被解释为商品筛选条件，编号以外的记录也可能匹配。':'预设事件中，输入被误当成指令，引发额外写请求。'):
      '本次仅按业务值查询。没有启用参数绑定不代表已发生注入。',altered?'risk':bound?'safe':'normal'),
    finding('最小权限',!readOnly?'账号可读写':write&&altered&&!authorized?'拒绝写入':'账号只读',
      write?(bound?'查询层未产生写请求。':authorized?'业务层已拒绝改分，数据库无需执行写入。':readOnly?'账号只有 SELECT 权限，数据库拒绝改分。':'服务账号有写权限，允许了这次改写。'):
      '只读账号仍能查询数据。限制写入无法限制返回哪些行。',changed?'risk':readOnly?'safe':'normal'),
    finding('访问授权',!authorized?'未检查':write&&altered?'拒绝学生改分':'排除 '+(matches.length-returned.length)+' 条',
      write?'学生可查本人分数，无权修改成绩。授权层可独立拒绝这次写入。':
      '只放行属于'+people[x.actor]+'的记录。'+(authorized?'本轮候选 '+matches.length+' 条，放行 '+returned.length+' 条。':'本次没有执行归属检查。'),
      leaks.length||changed?'risk':authorized?'safe':'normal'),
  ]
  return {category,path,level,title,summary,source,sourceTitle:'业务请求',code,codeTitle,explanation,rows,checks,order,decisions,
    metric:write?(sameScore?'写入 1 条 · 变化 0 条':changed?'改写 1 条':'改写 0 条'):'返回 '+returned.length+' 条 · 越权 '+leaks.length+' 条'}
}

export function webRecord(x:Input) {
  const s=webScenes.find(item=>item.id===x.scene)!
  const i=scenario(x.scene).options.indexOf(x.value)
  const origin=x.scene==='search'?([s.original,'明理楼 206','信息楼 401'][i]??s.original):
    x.scene==='preview'?([s.original,'下午 14:30','上午 10:00'][i]??s.original):s.original
  return {origin,alternate:[s.changed,'体育馆 101','博学楼 203'][i]??s.changed}
}
function xssView(x:Input):View {
  const s=webScenes.find(item=>item.id===x.scene)!
  const [validate,text,policy,httpOnly]=x.layers
  const board=x.scene==='board'
  const dom=x.scene==='preview'
  const source=JSON.stringify({[s.field]:submittedValue(x)})
  if(validate&&invalid(x)&&!(board&&x.saved))return rejected(x,source)
  const event=activeEvent(x)
  const incident=event==='change'||event==='notice'||event==='privacy'
  const formatting=event==='format'
  const message=board?readMessage(x,event==='notice'||event==='privacy'?event:null):undefined
  const ran=message?message.ran:incident&&!text&&!policy
  const changed=ran&&event==='change'
  const notice=message?message.notice:ran&&event==='notice'
  const read=message?message.exposed:ran&&event==='privacy'
  const cookie=message?message.cookie:read&&!httpOnly
  const {origin,alternate}=webRecord(x)
  const actual=changed?alternate:origin
  const sampleIndex=scenario(x.scene).options.indexOf(x.value)
  const level:Level=ran?'risk':incident?(text?'safe':'limited'):'normal'
  const privateValue=board?['G-0817','G-0302','G-0905'][x.viewer]:
    dom?([s.privateValue,'A-0613','A-0721'][sampleIndex]??s.privateValue):s.privateValue
  const rows:RecordLine[]=[
    {key:s.label,original:origin,actual,note:changed?'浏览器中的显示被替换，课程库原记录未改。':'与后台原值一致。',level:changed?'risk':'normal'},
    {key:'页面通知',original:'无',actual:notice?s.notice:'无',note:notice?'讨论区没有对应发布记录。':'没有假通知。',level:notice?'risk':'normal'},
    {key:s.privateLabel,original:'仅本人可见',actual:read?privateValue+' 可被读取':'仅本人可见',note:read?'页面正文仍暴露。HttpOnly 只保护 Cookie。':'没有发生模拟读取。',level:read?'risk':'normal'},
    {key:'模拟 Cookie',original:'无读取',actual:cookie?'可被读取':httpOnly?'禁止脚本读取':'无读取',note:httpOnly?'HttpOnly 限制脚本读取，浏览器仍可正常发送 Cookie。':'没有单独的 Cookie 读取保护。',level:cookie?'risk':httpOnly?'safe':'normal'},
  ]
  const tag=dom?'h2':'p'
  const plain='<'+tag+'>'+textExample(message?.stored??x.value).plain+'</'+tag+'>'
  const codeTitle=dom&&text?'写入文本节点':text?'编码后输出':'页面快照'
  const code=dom&&text?'heading.textContent = title':formatting&&!text?x.value:
    changed?'<p>'+s.label+' · '+actual+'</p>':notice?'<aside>'+s.notice+'</aside>':
    incident&&!text&&dom?'<span>'+s.privateLabel+' · '+privateValue+'</span>':plain
  const explanation=message?.token?message.reason:ran?s.cause:incident&&text?s.defense:
    incident&&policy?'模拟策略只允许同源脚本资源，拒绝本例未授权的内联脚本。仍应安全输出。':
    formatting?text?'标签按原文显示。':'加粗只表示标签被解析。没有脚本执行，不能据此判定为 XSS。':
    '普通文本在本地显示。自由输入不会作为脚本执行。'
  const summary=changed?'搜索响应中混入了脚本。浏览器显示「'+actual+'」，课程库仍是「'+origin+'」。':
    notice?people[x.actor]+' 的留言被保存。'+people[x.viewer]+' 打开后出现没有发布记录的假通知。':
    read?(cookie?(board?people[x.viewer]+' 查看留言时，正文编号和模拟 Cookie 都可能被读取。':'标题在浏览器中更新。模拟脚本能读取正文编号和未受保护的 Cookie。'):'HttpOnly 保护了 Cookie，正文编号仍可被读取。'):
    incident||formatting?explanation:invalid(x)?board&&x.saved?'这是先前已保存的留言，开启入口校验不会删除历史内容。':'输入不符合长度要求。长度异常本身不属于 XSS。':
    board?people[x.viewer]+' 正在查看 '+people[x.actor]+' 发布的留言。':s.normal
  const checks=[
    validation(x),
    finding(dom?'文本节点':'安全输出',text?(dom?'写入文本节点':'正文已编码'):incident||formatting?'解析为结构':'未开启',
      text?s.defense:'如果不可信内容被解释为结构，可能改变页面。长度检查无法代替安全输出。',text?'safe':incident?'risk':'normal'),
    finding('内容安全策略',ran?'发生模拟执行':incident&&policy&&!text?'拒绝执行':policy?'未触发拦截':'未开启',
      text?'内容已在输出时作为文字处理，没有待执行的脚本。':
      policy?'本例的策略禁止未授权内联脚本，但不会阻止普通格式标签。':'策略限制哪些脚本能运行，不能代替安全输出。',ran?'risk':policy?'safe':'normal'),
    finding('HttpOnly',httpOnly?'Cookie 受保护':cookie?'模拟读取成功':'未开启',
      '只保护带标记的 Cookie，不保护页面上的文字。'+(event==='privacy'?'编号已经显示在页面中。':'本案例不涉及读取 Cookie。'),cookie?'risk':httpOnly?'safe':'normal'),
  ]
  const category=incident?s.type:formatting?'格式解析对照':invalid(x)?'长度校验对照':'正常展示'
  const path=board?[people[x.actor]+' 发布','保存留言',people[x.viewer]+' 打开']:dom?['地址片段','前端读取','更新标题']:['输入搜索词','服务器响应','结果页解析']
  path.push(ran?'模拟脚本执行':incident&&policy&&!text?'策略拦截':formatting&&!text?'加粗展示':'文本展示')
  return {category,path,level,message,title:changed?'上课地点被替换':notice?'查看者收到假通知':read?'页面资料仍暴露':incident?
    text?'已按文本处理':'本次脚本执行被阻止':formatting?'格式对照完成':invalid(x)?board&&x.saved?'正在查看历史留言':'长度不合规，未开启校验':'正常展示',
    source,sourceTitle:board?people[x.actor]+' 发布 → '+people[x.viewer]+' 查看':s.source,codeTitle,code,explanation,rows,checks,summary,
    metric:event==='change'||(x.mode==='normal'&&x.scene==='search')?actual:notice?'新增 1 条假通知':read?cookie?'暴露 2 项':'暴露 1 项':incident?'未产生页面影响':formatting&&!text?'加粗显示':'正常显示'}
}

export function evaluate(x:Input):View {
  if(x.omit&&x.mode==='event')return evaluate({...normalInput(x),expired:x.expired})
  return courseOf(x.scene)==='sql'?sqlView(x):xssView(x)
}
export function defenseInfo(x:Input) {
  const source=layers[courseOf(x.scene)]
  if(courseOf(x.scene)==='sql') {
    const who=people[x.actor]
    return [
      {...source[0],hint:'校验 1–16 个字符'},
      {...source[1],hint:x.scene==='orders'?'固定订单号条件':'固定姓名条件'},
      {...source[2],hint:x.scene==='student'?'阻止修改成绩':'限制写入，仍可读'},
      {...source[3],hint:x.scene==='orders'?'只返回本人订单':x.scene==='profile'?'只查看本人资料':'只查本人，禁止改分',
        detail:x.scene==='orders'?'服务端只放行 '+who+' 的订单。它能过滤他人的订单，但不能修复失效的订单号条件。':
          x.scene==='profile'?'核对当前身份 '+who+' 与资料归属人。参数绑定保证查询结构，不能代替身份授权。':
          '只放行 '+who+' 的成绩，学生身份不允许改分。即使查询条件改变，授权仍需单独执行。'},
    ]
  }
  const s=webScenes.find(item=>item.id===x.scene)!
  return [
    {...source[0],hint:x.scene==='board'?'发布时校验长度':'校验 1–24 个字符',detail:x.scene==='board'?'只在发布时检查 1–24 个字符。已保存的留言仍需在查看时安全输出。':source[0].detail},
    {...source[1],title:s.id==='preview'?'文本节点':'安全输出',hint:s.id==='preview'?'使用 textContent':s.id==='board'?'每次展示都编码':'编码响应正文',detail:s.defense},
    {...source[2],hint:'拒绝未授权内联脚本'},
    {...source[3],hint:'仅保护 Cookie',detail:'HttpOnly 不能防止页面内容被替换，也不能隐藏正文中的'+s.privateLabel+'。它只限制脚本读取指定 Cookie。'},
  ]
}
export function lessonFocus(x:Input) {
  const event=activeEvent(x)
  if(x.expired&&x.scene==='profile')return {name:'身份核验',question:'会话已经过期，请求还会到达数据库吗？',hint:'核验未通过时，后续查询与防御层都不执行。'}
  if(invalid(x))return {name:'输入校验对照',question:'长度不合规的请求会在哪一步停止？',hint:'对比开启与关闭输入校验。长度不合规本身不能证明发生了攻击。'}
  if(event==='format')return {name:'HTML 格式对照',question:'看到粗体，就说明脚本执行了吗？',hint:'比较安全输出和内容安全策略。普通格式标签不会执行脚本。'}
  if(event==='other'||(courseOf(x.scene)==='sql'&&sqlData(x.scene).some(row=>row.value===inputValue(x)&&row.owner!==x.actor)))
    return {name:'访问授权对照',question:'查询结构没变，能读到他人的记录吗？',hint:'比较参数绑定与访问授权，观察哪一层检查数据归属。'}
  if(event==='privacy'&&x.scene==='board')return {name:'存储型 XSS',question:'谁的编号会被读取？',hint:'更换查看者并打开同一条留言。脚本影响查看者的页面，读取的是查看者的编号。'}
  if(!event)return {name:courseOf(x.scene)==='sql'?'正常业务对照':'文本展示对照',question:scenario(x.scene).task.split('。')[0],hint:x.mode==='custom'?
    '手动输入只作为业务数据。可切换「预设案例」单独验证安全事件。':scenario(x.scene).task.split('。')[1]||'提交后核对输入和响应，再换预设案例对比。'}
  const focus:Record<Scene,{name:string;question:string;hint:string}>={
    orders:{name:'订单查询对照',question:'同一段商品名放在哪里？',hint:'把商品名放进数据值时，只比较完整编号。误作条件时，模拟程序还会检查每行的商品名。'},
    student:{name:'查询结构与写入权限',question:'只查成绩，为什么分数也会变？',hint:'模拟注入产生额外写入。对比参数绑定和只读账号的作用。'},
    profile:{name:'授权对照',question:'登录后能查看谁的资料？',hint:'身份有效与有权查看是两次独立的判断。'},
    search:{name:'本次响应中的内容',question:'地点变了，课程库被改了吗？',hint:'事件随本次响应返回，影响打开该结果页的人。'},
    board:{name:'存储型 XSS',question:'保存的留言何时影响他人？',hint:'留言先保存。切换查看者，打开已保存的留言。'},
    preview:{name:'DOM 型 XSS',question:'服务器没收到标题，编号也会泄露吗？',hint:'标题取自地址片段。比较正文编号和 Cookie。'},
  }
  return focus[x.scene]
}

export function suggestedLayer(x:Input) {
  const event=activeEvent(x)
  if(invalid(x))return 0
  if(event==='privacy')return 3
  if(event==='write')return 2
  if(courseOf(x.scene)==='sql'&&sqlData(x.scene).some(row=>row.value===inputValue(x)&&row.owner!==x.actor))return 3
  return 1
}

export function runExperiment(request:Input,id:number):Run {
  const x={...request,layers:[...request.layers]}
  if(x.mode==='event'&&!activeEvent(x))x.mode='custom'
  const baseline={...x,layers:freshLayers()}
  // Derive the normal control without silently adding a submission to history.
  const control=normalInput(x)
  return {id,request:x,result:evaluate(x),baseline:evaluate(baseline),control:evaluate(control)}
}

// Isolate one layer while keeping all other inputs identical to the submitted run.
export function layerComparison(run:Run,history:Run[],index:number) {
  const x=run.request
  const selected=defenseInfo(x)[index]
  const alternate=history.find(r=>r.id!==run.id && sameSample(x,r.request) &&
    x.layers.every((v,i)=>i===index?r.request.layers[i]!==v:r.request.layers[i]===v))
  if(!alternate)return {description:selected.detail,effect:'保持其他条件不变',compared:false}
  const without=x.layers[index]?alternate.result:run.result
  const withLayer=x.layers[index]?run.result:alternate.result
  const state=withLayer.checks[index]
  const changed=without.metric!==withLayer.metric||without.level!==withLayer.level
  const effect=without.metric!==withLayer.metric ? without.metric+' → '+withLayer.metric :
    without.level!==withLayer.level ? without.title+' → '+withLayer.title : '业务结果相同'
  const description=state.state==='未执行'||(x.scene==='board'&&x.saved&&index===0)?state.detail:
    !changed&&withLayer.level==='safe'?'其他防御已经阻止了本次事件。'+state.detail:state.detail
  return {description,effect,compared:true}
}
export const statusNames = {normal:'正常',safe:'已阻止',risk:'存在风险',limited:'部分防护',rejected:'输入被拒'}
export const layerSummary=(x:Input)=>x.layers.filter(Boolean).length+' / 4'
export const historyLimit=30
export function onlyPlacementChanged(left:Input,right:Input) {
  return orderTrial(left)&&orderTrial(right)&&left.orderRole!==right.orderRole&&
    sameRequest({...left,orderRole:right.orderRole},right)
}
export function changes(a:Run,b:Run) {
  const left=a.request, right=b.request
  if(!!left.omit!==!!right.omit&&sameRequest({...left,omit:right.omit},right))
    return '同一份样本，'+(right.omit?'移除':'恢复')+'附加内容。'+a.result.metric+' → '+b.result.metric
  if(onlyPlacementChanged(left,right))
    return '相同商品名「'+left.orderTerm+'」，仅改变文字的解释方式。'+a.result.metric+' → '+b.result.metric
  if(!sameSample(left,right))return '两次实验的样本或身份不同，请结合输入比较结果。'
  const diff=defenseInfo(left).flatMap((l,i)=>left.layers[i]===right.layers[i]?[]:[(right.layers[i]?'开启':'关闭')+l.title])
  if(!diff.length)return '使用了完全相同的样本和配置。'
  const goalDelta=a.assessment&&b.assessment?'防御目标 '+a.assessment.passed+'/'+a.assessment.total+' → '+b.assessment.passed+'/'+b.assessment.total+'。':''
  const result=a.result.metric===b.result.metric?(a.result.level===b.result.level?'业务结果相同，查看各层处理状态。':a.result.title+' → '+b.result.title):a.result.metric+' → '+b.result.metric
  return diff.join('、')+'。'+goalDelta+result
}
