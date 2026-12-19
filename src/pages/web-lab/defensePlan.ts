import type { Input, Scene, View } from './workbench.ts'

// The three experiments check successively more independent safeguards.
// These checks describe the lab's configuration, not the outcome of a single request.
export const difficulty:Record<Scene,number>={orders:1,student:2,profile:3,search:1,board:2,preview:3}
export const experimentLabel=(scene:Scene)=>'实验'+['一','二','三'][difficulty[scene]-1]+' · '+difficulty[scene]+' 层'

type Goal={index:number; name:string; whenOn:string; whenOff:string}
export function goalsFor(x:Input):Goal[] {
  if(x.mode!=='event')return []
  const sql=['orders','student','profile'].includes(x.scene)
  const common:Goal[]=[
    {index:0,name:'输入校验',whenOn:'新提交的超长内容会在入口被拒绝',whenOff:'超长内容仍可进入业务处理'},
    {index:1,name:'参数化查询',whenOn:'查询固定，输入只占一个值的位置',whenOff:'查询没有绑定参数，结构缺少保护'},
    {index:2,name:'最小权限',whenOn:'查询账号只有读取权限',whenOff:'查询账号仍有写权限'},
    {index:3,name:'访问授权',whenOn:'服务端按当前用户核对记录归属',whenOff:'服务端还没有核对记录归属'},
  ]
  if(!sql){
    common[1]=x.scene==='preview'
      ?{index:1,name:'文本节点',whenOn:'活动标题写入文本节点',whenOff:'活动标题仍可能被解析成页面结构'}
      :{index:1,name:'安全输出',whenOn:'页面按纯文本展示内容',whenOff:'页面仍可能把文字解析成结构'}
    common[2]={index:2,name:'内容安全策略',whenOn:'页面策略拒绝未授权的内联脚本',whenOff:'页面缺少独立的脚本执行限制'}
    common[3]={index:3,name:'HttpOnly',whenOn:'指定的模拟 Cookie 禁止脚本读取',whenOff:'指定的模拟 Cookie 仍允许脚本读取'}
  }
  const depth=difficulty[x.scene]
  let order=[1,2,3]
  if(x.event==='invalid')order=[0,1,2]
  if(x.event==='other'&&depth<3)order=depth===1?[3]:[1,3]
  if(x.scene==='board'&&x.event==='privacy')order=[1,3]
  return order.slice(0,depth).map(i=>common[i])
}

export function assess(x:Input,view:View) {
  const goals=goalsFor(x)
  if(!goals.length)return
  const checks=goals.map(g=>({...g,met:x.layers[g.index]}))
  const missing=checks.filter(g=>!g.met)
  const passed=checks.length-missing.length
  const skipped=x.omit?'当前使用普通对照。恢复预设内容后再验证防御。':x.expired?'登录已过期，切换为有效身份后再验证。':
    x.event==='scope'&&x.orderRole!=='condition'?'当前只做文字对照，把商品放入额外筛选条件后再验证。':
    x.event==='invalid'&&x.scene==='board'&&x.saved?'已有留言不会重新校验，请选择「重新编辑」，再验证入口。':
    view.level==='rejected'&&x.event!=='invalid'?'输入提前被拒绝，请缩短内容再验证。':''
  const complete=!skipped&&!missing.length&&view.level!=='risk'
  const label=skipped?'本轮未验证':complete?'防御达标':passed?'部分达标':'尚未达标'
  const message=skipped||(missing.length?missing[0].whenOff+'。试试开启「'+missing[0].name+'」后复测。':
    complete?'本实验的防护目标均已满足。关闭任一目标层可单独复测。':'仍有业务风险，请检查本轮结果。')
  return {checks,passed,total:checks.length,complete,label,message,skipped,
    status:label+' · '+passed+'/'+checks.length+' 层'}
}
export type Assessment=NonNullable<ReturnType<typeof assess>>
