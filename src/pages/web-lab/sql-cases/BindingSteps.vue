<script setup lang="ts">
import { Braces, Check, LockKeyhole } from 'lucide-vue-next'
import type { Binding } from './binding'

defineProps<{ binding: Omit<Binding, 'id'>; step: number }>()
</script>

<template>
  <div class="binding" :class="{ preparing: step === 1 }" aria-label="参数化查询过程">
    <div v-if="$slots.before" class="part previous">
      <span class="label">防御前</span>
      <div class="before"><slot name="before" /></div>
    </div>
    <div class="part prepared">
      <span class="label"><LockKeyhole />固定模板</span>
      <code>{{ binding.prefix }}<mark>?</mark>{{ binding.suffix }}</code>
    </div>
    <div class="part parameter">
      <span class="label"><Braces />绑定参数</span>
      <div v-if="step > 1" class="payload"><b>? ←</b> <bdi>{{ binding.value }}</bdi><small>1 个文本值</small></div>
      <small v-else>等待绑定 1 个文本值</small>
    </div>
    <div class="part resolved" data-mode="bound">
      <span class="label"><Check v-if="step > 1" /><Braces v-else />绑定结果</span>
      <code v-if="step > 1">{{ binding.prefix }}<mark><bdi>{{ binding.literal }}</bdi></mark>{{ binding.suffix }}</code>
      <small v-else>模板中的 ? 是参数位置</small>
    </div>
  </div>
  <p class="binding-note" v-if="step > 1">{{ binding.message }}<span>模板与参数分开传递。</span></p>
  <p class="binding-note" v-else>先确定查询字段和筛选条件，再单独传入参数。</p>
</template>

<style scoped>
.binding { margin-top:8px; font-size:var(--minor); border-radius:11px; border:1px solid var(--lab-line); overflow:hidden; background:var(--lab-wash) }
.part { display:grid; grid-template-columns:5.9em minmax(0,1fr); align-items:baseline; padding:5px 10px; gap:6px }
.part+.part { border-top:1px solid var(--lab-line) }
.label,.payload { display:flex; align-items:center; gap:5px; min-width:0 }
.label { font-weight:620; color:var(--lab-ink); white-space:nowrap }
.label svg { width:15px; height:15px }
.previous { background:var(--lab-panel) }
.previous .label { padding-left:20px; color:var(--lab-warn) }
.before { color:var(--lab-secondary); overflow-wrap:anywhere }
code,.payload bdi,.payload b { font:550 1.02em/1.5 Consolas,"Microsoft YaHei",monospace; overflow-wrap:anywhere; min-width:0; white-space:pre-wrap }
code { color:var(--lab-text) }
mark,.payload bdi { background:var(--step); color:var(--lab-ink); font-weight:700; border-radius:4px; padding:1px 5px; box-decoration-break:clone; -webkit-box-decoration-break:clone }
.payload { flex-wrap:wrap; gap:3px 8px }
.payload b { font-weight:700; color:var(--lab-ink) }
.payload small,.binding-note { color:var(--lab-muted); font-size:var(--minor) }
.resolved { background:var(--lab-ok-bg) }
.resolved .label,.resolved code { color:var(--lab-success) }
.resolved mark { display:inline-block; max-width:100%; vertical-align:baseline; background:color-mix(in srgb,var(--lab-success) 13%,transparent); color:inherit; padding:0 3px }
.preparing .resolved { background:var(--lab-wash) }
.preparing .resolved .label,.part small { color:var(--lab-muted); font-size:var(--minor) }
.part code { line-height:1.4 }
.binding-note { margin-top:6px; line-height:1.45; color:var(--lab-secondary); text-wrap:pretty }
.binding-note span { color:var(--lab-muted) }
@media(max-height:850px) and (min-width:880px) {
  .binding { margin-top:5px }
  .part { padding-block:3px }
  .binding-note { margin-top:4px; font-size:12px }
}
@media(min-width:880px) and (max-width:1360px) {
  .part code { font-size:12.5px }
  .part { padding-inline:7px; gap:4px; grid-template-columns:5.7em minmax(0,1fr) }
}
@media(max-width:1100px) { .part { padding-inline:8px; gap:4px; grid-template-columns:5.8em minmax(0,1fr) } }
@media(max-width:620px) {
  .part { grid-template-columns:minmax(0,1fr); padding:8px 10px; gap:4px }
  .previous .label { padding-left:0 }
  .label { font-size:12px }
  code { font-size:13px }
  .binding-note { font-size:12px }
}
</style>
