<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { Database, PencilLine, Plus, RotateCcw, Save, Trash2 } from 'lucide-vue-next'
import { people } from '../workbench'
import { orders, type Order } from './lesson'
import { validateRows, type EditableOrder } from './practice'

const props = defineProps<{ rows: readonly Order[]; editing: boolean }>()
const emit = defineEmits<{ editing: [value: boolean]; save: [rows: Order[]]; pick: [id: string] }>()
const draft = ref<(EditableOrder & { uid: number })[]>([])
const error = ref('')
const grid = ref<HTMLElement>()
let serial = 0
function start(source: readonly Order[]) {
  error.value = ''
  draft.value = source.map(row => ({ ...row, amount: String(row.amount), uid: ++serial }))
  emit('editing', true)
}
function add() {
  if (!props.editing) start(props.rows)
  draft.value.push({ id: '', product: '', owner: 0, amount: '', uid: ++serial })
  error.value = ''
  nextTick(() => grid.value?.querySelector<HTMLInputElement>('tbody tr:last-child input')?.focus())
}
function save() {
  const check = validateRows(draft.value)
  if (!check.database) {
    error.value = check.error
    return
  }
  emit('save', check.database)
  emit('editing', false)
}
</script>

<template>
  <form class="data" @submit.prevent="save">
    <div class="bar">
      <h3><Database />模拟订单表 <small>{{ editing ? draft.length : rows.length }} 笔</small></h3>
      <div class="buttons">
        <button v-if="!editing" type="button" @click="start(rows)"><PencilLine />编辑数据</button>
        <button v-else type="button" @click="start(orders)"><RotateCcw />恢复示例</button>
        <button class="tint" type="button" @click="add"><Plus />新增订单</button>
      </div>
    </div>
    <div ref="grid" class="scroll-table" :class="{ editing }">
      <table aria-label="模拟订单数据">
        <thead><tr><th>订单号</th><th>购买人</th><th>商品</th><th>金额（元）</th><th v-if="editing">操作</th></tr></thead>
        <tbody v-if="editing" @input="error = ''">
          <tr v-for="(row,i) in draft" :key="row.uid">
            <td><input v-model="row.id" :aria-label="'第' + (i+1) + '行订单号'" placeholder="订单号" autocomplete="off" /></td>
            <td><select v-model="row.owner" :aria-label="'第' + (i+1) + '行购买人'">
              <option v-for="(name, index) in people" :key="name" :value="index">{{ name }}</option>
            </select></td>
            <td><input v-model="row.product" :aria-label="'第' + (i+1) + '行商品'" placeholder="商品名" autocomplete="off" /></td>
            <td><input v-model="row.amount" :aria-label="'第' + (i+1) + '行金额'" placeholder="0.00" inputmode="decimal" autocomplete="off" /></td>
            <td><button class="remove" :aria-label="'删除第' + (i+1) + '行'" type="button" @click="draft.splice(i,1); error = ''"><Trash2 /></button></td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr v-for="row in rows" :key="row.id">
            <td><button type="button" class="number" :aria-label="'填入订单号 ' + row.id" @click="emit('pick', row.id)">{{ row.id }}</button></td>
            <td>{{ people[row.owner] }}</td><td>{{ row.product }}</td>
            <td>¥{{ row.amount.toLocaleString('zh-CN') }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!(editing ? draft : rows).length" class="no-rows">还没有订单，可点击“新增订单”。</p>
    </div>
    <template v-if="editing">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="buttons end">
        <button type="button" @click="emit('editing', false)">取消</button>
        <button class="apply" type="submit"><Save />保存数据</button>
      </div>
    </template>
    <p class="tip" v-else>点订单号可直接填入。试试让两位同学购买同一种商品，再比较查询结果。</p>
  </form>
</template>

<style scoped src="./practice.css"></style>
<style scoped>
.data { display:flex; flex-direction:column; gap:var(--gap); padding:var(--inset) }
.bar,.buttons,h3 { display:flex; align-items:center; gap:9px; flex-wrap:wrap }
.bar { justify-content:space-between }
h3 { font-size:calc(var(--body) + 2px); font-weight:670 }
h3 svg { color:var(--lab-ink) }
h3 small { font-weight:500; font-size:var(--minor); color:var(--lab-muted) }
.number { display:inline; padding:0; color:var(--lab-ink); font-weight:650; overflow-wrap:anywhere; text-align:left; background:transparent }
.number:hover { text-decoration:underline }
.editing td { padding:6px; text-align:center }
.editing th { padding-inline:7px }
.editing th:last-child { width:54px; text-align:center }
.editing .remove { color:var(--lab-warn); background:none; border:0; padding:7px }
.editing .remove:hover { background:var(--lab-error-bg) }
.end { justify-content:flex-end }
.error { color:var(--lab-warn); font-size:var(--minor) }
.no-rows { padding:26px 12px; color:var(--lab-muted); text-align:center }
@media(max-width:620px) {
  .editing table,.editing tbody { display:block }
  .editing thead { display:none }
  .editing tr { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr) 38px; align-items:center; padding:6px; border-bottom:1px solid var(--lab-line) }
  .editing td { display:block; border:0; padding:3px }
  .editing td:last-child { grid-area:1/3/3/4 }
  .editing td:before { display:block; text-align:left; color:var(--lab-muted); font-size:12px; margin-bottom:2px }
  .editing td:first-child:before { content:'订单号' }
  .editing td:nth-child(2):before { content:'购买人' }
  .editing td:nth-child(3):before { content:'商品' }
  .editing td:nth-child(4):before { content:'金额（元）' }
  .bar .buttons { gap:5px }
}
</style>
