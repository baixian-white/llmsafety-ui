import { activeEvent, courseOf, people, scenario, type Input, type Scene, type EventId } from './workbench.ts'

export const stages = [
  {id:'normal',title:'正常测试'},
  {id:'risk',title:'风险模拟'},
  {id:'defense',title:'防御验证'},
] as const
export type Stage = typeof stages[number]['id']

export const caseNames:Record<EventId,string>={
  scope:'订单范围扩大',write:'成绩被改写',other:'查看他人资料',invalid:'超长输入',
  change:'上课地点被替换',notice:'留言夹带假通知',privacy:'页面资料暴露',format:'加粗与纯文本',
}
export function caseName(scene:Scene,id:EventId) {
  if(id==='other')return scene==='orders'?'查看他人订单':scene==='student'?'查看他人成绩':'查看他人资料'
  if(id==='privacy')return scene==='board'?'查看者编号暴露':'预约编号暴露'
  return caseNames[id]
}

export function guide(x:Input) {
  const s=scenario(x.scene)
  const person=people[x.actor]
  const event=x.mode==='event'&&x.scene==='orders'&&x.event==='scope'?'scope':activeEvent(x)
  const profile=x.scene==='profile'
  const typed=x.mode==='custom'
  const normal:Record<Scene,[string,string]>={
    orders:['查找一笔订单','选中身份和订单号，核对商品与金额。'],
    student:['查自己的成绩','更换学生，查看对应的成绩单。'],
    profile:['查看个人资料','切换登录状态，看看哪一步会拒绝请求。'],
    search:['搜索一门课程','比较搜索页中的上课地点和课程库记录。'],
    board:['发布一条课程留言','切换查看者，看看同一条留言在他人页面上的样子。'],
    preview:['预览活动标题','浏览器从地址片段读取标题，直接更新当前页面。'],
  }
  const [title,hint]=normal[x.scene]
  if(typed)return {title:'自由输入',hint:courseOf(x.scene)==='sql'?'输入业务数据，查看匹配结果和访问范围。':'输入只作为文字展示。切换预设案例可查看模拟事件。'}
  if(!event)return {title,hint}
  switch(event) {
    case 'scope':return {title:'为什么会多出一笔订单？',hint:'你在查自己的订单。拖动商品名改变筛选范围，看看还会收到谁的账单。'}
    case 'write':return {title:'教务处收到一份成绩异动申请',hint:'调整模拟申请中的分数，查分后核对原始成绩与系统回执。'}
    case 'other':return {title:profile?'登录后能看谁的资料？':'能看到别人的'+(x.scene==='orders'?'订单':'成绩')+'吗？',hint:person+' 正在请求他人的记录。比较身份核验与访问授权的作用。'}
    case 'change':return {title:'教室真的换了吗？',hint:'同学转来一条课程搜索结果。选一门课，核对教务处登记的教室。'}
    case 'notice':return {title:'这条通知是谁发的？',hint:'同学收到作业提交失败的提示。保存留言，换位同学打开讨论区，核对教务记录。'}
    case 'privacy':return x.scene==='board'
      ?{title:'谁的小组编号会暴露？',hint:'同一条留言由不同同学打开。对照页面编号与模拟 Cookie。'}
      :{title:'换个标题会暴露预约信息吗？',hint:'你收到一张活动分享卡。打开预览，查看预约编号和模拟 Cookie 有没有被读取。'}
    case 'format':return {title:'加粗就意味着脚本执行吗？',hint:'对照普通排版和纯文本显示，观察输出处理的作用。'}
    case 'invalid':return {title:'超长内容会在哪一步被拦下？',hint:'本例只检查长度。超过上限不代表发生了攻击。'}
    default:return {title:s.title,hint:s.task}
  }
}
