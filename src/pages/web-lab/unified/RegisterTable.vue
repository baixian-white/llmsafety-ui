<script setup lang="ts">
import { computed } from 'vue'
import { PencilLine, Database } from 'lucide-vue-next'
import type { Lab } from './useLab'

const props = defineProps<{ lab: Lab }>()
defineEmits<{ edit: [] }>()
const { rows, entry, result, done, free, select, sample, staged, usingSaved, preview } = props.lab
const focus = computed(() => (free.value ? sample.value.id : entry.value.id))
const lines = computed(() =>
  rows.value.map((row) => {
    const r = done.value && result.value
    const saved = staged.value?.id === row.id || (usingSaved.value && row.id === sample.value.id)
    let state = saved ? 'match' : '',
      tag = saved ? '已存' : ''
    if (r && !r.stopped) {
      const target = r.entry.id === row.id
      const includes = (list: typeof r.shown) => list.some((item) => item.id === row.id)
      if (r.report && includes(r.report.excess)) {
        state = 'leak'
        tag = '多计'
      } else if (r.sql && includes(r.foreign)) {
        state = 'leak'
        tag = '越权'
      } else if (r.sql && includes(r.denied)) {
        state = 'denied'
        tag = '拦下'
      } else if (r.sql && r.written && target) {
        state = 'leak'
        tag = '改分'
      } else if (r.sql && r.requested && target) {
        state = 'denied'
        tag = '拒写'
      } else if (r.sql && includes(r.affectedRows)) {
        state = 'match'
        tag = r.report ? '计入' : '匹配'
      } else if (!r.sql && target && r.matchedCourse) {
        const changed = (r.k === 'rich' && r.text) || (r.dom && r.minimized)
        state = r.impact ? 'leak' : changed ? 'changed' : r.req.incident ? 'denied' : 'match'
        tag = r.impact
          ? r.fake
            ? '通知'
            : r.changed
              ? '地点'
              : '资料'
          : changed
            ? r.dom
              ? '隐藏'
              : '纯文本'
            : r.req.incident
              ? '保护'
              : '展示'
      }
    }
    const note = r && r.record?.id === row.id ? r.record.note : saved ? preview.value.submitted : row.note
    const score = r && r.written && row.id === r.entry.id ? r.proposal : row.score
    return { row, state, tag, note, score }
  }),
)
</script>
<template>
  <div class="register">
    <div class="heading">
      <strong
        ><Database />课程报名表 <small>{{ rows.length }} 条</small></strong
      >
      <button type="button" @click="$emit('edit')"><PencilLine />编辑数据</button>
    </div>
    <div class="records">
      <table aria-label="课程报名表">
        <thead>
          <tr>
            <th>报名号</th>
            <th>学生</th>
            <th>课程</th>
            <th>教室</th>
            <th>金额</th>
            <th>成绩</th>
            <th>留言</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ row, state, tag, note, score } in lines"
            :key="row.id"
            :class="state"
            :data-picked="focus === row.id"
          >
            <td>
              <button class="pick" :aria-label="'选用报名记录 ' + row.id" @click="select(row.id)">{{ row.id }}</button
              ><small v-if="tag">{{ tag }}</small>
            </td>
            <td>{{ row.name }}</td>
            <td>{{ row.course }}</td>
            <td>{{ row.room }}</td>
            <td>¥{{ row.amount.toLocaleString('zh-CN') }}</td>
            <td data-field="成绩">
              <del v-if="score !== row.score">{{ row.score }}</del
              >{{ score }}
            </td>
            <td data-field="留言">{{ note }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>点击报名号切换记录</p>
  </div>
</template>
<style scoped src="../sql-cases/trace.css"></style>
<style scoped>
.register {
  min-width: 0;
}
del {
  color: var(--lab-muted);
  margin-right: 5px;
  font-weight: 400;
}
.changed {
  color: var(--amber);
  background: var(--sand);
}
.heading,
.heading strong,
.heading button {
  display: flex;
  align-items: center;
  gap: 6px;
}
.heading {
  justify-content: space-between;
  flex-wrap: wrap;
}
.heading button {
  background: var(--lab-soft);
  color: var(--lab-ink);
  font-weight: 600;
  font-size: var(--minor);
  padding: 4px 9px;
  border-radius: 7px;
}
.heading strong svg {
  color: var(--lab-ink);
}
.heading button svg {
  width: 15px;
  height: 15px;
}
.records {
  max-height: 242px;
  overflow: auto;
  margin-top: 6px;
}
td[data-field='留言'] {
  white-space: pre-wrap;
}
table {
  width: 100%;
  table-layout: fixed;
}
th,
td {
  padding: 7px 5px;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: left;
  font-size: var(--minor);
  font-variant-numeric: tabular-nums;
}
th {
  position: sticky;
  top: 0;
  z-index: 1;
}
th:first-child {
  width: 14%;
}
th:nth-child(2) {
  width: 9%;
}
th:nth-child(3) {
  width: 16%;
}
th:nth-child(4) {
  width: 15%;
}
th:nth-child(5) {
  width: 11%;
}
th:nth-child(6) {
  width: 8%;
}
th:last-child {
  text-align: left;
}
td:first-child,
th:first-child {
  padding-left: 9px;
}
td small {
  margin-left: 4px;
  color: inherit;
  font-size: 11px;
}
.pick {
  font-weight: 650;
  color: var(--lab-ink);
  text-decoration: underline;
  text-underline-offset: 3px;
  text-decoration-color: var(--lab-tint);
}
.leak .pick,
.denied .pick {
  color: inherit;
}
[data-picked='true'] td:first-child {
  box-shadow: inset 3px 0 var(--lab-purple);
}
p {
  color: var(--lab-muted);
  font-size: 12px;
  margin: 5px 0 0;
}
@media (max-width: 1199px) {
  th,
  td {
    font-size: 12px;
    padding: 5px 4px;
  }
  td small {
    display: block;
    margin: 0;
  }
}
@media (max-width: 1080px) {
  table {
    min-width: 572px;
  }
}
@media (max-height: 820px) {
  .records {
    max-height: 190px;
  }
}
@media (max-width: 620px) {
  .records {
    max-height: 275px;
  }
  table {
    min-width: 0;
  }
  thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  tbody {
    display: grid;
  }
  tbody tr {
    display: grid;
    grid-template-columns: 1fr 0.75fr 1.25fr;
    padding: 5px 6px;
    align-items: center;
  }
  tr + tr {
    border-top: 1px solid var(--lab-line);
  }
  td {
    border: 0;
    padding: 3px 5px;
    min-width: 0;
  }
  td small {
    display: inline;
    margin-left: 4px;
  }
  td:last-child {
    grid-column: 1/-1;
  }
  td[data-field]::before {
    content: attr(data-field) '　';
    font-weight: 400;
    color: var(--lab-muted);
  }
}
</style>
