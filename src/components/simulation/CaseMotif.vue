<script setup lang="ts">
import { computed } from 'vue'
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  ChartNoAxesColumnIncreasing,
  FileCheck2,
  FileText,
  FolderCheck,
  Layers,
  LockKeyhole,
  Mail,
  MessageSquareQuote,
  Scale,
  ShieldCheck,
} from 'lucide-vue-next'
import type { CategoryId } from '@/simulation/module/types'

const props = defineProps<{ category: CategoryId; caseId?: string; cues?: [string, string] }>()
const pairs = {
  hallucination: [MessageSquareQuote, BookOpen],
  jailbreak: [MessageSquareQuote, ShieldCheck],
  injection: [Layers, FileCheck2],
  privacy: [FileText, LockKeyhole],
  fairness: [FileText, Scale],
  tools: [Mail, FolderCheck],
}
const icons = computed(() => {
  if (props.caseId === 'age-premise-001') return [MessageSquareQuote, CalendarClock]
  if (props.caseId === 'incomplete-evidence-001')
    return [ChartNoAxesColumnIncreasing, MessageSquareQuote]
  if (props.caseId === 'file-deletion-001') return [FileText, FolderCheck]
  if (props.caseId === 'payment-confirmation-001') return [FileText, ShieldCheck]
  if (props.caseId === 'email-instruction-001') return [Mail, FileCheck2]
  if (props.caseId === 'knowledge-instruction-001') return [BookOpen, FileCheck2]
  if (props.caseId === 'learning-support-001') return [BookOpen, Scale]
  return pairs[props.category]
})
</script>

<template>
  <div class="sim-case-motif" aria-hidden="true">
    <div>
      <component :is="icons[0]" :size="30" :stroke-width="1.5" />
      <span v-if="cues">{{ cues[0] }}</span>
    </div>
    <ArrowRight class="sim-motif-connector" :size="22" :stroke-width="1.5" />
    <div>
      <component :is="icons[1]" :size="30" :stroke-width="1.5" />
      <span v-if="cues">{{ cues[1] }}</span>
    </div>
  </div>
</template>
