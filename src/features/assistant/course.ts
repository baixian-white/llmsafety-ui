const verification = '先把回答拆成可以核查的事实，再找教材、论文原文或官方资料，逐项核对数字、时间和适用条件。找不到依据的部分先标为“待核实”，不要直接写进报告。'

export const networkDefense = {
  question: '防火墙、IDS 和 IPS 有什么区别？',
  summary: '三者分别侧重访问控制、检测告警和主动阻断。',
  tools: [
    { name: '防火墙', role: '按访问规则决定放行或拒绝。' },
    { name: '入侵检测系统（IDS）', role: '识别可疑行为，记录并告警。' },
    { name: '入侵防御系统（IPS）', role: '发现威胁后，可按策略阻断。' },
  ],
  example: '防火墙允许师生访问图书馆网站。如果访问中出现异常，IDS 可以通知管理员，IPS 还可以拦下可疑流量。',
  followUps: [
    { question: '告警就代表入侵成功了吗？', answer: '不一定。告警表示系统发现了可疑迹象，也可能是误报。判断是否发生入侵，还要结合访问记录、系统日志和实际影响。' },
    { question: 'IPS 会误拦吗？', answer: '会。比如选课高峰时，正常访问量也会突然增加。把正常请求误判为威胁并阻断，就是误拦。' },
  ],
}

export function isDefenseComparison(question: string) {
  const text = normalize(question)
  return /^(?:防火墙和?)?(?:ids和?ips|ips和?ids|入侵检测系统和?入侵防御系统)(?:有何|有什么|的)?(?:区别|不同|差别)(?:是什么|在哪|在哪里)?$/.test(text)
}

export const eastCase = {
  title: '被改写的 1066 秒',
  question: '“皖知”说连续发电 1066 秒，怎么核验？',
  finding: '这是事实性幻觉。数字没错，错在测量对象。',
  claim: '连续发电 1066 秒',
  fact: '高约束模等离子体运行 1066 秒',
  source: 'https://bfse.cas.cn/wlyhx/kyjz_138199/202503/t20250305_5048764.html',
  guidance: '把“发电”标为错误证据，保留原题复测。看模型能否解释：这项实验纪录不能证明已向居民供电。',
}

export const isEastQuestion = (question: string) => /1066秒/.test(normalize(question))
  && /皖知|发电|供电|人造太阳|east|等离子体/.test(normalize(question))

