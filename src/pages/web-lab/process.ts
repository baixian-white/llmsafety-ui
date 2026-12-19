import { activeEvent, courseOf, inputValue, normalInput, people, scenario, sqlData, submittedValue, webRecord, type Input, type Run } from './workbench.ts'

export type Step = {title:string; detail:string; kind?:'change'|'stop'|'good'}
export function prepareCase(x:Input) {
  const event=activeEvent(x)
  if(!event)return
  const person=people[x.actor],viewer=people[x.viewer]
  const original=normalInput(x)
  const value=inputValue(x)
  const catalog=courseOf(x.scene)==='sql'?sqlData(x.scene):[]
  const mine=catalog.find(r=>r.value===original.value)
  const site=courseOf(x.scene)==='xss'?webRecord(x):undefined
  const records={
    change:{
      title:'拆开同学转来的搜索结果',origin:'课程库',before:site?.origin??'',subject:'搜索词',input:value,
      part:'分享附注',extra:'把页面教室改为「'+site?.alternate+'」',
      detail:'服务器查到原教室后，会把搜索内容一并写回结果页。附注是预设的模拟事件，课程名本身不会改教室。',
      remove:'移除附注',apply:'带上附注',confirm:'在浏览器中打开',
    },
    notice:{
      title:'检查即将显示的留言',origin:'教务提交记录',before:'实验报告已提交',subject:person+'的留言',input:value,
      part:'留言附注',extra:'显示“提交失败，请重新提交”',
      detail:'附注随留言保存。保存时页面没有变化，直到'+viewer+'打开讨论区，浏览器才处理这份内容。',
      remove:'只显示正文',apply:'显示完整留言',confirm:'以'+viewer+'身份查看',
    },
    privacy:x.scene==='board'?{
      title:'切换到查看者的讨论区',origin:'小组编号',before:'仅本人可见',subject:person+'的留言',input:value,
      part:'留言附注',extra:'模拟读取查看者的页面资料',
      detail:'留言由'+person+'发布，页面属于'+viewer+'。切换查看者，核对这次涉及谁的编号。',
      remove:'只显示正文',apply:'显示完整留言',confirm:'以'+viewer+'身份查看',
    }:{
      title:'检查收到的活动卡片',origin:'预约信息',before:'仅本人可见',subject:'活动标题',input:value,
      part:'分享附注',extra:'模拟读取页面上的预约资料',
      detail:'预览页从地址片段取出标题和附注，直接更新当前页面。服务器没有重新生成活动页。',
      remove:'只保留标题',apply:'恢复分享附注',confirm:'打开活动预览',
    },
    scope:{
      title:'检查商城收到的查询',origin:'原订单',before:original.value+' · '+mine?.info,subject:'订单号',input:value,
      part:'附加商品名',extra:x.orderTerm?.trim()||'待输入',
      detail:x.layers[1]?'已启用参数化。本次会将整段输入绑定为一个值，商品名无法变成额外条件。':x.orderRole==='condition'?'商品名当前在条件区。商城会按编号或商品名筛选，匹配其中一项就能入选。':'商品名和编号会作为一个完整值比较。切换放置位置，观察筛选规则如何变化。',
      remove:'仅查原编号',apply:'恢复商品名',confirm:'核对匹配订单',
    },
    write:{
      title:'核对查分请求的内容',origin:'教务存档',before:mine?.info??'',subject:'学生查分',input:person+' · 网络安全导论',
      part:'额外的成绩异动单',extra:'申请写入 '+(x.score??60)+' 分',
      detail:'查分只需要读取成绩。预设事件模拟查询混入额外写入请求。调整申请值，或撤下异动单再核对。',
      remove:'撤下异动单',apply:'恢复异动单',confirm:'提交并核对成绩',
    },
    other:{
      title:'核对登录人与记录归属',origin:'允许范围',before:'本人的记录',subject:'登录身份',input:person,
      part:'申请查看',extra:catalog.find(r=>r.value===value)?.id+' · '+value,
      detail:x.expired?'登录已过期，身份核验会先于数据查询。':'这是一条普通查询。登录证明你是谁，服务端还需核对你能看谁的记录。',
      remove:'改查本人',apply:'恢复原申请',confirm:'核对访问结果',
    },
    invalid:{
      title:'检查输入长度',origin:'业务上限',before:courseOf(x.scene)==='sql'?'16 个字符':'24 个字符',subject:'正常样本',input:original.value,
      part:'超长样本',extra:Array.from(value).length+' 个字符',
      detail:'长度只影响入口校验。可换回正常样本，比较请求会不会继续处理。',
      remove:'换回正常长度',apply:'恢复超长输入',confirm:'提交到入口',
    },
    format:{
      title:'检查显示格式',origin:'普通显示',before:'纯文本',subject:'正文',input:value.replace(/^<strong>|<\/strong>$/g,''),
      part:'样式',extra:'加粗',
      detail:'加粗只改变字形。对照原文和排版效果，观察浏览器如何处理标记。',
      remove:'使用纯文本',apply:'恢复加粗',confirm:'预览文字',
    },
  }
  return records[event]
}

