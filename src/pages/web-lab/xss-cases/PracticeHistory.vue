<script setup lang="ts">
import { computed, ref } from 'vue'
import { History, ArrowRight, ArrowLeftRight } from 'lucide-vue-next'
import { historyLimit } from '../workbench'
import { compare, type RecordItem } from './useXssLesson'
import { eventLabel } from './catalog'

const props = defineProps<{ history: readonly RecordItem[] }>()
defineEmits<{ restore:[trial:RecordItem] }>()
const selected = ref(props.history.slice(0,2).reverse().map(r => r.number))
const pair = computed(() => selected.value.map(n => props.history.find(trial => trial.number === n)!))
const report = computed(() => pair.value.length === 2 ? compare(pair.value[0],pair.value[1]) : null)
function pick(n: number) {
  selected.value = selected.value.includes(n) ? selected.value.filter(id=>id!==n) : [...selected.value.slice(-1),n]
}
function list(trial: RecordItem) {
  return trial.result.checks.filter(c=>c.on).map(c=>c.title).join('、') || '未开启'
}
</script>
<template>
  <section class="log">
    <header><h3><History />实验记录</h3><span class="tip">本页保留最近 {{ historyLimit }} 次，刷新后清空</span></header>
    <div v-if="report" class="comparison" role="status">
      <header><strong>第 {{ pair[0].number }} 次 <ArrowRight /> 第 {{ pair[1].number }} 次</strong>
        <button @click="selected.reverse()"><ArrowLeftRight />交换顺序</button>
      </header>
      <div class="counts"><span v-for="[name,a,b] in report.counts" :key="name">{{ name }} <b>{{ a }}</b><ArrowRight /><b>{{ b }}</b></span></div>
      <p>{{ report.reason }}</p>
    </div>
    <p class="tip">{{ history.length < 2 ? '提交两次演练后，可在这里对比结果。' : '勾选两次实验进行对比。复用配置会载入当时的输入、数据和策略。' }}</p>
    <div v-if="history.length" class="scroll-table">
      <table aria-label="历次演练">
        <thead><tr><th>对比</th><th>输入与事件</th><th>防御策略</th><th>本次结果</th><th>配置</th></tr></thead>
        <tbody>
          <tr v-for="trial in history" :key="trial.number" :class="{chosen:selected.includes(trial.number)}">
            <td><label><input type="checkbox" :checked="selected.includes(trial.number)" :aria-label="'对比第'+trial.number+'次'" @change="pick(trial.number)" />#{{ trial.number }}</label></td>
            <td>{{ trial.result.value }}<small>{{ eventLabel(trial.result.scene, trial.result.event) }}</small>
              <small v-if="trial.result.board">{{ trial.result.author }} → {{ trial.result.viewer }} · {{ trial.result.saved ? '读取' : '发布' }}</small>
            </td>
            <td>{{ list(trial) }}</td>
            <td :class="{ risk:trial.result.affected }">{{ trial.result.stopped ? '入口拒绝' : trial.result.read ? '暴露 '+trial.result.leaked+' 项' : trial.result.notice ? '假通知' : trial.result.change ? trial.result.actual : trial.result.policy ? '策略拦截' : trial.result.text ? '安全展示' : '正常展示' }}</td>
            <td><button :aria-label="'复用第'+trial.number+'次配置'" @click="$emit('restore',trial)">复用</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
<style scoped src="../order-lesson/practice.css"></style>
<style scoped>
.log { display:grid; grid-template-columns:minmax(0,1fr); align-content:start; gap:12px; padding:var(--inset) }
header,h3,.counts,.counts span,label,strong { display:flex; align-items:center; gap:6px; flex-wrap:wrap }
header { justify-content:space-between }
h3 { font-size:calc(var(--body) + 2px); font-weight:650 }
h3 svg,strong { color:var(--lab-ink) }
.comparison { background:var(--lab-wash); padding:10px 14px; border-radius:10px; color:var(--lab-secondary); font-size:var(--minor) }
.counts { gap:10px 18px; margin-block:7px }
.chosen { background:var(--lab-soft) }
th,td { padding:9px 6px }
th:first-child,th:last-child { width:62px }
.risk { color:var(--lab-warn) }
small { display:block; color:var(--lab-muted); font-size:12px }
input[type=checkbox] { width:16px; height:16px; accent-color:var(--accent); appearance:auto; padding:0 }
label,input { cursor:pointer }
@media(max-width:620px) {
  table,tbody { display:block }
  thead { display:none }
  tr { display:grid; grid-template-columns:1fr 1fr; gap:6px; padding:10px; border-bottom:1px solid var(--lab-line) }
  td { border:0; padding:0 }
  td:nth-child(2) { grid-column:1/-1 }
  td:nth-child(3)::before { content:'防御 · ' }
  td:nth-child(4)::before { content:'结果 · ' }
  td:last-child { grid-area:1/2/2/3; justify-self:end }
}
</style>
