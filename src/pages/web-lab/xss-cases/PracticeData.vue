<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { Database, PencilLine, Plus, RotateCcw, Save, Trash2 } from 'lucide-vue-next'
import { entriesFor, validateEntries, type Entry } from './catalog'
import type { Lab } from './useXssLesson'

const props = defineProps<{ lab: Lab; editing: boolean }>()
const emit = defineEmits<{ editing: [value:boolean]; pick: [index:number] }>()
const { scene, rows, stored } = props.lab
const draft = ref<Entry[]>([])
const error = ref('')
const grid = ref<HTMLDivElement>()
const board = scene.id === 'board'
const columns = [
  { key:'value', title:scene.entry + (board ? '原文' : '名称') },
  { key:'original', title:scene.label },
  { key:'alternate', title:'模拟替换值' },
  ...(!board ? [{ key:'code' as const, title:scene.privateLabel }] : []),
] as const
function start(source: Entry[]) {
  draft.value = source.map(row => ({...row}))
  error.value = ''
  emit('editing', true)
}
function add() {
  if (!props.editing) start(rows.value)
  draft.value.push({ value:'',original:'',alternate:'',code:board ? scene.privateValue : '' })
  error.value = ''
  nextTick(() => grid.value?.querySelector<HTMLInputElement>('tbody tr:last-child input')?.focus())
}
function save() {
  error.value = validateEntries(draft.value)
  if (error.value) return
  props.lab.updateEntries(draft.value.map(row => ({
    value:row.value.trim(),original:row.original.trim(),alternate:row.alternate.trim(),code:row.code.trim(),
  })))
  emit('editing', false)
}
</script>
<template>
  <form @submit.prevent="save">
    <div class="toolbar">
      <h3><Database />{{ scene.entry }}示例</h3>
      <div>
        <button v-if="!editing" type="button" @click="start(rows)"><PencilLine />编辑数据</button>
        <button v-else type="button" @click="start(entriesFor(scene))"><RotateCcw />恢复示例</button>
        <button type="button" class="tint" @click="add"><Plus />新增{{ scene.entry }}</button>
      </div>
    </div>
    <div ref="grid" class="scroll-table" :class="{editing}">
      <table :aria-label="scene.entry + '示例数据'">
        <thead><tr><th v-for="column in columns" :key="column.key">{{ column.title }}</th><th v-if="editing" class="operation">操作</th></tr></thead>
        <tbody v-if="editing" @input="error = ''">
          <tr v-for="(row,index) in draft" :key="index">
            <td v-for="col in columns" :key="col.key">
              <label><span>{{ col.title }}</span>
                <input v-model="row[col.key]" :aria-label="'第' + (index+1) + '行' + col.title" :maxlength="col.key === 'value' ? 80 : 20"
                  autocomplete="off" :placeholder="col.title" />
              </label>
            </td>
            <td><button type="button" class="remove" :aria-label="'删除第' + (index+1) + '行'" @click="draft.splice(index,1); error=''"><Trash2 /></button></td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr v-for="(row,index) in rows" :key="index">
            <td><button type="button" class="pick" @click="emit('pick',index)">{{ row.value }}</button></td>
            <td>{{ row.original }}</td><td>{{ row.alternate }}</td><td v-if="!board">{{ row.code }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <template v-if="editing">
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="save"><button type="button" @click="emit('editing',false)">取消</button>
        <button type="submit" class="apply"><Save />保存数据</button>
      </div>
    </template>
    <template v-else>
      <p class="tip">点选第一列填入样本。{{ board ? '切换查看者可核对同一条留言在不同页面上的影响。' : '修改原始记录或模拟替换值，再用相同策略验证。' }}</p>
      <div v-if="stored && board" class="saved">上次保存的留言　{{ stored.value }}</div>
    </template>
  </form>
</template>
<style scoped src="../order-lesson/practice.css"></style>
<style scoped>
form { display:grid; grid-template-columns:minmax(0,1fr); gap:var(--gap); padding:var(--inset) }
.toolbar,.toolbar>div,.save,h3 { display:flex; align-items:center; flex-wrap:wrap; gap:7px }
.toolbar { justify-content:space-between }
.save { justify-content:flex-end }
h3 { font-size:calc(var(--body) + 2px); font-weight:650 }
h3 svg { color:var(--lab-ink) }
.pick { padding:0; text-align:left; background:none; color:var(--lab-ink); overflow-wrap:anywhere }
.pick:hover { text-decoration:underline }
.remove,[role=alert] { color:var(--lab-warn) }
.operation { width:58px }
.editing td { padding:6px }
label span { display:none }
.saved { padding:10px; font-size:var(--minor); overflow-wrap:anywhere; background:var(--lab-wash); border-radius:9px }
@media(max-width:620px) {
  .editing table,.editing tbody { display:block }
  .editing thead { display:none }
  .editing tr { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); align-items:end; border-bottom:1px solid var(--lab-line); padding:6px }
  .editing td { display:block; padding:4px; border:none }
  label span { display:block; margin-bottom:3px }
}
</style>
