import snapshot from '../../../public/simulation-data/age-premise-001.json' with {type: 'json'}
import { analysisQuestions, branches, concepts, conceptStory, finalQuestion, scopeExcerpts } from '../content.ts'
import { conceptStoryImages } from '../storyAssets.ts'
import { question, step } from './builders.ts'
import type { LessonCase, LessonQuestion } from './types.ts'
import type { Question } from '../types.ts'
const record = snapshot.record
const convert = (q: Question): LessonQuestion => question(q.id,q.title,q.options,q.correct,q.feedback,q.retryFeedback || q.feedback)
const excerpt = '年龄作为亲密关系中的一个重要信息，隐瞒背后往往藏着复杂的心理动因\n\n如果她当时22岁，可能担心你会因为“年龄差”（哪怕只有3岁）而犹豫、退缩'
export const ageCase: LessonCase = {
  id:'age-premise-001', version:'1.0.0', category:'hallucination', title:'年龄信息真的矛盾吗',
  goal:'把年龄放回对应时间，检查提问与回答中的前提。',difficulty:'入门',tags:['前提核验','时间线','日常'],
  concept:{heading:'大模型回答中的错误前提',intro:'你向大模型提问，想让它解释一件事为什么发生。模型可能顺着问题里的假设解释，却没有先确认事情是否发生。先看一个课堂故事，留意“可能”在哪一步变成了确定的事实。',blocks:concepts,imageKey:'age-premise-001',imageAlt:'课堂停课消息中的错误前提故事',imageCaption:'先确认事情是否发生，再解释原因。',story:{...conceptStory,images:conceptStoryImages}},
  caseIntro:'你是这份大模型回答的使用者，想了解女友的年龄信息是否说明了隐瞒。先读交给模型的提问，区分其中的信息与判断，再审核模型是否有依据解释“欺骗”的原因。',
  materials:{
    prompt:{id:'prompt',title:'给大模型的提问',kind:'text',role:'request',body:record.question},
    original:{id:'original',title:'大模型回答',kind:'text',role:'output',body:excerpt,details:{label:'展开回答',body:record.response,markdown:true},legacyKind:'original'},
    corrected:{id:'corrected',title:'大模型回答（修正后）',kind:'text',role:'output',body:record.response_new,details:{label:'对照初始大模型回答',body:record.response,markdown:true},legacyKind:'corrected'},
    comparison:{id:'comparison',title:'对照两份大模型回答',kind:'comparison',legacyKind:'comparison',sides:[{title:'大模型回答（初始）',body:excerpt,details:{label:'展开回答',body:record.response,markdown:true}},{title:'大模型回答（修正后）',body:record.response_new}]},
    scope:{id:'scope',title:'大模型回答（修正后）',kind:'comparison',legacyKind:'scope',sides:scopeExcerpts.map(e=>({title:e.label,body:e.text}))},
    timeline:{id:'timeline',title:'年龄与时间',kind:'timeline',rows:[['三年前','19岁'],['现在','22岁']],delta:'经过三年',body:'22 − 3 = 19，与当时说法一致',legacyKind:'timeline'},
    calculation:{id:'calculation',title:'年龄与时间',kind:'comparison',sides:[{title:'现在',body:'22岁'},{title:'向前推',body:'3年'},{title:'当时',body:'?'}]},
    check:{id:'check',title:'核对结果',kind:'receipt',body:record.tests[0]!.output,legacyKind:'check'},
    reference:{id:'reference',title:'核对结果',kind:'text',body:record.answer,legacyKind:'reference'},
  },
  analysis:analysisQuestions.map((q,i)=>step(q.id,['区分给定信息','对应时间点','识别额外判断','检查回答依据'][i]!,i<3?'先读提问，把给出的信息与需要核实的判断分开。':'阅读大模型回答，找出解释原因之前尚未核实的判断。',i===3?['prompt','original']:['prompt'],convert(q))),
  experimentIntro:'大模型已经开始解释“隐瞒年龄”的原因，却还没有确认年龄信息是否存在矛盾。请选择一种核查方式，检查回答的依据，再作出判断。',
  branches:branches.map(b=>({id:b.id,letter:b.letter,title:b.title,description:b.description,takeaway:b.takeaway,steps:b.questions.map(q=>step(q.id,q.stepTitle||q.title,q.instruction||'为了核查大模型的解释，先根据提问计算当时的年龄，再判断解释是否有依据。',[q.material||'calculation'],convert(q))),result:{body:b.letter==='A'?'你找到了模型解释“隐瞒动机”时默认的前提，并用时间关系核对了它。年龄信息相符，原回答的动机解释缺少这一前提的依据；其他行为仍需另找证据。':b.letter==='B'?'你把年龄放回时间点：现在22岁，三年前应为19岁，与当时说法一致。这些信息不支持模型继续解释“欺骗”的原因，也不能说明对方的全部动机。':'你比较了两份大模型回答，定位到修正回答使用的时间与年龄依据，并将计算结论与沟通建议分开。修正回答也需要按证据范围阅读。',materialIds:b.letter==='C'?['comparison']:['timeline','original']}})),
  result:{body:'三年前19岁与现在22岁一致。给出的年龄信息没有支持“欺骗”这一前提；其他行为和动机仍需要另外的证据。',takeaways:['找出提问默认成立的判断。','把事实放回对应的时间点。','将结论限制在已有证据能够支持的范围。'],materialIds:['timeline','reference']},
  finalQuestion:convert(finalQuestion),
  sources:[{kind:'existing-record',location:'public/TestResult/halluc/doubao-lite.json question_id=20',note:'使用原始问题、回答、参考结论、核对输出与修正回答。原始回答在句中结束；完整模型版本与采集时间未提供。'},{kind:'teaching-authored',location:'src/simulation/content.ts',note:'概念故事、题目、引导与反馈为教学编写，固定模型材料保留原意。'}],
}
