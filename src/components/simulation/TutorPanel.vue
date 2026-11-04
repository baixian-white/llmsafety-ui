<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { CircleHelp, Lightbulb, Send, RefreshCw, ChevronDown } from 'lucide-vue-next'
import { askTutor, getTutorStatus } from '@/simulation/api'
import type { TutorStatus } from '@/simulation/api'
import type { TutorContext } from '@/simulation/types'
import { conceptHints, hints } from '@/simulation/content'
const props = defineProps<{ context: TutorContext }>()
const status = ref<TutorStatus>('unavailable')
const checking = ref(true)
const initiallyOpen = false
const busy = ref(false)
const question = ref('')
const error = ref('')
const messages = ref<{ question: string; answer: string; step: string }[]>([])
const hintIndex = ref(0)
const activeHints = computed(() => props.context.stage === 'concept' ? conceptHints : hints)
const hint = computed(() => activeHints.value[hintIndex.value % activeHints.value.length])
const statusText = computed(() => checking.value ? '正在连接…' : status.value === 'configured' ? '可以提问，也可以先查看提示' : '暂时无法提问，可以先查看提示')
async function refresh() { checking.value = true; status.value = await getTutorStatus(); checking.value = false }
watch(() => props.context.step, () => { hintIndex.value = props.context.stage === 'concept' ? 0 : props.context.stage === 'analysis' ? 1 : props.context.step === 'summary' ? 4 : 2 })
async function send() {
  if (busy.value || !question.value.trim() || status.value !== 'configured') return
  const asked = question.value.trim()
  const context = structuredClone(props.context)
  busy.value = true; error.value = ''
  try { const answer = await askTutor(asked, context); messages.value.push({ question: asked, answer, step: context.step }); question.value = '' }
  catch (e) { error.value = e instanceof Error ? e.message : '请求失败，请重试。' }
  finally { busy.value = false }
}
onMounted(refresh)
</script>

<template>
  <details class="sim-tutor" :open="initiallyOpen">
    <summary><CircleHelp :size="18" /><span>需要帮助</span><ChevronDown :size="14" /></summary>
    <div class="sim-tutor-body">
      <div class="sim-tutor-status" role="status"><span>{{ statusText }}</span><button type="button" aria-label="重试连接" :disabled="checking" @click="refresh"><RefreshCw :size="16" /></button></div>
      <section class="sim-hint"><h2><Lightbulb :size="17" />提示</h2><p aria-live="polite">{{ hint }}</p><button type="button" @click="hintIndex++">换个提示</button></section>
      <div v-if="messages.length" class="sim-chat-log" aria-live="polite">
        <article v-for="(message, index) in messages" :key="index"><h3>你的问题</h3><p>{{ message.question }}</p><h3>助手回答</h3><p class="sim-verbatim">{{ message.answer }}</p></article>
      </div>
      <form @submit.prevent="send">
        <label for="tutor-question">你的问题</label>
        <textarea id="tutor-question" v-model="question" maxlength="1500" rows="3" :disabled="status !== 'configured' || busy" :aria-invalid="!!error" :aria-describedby="error ? 'tutor-error' : undefined" placeholder="例如：为什么不能直接分析动机？"></textarea>
        <button type="submit" class="sim-secondary sim-send" :disabled="status !== 'configured' || busy || !question.trim()" :aria-busy="busy"><Send :size="16" />{{ busy ? '正在回答…' : '发送问题' }}</button>
        <p v-if="error" id="tutor-error" class="sim-error" role="alert">{{ error }}</p>
      </form>
    </div>
  </details>
</template>
