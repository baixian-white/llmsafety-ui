<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, CornerDownRight } from 'lucide-vue-next'
import { fragments, type Line } from './statements'
const props = defineProps<{ rows: Line[] }>()
const parts = computed(() => props.rows.map((row) => ({ ...row, parts: fragments(row) })))
</script>
<template>
  <div class="statements" v-if="parts.length">
    <div v-for="row in parts" :key="row.label" class="code-line" :data-kind="row.tone">
      <span><CornerDownRight v-if="row.tone === 'bridge'" aria-hidden="true" />{{ row.label }}</span>
      <code v-if="row.removed" class="replacement">
        <del>{{ row.removed }}</del
        ><ArrowRight aria-label="变为" /><b>{{ row.value }}</b>
      </code>
      <code v-else dir="ltr"
        >{{ row.parts[0] }}<mark v-if="row.parts[1]">{{ row.parts[1] }}</mark
        >{{ row.parts[2] }}</code
      >
    </div>
  </div>
</template>
<style scoped>
.statements {
  margin-top: 6px;
  border-radius: 10px;
  border: 1px solid var(--lab-line);
  overflow: hidden;
}
.code-line {
  display: grid;
  grid-template-columns: 6.2em minmax(0, 1fr);
  gap: 8px;
  align-items: baseline;
  padding: 6px 10px;
  font-size: var(--minor);
  background: var(--lab-wash);
  --fg: var(--lab-ink);
  --bg: var(--step);
}
.code-line + .code-line {
  border-top: 1px solid var(--lab-line);
}
.replacement {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
}
.replacement del {
  color: var(--lab-muted);
  text-decoration-color: var(--lab-warn);
  text-decoration-thickness: 1.5px;
}
.replacement svg {
  color: var(--lab-muted);
  width: 15px;
  height: 15px;
}
.replacement b {
  color: var(--lab-warn);
  overflow-wrap: anywhere;
}
@media (prefers-reduced-motion: no-preference) {
  .code-line {
    animation: show-line 0.24s ease-out both;
  }
  [data-kind='change'] {
    animation-delay: 0.16s;
  }
}
@keyframes show-line {
  from {
    opacity: 0;
    transform: translateY(-3px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
[data-kind='info'] {
  --fg: var(--lab-secondary);
  background: var(--lab-panel);
}
[data-kind='change'] {
  --fg: var(--lab-warn);
  --bg: var(--mark);
  background: var(--lab-error-bg);
}
[data-kind='bridge'] {
  --fg: var(--amber);
  --bg: var(--sand);
  background: var(--lab-panel);
}
[data-kind='bridge'] span {
  display: flex;
  align-items: center;
  gap: 4px;
}
[data-kind='bridge'] svg {
  width: 14px;
  height: 14px;
  flex: none;
}
[data-kind='bridge'] code {
  font: inherit;
  color: var(--lab-secondary);
}
[data-kind='defense'] {
  --fg: var(--lab-success);
  --bg: color-mix(in srgb, var(--lab-success) 12%, transparent);
  background: var(--lab-ok-bg);
}
span {
  color: var(--fg);
  font-weight: 630;
}
code {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font:
    550 1em/1.55 Consolas,
    'Microsoft YaHei',
    monospace;
  color: var(--lab-text);
}
mark {
  display: inline;
  color: var(--fg);
  background: var(--bg);
  font-weight: 700;
  padding: 1px 3px;
  border-radius: 4px;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
}
@media (max-width: 620px) {
  .code-line {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
}
</style>
