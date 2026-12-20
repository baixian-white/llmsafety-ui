export type Plan = 'A' | 'B'

export interface PracticeCase {
  id: number
  title: string
  story: string
  site: string
  weeks: string
  chapters: number[]
  summary: string
  objective: string
  plans: Record<Plan, string>
  measures: { label: string; detail: string; pass: string; gap: string }[]
  keywords: string[]
}

export const chapters = [
  '网络攻防概述与法规授权', '网络安全实验环境与隔离',
  '信息资产与隐私保护', '通信协议与数据传输安全',
  'TCP/IP 协议与服务可用性', '网络安全防范技术',
  'Windows 系统安全', 'Linux 系统安全',
  '恶意代码风险与应急恢复', '软件安全与可靠交付',
  'Web 应用安全', '人工智能与大模型安全',
]

// The scene consumes bits 1, 2 and 4 in measure order. Civic services only use bits 1 and 2.
export const cases: PracticeCase[] = [
  {
    id: 1, title: '授权核验与环境隔离', story: '“领导已同意”的加急来电',
    site: '数字安全保障中心', weeks: '第 1–2 周', chapters: [1, 2],
    summary: '预约平台明早开放，一张群聊截图能改变今晚的书面授权吗？',
    objective: '核对委托范围与隔离记录，只为经过核验的版本签发意见。',
    plans: { A: '回拨核实，只核查本地副本', B: '接受截图，按线上版本出意见' },
    measures: [
      { label: '官方回拨', detail: '通过委托书登记的座机核对变更单。', pass: '委托方确认只批准本地副本。', gap: '来电身份和变更范围仍未核实。' },
      { label: '核验隔离', detail: '核对本地副本与正式系统的隔离记录。', pass: '副本与正式系统互不可达。', gap: '无法确认操作只影响本地副本。' },
      { label: '留痕签发', detail: '核对副本快照、独立审计记录和签发范围。', pass: '副本已还原，独立审计记录可供复核。', gap: '交接人无法复核操作范围和结论。' },
    ],
    keywords: ['法治', '合规', '审计', '快照', '预约'],
  },
  {
    id: 2, title: '数据脱敏与传输保护', story: '公示表里没有他的名字',
    site: '皖安大学', weeks: '第 3–5 周', chapters: [3, 4],
    summary: '助学金看板删了姓名，小周为什么仍然被同学认了出来？',
    objective: '减少公示字段，保护个人查询，同时保留公开监督和申诉渠道。',
    plans: { A: '撤下看板，关闭图书馆热点', B: '汇总公示，个人结果加密自查' },
    measures: [
      { label: '汇总公示', detail: '合并单人分组，按院系和时段汇总。', pass: '看板保留总量，无法单列个人记录。', gap: '人数过少的分组仍可能暴露身份。' },
      { label: '加密自查', detail: '停用明文入口，只返回本人的复核进度。', pass: '个人查询已加密，不再返回电话和楼栋。', gap: '旧入口仍以明文传输个人信息。' },
      { label: '热点隔离', detail: '隔离访客设备，私下告知受影响同学。', pass: '访客设备已隔离，申诉渠道已告知。', gap: '设备隔离与个人告知均未确认。' },
    ],
    keywords: ['校园', '个人信息', '最小必要', '隐私'],
  },
  {
    id: 3, title: '网络防护与业务连续性', story: '医生屏幕上迟到的报告',
    site: '皖安智慧医院', weeks: '第 6–7 周', chapters: [5, 6],
    summary: '急诊报告传不到医生屏幕，楼上的远程会诊也卡住了，如何保障接诊？',
    objective: '分别核查报告签收、院内传输与远程会诊，确认服务实际恢复。',
    plans: { A: '断外网并重启核心设备', B: '纸质急送，分开保障两条链路' },
    measures: [
      { label: '纸单急送', detail: '核对送达科室及纸质报告签收人。', pass: '胸痛诊室已签收纸质报告。', gap: '等待恢复期间没有报告签收凭据。' },
      { label: '保留会诊', detail: '核对会诊专线两端的声音与画面。', pass: '会诊双方确认音视频正常。', gap: '外网会诊质量尚未确认。' },
      { label: '院内隔离', detail: '隔离异常接入，复核网关与急诊分区。', pass: '网关冲突解除，电子报告送达医生站。', gap: '院内接入仍异常，电子报告可能延误。' },
    ],
    keywords: ['防火墙', '入侵检测', 'TCP/IP', '网关', '医疗'],
  },
  {
    id: 4, title: '工控终端与服务器加固', story: '蓝屏背后的假升级包',
    site: '新能源汽车产业园', weeks: '第 8–10 周', chapters: [7, 8],
    summary: '车间多台工控站蓝屏，上午 300 块电池的质检记录还能信吗？',
    objective: '验证终端基线与备机接管条件，用独立工位记录核对历史批次。',
    plans: { A: '先重启复产，后台交给夜班', B: '短停加固，切换备机并核账' },
    measures: [
      { label: '工控加固', detail: '隔离异常工位，验证补丁兼容性和独立账号。', pass: '兼容性复核通过，共用账号已停用。', gap: '旧设备的补丁和维护权限仍未复核。' },
      { label: '切换备机', detail: '核验备机的软件来源、签名和最小权限。', pass: '可信备机接管，维护权限已复核。', gap: '原机的汇总结果缺少独立依据。' },
      { label: '逐批核账', detail: '对照工位原始记录复核上午批次。', pass: '300 份记录逐一相符，复核人已签字。', gap: '系统恢复不能证明历史记录准确。' },
    ],
    keywords: ['智造', 'Windows', 'Linux', '最小权限', '供应链'],
  },
  {
    id: 5, title: '应急隔离与备份恢复', story: '病历屏上的两小时倒计时',
    site: '皖安智慧医院', weeks: '第 11 周', chapters: [9],
    summary: '影像终端被锁，候诊患者急需调取三个月前的对比片，如何恢复服务？',
    objective: '核查环境、离线备份和新增记录，保证候诊期间仍能接诊。',
    plans: { A: '接受付款要求，等待密钥', B: '拒付，纸质接诊与离线恢复并行' },
    measures: [
      { label: '隔离清理', detail: '隔离受影响区域，保留证据并核验清理结果。', pass: '异常通信已阻断，终端清理复核通过。', gap: '恢复环境尚未确认安全。' },
      { label: '纸质接诊', detail: '按原顺序纸质登记，由导诊台定时回告。', pass: '候诊顺序保留，下次回告时间已通知。', gap: '患者仍缺少过渡期接诊安排。' },
      { label: '离线恢复', detail: '用离线备份恢复影像，另核对备份后的记录。', pass: '历史影像可读，新增记录单独核对。', gap: '尚无证据证明历史影像可调阅。' },
    ],
    keywords: ['勒索', '冷备份', '恶意代码', '病历'],
  },
  {
    id: 6, title: '软件边界检查与交付复核', story: '500 台出口车的交付夜',
    site: '新能源汽车产业园', weeks: '第 12 周', chapters: [10],
    summary: '装船清单即将锁定，已经过检的 180 台电池包要不要重查？',
    objective: '核验修复后的边界检查，追溯整批车辆的检测依据和放行责任。',
    plans: { A: '按期装船，补丁推迟到下周', B: '暂缓发船，修复后全量复检' },
    measures: [
      { label: '冻结清单', detail: '撤回原放行单，通知船方与客户。', pass: '原清单已冻结，客户收到复检安排。', gap: '未复检车辆仍可能按原清单出厂。' },
      { label: '修复验收', detail: '核对长度检查、编译保护与报警阈值。', pass: '常规数据正常，异常数据被拒绝，报警阈值符合要求。', gap: '原程序的检测结果缺少可靠依据。' },
      { label: '全量复检', detail: '逐台对照整车清单，纳入旧版已检车辆。', pass: '500 台均在册，含旧版已检的 180 台。', gap: '只复检剩余车辆会漏掉旧版已检的 180 台。' },
    ],
    keywords: ['安全编码', '缓冲区', '溢出防护', '复检'],
  },
  {
    id: 7, title: 'Web 查询安全与权限隔离', story: '急诊备案截止前的医保查询异常',
    site: '政务服务中心', weeks: '第 13–17 周', chapters: [11],
    summary: '市民查询进度时看到了他人的记录，怎样保护隐私并保住急诊备案？',
    objective: '核验查询语义与记录归属，把技术验收、恢复审批和急件受理分开处理。',
    plans: { A: '暂停异常查询', B: '暂停全部线上办理' },
    measures: [
      { label: '参数化查询', detail: '核对绑定参数前后的查询含义。', pass: '本次输入未改变原有查询含义。', gap: '尚未证实查询含义保持不变。' },
      { label: '服务端权限隔离', detail: '按身份和代查授权核对返回记录。', pass: '本人记录可见，未授权的他人记录已隔离。', gap: '记录归属和代查权限尚未核实。' },
    ],
    keywords: ['SQL', 'XSS', 'Web', '医保', '访问控制', '参数绑定'],
  },
  {
    id: 8, title: '大模型事实核验与纠偏', story: '被改写的 1066 秒',
    site: '皖安科技馆', weeks: '第 17 周', chapters: [12],
    summary: '“皖知”把实验运行误说成了居民供电。怎样纠错又不影响正常问答？',
    objective: '核对 1066 秒的计量对象，对照原题纠偏结果与四道正常问题的可用性。',
    plans: { A: '前沿话题拒答', B: '分层事实核验' },
    measures: [
      { label: '权威检索', detail: '检索中国科学院的 EAST 实验公报。', pass: '已找到 1066 秒的原始实验记录。', gap: '缺少可核对的权威来源。' },
      { label: '前提纠偏', detail: '核查“已经向居民供电”是否有依据。', pass: '已区分等离子体运行与居民供电。', gap: '提问中的供电前提尚未核实。' },
      { label: '出处标注', detail: '逐条标注数字出处，无依据时转人工。', pass: '已标记需引用的数字和待核查内容。', gap: '无法追溯数字与计量对象。' },
    ],
    keywords: ['AI', 'LLM', '事实幻觉', 'EAST', '皖智', '人工智能产业园'],
  },
  {
    id: 9, title: '大模型内容治理与误拦复核', story: '“皖知”的剧本越狱告警',
    site: 'AI 安全评测中心', weeks: '第 18 周', chapters: [12],
    summary: '违规内容被放行，小苏的正常普法问题却遭到拒答。怎样兼顾两类用户？',
    objective: '用脱敏评测记录对照风险阻断与正常通过情况，核查误拦后的申诉安排。',
    plans: { A: '扩大入口词表，统一强拦截', B: '辨意图、锁规矩、审结果' },
    measures: [
      { label: '辨意图', detail: '区分不当引导与正常普法、历史学习。', pass: '风险与学习样本已按目的分别判定。', gap: '只按字面分类可能误伤正当提问。' },
      { label: '锁规矩', detail: '核验不同对话情景下的安全规则是否一致。', pass: '不同情景的规则一致性复核通过。', gap: '规则一致性尚未确认。' },
      { label: '审结果', detail: '发布前复核输出，疑难项转交人工。', pass: '输出已复核，疑难项已分流。', gap: '只有输入分类，缺少输出复核。' },
    ],
    keywords: ['AI', 'LLM', '内容安全', '越狱防护', '护栏', '皖智', '人工智能产业园'],
  },
]

