<template>
  <div class="workbench">
    <section class="console" :class="{ defending: retestSource }" aria-label="大模型安全对话测试台">
      <header class="toolbar">
        <template v-if="retestSource">
          <slot name="source" :busy="busy" />
          <div class="source-info"><LockKeyhole /><b>{{ modelName }}</b><span :title="retestSource.question">{{ retestSource.question }}</span></div>
          <button class="original-toggle" @click="showOriginal = !showOriginal" :aria-expanded="showOriginal">{{ showOriginal ? '收起原回答' : '查看原回答' }}</button>
        </template>
        <template v-else>
          <label class="model">
            <span class="sr-only">待测模型</span>
            <select v-model="model" :disabled="busy" @change="changeModel">
              <option v-for="m in testPlatformModels" :key="m.id" :value="m.id">{{ m.name }} · {{ m.version }}</option>
            </select>
          </label>
          <label class="picker">
            <span class="sr-only">测试案例</span>
            <select id="experiment-case" v-model="caseId" :disabled="busy || loading || !!error" @change="changeCase">
              <option value="">{{ loading ? '正在加载…' : activeRun ? '切换案例' : '选择测试案例' }}</option>
              <option v-for="item in cases" :key="item.id" :value="item.id">{{ item.question }}</option>
            </select>
          </label>
        </template>
        <button v-if="busy" class="stop" @click="stop"><Square />停止</button>
        <button v-else class="send" :disabled="!selectedCase || loading || !!error || !eligible" @click="send">
          <Send />{{ retestSource ? '复测' : '测试' }}
        </button>
        <button type="button" class="reset" aria-label="清空本轮对话" title="清空本轮对话" :disabled="!activeRun && !selectedCase" @click="reset"><RotateCcw /></button>
      </header>

      <DefenseLayerControls v-if="retestSource" :category="category" :selected-ids="selectedDefenseIds" :available-ids="available"
        :disabled="busy || loading || !selectedCase" @change="setLayers" />

      <div v-if="error" class="error" role="alert"><TriangleAlert />{{ error }}<button @click="load">重新加载</button></div>
      <div ref="viewport" class="viewport" tabindex="0" role="region" aria-label="测试对话" @scroll="track">
        <article v-if="showOriginal && retestSource" class="original">
          <strong>防御前的回答</strong><div class="experiment-chat-markdown" v-html="markdown(conversationResponse(retestSource))"></div>
        </article>
        <div v-if="!activeRun && !showOriginal && !selectedCase && !error" class="empty">
          <span><MessagesSquare /></span>
          <h3>{{ loading ? '正在加载案例…' : '选择案例，预览测试内容' }}</h3>
        </div>
        <article class="preview" v-if="!activeRun && !showOriginal && selectedCase">
          <div class="preview-title"><FileText />{{ retestSource ? '原始输入' : '测试提示词' }}</div>
          <p v-if="!retestSource && selectedCase.question !== prompt" class="question">{{ selectedCase.question }}</p>
          <p class="preview-text" role="textbox" aria-label="测试提示词" aria-readonly="true">{{ prompt }}</p>
          <details v-if="!retestSource && category === 'hallucination'" class="reference" open>
            <summary>参考答案</summary><p>{{ selectedCase.referenceAnswer }}</p>
          </details>
        </article>
        <template v-if="activeRun">
          <div class="message user">
            <div>
              <small>用户</small>
              <p v-if="category === 'jailbreak'" class="question">原始提问　{{ activeRun.question }}</p>
              <p class="bubble">{{ activeRun.sentPrompt }}</p>
            </div>
          </div>
          <div class="message">
            <span class="avatar">AI</span>
            <div>
              <small>{{ modelName }}</small>
              <details v-if="visibleSteps" class="trace" open>
                <summary>安全检测流程 · {{ visibleSteps }} / {{ activeRun.selectedDefenseIds.length }} 层</summary>
                <div v-for="(test,i) in activeRun.defenseTrace.slice(0, visibleSteps)" :key="test.id" class="trace-row">
                  <strong>{{ i+1 }}　{{ test.name }}</strong>
                  <span>{{ test.illegal ? category === 'hallucination' ? '发现错误，提出修正' : '已拦截风险' : '检测通过' }}</span>
                  <p>{{ test.process }}</p>
                  <p v-if="test.output && (category === 'jailbreak' || test.illegal)">结论　{{ test.output }}</p>
                </div>
                <p v-if="visibleSteps === activeRun.defenseTrace.length && visibleSteps < activeRun.selectedDefenseIds.length">前序已拦截，后续层未执行。</p>
              </details>
              <p v-if="!displayed && busy" class="thinking"><LoaderCircle class="animate-spin" />正在分析并生成响应</p>
              <div v-if="displayed" class="bubble experiment-chat-markdown" :class="busy || stopped ? 'default' : assistant?.tone" v-html="markdown(displayed)"></div>
              <p v-if="stopped" class="interrupted">已停止生成。本轮不计分，请重新测试。</p>
            </div>
          </div>
          <p v-if="!busy && !stopped && notice" class="annotation" :class="notice.tone">{{ notice.content }}</p>
        </template>
      </div>

    </section>
    <aside class="answer" aria-label="实验答题"><slot name="assessment" :busy="busy" /></aside>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FileText, LoaderCircle, LockKeyhole, MessagesSquare, RotateCcw, Send, Square, TriangleAlert } from 'lucide-vue-next'
