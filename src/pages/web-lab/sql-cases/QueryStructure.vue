<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, Check, FilePenLine, Plus, X } from 'lucide-vue-next'
import type { CampusResult } from './simulate'

const props = defineProps<{ result: CampusResult }>()
const card = computed(() => props.result.card)
const grades = computed(() => card.value.kind === 'grades')
// Normal and anomalous rows share the same value. The event only changes
// the operation diagram. All supplied text is rendered through interpolation.
const lines = computed(() => {
  const rows = [{ label: '原始 SQL', mode: 'original' }]
  if (props.result.event) rows.push({ label: '注入后', mode: 'event' })
  return rows
})
</script>

<template>
  <div class="structure" :class="{ library: !grades }">
    <div v-for="line in lines" :key="line.mode" class="operation" :data-mode="line.mode">
      <span class="row-label">{{ line.label }}</span>
      <div class="blocks">
        <template v-if="card.kind === 'grades'">
          <span class="read"><b>SELECT</b> score</span>
          <span class="condition">课程号 <bdi>{{ result.input }}</bdi></span>
          <span v-if="line.mode === 'event'" class="addition">
            <Plus aria-label="新增操作" />
            <span class="write"><FilePenLine aria-hidden="true" />拟写入 <bdi>{{ result.input }}</bdi><ArrowRight aria-hidden="true" />{{ card.proposed }} 分</span>
          </span>
          <span v-else class="other">只读取成绩</span>
        </template>
        <template v-else-if="card.kind === 'library'">
          <span class="read"><b>WHERE</b> title =</span>
          <span class="value">
            <span class="edge" aria-label="书名开始">「</span>
            <bdi>{{ result.input }}</bdi>
            <span v-if="line.mode === 'event'" class="missing" aria-label="缺少书名结束标记"><s aria-hidden="true">」</s></span>
            <span v-else class="edge" aria-label="书名结束">」</span>
          </span>
          <span v-if="line.mode === 'event'" class="parse-error"><X />缺少结束标记</span>
          <span v-else class="intact"><Check />书名闭合</span>
        </template>
      </div>
    </div>
  </div>
  <p class="reason">{{ result.explanation }}</p>
</template>

<style scoped>
.structure { margin-top:8px; background:var(--lab-wash); border:1px solid var(--lab-line); border-radius:10px; overflow:hidden; font-size:var(--minor) }
.operation { display:grid; grid-template-columns:6.3em minmax(0,1fr); align-items:center; gap:6px; padding:8px 12px }
.operation+.operation { border-top:1px solid var(--lab-line) }
.row-label { color:var(--lab-secondary); font-weight:620 }
.blocks,.addition,.write,.condition,.intact,.parse-error,.other { display:flex; align-items:center; gap:6px; min-width:0 }
.blocks { flex-wrap:wrap; column-gap:12px }
.read,.condition bdi,.value bdi { font:600 1.04em/1.5 Consolas,"Microsoft YaHei",monospace }
.read { white-space:nowrap }
.read b { color:var(--lab-ink) }
.condition { color:var(--lab-muted); flex-wrap:wrap }
.condition bdi,.value bdi { color:var(--lab-text) }
bdi { overflow-wrap:anywhere; white-space:pre-wrap; min-width:0 }
.other,.intact,.parse-error,.write { font-weight:600; font-size:var(--minor); line-height:1.5; padding:3px 8px; border-radius:6px }
.other { color:var(--lab-muted); font-weight:500 }
.intact { color:var(--lab-success); background:var(--lab-ok-bg) }
.addition,.parse-error,.operation[data-mode=event] .row-label,.missing { color:var(--lab-warn) }
.write,.parse-error { background:var(--mark) }
.write bdi { max-width:10em }
.write { flex-wrap:wrap }
.blocks svg { width:15px; height:15px; flex:none; stroke-width:2.2 }
.addition>svg { width:17px; height:17px }
.value { display:inline-grid; align-items:center; grid-template-columns:23px minmax(28px,auto) 23px; gap:5px; max-width:100%; text-align:center }
.edge,.missing { display:grid; place-items:center; height:25px; border:1px solid var(--lab-tint); border-radius:5px; color:var(--lab-ink); background:var(--step); font-size:16px; font-weight:700; line-height:1 }
.missing { position:relative; border:1px dashed var(--lab-warn); color:var(--lab-warn); background:var(--lab-error-bg) }
.missing s { text-decoration:none; opacity:.5 }
.missing::after { content:''; position:absolute; height:2px; width:23px; background:currentColor; transform:rotate(-45deg) }
.reason { color:var(--lab-secondary); font-size:var(--minor); margin-top:7px; text-wrap:pretty; overflow-wrap:anywhere }
@media(max-height:850px) {
  .operation { padding-block:5px }
  .reason,.structure { margin-top:5px }
}
@media(max-width:1140px) {
  .operation { grid-template-columns:5.5em minmax(0,1fr); padding-inline:9px }
  .blocks { column-gap:8px }
  .write,.other,.intact,.parse-error { padding-inline:5px; gap:4px }
}
@media(max-width:620px), (min-width:880px) and (max-width:1020px) {
  .operation { grid-template-columns:minmax(0,1fr); gap:4px; padding-block:8px }
  .row-label { font-size:12px }
  .blocks { column-gap:7px }
  .addition { flex-basis:100% }
}
@media(max-width:420px) {
  .library .blocks { gap:5px }
  .library .read { font-size:12px }
  .intact,.parse-error,.other { font-size:12px }
  .value { grid-template-columns:19px minmax(26px,auto) 19px; gap:3px }
}
</style>
