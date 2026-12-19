<script setup lang="ts">
import { computed } from 'vue'
import { LockKeyhole } from 'lucide-vue-next'
import { scenarios, type CampusCase } from './catalog'
import type { CampusResult } from './simulate'
import PlaybackHeader from './PlaybackHeader.vue'
import QueryStructure from './QueryStructure.vue'
import BindingSteps from './BindingSteps.vue'
import { bindingFor } from './binding'

const props = defineProps<{ id: CampusCase; result: CampusResult; step: number; empty: boolean; playing: boolean }>()
const emit = defineEmits<{ play: []; pause: []; seek: [step: number] }>()
const config = computed(() => scenarios[props.id])
const binding = computed(() => bindingFor(props.result))
const ready = computed(() => props.step >= 2)
const done = computed(() => props.step === 3)
const showingError = computed(() => props.result.card.kind === 'library' && props.result.card.error)
const protectedAction = computed(() => {
  const card = props.result.card
  return card.kind === 'grades' ? card.denied : card.kind === 'library' && card.redacted
})
const exposed = computed(() => {
  const card = props.result.card
  return card.kind === 'grades' ? card.changed : card.kind === 'library' && card.error && !card.redacted
})
const outgoing = { grades: '核对最终成绩', enrollment: '计算余量', library: '返回读者' }
const firstTitle = computed(() => {
  if (binding.value) return '参数化查询'
  if (!props.result.event || props.id === 'enrollment') return '生成查询'
  return props.id === 'grades' ? '解析查分请求' : '检查书名边界'
})
</script>

<template>
  <section class="trace sheet" aria-label="查询过程">
    <PlaybackHeader :playing="playing" :step="step" :blocked="result.stopped || empty"
      @play="emit('play')" @pause="emit('pause')" @seek="emit('seek', $event)" />
    <p v-if="empty" class="stop">请填写{{ config.field }}，再查看查询过程。</p>
    <div v-else-if="result.stopped" class="stop">
      <LockKeyhole /><strong>未进入数据库</strong>
      <p>{{ result.summary.note }}</p>
    </div>
    <div v-else class="steps" :class="{ parameterized: binding }">
      <section :class="{ current: step === 1 }">
        <div class="line">
          <h3><i>1</i>{{ firstTitle }}</h3>
          <small v-if="binding">按{{ config.field }}精确匹配</small>
          <small v-else-if="id === 'library'">「 」表示书名值的边界</small>
          <small v-else-if="id === 'grades' && result.event">SQL 操作示意 · 1 项 → 2 项</small>
          <small v-else>SQL 结构示意</small>
        </div>
        <BindingSteps v-if="binding" :binding="binding" :step="step">
          <template v-if="result.event" #before>
            <template v-if="result.card.kind === 'grades'">读取 <bdi>{{ result.input }}</bdi> 的成绩 <mark>＋ 拟写入 {{ result.card.proposed }} 分</mark></template>
            <template v-else-if="result.card.kind === 'library'">书名「<bdi>{{ result.input }}</bdi> <mark>缺少结束标记 」</mark></template>
            <template v-else>按活动名称匹配 <mark>未检查报名状态</mark></template>
          </template>
        </BindingSteps>
        <QueryStructure v-else-if="id !== 'enrollment'" :result="result" />
        <template v-else>
          <div class="code-box">
            <div v-if="result.card.kind === 'enrollment' && result.card.filtered" class="code-line bound">
              <span>数据来源</span>
              <code>FROM signups → <mark>FROM confirmed_signups</mark></code>
            </div>
            <div class="code-line">
              <span>原始 SQL</span>
              <code><b>WHERE</b> {{ config.column }} = <bdi>「{{ result.input }}」</bdi> AND 已确认</code>
            </div>
            <div v-if="result.event" class="code-line prior">
              <span>注入后 SQL</span>
              <code><b>WHERE</b> {{ config.column }} = <bdi>「{{ result.input }}」</bdi>
                <mark>AND 已确认</mark></code>
            </div>
          </div>
          <p class="explain" :class="{ changed: result.altered }">{{ result.explanation }}</p>
        </template>
      </section>
      <section :class="{ current: step === 2, waiting: !ready }">
        <div class="line">
          <h3><i>2</i>{{ result.stage }}</h3>
          <small :class="{ pass: ready && protectedAction, danger: ready && exposed }">{{ ready ? result.hint : '等待处理' }}</small>
        </div>
        <div class="records">
          <table :aria-label="result.stage">
            <thead><tr><th v-for="label in result.headers" :key="label">{{ label }}</th></tr></thead>
            <tbody>
              <tr v-for="row in result.rows" :key="row.cells[0]" :class="ready && row.state ? done ? row.state : 'match' : ''">
                <td v-for="(cell, i) in row.cells" :key="i" :class="{ proposal: i === 3 && id === 'grades' && cell !== '—' && ready }">{{ ready || (!showingError && i < row.cells.length - 1) ? cell : '—' }}</td>
                <td><span :class="{ outcome: done && row.state && id === 'grades' }">{{ done ? row.outcome : '—' }}</span></td>
              </tr>
              <tr v-if="!result.rows.length"><td :colspan="result.headers.length" class="no-rows">{{ ready ? '活动未匹配，没有可统计的报名记录' : '等待查询' }}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section class="line outgoing" :class="{ waiting: !done }">
        <h3><i>3</i>{{ outgoing[id] }}</h3>
        <p :class="{ pass: done && protectedAction, danger: done && exposed }">{{ done ? result.final : '等待处理完成' }}</p>
      </section>
    </div>
  </section>
</template>

<style scoped src="./trace.css"></style>
<style scoped>
.no-rows { padding:24px; text-align:center; white-space:normal }
.outgoing h3 { flex:none }
.code-line mark { margin-left:5px }
.line .pass { color:var(--lab-success); font-weight:600 }
.line .danger { color:var(--lab-warn); font-weight:600 }
.denied td.proposal { text-decoration:line-through; color:var(--lab-muted) }
.outcome { font-weight:750 }
.steps .line { flex-wrap:wrap; gap:4px 8px }
@media(max-width:620px) {
  .code-line mark { margin-left:0 }
  th,td { white-space:normal; overflow-wrap:anywhere }
}
</style>