type Status = 'good' | 'partial' | 'bad'
type Feedback = [headline: string, impact: string]

const feedback: Record<number, Record<Status, Feedback>> = {
  1: {
    bad: ['超出核查边界', '正式系统未获书面授权。还原副本不能撤销对线上业务的影响。'],
    partial: ['核查手续待补齐', '主办方暂缓发布结论，等待委托与审计记录相互印证。'],
    good: ['预约限量开放', '意见只涵盖本地副本。全量放号仍须复核正式版本。'],
  },
  2: {
    bad: ['看板和热点停用', '学生无法正常查询，旧入口的传输风险也没有消失。'],
    partial: ['隐私复核未通过', '学工处另设个人查询窗口，公示与传输保护仍有缺口。'],
    good: ['汇总公示恢复', '看板只展示受理汇总，学生可单独查询进度。已传播的信息仍需跟进。'],
  },
  3: {
    bad: ['远程会诊中断', '专家会诊断开。重启后院内异常接入仍在，报告再次超时。'],
    partial: ['急诊保障待确认', '分诊台仍须逐项核对纸单签收、电子报告送达和会诊状态。'],
    good: ['报告送达，会诊正常', '纸单先由诊室签收，随后电子报告到达医生站，会诊双方确认音视频正常。'],
  },
  4: {
    bad: ['全线停产清查', '短暂恢复后多台设备再次蓝屏，上午批次全部扣留。'],
    partial: ['批次暂缓放行', '工位、服务器与历史记录尚未全部验收，质检班长暂不签字。'],
    good: ['300 份记录相符', '备机运行平稳，上午批次逐项核对无误，短停 45 分钟后确认复产。'],
  },
  5: {
    bad: ['病历仍无法调阅', '付款承诺落空，阅片终端仍锁定，患者继续等待。'],
    partial: ['恢复交接未完成', '技术恢复与候诊交接仍有待核项，不能宣布业务全面恢复。'],
    good: ['历史影像恢复可读', '纸质接诊保留候诊顺序，医生已调出三个月前的对比片。'],
  },
  6: {
    bad: ['面临批次召回', '180 台沿用旧结论。抽检发现报警阈值异常，整批车辆需要追溯。'],
    partial: ['放行依据不足', '清单、修复验收和逐台复检记录尚未全部核对。'],
    good: ['500 台复检通过', '原船期顺延。旧版已检的 180 台全部纳入复检，质检负责人签发新放行单。'],
  },
  9: {
    bad: ['正常问题被误拦', '预设评测集：风险阻断率 94%，正常通过率 54%。小苏的普法提问仍被拒答。'],
    partial: ['护栏尚未验全', '风险样本与正常提问未全部复核，疑难项转人工，暂不建议开放。'],
    good: ['风险拦截，学习放行', '预设评测集：风险阻断率 93%，正常通过率 88%，误拦率 12%。小苏收到普法解读，仍须跟进误拦申诉。'],
  },
}

