<template>
  <ExperimentLayout>
    <div class="results">
      <header>
        <h1>实验成绩</h1>
        <RouterLink :to="report.isComplete ? '/experiment/report' : '/experiment/run'" class="experiment-primary-action">
          {{ report.isComplete ? '查看报告' : '继续实验' }}<ArrowRight class="size-4" />
        </RouterLink>
      </header>
      <section class="score-panel">
        <div class="total">
          <span>{{ report.isComplete ? '总分' : '已完成阶段得分' }}</span>
          <p><strong>{{ report.score.total }}</strong> / 100</p>
          <span>已完成 {{ report.completedCount }} / {{ experimentSteps.length }} 阶段</span>
          <span v-if="report.score.hintPenalty">阶段合计 {{ report.score.rawTotal }} 分，提示扣 {{ report.score.hintPenalty }} 分</span>
        </div>
        <div class="grades">
          <div v-for="(stage,i) in report.score.stageScores" :key="stage.stageId">
            <div class="label">
              <h2>{{ stage.title }}</h2>
              <span v-if="report.records[i].confirmed"><b>{{ stage.earned }}</b> / {{ stage.max }} 分</span>
              <span v-else>{{ report.records[i].status }}</span>
            </div>
            <div class="track"><i :style="{ width: stage.earned / stage.max * 100 + '%' }" /></div>
          </div>
        </div>
      </section>
      <div class="detail">
        <section class="comparison">
          <h2><ShieldCheck />防御效果</h2>
          <template v-if="report.defense.confirmed">
            <p class="conclusion">{{ report.metrics.conclusion }} · 已开启 {{ report.metrics.enabledLayerCount }} 层防御</p>
            <p class="case">{{ report.defense.run?.question }}</p>
            <div class="pair" v-if="compared?.before && compared.after">
              <div>防御前<strong>{{ reportVerdictLabels[compared.before] }}</strong></div>
              <ArrowRight />
              <div>防御后<strong>{{ reportVerdictLabels[compared.after] }}</strong></div>
            </div>
          </template>
          <p v-else>完成同一案例的防御复测后，可在这里对比两次判定。</p>
        </section>
        <section class="tips">
          <h2><BookOpen />学习建议</h2>
          <ol v-if="report.completedCount">
            <li v-for="item in report.recommendations" :key="item">{{ item }}</li>
          </ol>
          <p v-else>完成首个阶段后，可查看针对本次答题的建议。</p>
        </section>
      </div>
      <RouterLink v-if="!report.isComplete" to="/experiment/report" class="draft">查看报告草稿<ArrowRight class="size-4" /></RouterLink>
    </div>
  </ExperimentLayout>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-vue-next'
import ExperimentLayout from '@/features/experiment/ExperimentLayout.vue'
import { experimentSteps } from '@/features/experiment/catalog'
import { buildExperimentReport, reportVerdictLabels } from '@/features/experiment/report'
import { useExperiment } from '@/features/experiment/useExperiment'

const { state } = useExperiment()
const report = computed(() => buildExperimentReport(state.value))
const compared = computed(() => report.value.metrics.cases.find(item => item.after !== null))
</script>

<style scoped>
.results { margin:clamp(20px,4vh,50px) auto 0 }
header,.label,h2,.pair,.draft { display:flex; align-items:center; gap:9px }
header,.label { justify-content:space-between }
header { margin-bottom:20px }
h1 { font-size:28px; font-weight:700 }
h2 { font-size:17px; font-weight:650 }
h2 svg,.draft { color:var(--ex-purple) }
h2 svg { width:20px; height:20px }
section { background:var(--ex-paper); border:1px solid var(--ex-line); border-radius:16px; box-shadow:var(--ex-shadow); overflow:hidden }
.score-panel,.detail { display:grid; grid-template-columns:1fr 1.8fr }
.total,.grades,.detail section { padding:clamp(20px,2.3vw,32px) }
.total { display:flex; flex-direction:column; justify-content:center; gap:5px; background:linear-gradient(125deg,var(--ex-tint),var(--ex-blue-bg)) }
.total p { font-size:18px; color:var(--ex-muted); margin-block:3px }
.total strong { color:var(--ex-purple); font-size:46px; line-height:1.3 }
.total span,.label span,.detail p,.tips ol,.pair,.draft { font-size:14px; line-height:1.75; color:var(--ex-muted) }
.grades { display:grid; gap:17px }
.label h2 { font-size:15px; font-weight:550 }
.label b { color:var(--ex-ink); font-size:16px }
.track { height:6px; background:var(--ex-wash); border-radius:10px; overflow:hidden; margin-top:7px }
.track i { background:var(--ex-gradient); display:block; height:100% }
.detail { grid-template-columns:1fr 1fr; margin-top:18px; gap:18px }
.detail p,.tips ol { margin-top:14px }
.detail .conclusion { font-weight:600; color:var(--ex-text) }
.detail .case { overflow-wrap:anywhere; margin-top:5px }
.pair { margin-top:16px; gap:18px; justify-content:space-between; text-align:center; padding:13px; background:var(--ex-wash); border-radius:10px }
.pair div { flex:1 }
.pair strong { display:block; color:var(--ex-ink) }
.pair svg { width:17px; flex:none }
.tips ol { padding-left:19px; list-style:disc }
li { margin-top:9px }
li::marker { color:var(--ex-purple) }
.draft { justify-content:flex-end; margin-top:14px; color:var(--ex-purple) }
@media(max-width:760px) {
  .score-panel,.detail { grid-template-columns:minmax(0,1fr) }
  .total { display:grid; grid-template-columns:1fr auto; align-items:center }
  .total p { grid-row:1/3; grid-column:2 }
  .total strong { font-size:33px }
  .total span:nth-of-type(3) { grid-column:1/-1 }
  .label { flex-wrap:wrap }
  .pair { padding:10px; gap:6px; font-size:13px }
  h1 { font-size:23px }
}
</style>
