<script setup lang="ts">
import { computed } from 'vue'
import { Check, LockKeyhole, Minus, ShieldCheck, TriangleAlert } from 'lucide-vue-next'
import PlaybackHeader from '../sql-cases/PlaybackHeader.vue'
import BindingSteps from '../sql-cases/BindingSteps.vue'
import { bindingFor } from '../sql-cases/binding'
import type { Outcome } from './lesson'

const props = defineProps<{
  result: Outcome
  control: Outcome
  playing: boolean
  empty: boolean
  step: number
}>()
const emit = defineEmits<{ play: []; pause: []; seek: [step: number] }>()
const binding = computed(() => bindingFor(props.result))
const rowsReady = computed(() => props.step >= 2 && !props.empty && !props.result.stopped)
const returned = computed(() => rowsReady.value && props.step === 3)
const description = computed(() => {
  const { query, expanded } = props.result
  if (expanded && props.result.restricted) return '访问授权不改变 SQL。先按编号或商品匹配，返回前再核对订单归属。'
  if (expanded) return '程序拼接查询时，误把「' + query.term + '」当成了筛选条件。编号或商品符合一项就会匹配。'
  return '只按订单号精确匹配。商品和购买人都不参与筛选。'
})
</script>

<template>
  <section class="trace sheet" aria-label="查询过程">
    <PlaybackHeader :playing="playing" :step="step" :blocked="result.stopped || empty"
      @play="emit('play')" @pause="emit('pause')" @seek="emit('seek', $event)" />
    <p v-if="empty" class="stop">请在商城填写订单号，再查看查询过程。</p>
    <div v-else-if="result.stopped" class="stop">
      <LockKeyhole /><strong>长度校验未通过</strong>
      <p>共 {{ result.size }} 个字符，最多允许 16 个。没有生成 SQL，也没有读取任何订单。</p>
    </div>
    <div v-else class="steps" :class="{ parameterized: binding }">
      <section :class="{ current: step === 1 }">
        <div class="line">
          <h3><i>1</i>{{ binding ? '参数化查询' : '生成查询' }}</h3>
          <small v-if="binding">{{ control.expanded ? '2 个筛选条件 → 1 个' : '按订单号精确匹配' }}</small>
          <small v-else>SQL 结构示意</small>
        </div>
        <BindingSteps v-if="binding" :binding="binding" :step="step">
          <template v-if="control.expanded" #before>
            <code><b>WHERE</b> order_id = <bdi>「{{ result.query.value }}」</bdi> <mark class="removed">OR product =「{{ control.query.term }}」</mark></code>
          </template>
        </BindingSteps>
        <template v-else>
          <div class="code-box">
            <div class="code-line">
              <span>原始 SQL</span>
              <code><b>WHERE</b> order_id = <bdi>「{{ result.query.value }}」</bdi></code>
            </div>
            <div v-if="control.expanded" class="code-line">
              <span>注入后 SQL</span>
              <code><b>WHERE</b> order_id = <bdi>「{{ result.query.value }}」</bdi> <mark>OR product =「{{ control.query.term }}」</mark></code>
            </div>
          </div>
          <p class="explain" :class="{ changed: result.expanded }">{{ description }}</p>
        </template>
      </section>
      <section :class="{ current: step === 2, waiting: !rowsReady }">
        <div class="line">
          <h3><i>2</i>匹配订单</h3>
          <small v-if="rowsReady">匹配 <b>{{ result.matches.length }}</b> / {{ result.rows.length }} 笔</small>
          <small v-else>等待查询</small>
        </div>
        <div class="records">
          <table aria-label="模拟订单表">
            <thead><tr><th>订单号</th><th>购买人</th><th>商品</th><th class="money">金额</th><th>匹配原因</th><th>返回结果</th></tr></thead>
            <tbody>
              <tr v-for="row in result.rows" :key="row.id" :class="{
                match: rowsReady && row.matched, leak: returned && row.leak, denied: returned && row.denied,
              }">
                <td>{{ row.id }}</td><td>{{ row.name }}</td><td>{{ row.product }}</td>
                <td class="money">¥{{ row.amount.toLocaleString('zh-CN') }}</td>
                <td>{{ rowsReady ? (binding && !row.matched ? '编号不同' : row.reason) : '—' }}</td>
                <td><span v-if="returned && row.leak"><TriangleAlert />泄露</span>
                  <span v-else-if="returned && row.denied"><ShieldCheck />拦下</span>
                  <span v-else-if="returned && row.visible"><Check />返回</span>
                  <span v-else><Minus /></span>
                </td>
              </tr>
              <tr v-if="!result.rows.length"><td colspan="6">模拟订单表为空</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section class="line outgoing" :class="{ waiting: !returned }">
        <h3><i>3</i>{{ result.restricted ? '核对归属' : '返回商城' }}</h3>
        <p v-if="!returned">等待匹配完成</p>
        <p v-else-if="binding && !result.matches.length">未找到编号为「<bdi>{{ binding.value }}</bdi>」的订单，返回 0 笔</p>
        <p v-else-if="!result.matches.length">没有匹配记录，返回 0 笔</p>
        <p v-else-if="result.restricted">拦下 {{ result.denied.length }} 笔他人订单，返回 {{ result.shown.length }} 笔</p>
        <p v-else>未核对归属，返回全部 {{ result.shown.length }} 笔</p>
      </section>
    </div>
  </section>
</template>

<style scoped src="../sql-cases/trace.css"></style>
<style scoped>
.records { max-height:310px; overflow:auto }
.records th { position:sticky; top:0 }
.records td { white-space:normal; overflow-wrap:anywhere }
.records td:first-child,.records td:nth-child(3) { max-width:9em }
.code-line mark,.removed { max-width:100%; overflow-wrap:anywhere }
.removed { text-decoration:line-through }
.records .money { text-align:right; font-variant-numeric:tabular-nums; padding-right:18px }
.outgoing h3 { flex:none }
.outgoing p { overflow-wrap:anywhere }
.parameterized>section:first-child>.line { flex-wrap:wrap }
@media(max-width:1080px) {
  .records .money { padding-right:8px }
}
@media(max-width:620px) {
  .records .money { text-align:center; padding-right:2px; max-width:6.4em }
  .records td span { gap:1px }
  .records :is(th,td) { white-space:normal }
  .records td:first-child,.records td:nth-child(3) { max-width:4em }
}
@media(max-width:369px) {
  .records :is(th,td) { padding-inline:1px; font-size:11px }
  .records td span svg:not(.lucide-minus) { display:none }
}
</style>
