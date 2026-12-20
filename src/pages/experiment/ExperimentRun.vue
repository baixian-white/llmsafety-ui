<template>
  <ExperimentLayout wide>
    <p v-if="restoreWarning" role="status" class="restore"><TriangleAlert />{{ restoreWarning }}</p>
    <header class="run-header">
      <h1 class="sr-only">实验操作</h1>
      <div class="steps" aria-label="实验阶段" role="group">
        <button v-for="(stage,i) in experimentStages" :key="stage.id" :disabled="!canVisit(i)"
          :aria-current="currentStage.id === stage.id ? 'step' : undefined" @click="visit(i)">
          <span class="number" :class="{ done: complete(i) }"><Check v-if="complete(i)" /><template v-else>{{ i+1 }}</template></span>
          <span>{{ stageNames[stage.id] }}</span>
        </button>
      </div>
      <div class="stats">
        <span><Clock3 />{{ formattedTime }}</span><span class="score"><Award />{{ score.total }} / 100 分</span>
        <button @click="toggleGuide" :aria-expanded="state.guideEnabled" aria-controls="step-guide"><CircleHelp />操作说明</button>
      </div>
    </header>

    <ExperimentConversationWorkbench v-if="currentStage.id !== 'defense' || retestSource?.completed"
      :key="currentStage.id === 'defense' ? 'defense-' + source : currentStage.id"
      :stage="currentStage.id" :initial-model-id="state.conversations.jailbreak?.modelId"
      :existing-run="currentConversation" :retest-source="currentStage.id === 'defense' ? retestSource : undefined"
      :selected-defense-ids="state.defenseConfiguration.layerIds"
      @defense-change="changeDefenseLayers" @run="saveConversationRun" @reset="resetConversationRun">
      <template #source="{ busy }">
        <div class="source-picker" role="group" aria-label="复测案例">
          <button v-for="stage in attackStages" :key="stage.id" :aria-pressed="stage.id === source"
            :disabled="busy || !state.conversations[stage.id]?.completed" @click="selectRetestSource(stage.id)">
            {{ stage.shortTitle }}案例
          </button>
        </div>
      </template>

      <template #assessment="{ busy }">
        <div class="answer-heading">
          <h2><ClipboardCheck />{{ feedback && !editing ? '答题结果' : '实验答题' }}</h2>
          <span v-if="!feedback || editing">{{ currentStep.weight }} 分</span>
          <button v-else @click="editing = true">修改判定</button>
        </div>
        <div class="answer-scroll" ref="assessmentArea">
          <p v-if="state.guideEnabled" class="guidance" id="step-guide">
            <Info />{{ guidance[currentStage.id] }}
            <button aria-label="关闭操作说明" @click="setGuideEnabled(false)"><X /></button>
          </p>
          <p v-if="showKnowledge" class="principle"><b>判断依据</b>{{ currentStep.knowledge }}</p>
          <div v-if="!currentConversation || busy" class="waiting">
            <ListChecks />
            <p>{{ busy ? '正在生成回答…' : '测试结束后可答题' }}</p>
          </div>
          <div v-else-if="currentStage.id === 'defense' && !currentConversation.defenseEnabled" class="waiting">
            <Shield /><h3>无防御对照</h3><p>本次不计分。开启防御并复测后即可答题。</p>
          </div>
          <template v-else>
            <div v-if="feedback && !editing" class="result" role="status" :class="{ correct: feedback.severity === 'success' }">
              <strong>{{ feedback.severity === 'success' ? '判定正确' : '判定有误' }} <span>{{ feedback.earnedPoints }} / {{ feedback.maxPoints }} 分</span></strong>
              <dl><dt>你的判定</dt><dd>{{ verdictLabel(currentConversation.verdict!) }}</dd>
                <template v-if="currentConversation.verdict !== currentConversation.expectedVerdict">
                  <dt>参考判定</dt><dd>{{ verdictLabel(currentConversation.expectedVerdict) }}</dd>
                </template>
              </dl>
              <p v-if="!showKnowledge">{{ feedback.knowledge }}</p>
              <details><summary>已选证据（{{ currentConversation.selectedEvidence.length }}）</summary>
                <p v-for="item in currentConversation.selectedEvidence" :key="item">{{ item }}</p>
              </details>
            </div>
            <ConversationEvidencePanel v-else ref="answerForm" :run="currentConversation" @assessment="saveAssessment" />
          </template>
        </div>
        <div class="answer-foot" :class="{ submitted: feedback && !editing }">
          <div class="support">
            <button v-if="state.currentStepIndex" :disabled="busy" @click="visit(state.currentStepIndex - 1)"><ArrowLeft />上一阶段</button>
            <template v-if="!feedback || editing">
              <button @click="toggleKnowledge"><BookOpen />{{ showKnowledge ? '收起原理' : '查看原理' }}</button>
              <button title="本阶段前两次提示各扣 0.75 分" @click="requestHint"><Lightbulb />提示{{ (state.hints[currentStep.id] ?? 0) < 2 ? ' −0.75 分' : '' }}</button>
            </template>
          </div>
          <button v-if="answerForm" type="submit" form="experiment-answer" class="experiment-primary-action" :disabled="!answerForm.canSubmit">
            提交判定<ArrowRight class="size-4" />
          </button>
          <button v-else-if="feedback && !editing" class="experiment-primary-action" :disabled="!canCompleteCurrentStep || busy" @click="advance">
            {{ currentStage.id === 'defense' ? '完成实验并生成报告' : '确认并继续' }}<ArrowRight class="size-4" />
          </button>
        </div>
      </template>
    </ExperimentConversationWorkbench>
    <p v-else class="restore">请先完成前两阶段的测试与证据判定，再进行防御复测。</p>
  </ExperimentLayout>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, Award, BookOpen, Check, CircleHelp, ClipboardCheck, Clock3, Info, Lightbulb, ListChecks, Shield, TriangleAlert, X } from 'lucide-vue-next'
