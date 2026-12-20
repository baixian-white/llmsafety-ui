<script setup lang="ts">
import { ref } from 'vue'
import { Plus, Trash2, X } from 'lucide-vue-next'
import { initialRows, labels, validateRows, type Entry } from './catalog'

const emit = defineEmits<{ save: [rows: Entry[]] }>()
const dialog = ref<HTMLDialogElement>()
const draft = ref<Entry[]>([])
const columns = Object.keys(labels) as (keyof Entry)[]
const error = ref('')
function open(rows: Entry[]) {
  draft.value = rows.map((row) => ({ ...row }))
  error.value = ''
  dialog.value?.showModal()
}
function add() {
  error.value = ''
  draft.value.push({ id: '', name: '', course: '', room: '', amount: 0, score: 0, note: '' })
}
function removeRow(index: number) {
  draft.value.splice(index, 1)
  error.value = ''
}
function restoreExamples() {
  draft.value = initialRows()
  error.value = ''
}
function save() {
  const rows = draft.value.map((row) => ({
    ...row,
    id: row.id.trim().toUpperCase(),
    name: row.name.trim(),
    course: row.course.trim(),
    room: row.room.trim(),
    note: row.note.trim(),
  }))
  error.value = validateRows(rows)
  if (error.value) return
  emit('save', rows)
  dialog.value?.close()
}
defineExpose({ open })
</script>
<template>
  <dialog ref="dialog" aria-labelledby="editor-title">
    <form @submit.prevent="save" novalidate @input="error = ''">
      <header>
        <h2 id="editor-title">编辑课程报名表</h2>
        <button type="button" aria-label="关闭编辑" @click="dialog?.close()"><X /></button>
      </header>
      <p>八个案例共用这份数据。保存后重新提交即可验证，刷新页面将恢复示例数据。</p>
      <div class="list">
        <div v-for="(row, index) in draft" :key="index" class="fields">
          <label v-for="col in columns" :key="col">
            <span>{{ labels[col] }}</span>
            <input
              v-if="col === 'amount' || col === 'score'"
              type="number"
              v-model.number="row[col]"
              min="0"
              :step="col === 'amount' ? 0.01 : 1"
              :aria-label="'第' + (index + 1) + '行' + labels[col]"
            />
            <input
              v-else
              v-model="row[col]"
              :maxlength="col === 'note' ? 80 : col === 'id' ? 4 : 30"
              :aria-label="'第' + (index + 1) + '行' + labels[col]"
              :placeholder="col === 'id' ? 'A101' : labels[col]"
            />
          </label>
          <button type="button" :aria-label="'删除第' + (index + 1) + '行'" @click="removeRow(index)">
            <Trash2 />
          </button>
        </div>
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <footer>
        <button type="button" @click="add"><Plus />添加记录</button>
        <button type="button" @click="restoreExamples">恢复示例</button>
        <button type="button" @click="dialog?.close()">取消</button>
        <button class="save" type="submit">保存数据</button>
      </footer>
    </form>
  </dialog>
</template>
<style scoped src="./modal.css"></style>
<style scoped>
dialog {
  --modal-width: 1120px;
}
.list {
  overflow: auto;
  margin-block: 16px;
  max-height: 55vh;
}
.fields {
  display: grid;
  grid-template-columns: 0.72fr 0.95fr 1.45fr 1.25fr 1fr 0.8fr 2fr auto;
  gap: 8px;
  align-items: end;
  padding: 6px 0;
}
label {
  display: grid;
  min-width: 0;
  gap: 6px;
  font-size: var(--minor);
}
.fields:not(:first-child) span {
  display: none;
}
input {
  border-radius: 7px;
  border: 1px solid var(--lab-line);
  min-width: 0;
  padding: 8px;
  color: inherit;
  background: var(--lab-wash);
  width: 100%;
}
input:focus {
  outline: 2px solid var(--lab-purple);
  outline-offset: -2px;
}
.fields button,
.error {
  color: var(--lab-warn);
}
footer button:nth-child(2) {
  margin-right: auto;
}
footer .save {
  background: var(--accent);
  color: white;
}
@media (max-width: 880px) {
  .fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-bottom: 10px;
    border-bottom: 1px solid var(--lab-line);
  }
  .fields:not(:first-child) span {
    display: block;
  }
  footer button {
    padding: 6px;
  }
}
</style>
