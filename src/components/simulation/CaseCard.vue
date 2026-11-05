<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, Check } from 'lucide-vue-next'
import type { RouteLocationRaw } from 'vue-router'
import type { LessonSummary } from '@/simulation/module/types'
import type { LessonProgress } from '@/simulation/module/progress'
import { categoryTitle } from '@/simulation/module/catalog'
import { casePresentations } from '@/simulation/module/presentation'
import CaseMotif from './CaseMotif.vue'

const props = defineProps<{
  lesson: LessonSummary
  progress?: LessonProgress
  to: RouteLocationRaw
  showCategory: boolean
}>()
defineEmits<{ open: [] }>()
const copy = computed(() => casePresentations[props.lesson.id]!)
const state = computed(() => {
  if (props.progress?.completedAt) return '已完成'
  if (props.progress?.startedAt) return '学习中'
  return ''
})
const action = computed(() => {
  if (props.progress?.completedAt) return '查看案例'
  if (props.progress?.startedAt) return '继续学习'
  return '开始学习'
})
</script>

<template>
  <article class="sim-case-card" :data-case="lesson.id" :data-category="lesson.category">
    <RouterLink
      :to="to"
      class="sim-case-link"
      :aria-labelledby="`card-title-${lesson.id}`"
      @click="$emit('open')"
    >
      <div v-if="showCategory || state" class="sim-card-meta">
        <dl v-if="showCategory" class="sim-card-taxonomy">
          <dt class="sr-only">类别</dt>
          <dd class="sim-case-category">{{ categoryTitle(lesson.category) }}</dd>
        </dl>
        <span v-if="state" class="sim-case-state" :class="{ complete: progress?.completedAt }">
          <Check v-if="progress?.completedAt" :size="14" />
          {{ state }}
        </span>
      </div>
      <CaseMotif :category="lesson.category" :case-id="lesson.id" :cues="copy.cues" />
      <h2 :id="`card-title-${lesson.id}`">{{ copy.title }}</h2>
      <p class="sim-case-goal">{{ copy.summary }}</p>
      <div class="sim-case-card-footer">
        <span class="sim-case-difficulty">{{ lesson.difficulty }}</span>
        <span class="sim-case-start">
          {{ action }}
          <ArrowRight :size="16" />
        </span>
      </div>
    </RouterLink>
  </article>
</template>
