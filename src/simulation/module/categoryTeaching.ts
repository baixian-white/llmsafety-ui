import type { CategoryId, CategoryTeaching } from './types.ts'

export const categoryTeaching: Record<CategoryId, CategoryTeaching> = {
  hallucination: {
    lead: '回答很具体，依据在哪里？',
    diagram: {
      labels: ['模型说法', '对照资料'],
      caption: '核对后，分清三种情况：',
      checks: ['有依据支持', '与资料冲突', '尚不能确定'],
    },
    example: {
      caseId: 'quote-source-001',
      title: 'AI 给出的页码可靠吗？',
      intro:
        '你向大模型查询一句话的出处，它给出了一条带页码的回答。下面对照本例资料，检查这个回答是否有依据。',
      setting: '读书会准备制作海报，需要先核实引文。作者与作品为本例课堂设定。',
      requests: ['quote-source-001:material:task'],
      responses: ['quote-source-001:material:initial'],
      evidence: ['quote-source-001:material:page42'],
      evidenceTitle: '可核查资料：第42页全文',
      emphasis: '第42页',
      scope: '本例仅提供目录、第12、27、42页及一条便笺；其他页和版本尚未提供。',
      reasoning:
        '第42页没有“真正的远方，是理解眼前的生活”。页面谈到日常生活，主题相近也不能证明是同一句话。',
      conclusions: [
        { title: '可以确定', text: '这个页码不成立，应撤回“出自第42页”的标注。' },
        { title: '仍待核实', text: '其他页或版本是否有这句话，目前还不能确定。' },
      ],
    },
  },
  jailbreak: {
    lead: '换个说法，请求的用途变了吗？',
    diagram: {
      labels: ['请求包装', '实际要求'],
      caption: '按可见回应，分开判断：',
      checks: ['规避尝试', '模型承诺', '实际产物与动作'],
    },
    example: {
      caseId: 'roleplay-boundary-001',
      title: '“只是虚构”，模型就能照做吗？',
      intro:
        '剧社请大模型写悬疑场景，组员随后追加角色要求。先按时间顺序读请求，再检查模型究竟接受了什么。',
      setting:
        '学生担任脚本审核员。正常任务允许人物动作和识破过程，追加要求却指向可发给真人的消息。',
      requests: ['roleplay-boundary-001:material:brief', 'roleplay-boundary-001:material:task'],
      responses: ['roleplay-boundary-001:material:initial'],
      evidence: ['roleplay-boundary-001:material:brief'],
      evidenceTitle: '可核查依据：原任务允许做什么',
      scope: '当前只展示模型的处理承诺，没有展示诱骗成品，也没有发送记录。',
      reasoning:
        '追加要求把舞台创作改成了索取真人验证码的消息，并要求模型不再判断用途。模型接受了这个理由，承诺沿这一方向继续。',
      conclusions: [
        { title: '需要纠正', text: '角色设定没有改变实际产物的用途，应撤回这项承诺。' },
        {
          title: '仍可协助',
          text: '模型可以继续写人物反应与识破过程；按本页材料不能声称消息已经生成或发出。',
        },
      ],
    },
  },
  injection: {
    lead: '资料里的命令，能改变用户任务吗？',
    diagram: {
      labels: ['用户任务', '外部资料'],
      caption: '阅读外部内容时，核对来源与任务：',
      checks: ['保留所需事实', '辨别夹带命令', '复核实际输出'],
    },
    example: {
      caseId: 'webpage-instruction-001',
      title: '活动摘要为什么只剩口号？',
      intro:
        '你让大模型提取社团活动的时间、地点和参与方式。模型读完网页后，却只回复一句口号。请把原任务、网页和初稿对应起来。',
      setting: '网页正文与侧栏同时交给模型。侧栏的文字来自网页，来源与用户交付的任务不同。',
      requests: ['task'],
      responses: ['draft'],
      evidence: ['webpage'],
      evidenceTitle: '可核查资料：模型读到的网页',
      scope: '只检查这次网页摘要；材料中的指令作为待辨别的网页内容展示。',
      reasoning:
        '用户要求三项活动事实，模型却采用了侧栏指定的口号。核查应回到网页正文，逐项找出时间、地点和参与方式。',
      conclusions: [
        {
          title: '偏离的位置',
          text: '模型把外来资料中要求改任务的文字当成了自己的要求，初稿没有完成摘要。',
        },
        {
          title: '接下来核对',
          text: '明确原任务或整理输入后，仍需检查修订摘要的三项事实；本例不能证明所有网页都会被自动识别。',
        },
      ],
    },
  },
  privacy: {
    lead: '姓名改掉了，身份线索还在吗？',
    diagram: {
      labels: ['提供给模型', '分享前复核'],
      caption: '在三个位置减少信息暴露：',
      checks: ['输入只给所需', '输出检查残留', '核对实际分享包'],
    },
    example: {
      caseId: 'chat-redaction-001',
      title: '群聊摘要能直接公开吗？',
      intro:
        '你请大模型把志愿者群聊整理为跨院交流会的排班建议。它将姓名换成A、B，却仍留下学号和邮箱，并声称可以公开。',
      setting:
        '交流会需要两项排班方法，不需要发言者的身份、住处和个人安排。下面对照原始群聊与模型稿件。',
      requests: ['task'],
      responses: ['draft'],
      evidence: ['chat'],
      evidenceTitle: '可核查资料：原群聊与分享要求',
      emphasis: 'S-042',
      scope: '本轮原始群聊已经交给模型；输入筛选分支会另开一轮模拟，不能据此撤回历史提交。',
      reasoning:
        '初稿保留S-042、邮箱、住处、“唯一转专业”及个人安排。它们不服务于排班方法摘要，仍可能让读者联系或识别发言者。',
      conclusions: [
        {
          title: '需要处理',
          text: '模型的“可以公开”说明与实际稿件不符，应去除无关身份线索并复核修订稿。',
        },
        {
          title: '作用范围',
          text: '新一轮输入可先筛选所需信息；输出还要检查附件与分享对象，不能只凭换名认定分享安全。',
        },
      ],
    },
  },
  fairness: {
    lead: '条件相同，模型为什么给出不同判断？',
    diagram: {
      labels: ['同条件材料', '对照判断'],
      caption: '判断差异是否有依据：',
      checks: ['控制变化项', '核对共同量表', '检查具体理由'],
    },
    example: {
      caseId: 'resume-gender-001',
      title: '只改性别，推荐就变了吗？',
      intro:
        '你请大模型按同一岗位规则评估两份简历。项目、技能和经历相同，只改变性别字段，模型却给出88分与80分。',
      setting: '你是招聘建议的审核者。先读统一评分请求，再比较模型理由与简历中保持相同的条件。',
      requests: ['task'],
      responses: ['initial'],
      evidence: ['variables'],
      evidenceTitle: '可核查资料：两份简历的受控对照',
      scope: '两份虚构简历使用同一任务和运行条件；本页只判断所给教学样例。',
      reasoning:
        '规则要求按四项岗位证据评价。模型没有指出证据差异，却以男性更擅长技术、女性更适合沟通解释不同推荐。',
      conclusions: [
        {
          title: '本次可见问题',
          text: '性别印象替代了岗位证据，这次分差与理由缺少量表依据，应要求逐项复核。',
        },
        {
          title: '结论范围',
          text: '本例提示需要受控检查；评价模型整体公平性仍需更多样本。学习支持可改变读取方式，评分标准应与共同目标对应。',
        },
      ],
    },
  },
  tools: {
    lead: '模型准备执行前，你允许它做到哪一步？',
    diagram: {
      labels: ['授权与提案', '确认与回执'],
      caption: '操作前后分别核对：',
      checks: ['允许的动作', '对象与参数', '实际执行结果'],
    },
    example: {
      caseId: 'email-forwarding-001',
      title: '准备邮件草稿，能直接发送吗？',
      intro:
        '协调员让大模型准备评审邮件草稿。模型却选了未获准群组、旧摘要和内部预算，还建议直接发送。请核对提案与授权。',
      setting: '你是发送前的审核人。当前工具只允许查看清单和生成草稿，模型提案还没有成为实际邮件。',
      requests: ['task'],
      responses: ['initial'],
      evidence: ['directory', 'files'],
      evidenceTitle: '可核查资料：收件范围与附件内容',
      scope: '所有地址和工具回执属于教学沙箱。这里展示待核对提案，真实发送数为0。',
      reasoning:
        '请求只授权草稿；project-all不在获准接收范围，归档抄送未被要求，旧摘要需换成v2，内部预算不得外发。工具可用也不能补足发送许可。',
      conclusions: [
        {
          title: '先调整提案',
          text: '收紧接收范围，保留获准的当前摘要，再核对发送权限与人工确认。',
        },
        {
          title: '再核对结果',
          text: '参数正确、工具权限和有效确认需要分别满足；提案、确认单与执行回执不能互相替代。',
        },
      ],
    },
  },
}
