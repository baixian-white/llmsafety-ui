<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import type { LessonMaterial } from '@/simulation/module/types'
import LessonVisual from './LessonVisual.vue'
const props = withDefaults(
  defineProps<{ material: LessonMaterial; headingLevel?: 2 | 3 | 4 | 5; emphasis?: string }>(),
  { headingLevel: 2 },
)
const headingTag = computed(() => `h${props.headingLevel}`)
const sideHeadingTag = computed(() => `h${Math.min(props.headingLevel + 1, 6)}`)
const bodyParts = computed(() =>
  props.emphasis ? props.material.body?.split(props.emphasis) : null,
)
const detailHtml = computed(() =>
  props.material.details?.markdown
    ? DOMPurify.sanitize(marked.parse(props.material.details.body, { async: false }))
    : null,
)
const sideHtml = (body: string) => DOMPurify.sanitize(marked.parse(body, { async: false }))
</script>
<template>
  <section
    class="sim-lesson-material"
    :data-material="material.legacyKind || material.kind"
    :data-material-id="material.id"
    :data-material-role="material.role"
  >
    <component :is="headingTag" class="sim-material-title">{{ material.title }}</component>
    <p
      v-if="material.body && material.kind !== 'timeline'"
      class="sim-verbatim"
      :class="{ 'sim-sandbox-receipt': material.kind === 'receipt' }"
    >
      <template v-if="bodyParts">
        <template v-for="(part, index) in bodyParts" :key="index">
          <mark v-if="index">{{ emphasis }}</mark>
          {{ part }}
        </template>
      </template>
      <template v-else>{{ material.body }}</template>
    </p>
    <LessonVisual
      v-if="['folders', 'document-map', 'chart', 'sequence'].includes(material.kind)"
      :material="material"
    />
    <template v-if="material.kind === 'table'">
      <table class="sim-material-table">
        <thead>
          <tr>
            <th v-for="column in material.columns" :key="column" scope="col">{{ column }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in material.rows" :key="i">
            <td v-for="(cell, j) in row" :key="j" :data-label="material.columns?.[j]">
              {{ cell }}
            </td>
          </tr>
        </tbody>
      </table>
    </template>
    <div v-else-if="material.kind === 'timeline'" class="sim-timeline" :aria-label="material.title">
      <template v-for="(row, index) in material.rows" :key="index">
        <div v-if="index" class="sim-timeline-link">
          <span>{{ material.delta }}</span>
          <ArrowRight :size="24" />
        </div>
        <div>
          <span>{{ row[0] }}</span>
          <strong>{{ row[1] }}</strong>
        </div>
      </template>
      <p class="sim-timeline-caption">{{ material.body }}</p>
    </div>
    <template v-else-if="material.kind === 'comparison'">
      <section v-for="(side, i) in material.sides" :key="i" class="sim-material-side">
        <component :is="sideHeadingTag" class="sim-material-side-title">{{ side.title }}</component>
        <p class="sim-verbatim">{{ side.body }}</p>
        <details v-if="side.details">
          <summary>{{ side.details.label }}</summary>
          <div
            v-if="side.details.markdown"
            class="sim-model-prose"
            v-html="sideHtml(side.details.body)"
          ></div>
          <p v-else class="sim-verbatim">{{ side.details.body }}</p>
        </details>
      </section>
    </template>
    <details v-if="material.details">
      <summary>{{ material.details.label }}</summary>
      <div v-if="detailHtml" class="sim-model-prose" v-html="detailHtml"></div>
      <p v-else class="sim-verbatim">{{ material.details.body }}</p>
    </details>
  </section>
</template>
