<script setup lang="ts">
import { computed, ref } from 'vue'
import { RotateCcw } from 'lucide-vue-next'
import { describe, historyLimit } from './catalog'
import { explain } from './model'
import { difference, type Trial } from './useLab'
const props = defineProps<{ trials: Trial[] }>()
defineEmits<{ restore: [trial: Trial]; clear: [] }>()
const indices = ref(props.trials.length > 1 ? [1, 0] : [0])
const pair = computed(() => indices.value.map((i) => props.trials[i]).filter(Boolean))
function label(t: Trial) {
  const l = t.result.req.lesson
  return '#' + t.number + ' · ' + l.topic.toUpperCase() + ' · ' + l.title
}
function strategies(t: Trial) {
  return t.layers.map((k) => describe(t.result.req.lesson, k).title).join('、') || '未防御'
}
</script>
<template>
  <section class="history">
    <p v-if="!trials.length">提交自由演练后，可在这里对比两次结果，或载入当时的报名表和设置。</p>
    <template v-else>
      <div class="top">
        <p>保留最近 {{ historyLimit }} 次演练，载入会替换当前报名表，需重新提交。</p>
        <button type="button" @click="$emit('clear')">清空记录</button>
      </div>
      <div class="pair">
        <article v-for="(trial, index) in pair" :key="index">
          <select v-model="indices[index]" :aria-label="'对比记录 ' + (index + 1)">
            <option v-for="(it, n) in trials" :key="it.number" :value="n">{{ label(it) }}</option>
          </select>
          <small
            >{{ trial.result.req.actor }} · {{ trial.result.req.id }} ·
            {{ trial.result.req.saved ? '旧留言' : trial.result.req.incident ? '风险样本' : '正常样本' }}</small
          >
          <bdi>{{ trial.result.submitted }}</bdi>
          <p>{{ strategies(trial) }}</p>
          <strong :data-tone="(trial.assessment ?? explain(trial.result)).tone">{{
            (trial.assessment ?? explain(trial.result)).title
          }}</strong>
          <p v-if="trial.assessment?.query">{{ trial.assessment.query.title }}</p>
          <div class="values">
            <span v-for="(n, key) in trial.result.metrics" :key="key">{{ key }} {{ n }}</span>
          </div>
          <button @click="$emit('restore', trial)"><RotateCcw />载入 #{{ trial.number }}</button>
        </article>
      </div>
      <p v-if="pair.length === 2" class="difference">{{ difference(pair[0], pair[1]) }}</p>
    </template>
  </section>
</template>
<style scoped>
.history {
  padding: var(--inset);
  font-size: var(--minor);
  color: var(--lab-secondary);
}
bdi {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.top,
button,
.values {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.top {
  justify-content: space-between;
}
button {
  color: var(--lab-ink);
  font-weight: 600;
}
.pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
  gap: 10px;
  margin-block: 12px;
}
article {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  background: var(--lab-wash);
  border-radius: 12px;
  gap: 10px;
  padding: 12px;
  min-width: 0;
  overflow-wrap: anywhere;
}
select {
  border: 1px solid var(--lab-line);
  border-radius: 7px;
  background: var(--lab-panel);
  padding: 8px;
  width: 100%;
  color: var(--lab-text);
}
small {
  font-size: inherit;
  color: var(--lab-muted);
}
strong {
  margin-top: auto;
}
[data-tone='risk'] {
  color: var(--lab-warn);
}
[data-tone='safe'] {
  color: var(--lab-success);
}
[data-tone='warn'] {
  color: var(--amber);
}
.difference {
  border-left: 3px solid var(--lab-purple);
  padding-left: 10px;
}
</style>
