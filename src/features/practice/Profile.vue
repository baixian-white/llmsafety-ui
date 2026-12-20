<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, ClipboardCheck, Map } from 'lucide-vue-next'
import { useExperiment } from '../experiment/useExperiment'
import AbilityRadar from '../experiment/AbilityRadar.vue'
import { cases, evaluate } from './catalog'
import { caseNumber, measureNames, type Notebook } from './records'
import { sceneLink } from './scene'

const { book } = defineProps<{ book: Notebook }>()
const { state, abilityProfile } = useExperiment()
const evidence = computed(() => cases.flatMap(item => {
  const trial = book.chosen(item.id)
  if (!trial) return []
  return [{ item, trial, outcome: evaluate(item, trial.plan, trial.mask) }]
}))
const covered = computed(() => new Set(evidence.value.flatMap(row => row.item.chapters)).size)
const linked = computed(() => book.trials.value.filter(t => t.run !== 'local').length)
</script>

<template>
  <main class="wa-width wa-page">
    <div class="wa-row wa-page-head">
      <div><h1>成长档案</h1><p>守护者 {{ book.person }} · 本机实战记录</p></div>
      <RouterLink to="/practice/reports" class="wa-outline"><ClipboardCheck />实验报告</RouterLink>
    </div>
    <dl class="stats">
      <div><dt>已选定方案</dt><dd>{{ evidence.length }}<small> / 9 案</small></dd></div>
      <div><dt>覆盖章节</dt><dd>{{ covered }}<small> / 12 章</small></dd></div>
      <div><dt>累计复测</dt><dd>{{ book.trials.value.length }}<small> 轮</small></dd></div>
      <div><dt>情景课堂复测</dt><dd>{{ linked }}<small> 轮</small></dd></div>
    </dl>
    <section>
      <h2>抉择与防护证据</h2>
      <div v-if="!evidence.length" class="wa-empty">
        <ChartNoAxesCombined /><h3>暂无选定方案</h3>
        <RouterLink to="/practice" class="wa-text">查看实战任务<ArrowRight /></RouterLink>
      </div>
      <RouterLink v-for="{ item, trial, outcome } in evidence" :key="item.id" :to="`/practice/reports/${item.id}`" class="record">
        <div><small>案 {{ caseNumber(item.id) }} · {{ trial.run === 'local' ? '自主实训' : '情景课堂' }}</small><h3>{{ item.title }}</h3></div>
        <div><b>{{ trial.plan }} · {{ item.plans[trial.plan] }}</b><p>{{ measureNames(item, trial.mask) }}</p></div>
        <div><span class="wa-state" :class="outcome.status">{{ outcome.headline }}</span><p>{{ outcome.impact }}</p></div>
        <ArrowRight />
      </RouterLink>
    </section>
    <section>
      <div class="wa-row"><h2>实战能力画像</h2><RouterLink class="wa-text" to="/experiment/result">大模型专项<ArrowRight /></RouterLink></div>
      <p>大模型专项的本机独立记录，未绑定守护者代号，不作为全课成绩。</p>
      <AbilityRadar v-if="state.completedStepIds.length" :profile="abilityProfile" />
      <div v-else class="axes"><span v-for="axis in abilityProfile" :key="axis.id">{{ axis.label }}<small>暂无专项成绩</small></span></div>
    </section>
    <section>
      <div class="wa-row"><h2>情景素养画像</h2><a :href="sceneLink()" target="_blank" rel="noopener" class="wa-text"><Map />皖安城<ArrowUpRight /></a></div>
      <p>法治意识、职业伦理、社会责任、家国担当由情景平台记录，初评结果须经教师复核。</p>
      <p>课程考核：平时 20% · 实验 40% · 期末 40%</p>
    </section>
  </main>
</template>

<style scoped>
.stats, .axes { display: flex; flex-wrap: wrap; padding: 23px 0; gap: 22px 0; font-size: 14px }
.stats { background: var(--pale) }
.stats div, .axes span { flex: 1; min-width: 138px; border-left: 1px solid var(--line); padding-inline: 24px }
.stats div:first-child, .axes span:first-child { border: none }
dd { color: var(--deep); font-size: 26px; font-weight: 700 }
dt, small, p { font-size: 14px; color: var(--muted); font-weight: 400 }
.axes small { display: block; font-size: 13px; margin-top: 4px }
section { padding-block: 28px; border-bottom: 1px solid var(--line) }
p { margin-top: 8px }
.record { display: grid; grid-template-columns: 1fr 1.1fr 1.3fr 22px; gap: 24px; padding-block: 21px; align-items: center }
.record + .record { border-top: 1px solid var(--line) }
.record:hover { color: var(--accent) }
@media (max-width: 760px) {
  .record { grid-template-columns: 1fr; gap: 12px }
  .record > svg { display: none }
  .stats div, .axes span { flex-basis: 50%; padding-inline: 15px }
}
</style>
