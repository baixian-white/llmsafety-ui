<template>
  <section class="defenses" aria-label="安全防御策略">
    <div class="defense-heading">
      <strong><ShieldCheck />{{ grouped ? '三层联动' : '逐层防御' }}</strong>
      <span>{{ selectedIds.length ? '已开 ' + selectedIds.length + ' 层' : '未开启' }}</span>
    </div>
    <div class="chain" :class="{ grouped }">
      <button v-for="layer in defenseLayers[category]" :key="layer.id" type="button"
        role="switch" :aria-label="layer.name + '防御'" :aria-checked="selectedIds.includes(layer.id)"
        :disabled="disabled" :class="{ preview: preview.includes(layer.id) }" :title="layer.description"
        @focus="highlight(layer.id)" @blur="preview=[]" @mouseenter="highlight(layer.id)" @mouseleave="preview=[]"
        @click="emit('change', toggleLayer(category, selectedIds, layer.id))">
        {{ layer.name }}
        <Check v-if="selectedIds.includes(layer.id)" />
      </button>
    </div>
    <div v-if="unavailable" class="note blocked" role="status">
      <span>该案例已在{{ defenseLayers[category][availableIds.length - 1]?.name }}被拦截。</span>
      <button :disabled="disabled" @click="emit('change', availableIds)">调整到可测层级</button>
    </div>
    <button v-else type="button" class="clear" :disabled="disabled || !selectedIds.length" @click="emit('change', [])">全部关闭</button>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, ShieldCheck } from 'lucide-vue-next'
import { defenseIds, toggleLayer } from '../modelTest'
import { defenseLayers } from './defenseLayers'
import type { SourceCaseCategory } from './types'

const props = defineProps<{ category: SourceCaseCategory; selectedIds: number[]; availableIds: number[]; disabled: boolean }>()
const emit = defineEmits<{ change: [ids: number[]] }>()
const preview = ref<number[]>([])
const grouped = computed(() => props.category === 'hallucination')
const unavailable = computed(() => !props.disabled && props.selectedIds.some(id => !props.availableIds.includes(id)))
const highlight = (id: number) => { preview.value = defenseIds(props.category, [id]) }
</script>

<style scoped>
.defenses { display:grid; grid-template-columns:auto 1fr auto; align-items:center; gap:12px; padding:11px 16px; border-bottom:1px solid var(--ex-line); background:var(--ex-blue-bg) }
.defense-heading,.defense-heading strong,.chain,.chain button,.blocked { display:flex; align-items:center; gap:6px }
.defense-heading { color:var(--ex-blue); font-size:13px }
.defense-heading strong { font-size:14px; white-space:nowrap }
.defense-heading span { white-space:nowrap; color:var(--ex-muted); font-size:12px }
button:disabled { opacity:.5; cursor:default }
svg { width:16px; height:16px }
.chain { gap:23px }
.chain button { position:relative; flex:1; justify-content:center; font-size:14px; font-weight:580; background:var(--ex-paper); border:1px solid var(--ex-line); border-radius:8px; min-height:37px; transition:background .16s,color .16s }
.chain button:not(:last-child)::after { position:absolute; content:"→"; left:100%; width:25px; color:var(--ex-blue); font-size:15px }
.grouped button:not(:last-child)::after { content:"+" }
.chain .preview { border-color:var(--ex-blue); color:var(--ex-blue) }
.chain button[aria-checked=true] { color:white; background:#2563eb; border-color:#2563eb }
.clear,.blocked button { white-space:nowrap; font-size:13px; color:var(--ex-blue); font-weight:550 }
.blocked { grid-column:1/-1; font-size:13px; color:var(--ex-warn); justify-content:space-between; flex-wrap:wrap }
.defenses:has(.blocked) .chain { grid-column:2/-1 }
@media(max-width:760px) {
  .defenses { grid-template-columns:1fr auto; padding:10px 12px; gap:8px }
  .defenses .chain,.defenses:has(.blocked) .chain { grid-row:2; grid-column:1/-1 }
  .clear { grid-column:2; grid-row:1 }
  .chain button { font-size:13px }
  .chain svg { width:14px; height:14px }
}
</style>
