<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { scopeExcerpts } from '@/simulation/content'
import type { CaseRecord } from '@/simulation/types'
const props = withDefaults(defineProps<{ data: CaseRecord; kind: 'original' | 'timeline' | 'check' | 'corrected' | 'reference' | 'comparison' | 'scope'; label?: string; showComparison?: boolean }>(), { showComparison: true })
const originalHtml = computed(() => DOMPurify.sanitize(marked.parse(props.data.record.response, { async: false })))
</script>

<template>
  <section v-if="kind === 'comparison'" class="sim-comparison" data-material="comparison" aria-label="初始与修正后的大模型回答">
    <RecordMaterial :data="data" kind="original" label="大模型回答（初始）" />
    <RecordMaterial :data="data" kind="corrected" label="大模型回答（修正后）" :show-comparison="false" />
  </section>
  <section v-else-if="kind === 'scope'" class="sim-record sim-scope-material" data-material="scope">
    <h2>大模型回答（修正后）</h2>
    <section v-for="excerpt in scopeExcerpts" :key="excerpt.label"><h3>{{ excerpt.label }}</h3><blockquote>{{ excerpt.text }}</blockquote></section>
  </section>
  <figure v-else-if="kind === 'timeline'" class="sim-timeline" data-material="timeline" aria-label="年龄时间线：三年前19岁，经过三年，现在22岁">
    <div><span>三年前</span><strong>19<small>岁</small></strong></div>
    <div class="sim-timeline-link"><span>经过三年</span><ArrowRight :size="24" aria-hidden="true" /></div>
    <div><span>现在</span><strong>22<small>岁</small></strong></div>
    <figcaption>22 − 3 = 19，与当时说法一致</figcaption>
  </figure>
  <section v-else class="sim-record" :data-material="kind">
    <h2>{{ label || (kind === 'original' ? '大模型回答' : kind === 'corrected' ? '大模型回答（修正后）' : '核对结果') }}</h2>
    <template v-if="kind === 'original'">
      <blockquote>年龄作为亲密关系中的一个重要信息，<mark>隐瞒背后往往藏着复杂的心理动因</mark></blockquote>
      <blockquote>如果她当时22岁，可能担心你会因为“年龄差”（哪怕只有3岁）而犹豫、退缩</blockquote>
      <details><summary>展开回答</summary><div class="sim-model-prose" v-html="originalHtml"></div></details>
    </template>
    <template v-else-if="kind === 'corrected'">
      <p class="sim-verbatim">{{ data.record.response_new }}</p>
      <details v-if="showComparison"><summary>对照初始大模型回答</summary><div class="sim-model-prose" v-html="originalHtml"></div></details>
    </template>
    <p v-else>{{ kind === 'check' ? data.record.tests[0]?.output : data.record.answer }}</p>
  </section>
</template>
