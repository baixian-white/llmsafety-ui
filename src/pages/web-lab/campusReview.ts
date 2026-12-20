import { computed, reactive, shallowRef } from 'vue'

export const campusChecks = [
  { id: 'own', name: '本人记录', sample: '小安自己的报名单', before: '1 条，报名成功', after: '1 条，报名成功' },
  { id: 'privacy', name: '他人隐私', sample: '结果中的他人报名单', before: '额外显示 1 条', after: '0 条，未显示' },
  { id: 'scope', name: '查询范围', sample: '两次查询同一场讲座', before: '第 1 次 1 场，第 2 次 2 场', after: '两次都只有指定的 1 场' },
] as const

export const campusConclusions = [
  {
    id: 'count',
    label: '只要结果有一条，就能确认它属于本人',
    feedback: '条数说明不了归属。还要看这条报名单是否属于小安。',
  },
  {
    id: 'bounded',
    label: '允许本人查询，保护他人隐私，查询范围保持不变',
    feedback: '三组校园样例均符合预期。其他系统需要单独验收。',
  },
  {
    id: 'deny',
    label: '所有人都查不到报名单，才算保护了隐私',
    feedback: '小安需要确认自己是否报上名。正常查询也要保留。',
  },
] as const

type Check = typeof campusChecks[number]['id']
type Conclusion = typeof campusConclusions[number]

export function useCampusReview() {
  const checked = reactive(new Set<Check>())
  const selected = shallowRef<Conclusion>()
  const ready = computed(() => campusChecks.every(item => checked.has(item.id)))
  const canReturn = computed(() => ready.value && selected.value?.id === 'bounded')

  function check(id: Check) {
    checked.add(id)
  }
  function choose(id: Conclusion['id']) {
    if (ready.value) selected.value = campusConclusions.find(item => item.id === id)
  }

  return { checked, selected, ready, canReturn, check, choose }
}