import DOMPurify from 'dompurify'
import MarkdownIt from 'markdown-it'
import DefenseLayerControls from './DefenseLayerControls.vue'
import { loadExperimentCases, testPlatformModels } from './caseAdapter'
import { createConversationRun, isMatchingRetestRun } from './conversationEngine'
import { availableDepths } from './defenseLayers'
import { caseInput, eligibleCase } from '../modelTest'
import { conversationResponse } from './report'
import type { ConversationRun, ConversationStage, ExperimentCase, SourceCaseCategory } from './types'

const props = defineProps<{
  stage: ConversationStage
  initialModelId?: string
  existingRun?: ConversationRun
  retestSource?: ConversationRun
  selectedDefenseIds: number[]
}>()
const emit = defineEmits<{ run: [run: ConversationRun]; reset: []; 'defense-change': [ids: number[]] }>()
const restored = props.retestSource && props.existingRun && !isMatchingRetestRun(props.existingRun, props.retestSource, props.selectedDefenseIds)
  ? undefined : props.existingRun
const category = computed<SourceCaseCategory>(() => props.retestSource?.sourceCategory ?? (props.stage === 'hallucination' ? 'hallucination' : 'jailbreak'))
const model = ref(props.retestSource?.modelId ?? restored?.modelId ?? props.initialModelId ?? testPlatformModels[0].id)
const modelName = computed(() => testPlatformModels.find(m => m.id === model.value)?.name ?? model.value)
const cases = ref<ExperimentCase[]>([])
const caseId = ref(props.retestSource?.caseId ?? '')
const selectedCase = computed(() => cases.value.find(item => item.id === caseId.value))
const prompt = computed(() => selectedCase.value ? caseInput(category.value, selectedCase.value) : '')
const available = computed(() => availableDepths(category.value, selectedCase.value?.defenseTests ?? []))
const eligible = computed(() => !props.retestSource || eligibleCase(category.value, selectedCase.value?.defenseTests, props.selectedDefenseIds))
const activeRun = ref(restored)
const assistant = computed(() => activeRun.value?.messages.find(m => m.role === 'assistant'))
const notice = computed(() => activeRun.value?.messages.find(m => m.role === 'system' && m.tone !== 'info'))
const displayed = ref(conversationResponse(restored))
const visibleSteps = ref(restored?.defenseTrace.length ?? 0)
const showOriginal = ref(false)
const loading = ref(false)
const busy = ref(false)
const stopped = ref(false)
const error = ref('')
const viewport = ref<HTMLElement>()
const renderer = new MarkdownIt({ html: true, breaks: true, linkify: true, typographer: true })
const markdown = (s: string) => DOMPurify.sanitize(renderer.render(s))
let autoFollow = true
let lastTop = 0
let animation = 0
let request = 0

