<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, Copy, History, ArrowLeftRight } from 'lucide-vue-next'
import { people, historyLimit } from '../workbench'
import { compareTrials, queryLabel, strategyNames, type Trial } from './practice'
import type { Order } from './lesson'

const props = defineProps<{ history: readonly Trial[] }>()
const emit = defineEmits<{ restore: [trial: Trial] }>()
const selected = ref(props.history.slice(0,2).reverse().map(t => t.number))
const pair = computed(() => selected.value.map(n => props.history.find(t => t.number === n)).filter((t): t is Trial => !!t))
const report = computed(() => pair.value.length === 2 ? compareTrials(pair.value[0], pair.value[1]) : null)
function pick(n: number) {
  const ids = selected.value
  selected.value = ids.includes(n) ? ids.filter(id => id !== n) : [...ids.slice(-1), n]
}
function describe(row?: Order) {
  return row ? people[row.owner] + ' · ' + row.product + ' · ¥' + row.amount.toLocaleString('zh-CN') : '无'
}
</script>

<template>
  <section class="log" aria-label="实验记录与对比">
    <div class="line">
      <h3><History />实验记录</h3>
      <span class="tip">本页保留最近 {{ historyLimit }} 次，刷新后清空</span>
    </div>
    <p v-if="!history.length" class="empty">提交查询后，这里会记录每次实验的条件和结果。</p>
    <template v-else>
      <div v-if="report" class="comparison" role="status">
        <div class="line">
          <strong>第 {{ pair[0].number }} 次 <ArrowRight /> 第 {{ pair[1].number }} 次</strong>
          <button type="button" @click="selected.reverse()"><ArrowLeftRight />交换顺序</button>
        </div>
        <div class="counts">
          <span v-for="item in report.counts" :key="item.label">
            {{ item.label }} <b>{{ item.before }}</b><ArrowRight /><b>{{ item.after }}</b>
          </span>
        </div>
        <p><b :class="{ risk: report.counts[2].diff > 0, safe: report.counts[2].diff < 0 }">{{ report.conclusion }}。</b>{{ report.reason }}</p>
        <details v-if="report.changes.length" :key="selected.join('-')">
          <summary>查看 {{ report.changes.length }} 笔订单变化</summary>
          <p v-for="change in report.changes" :key="change.id"><b>{{ change.id }}</b>　{{ describe(change.before) }} → {{ describe(change.after) }}</p>
        </details>
      </div>
      <p class="tip">{{ history.length === 1 ? '再提交一次，即可对比两次实验。' : '勾选两次实验进行对比。复用会载入当时的订单表、输入和防御策略。' }}</p>
      <div class="scroll-table">
        <table aria-label="历次查询">
          <thead><tr><th>对比</th><th>身份与输入</th><th>防御策略</th><th>匹配</th><th>返回</th><th>泄露</th><th>配置</th></tr></thead>
          <tbody>
            <tr v-for="trial in history" :key="trial.number" :class="{ chosen: selected.includes(trial.number) }">
              <td><label><input type="checkbox" :aria-label="'对比第' + trial.number + '次'" :checked="selected.includes(trial.number)" @change="pick(trial.number)" />#{{ trial.number }}</label></td>
              <td>{{ trial.result.actor }} · {{ trial.input.id }}<small>{{ trial.input.product ? '商品为' + trial.input.product : '仅按编号' }} · {{ trial.database.length }} 笔订单</small></td>
              <td>{{ strategyNames(trial) }}<small>{{ queryLabel(trial) }}</small></td>
              <td>{{ trial.result.matches.length }}</td><td>{{ trial.result.shown.length }}</td>
              <td :class="{ risk: trial.result.leaks.length }">{{ trial.result.leaks.length }}</td>
              <td><button type="button" :aria-label="'复用第' + trial.number + '次配置'" @click="emit('restore', trial)"><Copy />复用</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<style scoped src="./practice.css"></style>
<style scoped>
.log { display:grid; gap:12px; grid-template-columns:minmax(0,1fr); padding:var(--gap) var(--inset); align-content:start }
h3,.line,.line strong,.counts,.counts span,label { display:flex; align-items:center; gap:7px }
h3 { font-size:calc(var(--body) + 2px); font-weight:650 }
.line { flex-wrap:wrap; justify-content:space-between }
h3 svg,.line strong,summary { color:var(--lab-ink) }
.empty { text-align:center; color:var(--lab-muted); margin:50px 0 }
.comparison { background:var(--lab-wash); padding:10px 15px 13px; border-radius:12px; font-size:var(--minor); color:var(--lab-secondary) }
.comparison p { overflow-wrap:anywhere }
.comparison .line button { padding:3px 6px; color:var(--lab-ink) }
.counts { gap:10px 28px; margin:7px 0; flex-wrap:wrap }
.counts b { font-size:1.15em }
summary { cursor:pointer; margin-top:7px }
details p { padding-top:5px }
.chosen { background:var(--lab-soft) }
small { display:block; color:var(--lab-muted); font-size:12px; margin-top:3px }
th,td { padding:8px 4px }
th:first-child,td:first-child { padding-left:9px; width:68px }
th:nth-child(2) { width:30% }
th:nth-child(3) { width:24% }
th:nth-last-child(-n+4),td:nth-last-child(-n+4) { text-align:center }
th:last-child { width:74px }
.risk { color:var(--lab-warn); font-weight:650 }
.safe { color:var(--lab-success) }
label { cursor:pointer; font-weight:600 }
input[type=checkbox] { appearance:auto; width:16px; height:16px; cursor:pointer; accent-color:var(--accent); padding:0; flex:none }
td button { font-size:12px; padding:5px; white-space:nowrap }
@media(max-width:1150px) {
  th:last-child { width:50px }
  th:first-child { width:60px }
  td button svg { display:none }
  th:nth-child(2) { width:26% }
}
@media(max-width:620px) {
  table,tbody { display:block }
  thead { display:none }
  tr { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); padding:10px; gap:6px; border-bottom:1px solid var(--lab-line) }
  td,td:first-child { padding:0; border:0; width:auto }
  td:nth-child(2),td:nth-child(3) { grid-column:1 / -1 }
  td:last-child { grid-area:1/3/2/4; justify-self:end }
  td:nth-child(4)::before { content:'匹配 ' }
  td:nth-child(5)::before { content:'返回 ' }
  td:nth-child(6)::before { content:'泄露 ' }
  .counts { gap:5px 12px }
  .counts span { gap:3px }
  .counts svg { width:14px; height:14px }
  .comparison { padding:10px }
}
</style>