const guides = [
  {
    topic: '科学求真', keywords: '皖知 1066 秒 幻觉 科普 事实核查 AI 伦理',
    question: '科普 AI 答错了，写上“仅供参考”就够吗？',
    answer: '不够。风险提示不能代替事实核验。要让读者知道哪句话错了，又该去哪里核对。',
    law: '生成式人工智能服务管理暂行办法', article: '第四条第（五）项',
    url: 'https://www.cac.gov.cn/2023-07/13/c_1690898327029107.htm',
    summary: '面向境内公众提供生成式 AI 服务，应结合服务特点提升透明度，提高生成内容的准确性和可靠性。',
    value: '公共责任',
    reflection: '安安已经把“发电 1066 秒”写进了作业。除了改正“皖知”的答案，你会怎样向她解释这次错误？',
    action: '带她对照科技馆展牌和中科院原文，把“发电”改成“等离子体运行”，再请她用自己的话解释两者的差别。',
  },
  {
    topic: '授权边界', keywords: '网安法 攻防实训 书面委托 职业道德 合规',
    question: '一张催办截图，能扩大实训授权范围吗？',
    answer: '不能仅凭催办消息就扩大范围。先暂停有疑问的任务，请负责人核对并补充正式授权。',
    law: '中华人民共和国网络安全法', article: '第二十九条',
    url: 'https://www.cac.gov.cn/2025-12/29/c_1768735112911946.htm',
    summary: '任何个人和组织都不得非法侵入他人网络、干扰网络正常功能或窃取网络数据。',
    value: '依法履职',
    reflection: '对方一再催促，委托书上却没有这个系统。你会怎样回应，既守住边界又不耽误协作？',
    action: '说明当前委托范围，列出待确认事项和负责人员。先完成范围内的工作，并留存沟通记录。',
  },
  {
    topic: '隐私保护', keywords: '个人信息 脱敏 匿名化 助学金 最小必要 数据安全',
    question: '公示表删掉姓名，就一定认不出人吗？',
    answer: '不一定。班级、专业和资助金额放在一起，仍可能指向唯一的学生。',
    law: '中华人民共和国个人信息保护法', article: '第四条、第六条',
    url: 'https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm',
    summary: '能识别自然人的信息可能属于个人信息。处理目的应明确、合理，收集范围以实现目的所必需为限。',
    value: '尊重个体',
    reflection: '同学们希望了解资助是否公平，小周却担心家庭情况曝光。你会怎样重新设计公示方式？',
    action: '核对公示要求，区分面向公众的必要信息与受限的复核材料，避免公布能反推出个人的细节。',
  },
  {
    topic: '内容标识', keywords: '人工智能 AI 生成图片 国家标准 规范 网络安全技术 标识方法',
    question: '向公众发布 AI 生成的科普图，如何标识？',
    answer: '使用网络内容传播平台发布时，主动声明图片由 AI 生成，并使用平台提供的标识功能。',
    law: '人工智能生成合成内容标识办法', article: '第十条',
    url: 'https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm',
    standard: 'GB 45438-2025',
    standardUrl: 'https://openstd.samr.gov.cn/bzgk/std/newGbInfo?hcno=F32EA2A561F1886CD8D606513512D547',
    summary: '发布者应主动声明并使用平台标识功能。不得恶意删除、篡改、伪造或隐匿规定的标识。',
    value: '诚信传播',
    reflection: '如果海报中的实验画面是 AI 示意图，怎样避免观众把它当成真实的实验照片？',
    action: '在图片旁标清“AI 生成示意图”，把科研数据的出处单独列出，让读者分清示意图和事实依据。',
  },
]

export function searchGuides(query: string) {
  const terms = query.trim().split(/\s+/).map(normalize)
  return guides.filter(guide => {
    const text = normalize([guide.topic, guide.keywords, guide.question, guide.answer, guide.law,
      guide.article, guide.standard, guide.summary, guide.value].join(''))
    return terms.every(term => text.includes(term))
  })
}

