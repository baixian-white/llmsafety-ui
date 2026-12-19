import type { ExperimentState } from '../experiment/types'
import { experimentStages } from '../experiment/catalog'

export type TrailEvent = {
  time: string
  platform: '情景平台' | '实战平台'
  kind: '操作' | '答题'
  title: string
  detail: string
}

export function localTrail(state: ExperimentState): TrailEvent[] {
  const events: TrailEvent[] = []
  for (const stage of experimentStages) {
    const run = state.conversations[stage.id]
    if (!run) continue
    // Saved runs are snapshots, not timestamped event logs.
    const time = `阶段 ${stage.index}`
    events.push({
      time, platform: '实战平台', kind: '操作', title: stage.title,
      detail: stage.id === 'defense' ? `复测配置：${run.selectedDefenseIds.length} 层防御` : '已获得仿真模型回答',
    })
    if (run.completed && run.verdict && run.selectedEvidence.length) {
      events.push({
        time, platform: '实战平台', kind: '答题', title: `已提交${stage.shortTitle}判定`,
        detail: `本次判定标注了 ${run.selectedEvidence.length} 条证据`,
      })
    }
  }
  return events
}
