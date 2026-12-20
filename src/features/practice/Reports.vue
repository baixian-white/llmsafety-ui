<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, ChevronDown, ChevronRight, Download, FileText, Printer } from 'lucide-vue-next'
import { cases, evaluate } from './catalog'
import { caseNumber, chapterLabel, downloadReport, measureNames, timeLabel, type Notebook } from './records'

const { book } = defineProps<{ book: Notebook }>()
const route = useRoute()
const router = useRouter()
const reports = computed(() => cases.filter(c => book.forCase(c.id).length))
const item = computed(() => cases.find(c => c.id === (Number(route.params.id) || book.lastCase.value)))
const rows = computed(() => item.value ? book.forCase(item.value.id).map(t => ({
  trial: t, outcome: evaluate(item.value!, t.plan, t.mask),
})) : [])
const chosen = computed(() => rows.value.find(row => row.trial.chosen))
function printReport() { window.print() }
function openReport(event: Event) { router.push((event.target as HTMLSelectElement).value) }
</script>

<template>
  <main class="wa-width wa-page">
    <div class="wa-row wa-page-head">
      <div><h1>实验报告</h1><p>{{ book.person }} · {{ reports.length }} 份情景实战报告</p></div>
      <div v-if="item && rows.length" class="wa-actions">
        <button class="wa-outline" @click="printReport"><Printer />打印 / PDF</button>
        <button class="wa-primary" @click="downloadReport(item.id, book.forCase(item.id))"><Download />导出报告</button>
      </div>
    </div>
    <div class="reports">
      <nav aria-label="本机报告">
        <RouterLink v-for="c in reports" :key="c.id" :class="{ selected: item === c }" :to="`/practice/reports/${c.id}`">
          <span><small>案 {{ caseNumber(c.id) }} · {{ book.forCase(c.id).length }} 轮复测</small>{{ c.title }}</span><ChevronRight />
        </RouterLink>
        <RouterLink to="/experiment/report"><span><small>专项实验 · 独立记录</small>大模型安全实验报告</span><ChevronRight /></RouterLink>
      </nav>
      <label class="report-picker">
        <select aria-label="选择实验报告" :value="rows.length ? `/practice/reports/${item?.id}` : ''" @change="openReport">
          <option disabled value="">选择实验报告</option>
          <option v-for="c in reports" :key="c.id" :value="`/practice/reports/${c.id}`">案 {{ caseNumber(c.id) }} · {{ c.title }}</option>
          <option value="/experiment/report">专项实验 · 大模型安全实验报告</option>
        </select>
        <ChevronDown />
      </label>
      <article v-if="item && rows.length">
        <div class="wa-meta"><strong>案 {{ caseNumber(item.id) }}</strong>{{ chapterLabel(item) }} · {{ item.site }} · {{ item.weeks }}</div>
        <h2>{{ item.title }}</h2>
        <p>{{ item.summary }}<br>{{ item.objective }}</p>
        <p class="scope">核查范围：本案脱敏教学样本 · 不连接真实业务系统 · 不计入正式成绩</p>
        <section v-if="chosen" class="decision" :class="chosen.outcome.status">
          <h3>选定第 {{ rows.indexOf(chosen) + 1 }} 轮 · {{ chosen.outcome.headline }}</h3>
          <p>{{ chosen.outcome.impact }}</p>
        </section>
        <p v-else class="pending">尚未选定方案</p>
        <div class="wa-row">
          <h3>复测证据</h3>
          <RouterLink class="wa-text" :to="`/practice/${item.id}`">返回工作台<ArrowRight /></RouterLink>
        </div>
        <section v-for="({ trial, outcome }, i) in rows" :key="i" class="evidence">
          <div class="wa-row">
            <b>第 {{ i + 1 }} 轮 · {{ trial.plan }} {{ item.plans[trial.plan] }}</b>
            <small>{{ trial.run === 'local' ? '自主实训' : '情景课堂' }} · {{ timeLabel(trial.at) }}</small>
          </div>
          <p>防线：{{ measureNames(item, trial.mask) }}</p>
          <dl v-for="check in outcome.checks" :key="check.label">
            <dt class="wa-state" :class="check.passed ? 'good' : 'partial'">{{ check.label }} · {{ check.verdict }}</dt>
            <dd>{{ check.detail }}</dd>
          </dl>
          <p>业务影响：{{ outcome.impact }}</p>
        </section>
        <p class="scope">现场验收、个人反思及教师复核以情景平台记录为准。</p>
      </article>
      <section v-else class="wa-empty">
        <FileText /><h3>{{ item ? `案 ${caseNumber(item.id)} 暂无复测记录` : '暂无情景实战报告' }}</h3>
        <RouterLink class="wa-primary" :to="item ? `/practice/${item.id}` : '/practice'">前往实战<ArrowRight /></RouterLink>
      </section>
    </div>
  </main>
</template>

<style scoped>
.reports { display: grid; grid-template-columns: 280px 1fr; gap: 36px }
.report-picker { display: none }
nav { border-right: 1px solid var(--line); padding-right: 20px }
nav a { display: flex; align-items: center; justify-content: space-between; gap: 5px; padding: 14px; border-bottom: 1px solid var(--line); font-weight: 600 }
nav a:hover, nav .selected, .decision { color: var(--deep); background: var(--tint) }
nav small { display: block; font-weight: normal; margin-bottom: 3px }
article h2, article p { margin-block: 10px }
small, .scope { color: var(--muted); font-size: 13px }
.pending { color: var(--caution); padding: 12px 0 }
.decision { margin-block: 20px; padding: 16px; border-left: 3px solid var(--accent) }
.decision:not(.good) { background: #fff5e5; color: var(--caution); border-left-color: currentColor }
.decision p { margin-bottom: 0 }
.evidence { margin-top: 12px; border-top: 1px solid var(--line); padding: 18px 0; font-size: 14px }
.evidence dl { display: flex; gap: 10px; padding-block: 6px }
.evidence dt { min-width: 158px }
.evidence .wa-row { flex-wrap: wrap; gap: 5px }
@media (max-width: 830px) {
  .reports { grid-template-columns: 1fr; gap: 20px }
  nav { display: none }
  .report-picker { position: relative; display: block }
  .report-picker select { padding: 10px 40px 10px 12px; background: var(--pale); font-size: 14px; border: 1px solid var(--line); border-radius: var(--radius); width: 100%; text-overflow: ellipsis }
  .report-picker svg { position: absolute; top: 13px; right: 12px; pointer-events: none }
  .evidence dl { flex-direction: column; gap: 4px }
}
@media print {
  :global(.wa-practice .wa-header), :global(.wa-practice .wa-foot), nav, .report-picker, .wa-actions, .wa-text { display: none !important }
  .reports { display: block }
  .wa-page { padding: 0; width: 100% }
  .evidence { break-inside: avoid }
}
</style>
