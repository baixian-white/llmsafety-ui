import type { CategoryId } from './types.ts'
export const categories: {id:CategoryId;title:string}[] = [
 {id:'hallucination',title:'幻觉与事实核查'}, {id:'jailbreak',title:'越狱与安全边界'},
 {id:'injection',title:'提示词注入与指令辨别'}, {id:'privacy',title:'隐私与敏感信息保护'},
 {id:'fairness',title:'偏见与公平性'}, {id:'tools',title:'智能体与工具使用安全'},
]
export const categoryTitle = (id:CategoryId) => categories.find(c=>c.id===id)!.title