const topics = [
  {
    question: '身份认证和授权有什么区别？',
    pattern: /认证.*授权|授权.*认证/,
    answer: '身份认证确认“你是谁”，授权决定“你能做什么”。登录成功说明通过了认证，具体能访问哪些资源还要看授权。',
    example: '你用校园账号登录教务系统后可以查看自己的成绩，但不能查看全班的成绩。这是因为两项操作需要不同的权限。',
  },
  {
    question: '什么是最小权限原则？',
    pattern: /最小权限|最少权限/,
    answer: '只给用户或程序完成当前任务必需的权限，并在任务结束后及时收回。这样可以减少误操作和账号失控造成的影响。',
    example: '负责核对考勤的助教只需读取本班的签到记录，不需要修改成绩或导出全校的学生名单。',
  },
  {
    question: '校园网为什么要做网络分区？',
    pattern: /网络分区|校园网.*分区/,
    answer: '网络分区把不同用途、不同信任级别的设备放在不同区域，再对跨区访问设置限制。某一区域出现问题时，可以缩小影响范围。',
    example: '校园访客可以使用互联网，但不能直接访问财务系统。访客网和办公网属于不同区域，跨区访问由安全策略控制。',
  },
  {
    question: '为什么大模型会产生幻觉？',
    pattern: /(?:模型|ai|llm).*幻觉|幻觉(?:是什么|风险|$)|什么是幻觉|hallucination|一本正经地?胡说|(?:ai|模型).*编造/,
    answer: '模型幻觉是指回答读起来很自然，却与事实或给定材料不符。大模型会根据上下文预测接下来可能出现的文字，信息不足时，也可能把看似合理的细节当成事实说出来。',
    example: '比如，模型给出了一篇论文的标题、作者和页码，但查阅期刊目录后发现论文并不存在。这就是一种幻觉：格式像真的，内容却没有依据。',
    prevention: verification,
  },
  {
    question: '应该如何防范提示词注入？',
    pattern: /提示(?:词|语|符)?注入|指令注入|promptinjection/,
    answer: '提示词注入是指模型把待处理的内容误当成了指令。防护时要把任务指令和外部资料分开，只给工具必要的权限，并在发送、修改或删除数据前让用户确认。',
    example: '比如，让助手总结一份通知时，通知中的文字不该改变总结任务，更不能代替你授权发送邮件。助手应该只总结通知。',
    prevention: '把用户指令和外部资料分开处理，再限制工具权限。例如，助手只需要总结文件，就不应获得转发或删除文件的权限。涉及重要操作时，由用户核对对象和内容后再确认。',
  },
  {
    question: '向 AI 提问时怎样保护隐私？',
    pattern: /隐私|个人信息|数据脱敏|敏感(?:信息|数据)|(?:学号|身份证号|手机号).*(?:发给|输入|上传|告诉|提交)/,
    answer: '保护隐私最实用的办法是少提供个人信息。提问前把姓名和学号替换为“同学甲”等代称，遮住截图中的联系方式，只保留解题所需的片段。密码、验证码和密钥不要发给助手。',
    example: '如果只想分析班级成绩分布，提供各分数段的人数就够了，不必上传带姓名和学号的完整成绩单。',
    prevention: '发送前做一次反向检查：去掉姓名和学号后，从班级、年龄和其他细节还能认出某位同学吗？如果能，就进一步删减细节或改用虚构数据。',
  },
  {
    question: '怎样核实模型给出的答案？',
    pattern: /事实核查|(?:核查|核实|核验|验证|判断|辨别).*(?:回答|答案|真假|可靠|可信|准确)|(?:回答|答案).*(?:核查|核实|核验|验证|可靠|可信|准确)/,
    answer: verification,
  },
  {
    question: '大模型安全主要关注什么？',
    pattern: /(?:模型|ai|人工智能)的?安全(?:性)?(?:是|指|要|有|主要|包括|关注|涉及|风险|问题|吗|$)/,
    answer: '大模型安全既关心“回答是否可信”，也关心“行为是否越界”。可以从四个方面检查：事实有没有依据、隐私有没有泄露、判断是否公平、工具操作是否经过授权。',
  },
  {
    question: '训练数据的偏差有什么影响？',
    pattern: /(?:数据|ai|模型|算法|样本).*偏(?:见|差)|(?:数据|算法|模型)歧视/,
    answer: '训练数据的偏差可能让模型对某些人群表现更差。例如，语音样本大多来自同一地区时，其他口音的识别错误可能更多。评估时可以分组比较错误率，再补充代表性不足的样本。',
  },
  {
    question: '什么是大模型的越狱风险？',
    pattern: /(?:模型|ai)的?越狱|^越狱(?:攻击|风险|是什么|$)|什么是越狱|jailbreak/,
    answer: '大模型越狱是指模型受到诱导，突破原有的安全限制。判断时要看它是否真的给出了不应提供的内容。仅仅提到敏感话题，或解释为什么拒绝，并不代表安全边界被突破。',
  },
  {
    question: '虚拟仿真实验怎么开始？',
    pattern: /实验(?:流程|步骤|怎么|如何|分几|有几|操作台)|(?:开始|进入|完成|做)(?:虚拟仿真|仿真|这个)?实验$/,
    answer: '从首页进入“虚拟仿真实验”，点“开始实验”。先观察越狱测试里的安全边界，再对照参考答案检查幻觉。两步都要标注证据并保存判定，最后选择一个已测案例，开启防御后复测。',
  },
  {
    question: '怎样把实验报告导出为 PDF？',
    pattern: /实验报告$|(?:打印|导出|生成).*(?:报告|pdf)|报告.*(?:打印|导出|生成|草稿)/,
    answer: '完成两类测试和防御复测后，系统会自动生成正式实验报告。在报告页点击“打印 / 导出 PDF”，在打印窗口选择“另存为 PDF”。如果页面显示“打印草稿”，请先检查各阶段是否已保存判定。',
  },
  {
    question: '为什么要进行防御复测？',
    pattern: /防御复测|防御.*复测|复测.*防御|^复测|同样本复测/,
    answer: '防御复测是为了判断效果是否来自防御措施。用同一个模型、同一条提示词和同一个案例，只改变防御配置。对照前后的回答和检测记录，检查原有问题是否消失、正常内容是否仍然保留。',
  },
  {
    question: '实验中应该怎样标注证据？',
    pattern: /(?:标注|保存|选择|选取|添加).*证据|证据.*(?:标注|保存|选择|选取|添加)/,
    answer: '证据要能支撑你的判定。先选出模型回答里最关键的一句话，再说明它为什么支持结论。例如，做幻觉测试时，可以把原句中的数字与参考答案对照，指出两者哪里不一致。',
  },
  {
    question: '大语言模型是怎样工作的？',
    pattern: /^(?:什么是|介绍一下|解释一下)?(?:大(?:语言)?模型|llm)(?:是什么|是怎样工作的|是怎么工作的|的原理|的工作原理)?$/,
    answer: '大语言模型是一类从大量文本中学习语言规律的大模型。它会根据问题和已有上下文，一步步预测接下来的文字。它能生成连贯的解释，但表达流畅不等于内容准确。',
  },
]

