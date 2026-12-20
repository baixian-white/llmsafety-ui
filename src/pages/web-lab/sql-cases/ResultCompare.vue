<script setup lang="ts">
import { ArrowRight, CircleAlert, ShieldCheck, Info } from 'lucide-vue-next'
import type { Tone } from '../order-lesson/lesson'
defineProps<{
  before: string
  after: string
  tone: Tone
  beforeLabel?: string
  afterLabel?: string
  note?: string
}>()
</script>

<template>
  <div class="contrast" :data-tone="tone">
    <div class="pair">
      <div><small>{{ beforeLabel ?? '正常结果' }}</small><strong>{{ before }}</strong></div>
      <ArrowRight aria-hidden="true"/>
      <div><small>{{ afterLabel ?? '本次结果' }}</small><strong>{{ after }}</strong></div>
    </div>
    <p v-if="note" class="reason">
      <component :is="tone === 'safe' ? ShieldCheck : tone === 'neutral' ? Info : CircleAlert" aria-hidden="true" />
      {{ note }}
    </p>
  </div>
</template>

<style scoped>
.contrast { --ink:var(--lab-ink); --tint:var(--step); min-width:0; overflow-wrap:anywhere }
.contrast[data-tone=risk] { --ink:var(--lab-warn); --tint:var(--lab-error-bg) }
.contrast[data-tone=safe] { --ink:var(--lab-success); --tint:var(--lab-ok-bg) }
.contrast[data-tone=warn] { --ink:var(--amber); --tint:var(--sand) }
.pair { display:grid; grid-template-columns:minmax(0,1fr) 18px minmax(0,1.08fr); align-items:center; gap:9px }
.pair>div { display:grid; align-content:center; gap:3px; padding:9px 12px; height:100%; border-radius:10px; background:var(--lab-wash) }
.pair>div:last-child { background:var(--tint); color:var(--ink) }
small { font-size:var(--minor); color:var(--lab-muted) }
strong { font-size:var(--body); font-weight:670 }
svg { color:var(--lab-muted); width:18px; height:18px; flex:none }
.reason { display:flex; align-items:flex-start; gap:6px; font-size:var(--minor); color:var(--lab-secondary); line-height:1.5; margin-top:8px }
.reason svg { color:var(--ink); width:16px; height:16px; margin-top:2px }
@media(max-width:1100px),(max-height:850px) {
  .pair { gap:6px }
  .pair>div { padding:6px 9px }
  .reason { margin-top:6px }
}
</style>