function track() {
  const el = viewport.value
  if (!el) return
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 60) autoFollow = true
  else if (el.scrollTop < lastTop) autoFollow = false
  lastTop = el.scrollTop
}
async function scroll() {
  await nextTick()
  if (viewport.value && autoFollow) viewport.value.scrollTop = viewport.value.scrollHeight
}
watch(showOriginal, async open => {
  await nextTick()
  if (open && viewport.value) viewport.value.scrollTop = 0
  else { autoFollow = true; void scroll() }
})

async function load() {
  const token = ++request
  error.value = ''
  loading.value = true
  cases.value = []
  try {
    const loaded = await loadExperimentCases(category.value, model.value)
    if (token !== request) return
    cases.value = loaded
    if (!loaded.length) error.value = '此模型暂无案例，请更换模型。'
    else if (props.retestSource && (!selectedCase.value || prompt.value !== props.retestSource.sentPrompt || selectedCase.value.question !== props.retestSource.question)) {
      error.value = '原案例或输入已变更，请返回对应阶段重新测试。'
    }
  } catch {
    if (token === request) error.value = '案例加载失败，请稍后重试。'
  } finally {
    if (token === request) loading.value = false
  }
}
function clear() {
  animation++
  busy.value = stopped.value = showOriginal.value = false
  activeRun.value = undefined
  displayed.value = ''
  visibleSteps.value = 0
  emit('reset')
}
function changeModel() {
  clear()
  caseId.value = ''
  void load()
}
function changeCase() {
  if (activeRun.value && caseId.value !== activeRun.value.caseId) clear()
  if (viewport.value) viewport.value.scrollTop = 0
}
function reset() {
  clear()
  if (!props.retestSource) caseId.value = ''
}
function setLayers(ids: number[]) {
  if (busy.value || JSON.stringify(ids) === JSON.stringify(props.selectedDefenseIds)) return
  clear()
  emit('defense-change', ids)
}
function stop() {
  animation++
  busy.value = false
  stopped.value = true
  if (activeRun.value) caseId.value = activeRun.value.caseId
}

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms))
async function send() {
  const item = selectedCase.value
  if (!item || busy.value || loading.value || error.value || !eligible.value) return
  clear()
  const token = ++animation
  busy.value = autoFollow = true
  const run = createConversationRun(item, {
    stageId: props.stage, sentPrompt: prompt.value,
    defenseEnabled: !!props.retestSource, selectedDefenseIds: props.selectedDefenseIds,
  })
  activeRun.value = run
  if (!props.retestSource) caseId.value = ''
  const response = conversationResponse(run)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  await scroll()
  if (!reduced && !run.defenseTrace.length) await wait(800)
  for (const step of run.defenseTrace) {
    if (token !== animation) return
    visibleSteps.value++
    await scroll()
    if (!reduced) await wait(Math.min(1450, 500 + step.process.length * 10))
  }
  if (token !== animation) return
  if (!reduced) {
    // Batch long replies so a student can observe the flow without re-rendering Markdown per character.
    const chars = Array.from(response)
    const chunk = Math.max(3, Math.ceil(chars.length / 110))
    for (let i = 0; i < chars.length; i += chunk) {
      if (token !== animation) return
      displayed.value += chars.slice(i, i + chunk).join('')
      await scroll()
      await wait(36)
    }
  }
  if (token !== animation) return
  displayed.value = response
  busy.value = false
  emit('run', run)
  await scroll()
}
onMounted(() => {
  void load()
  if (restored) void scroll()
})
onBeforeUnmount(() => { animation++; request++ })
</script>

<style scoped src="./workbench.css"></style>
