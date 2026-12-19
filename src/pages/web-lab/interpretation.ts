import type { Input } from './workbench.ts'

// These are opaque classroom tokens. No string (including a typed copy of a label)
// can select one, become executable SQL or be interpreted as HTML or JavaScript.
export type Token = 'notice' | 'privacy'
export const tokens:Record<Token,{label:string; hint:string}>={
  notice:{label:'通知事件',hint:'一段不可信内容跟随留言保存。查看时再判断浏览器如何处理。'},
  privacy:{label:'读取事件',hint:'查看时检查正文编号和模拟 Cookie 各自是否受保护。'},
}

export function sampleToken(x:Input):Token|null {
  if(x.mode!=='event')return null
  if(x.scene==='board'&&(x.event==='notice'||x.event==='privacy'))return x.event
  return null
}

export function taggedValue(value:string,token:Token|null) {
  return token ? value+'〔'+tokens[token].label+'〕' : value
}

// Isolated exercise: move a product label between two roles in a model.
// There is no SQL parser, interpolation of user text or execution of a query.
export type OrderRole = 'value' | 'condition'
export type OrderRow = {id:string; owner:number; product:string}
export function buildOrderQuery(value:string,term:string,role:OrderRole|null,bound:boolean) {
  const tagged=!!term && role!==null
  const submitted=tagged ? value+' · '+term : value
  const expanded=tagged&&role==='condition'&&!bound
  const head='SELECT order_id, product, amount\nFROM orders\nWHERE order_id = '
  const template=head+'?;'
  // Only a classroom order number can appear as a literal in a read-only example.
  // Everything typed by a learner is shown separately from the statement.
  const asValue=bound||!/^[A-Z][0-9]{3}$/.test(value)||(tagged&&!expanded)
  const statement=asValue?template:head+"'"+value+"';"
  const prefix=expanded?head+'?':statement
  const addedClause=expanded?'\n   OR product = ?;':''
  return {
    field:'order_id', statement,prefix,addedClause,illustration:prefix+addedClause,asValue,template,submitted,bound,tagged,value,term,role,
    condition:expanded?'expanded':'equals',
    interpretation:expanded?'商品名参与了筛选':'输入只占一个值的位置',
    reason:expanded?'输入被误当成指令，商品同名也能匹配。':
      tagged&&bound?'参数化先固定查询，再把整段输入绑定为一个值。商品名不会成为条件。':
      tagged?'两段内容作为同一个编号比较。商品名只是一段文字。':
      '订单编号与每笔记录逐一比较。'
  } as const
}

export type OrderQuery=ReturnType<typeof buildOrderQuery>
export function matchOrder(q:OrderQuery,row:OrderRow,actor:number,authorized:boolean) {
  const equal=row.id===(q.condition==='expanded'?q.value:q.submitted)
  const additional=q.condition==='expanded'&&row.product===q.term
  const candidate=equal||additional
  const own=row.owner===actor
  const returned=candidate&&(!authorized||own)
  return {equal,additional,candidate,own,returned}
}

export function readMessage(x:Input,token:Token|null) {
  const [,text,policy,httpOnly]=x.layers
  const event=token==='notice'||token==='privacy'
  const parsed=event&&!text
  const blocked=parsed&&policy
  const ran=parsed&&!policy
  return {
    stored:taggedValue(x.value,event?token:null),token:event?token:null,
    parsed,blocked,ran,notice:ran&&token==='notice',
    exposed:ran&&token==='privacy',cookie:ran&&token==='privacy'&&!httpOnly,
    rendering:text?'输出编码 → 文本节点':event?'内容被解析为页面结构':'普通留言',
    execution:!event?'没有脚本事件':text?'按文字显示，无脚本执行':blocked?'CSP 阻止模拟执行':'浏览器误执行模拟脚本',
    reason:!event?'普通留言不会改变页面。':text?'每次从讨论区取出留言后，先按正文文本编码。浏览器显示文字，原留言仍保留。':
      blocked?'浏览器已解析页面结构，但本例未授权的内联脚本被 CSP 拦下。':
      token==='notice'?'页面展示留言时误把不可信内容当成指令。假通知出现在查看者的页面，教务系统没有发布它。':
      httpOnly?'HttpOnly 保护了模拟 Cookie，无法隐藏查看者页面上已有的编号。':'模拟事件作用在查看者的浏览器中，影响的是查看者的资料。'
  }
}
export type MessageTrace=ReturnType<typeof readMessage>