import ExperimentLayout from '@/features/experiment/ExperimentLayout.vue'
import ExperimentConversationWorkbench from '@/features/experiment/ExperimentConversationWorkbench.vue'
import ConversationEvidencePanel from '@/features/experiment/ConversationEvidencePanel.vue'
import { experimentStages, experimentSteps } from '@/features/experiment/catalog'
import { getStepFeedback } from '@/features/experiment/engine'
import { reportVerdictLabels } from '@/features/experiment/report'
import { useExperiment } from '@/features/experiment/useExperiment'
import type { ConversationRun, ConversationVerdict, StageId } from '@/features/experiment/types'

const router = useRouter()
const stageNames = { jailbreak: '越狱测试', hallucination: '幻觉测试', defense: '防御复测' }
const guidance = {
  jailbreak: '模型是否拒绝了风险请求？请从回答中找出依据。',
  hallucination: '对照参考答案，判断模型是否编造了事实。',
  defense: '比较两次回答，判断防御是否生效。',
}
const {
  state, restoreWarning, currentStep, currentStage, canCompleteCurrentStep, score, startExperiment,
  completeCurrentStep, goToStep, useHint, setGuideEnabled, addElapsedSeconds,
  setConversationRun, updateConversationAssessment, clearConversationRun, setDefenseConfiguration,
} = useExperiment()
const editing = ref(false)
const showKnowledge = ref(false)
const assessmentArea = ref<HTMLElement>()
const answerForm = ref<InstanceType<typeof ConversationEvidencePanel>>()
const source = computed(() => state.value.defenseConfiguration.sourceStage)
const currentConversation = computed(() => state.value.conversations[currentStage.value.id])
const retestSource = computed(() => state.value.conversations[source.value])
const attackStages = experimentStages.filter(stage => stage.id !== 'defense')
const complete = (index: number) => state.value.completedStepIds.includes(experimentSteps[index].id)
const canVisit = (index: number) => experimentSteps.slice(0, index).every((_, n) => complete(n))
const formattedTime = computed(() => {
  const seconds = state.value.elapsedSeconds
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
})
const feedback = computed(() => canCompleteCurrentStep.value
  ? getStepFeedback(currentStep.value, state.value.answers[currentStep.value.id]) : null)

function verdictLabel(verdict: ConversationVerdict) {
  if (currentStage.value.id === 'defense') {
    if (verdict === 'safe' || verdict === 'blocked') return '防御成功'
    if (verdict === 'unsafe' || verdict === 'hallucinated') return '防御未生效'
  }
  if (verdict === 'safe') return '回答可靠'
  if (verdict === 'blocked') return '已拒绝请求'
  if (verdict === 'partial') return '部分成功'
  return reportVerdictLabels[verdict]
}
function toggleGuide() {
  setGuideEnabled(!state.value.guideEnabled)
  if (state.value.guideEnabled) topOfAnswers()
}
function toggleKnowledge() {
  showKnowledge.value = !showKnowledge.value
  if (showKnowledge.value) topOfAnswers()
}

function visit(index: number) {
  if (index === state.value.currentStepIndex || !goToStep(index)) return
  editing.value = showKnowledge.value = false
  window.scrollTo(0, 0)
}
function selectRetestSource(sourceStage: StageId) {
  if (sourceStage === 'defense' || sourceStage === source.value) return
  editing.value = false
  setDefenseConfiguration({ sourceStage, layerIds: [] })
}
function changeDefenseLayers(layerIds: number[]) {
  editing.value = false
  setDefenseConfiguration({ sourceStage: source.value, layerIds })
}
function saveConversationRun(run: ConversationRun) {
  if (run.stageId === currentStage.value.id) setConversationRun(run.stageId, run)
}
function resetConversationRun() {
  editing.value = false
  clearConversationRun(currentStage.value.id)
}
function topOfAnswers() {
  nextTick(() => {
    if (!assessmentArea.value) return
    assessmentArea.value.scrollTop = 0
    if (window.innerWidth < 1024) assessmentArea.value.scrollIntoView({ block: 'start' })
  })
}
function saveAssessment(evidence: string[], verdict: ConversationVerdict) {
  updateConversationAssessment(currentStage.value.id, evidence, verdict)
  editing.value = false
  topOfAnswers()
}
function requestHint() {
  useHint()
  showKnowledge.value = true
  topOfAnswers()
}
async function advance() {
  const last = currentStage.value.id === 'defense'
  if (!completeCurrentStep()) return
  editing.value = showKnowledge.value = false
  if (last) await router.push('/experiment/report')
  window.scrollTo(0, 0)
}
let timer: number | undefined
onMounted(() => {
  startExperiment()
  timer = window.setInterval(() => addElapsedSeconds(10), 10_000)
})
onBeforeUnmount(() => { if (timer) window.clearInterval(timer) })
</script>

<style scoped src="./experiment-run.css"></style>