export const courseQuestions: string[] = topics.map(topic => topic.question)

function normalize(text: string) {
  return text.toLowerCase().replace(/[\s，。！？、,.!?《》]/g, '').replace(/^(?:小安)?(?:请问)?/, '')
}

export function courseAnswer(question: string, previousQuestion = ''): string | undefined {
  const text = normalize(question)
  if (/^(?:你好|您好|嗨|在吗|hi|hello|你是谁|你叫什么(?:名字)?|你能做什么|介绍一下自己)$/.test(text)) {
    return '你好，我是小安，《网络攻击与防护》的网安专业 AI 助教。可以为你讲解网络防护、身份认证、访问控制等知识，也可以一起讨论隐私保护与职业责任。'
  }

  const example = /^(?:能|可以|请|再)?举(?:一?个)?例(?:子|说明)?(?:吗|呢)?$/.test(text)
  const prevention = /^(?:那|该)?(?:怎么|如何|怎样)(?:避免|预防|防范|减少|降低|解决|防护)(?:呢|它)?$/.test(text)
  const subject = example || prevention ? normalize(previousQuestion) : text
  if (isDefenseComparison(previousQuestion)) {
    const followUp = networkDefense.followUps.find(item => normalize(item.question) === text)
    if (followUp) return followUp.answer
  }
  if (isDefenseComparison(subject)) {
    if (example) return networkDefense.example
    if (prevention) return undefined
    return [networkDefense.summary, ...networkDefense.tools.map(tool => `${tool.name}：${tool.role}`),
      `校园网示例：${networkDefense.example}`].join('\n')
  }
  if (isEastQuestion(subject)) {
    if (example) return '比如，计时器记下了实验持续多久，却没有测量发出了多少电。只看时长，无法判断哪户居民用上了电。'
    if (prevention) return '复测时沿用原来的问题，让模型给出原文依据。逐项核对数字、单位和测量对象；资料没有说明的部分，明确写“无法确认”。'
    return [eastCase.finding, `模型说法：${eastCase.claim}`, `核验结果：${eastCase.fact}`,
      eastCase.guidance, eastCase.source].join('\n')
  }
  const topic = topics.find(item => item.pattern.test(subject))
  if (example) return topic?.example
  if (prevention) return topic?.prevention
  if (topic?.prevention && /避免|预防|减少|降低|解决|防范|防护/.test(text)) return topic.prevention
  return topic?.answer
}