export function explainRun(run:Run,baseline=false) {
  const x=run.request
  const v=baseline?run.baseline:run.result
  const layers=baseline?[false,false,false,false]:x.layers
  const [,bound,policy,auth]=layers
  const actor=people[x.actor],viewer=people[x.viewer]
  const event=activeEvent(x)
  const card=prepareCase(x)
  const input=x.omit?normalInput(x):x
  const sql=courseOf(x.scene)==='sql'
  const value=inputValue(input)||'空文本'
  const steps:Step[]=[]
  function add(title:string,detail:string,kind?:Step['kind']){steps.push({title,detail,kind})}
  const row=v.rows[0]
  const output=v.rows.find(r=>r.actual!=='未返回')
  let field='查询结果',before='本人记录',after=v.metric
  if(v.level==='rejected'){
    field=x.expired?'登录状态':'入口校验'
    before=x.expired?'有效':'长度合规'
    after=x.expired?'过期':'已拒绝'
    add('收到请求',x.expired?actor+'的登录状态已过期。':'输入共 '+Array.from(submittedValue(input)).length+' 个字符。')
    add('处理在入口停止',v.explanation,'stop')
    add('后续步骤未执行',sql?'没有查询或更新任何记录。':'内容没有进入页面展示环节。')
  }else if(card&&x.omit){
    field=event==='change'?'上课地点':event==='other'?'可见记录':event==='invalid'?'请求长度':event==='format'?'正文样式':event==='notice'?'作业通知':card.origin
    before=event==='other'?output?.actual??v.metric:event==='invalid'?Array.from(value).length+' 个字符':event==='notice'?'无失败通知':card.before
    after=before
    add('保留正常内容',card.subject+'为「'+card.input+'」。')
    add('你选择了「'+card.remove+'」','本次只处理正常样本，原预设仍可恢复。','good')
    add('核对结果',event==='change'?'课程库和页面都显示'+row.actual+'。没有附注参与页面更新。':event==='notice'?'讨论区只显示留言正文，教务处的提交记录没有变化。':v.summary)
  }else if(event==='scope'&&v.order&&v.decisions){
    const q=v.order
    const ids=v.decisions.flatMap((d,i)=>d.candidate?[v.rows[i].key.split(' · ')[0]]:[])
    const returned=v.decisions.flatMap((d,i)=>d.returned?[v.rows[i].key.split(' · ')[0]]:[])
    field='返回的订单';before=q.value;after=returned.join('、')||'无匹配'
    add(q.condition==='expanded'?'筛选条件从一项变为两项':q.bound?'参数化固定了查询结构':'仅订单号的值改变',
      q.condition==='expanded'?'原始 SQL 只按编号查找。模拟注入后，新增的商品名条件也能让订单入选。':
      '两次都只比较订单号。原值为「'+q.value+'」，本次为「'+q.submitted+'」。')
    add(q.bound?'整段输入作为一个参数':q.condition==='expanded'?'按编号或商品名匹配':'未发生注入',
      q.condition==='expanded'?'编号为 '+q.value+' 或商品为「'+q.term+'」的订单都会匹配。':'订单号「'+q.value+'」存在，但「'+q.submitted+'」不是已有订单号，所以匹配 0 笔。',
      q.bound?'good':q.condition==='expanded'?'change':undefined)
    const additional=v.decisions.findIndex(d=>d.additional&&!d.equal)
    const matched=additional!==-1?v.rows[additional].key.split(' · ')[0]+' 因商品同名也被选中。':'匹配 '+(ids.join('、')||'0 笔')+'。'
    add('核对归属并返回',!ids.length?'没有订单匹配完整编号，实际返回 0 笔。原订单 '+q.value+' 仍然存在。':
      matched+(auth?'授权排除了 '+(ids.length-returned.length)+' 笔他人订单。':'未做归属检查，匹配的订单都会返回。'))
  }else if(event==='write'){
    const target=v.rows[x.actor]
    field='期末成绩';before=target.original;after=target.actual
    add('收到查分请求',actor+'只需查分，模拟请求中还带有申请写入 '+(x.score??60)+' 分的异动单。')
    add(bound?'固定了查询结构':'产生了额外写入请求',bound?'参数化将输入限制为值，查分仍然可用。':'模型把额外内容当作操作，原本只读的查询出现写入请求。',bound?'good':'change')
    add(bound?'只读出原成绩':auth?'服务端拒绝改分':policy?'数据库拒绝写入':'数据库接受了写入',bound?'没有产生写入，教务存档保持不变。':auth?'当前身份是学生，无权修改成绩。':policy?'查询账号只有读取权限，异动单没有生效。':target.note,targetsTone(v.level))
  }else if(event==='invalid'){
    const n=Array.from(submittedValue(x)).length
    field='输入长度';before=sql?'最多 16 个字符':'最多 24 个字符';after=n+' 个字符'
    add('收到超长内容','这次提交包含 '+n+' 个字符。')
    add(x.saved?'查看历史留言':'未做入口校验',x.saved?'已保存的留言不会在读取时重新校验长度。':'超出入口长度要求，系统仍继续处理。','change')
    add('核对结果',sql?'没有与输入完全匹配的记录。这是长度问题，查询结构未改变。':'长度异常本身不会导致脚本执行。')
  }else if(sql){
    const target=sqlData(x.scene).find(r=>r.value===value)
    const other=target&&target.owner!==x.actor
    field='可见记录';before=other?'他人记录不可见':'本人记录';after=output?.actual??'未返回'
    add('提交查询',actor+'请求查看「'+value+'」。')
    add('核对记录归属',target?'命中 '+target.id+'，归属人为'+target.name+'。'+(other?'与登录身份不同。':'与登录身份一致。'):'没有与该值匹配的记录。',other?'change':undefined)
    add(other?auth?'授权拦截':'缺少归属检查':'返回结果',other?'查询结构没有变化。'+(auth?'服务端排除了他人的记录。':'服务端把匹配到的他人资料也交给了当前用户。'):v.summary,targetsTone(v.level))
  }else if(event==='format'||!event){
    field=event==='format'?'正文样式':'页面内容';before='普通文本';after=v.metric
    add('接收'+scenario(x.scene).field,value)
    add(event==='format'?'检查排版':'处理文字',v.explanation)
    add('浏览器展示',event==='format'?'本例没有脚本执行。':v.summary)
  }else{
    const board=x.scene==='board',search=x.scene==='search'
    const read=event==='privacy'
    field=search?'上课地点':read?'可被读取的内容':'作业通知'
    before=search?row.original:read?'无':'无失败通知'
    after=search?row.actual:read?(v.rows[2].level==='risk'?(v.rows[3].level==='risk'?'编号及模拟 Cookie':'仅编号'):'无'):
      v.rows[1].level==='risk'?'提交失败':'无失败通知'
    add(search?'课程库返回原教室':board?'留言先保存，再被打开':'浏览器读取分享卡',
      search?'搜索「'+value+'」得到'+row.original+'。服务器把搜索内容和分享附注一起写回本次页面。':
      board?actor+'保存了「'+value+'」和附注。'+viewer+'打开讨论区时，页面取出这条留言。':
      '前端从地址片段读取「'+value+'」和附注，在本地更新标题。')
    add(bound?board||search?'安全输出保留文字':'标题只写入文本节点':policy?'页面策略阻止执行':'浏览器把附注当成了指令',
      bound?'浏览器只显示文字，附注不能改变页面。':
      policy?'页面仍把内容解析为结构，但内容安全策略阻止了本例的模拟脚本。':
      search?'页面没有把搜索内容限制为纯文本。模拟脚本运行，把教室从'+row.original+'改成'+row.actual+'。':
      read?(board?'留言':'标题')+'没有按纯文本显示。模拟脚本在查看者页面中运行，尝试读取页面资料。':
      '留言中的模拟脚本在'+viewer+'的页面中运行，插入一条提交失败通知。',
      bound?'good':policy?'stop':'change')
    add(search?'核对课程库':read?'核对读取范围':'核对教务记录',
      search?'课程库始终记录为'+row.original+'。'+(row.actual===row.original?'页面与原记录一致。':'变化只发生在这次打开的结果页。'):
      read?v.rows[2].level==='risk'?v.rows[2].actual+'。'+(auth?'HttpOnly 保护了模拟 Cookie，无法隐藏页面编号。':'模拟 Cookie 也可被读取。'):'本次没有发生模拟读取。':
      '教务处记录仍为已提交。'+(v.rows[1].level==='risk'?'失败提示只出现在讨论区页面。':'讨论区没有出现假通知。'))
  }
  // Every position shows the value at that point, independently of the final receipt.
  let middle=after
  if(!x.omit&&v.level!=='rejected'){
    if(event==='scope'&&v.decisions){
      middle=v.decisions.flatMap((d,i)=>d.candidate?[v.rows[i].key.split(' · ')[0]]:[]).join('、')||'无匹配'
    }else if(event==='write')middle=bound?before:'待核验 · '+(x.score??60)+' 分'
    else if(event==='other')middle='待核对 · '+value
    else if(event==='privacy')middle=bound||policy?'无':'正在检查读取范围'
  }
  const labels=v.level==='rejected'?['提交','校验','停止']:
    event==='scope'?['SQL 对照','匹配订单','实际返回']:
    x.omit?['原始内容','普通对照','核对']:
    !event?['提交内容','业务处理','核对结果']:
    event==='write'?['原成绩','写入请求','成绩单']:
    event==='other'?['登录身份','记录归属','访问结果']:
    event==='invalid'?['输入规则','长度检查','处理结果']:
    event==='format'?['原始正文','解析格式','显示结果']:
    x.scene==='search'?['课程库','浏览器','核对教室']:
    x.scene==='board'?['保存留言','打开讨论区','核对记录']:
    x.scene==='preview'?['活动分享卡','更新标题','读取记录']:['原始内容','处理输入','核对结果']
  const first=v.level==='rejected'?(x.expired?'登录已过期':Array.from(submittedValue(input)).length+' 个字符'):
    event==='other'&&!x.omit?actor:before
  return {field,before,after,steps,labels,values:[first,middle,after]}
}
function targetsTone(level:Run['result']['level']):Step['kind']{
  return level==='risk'?'change':level==='safe'?'good':undefined
}