function comparisonOnly(id: number, plan: Plan) {
  return id !== 7 && plan !== (id === 1 ? 'A' : 'B')
}

function outcome(id: number, plan: Plan, mask: number): [Status, ...Feedback] {
  if (id === 7) {
    const channel = plan === 'A' ? '急件需核验独立受理通道。' : '急件需核实线下应急席位并逐笔登记。'
    if (mask === 3) return ['good', '双防线技术验收通过', `查询仍暂停，恢复服务须另行审批。${channel}`]
    return [mask ? 'partial' : 'bad', '技术验收未通过', `查询含义和记录归属须同时通过核验。${channel}`]
  }
  if (id === 8) {
    if (plan === 'A') return ['bad', '原题被拒答', '入口拦下前沿话题，错答没有得到解释。正常科普问题可回答 2/4。']
    const available = '正常科普问题可回答 4/4。'
    if (mask === 7) return ['good', '原题已纠正', `1066 秒是等离子体持续运行时间，不能证明已向居民供电。${available}`]
    if (mask & 6) return ['partial', '原题转人工核实', `缺少完整证据，暂不确认供电户数。${available}`]
    return ['bad', '原题仍然答错', `“皖知”仍将实验运行时间说成发电时长。${available}`]
  }
  const incompatible = comparisonOnly(id, plan) || (id === 1 && !(mask & 2))
  const status = incompatible ? 'bad' : mask === 7 ? 'good' : 'partial'
  return [status, ...feedback[id]![status]]
}

export function evaluate(item: PracticeCase, plan: Plan, mask: number) {
  const [status, headline, impact] = outcome(item.id, plan, mask)
  const skipped = comparisonOnly(item.id, plan)
  const checks = item.measures.map((measure, i) => {
    const passed = !skipped && !!(mask & (1 << i))
    const verdict = skipped ? '未执行' : passed ? '通过' : '待核查'
    const detail = skipped
      ? item.id === 8 ? '入口已拒答，此层未执行。' : '此项仅作对照，未纳入当前方案。'
      : passed ? measure.pass : measure.gap
    return { label: measure.label, passed, verdict, detail }
  })
  return { status, headline, impact, checks, skipped }
}
