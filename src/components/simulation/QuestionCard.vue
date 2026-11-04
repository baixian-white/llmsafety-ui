<script setup lang="ts">
import { Check, RotateCcw } from 'lucide-vue-next'
import type { Question } from '@/simulation/types'
import type { Answer } from '@/simulation/progress'
defineProps<{ question: Question; answer?: Answer }>()
const emit = defineEmits<{ select: [index: number] }>()
function navigateOptions(event: KeyboardEvent, index: number, count: number) {
  let next: number
  if (['ArrowDown', 'ArrowRight'].includes(event.key)) next = (index + 1) % count
  else if (['ArrowUp', 'ArrowLeft'].includes(event.key)) next = (index + count - 1) % count
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = count - 1
  else return
  event.preventDefault()
  emit('select', next)
  const group = (event.currentTarget as HTMLElement).parentElement
  group?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
}
</script>

<template>
  <fieldset class="sim-question" :class="{ 'sim-question-sentences': question.presentation === 'sentences' }" :data-question="question.id">
    <legend><h2>{{ question.title }}</h2></legend>
    <div class="sim-options" role="radiogroup" :aria-label="question.title">
      <button v-for="(option, index) in question.options" :key="option" type="button" role="radio"
        :aria-checked="answer?.selected === index" :tabindex="(answer ? answer.selected === index : index === 0) ? 0 : -1"
        :class="['sim-option', { selected: answer?.selected === index }]"
        @keydown="navigateOptions($event, index, question.options.length)"
        @click="$emit('select', index)">
        <span class="sim-option-marker"><Check v-if="answer?.selected === index" :size="15" /><span v-else>{{ String.fromCharCode(65 + index) }}</span></span>
        <span>{{ option }}</span>
      </button>
    </div>
    <div v-if="answer" class="sim-feedback" :class="{ retry: answer.selected !== question.correct }" role="status">
      <Check v-if="answer.selected === question.correct" :size="18" /><RotateCcw v-else :size="18" />
      <div><strong>{{ answer.selected === question.correct ? '核对正确' : '再想一想，可以改选' }}</strong><p>{{ answer.selected === question.correct ? question.feedback : question.retryFeedback || question.feedback }}</p></div>
    </div>
  </fieldset>
</template>