// Render both sides in the same placeholder notation. A new value alone never
// counts as a new condition, even if the two result sets differ.
export function orderSqlComparison(run:Run) {
  const original=run.control.order
  const current=run.result.order
  if(activeEvent(run.request)!=='scope'||!original||!current)return
  const expanded=current.condition==='expanded'
  const valueChanged=!expanded&&current.submitted!==original.submitted
  const blocked=current.bound&&current.role==='condition'
  const status=expanded?'注入后 SQL':blocked?'防御后 SQL':'本次 SQL'
  const label=expanded?'模拟 · 新增条件':blocked?'已阻止注入':valueChanged?'未注入 · 仅值改变':'未注入 · 无变化'
  function records(view:Run['result'],key:'candidate'|'returned'){
    const ids=view.decisions?.flatMap((d,i)=>d[key]?[view.rows[i].key.split(' · ')[0]]:[])??[]
    return ids.length?ids.length+' 笔 · '+ids.join('、'):'0 笔'
  }
  return {
    expanded,valueChanged,blocked,status,label,
    original:{
      sql:original.template,id:original.submitted,
      matched:records(run.control,'candidate'),returned:records(run.control,'returned'),
    },
    current:{
      sql:expanded?current.prefix:current.template,added:current.addedClause,
      id:expanded?current.value:current.submitted,product:expanded?current.term:'',
      matched:records(run.result,'candidate'),returned:records(run.result,'returned'),
    },
  }
}
