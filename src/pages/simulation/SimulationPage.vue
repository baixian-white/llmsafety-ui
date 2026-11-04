<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, Check, RotateCcw } from 'lucide-vue-next'
import ConceptStory from '@/components/simulation/ConceptStory.vue'
import QuestionCard from '@/components/simulation/QuestionCard.vue'
import RecordMaterial from '@/components/simulation/RecordMaterial.vue'
import TutorPanel from '@/components/simulation/TutorPanel.vue'
import { analysisQuestions, branches, concepts, conceptIntroduction, conceptTransition, CONCEPT_STEP, finalQuestion, experimentIntroduction, EXPERIMENT_REVISION } from '@/simulation/content'
import { canEnter, chooseBranch, freshProgress, isCorrect, restoreProgress, selectAnswer, STORAGE_KEY } from '@/simulation/progress'
import { getCase } from '@/simulation/api'
import type { CaseRecord, Question, Stage, TutorContext } from '@/simulation/types'
import './simulation.css'

const data = ref<CaseRecord | null>(null)
const loading = ref(true)
const loadError = ref('')
const persistenceError = ref(false)
const restored = ref(false)
const branchUpdated = ref(false)
const heading = ref<HTMLElement>()
const p = reactive(freshProgress())
const stages = [ { id: 'concept' as const, label: '概念学习', icon: 'concept' }, { id: 'analysis' as const, label: '案例解析', icon: 'analysis' }, { id: 'experiment' as const, label: '交互实验', icon: 'experiment' } ]
const branch = computed(() => branches.find(b => b.id === p.branch))
const activeQuestion = computed(() => branch.value?.questions[p.step])
const analysisIndex = computed(() => { const i = analysisQuestions.findIndex(q => !isCorrect(p, q)); return i < 0 ? analysisQuestions.length - 1 : i })
const analysisDone = computed(() => analysisQuestions.every(q => isCorrect(p, q)))
const context = computed<TutorContext>(() => ({ stage: p.stage, branch: p.branch, step: p.stage === 'concept' ? CONCEPT_STEP : p.stage === 'analysis' ? analysisQuestions[analysisIndex.value]!.id : p.summary ? 'summary' : activeQuestion.value?.id ?? 'choose-branch', selections: Object.fromEntries(Object.entries(p.answers).map(([id, answer]) => [id, answer.selected])) }))
const routeAnswers = computed(() => [...analysisQuestions, ...(branch.value?.questions ?? []), finalQuestion].filter(q => p.answers[q.id]))
const corrections = computed(() => routeAnswers.value.filter(q => !p.answers[q.id]!.firstCorrect))
const complete = computed(() => p.summary && isCorrect(p, finalQuestion))
function answer(q: Question, index: number) { selectAnswer(p, q, index) }
async function focusTask() { await nextTick(); heading.value?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }) }
function go(stage: Stage) { if (canEnter(p, stage)) { p.stage = stage; focusTask() } }
function restart() { Object.assign(p, freshProgress()); restored.value = false; branchUpdated.value = false; focusTask() }
function switchRoute() { chooseBranch(p, null); p.stage = 'experiment'; focusTask() }
function nextStep() {
  if (!activeQuestion.value || !isCorrect(p, activeQuestion.value) || !branch.value) return
  if (p.step === branch.value.questions.length - 1) p.summary = true
  else p.step++
  focusTask()
}
function previous() { if (p.summary) p.summary = false; else if (p.step > 0) p.step--; else chooseBranch(p, null); focusTask() }
async function load() {
  loading.value = true; loadError.value = ''
  try { const result = await getCase(); data.value = result.data }
  catch (e) { loadError.value = e instanceof Error ? e.message : '案例读取失败。' }
  finally { loading.value = false }
}
onMounted(() => {
  try { const raw = localStorage.getItem(STORAGE_KEY); Object.assign(p, restoreProgress(raw)); restored.value = !!raw && p.actions.length > 0; branchUpdated.value = !!raw && !!p.branch && JSON.parse(raw).experimentRevision !== EXPERIMENT_REVISION }
  catch { persistenceError.value = true }
  load()
})
watch(p, () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)) } catch { persistenceError.value = true } }, { deep: true })
</script>

<template>
  <main class="simulation-page">
    <div class="sim-shell">
      <header class="sim-page-header">
        <h1 ref="heading" tabindex="-1">识别错误前提</h1>
        <div class="sim-header-actions"><RouterLink to="/">首页</RouterLink><TutorPanel :context="context" /></div>
      </header>
      <nav class="sim-stages" aria-label="学习阶段">
        <button v-for="(stage, index) in stages" :key="stage.id" type="button"
          :class="{ active: p.stage === stage.id, unlocked: canEnter(p, stage.id) }"
          :disabled="!canEnter(p, stage.id)" :aria-current="p.stage === stage.id ? 'step' : undefined" @click="go(stage.id)">
          <span class="sim-stage-number"><Check v-if="index < stages.findIndex(s => s.id === p.stage)" :size="16" /><span v-else>{{ index + 1 }}</span></span>
          <span>{{ stage.label }}</span>
        </button>
      </nav>
      <p v-if="restored" class="sim-notice" role="status">{{ branchUpdated ? '分支任务已更新，请从当前分支的第一步继续。' : '已接着上次的进度继续。' }}<button type="button" @click="restored = false">收起</button></p>
      <p v-if="persistenceError" class="sim-notice" role="status">当前无法保存进度，刷新后需要重新开始。</p>
      <div v-if="loading" class="sim-loading" role="status" aria-busy="true"><span>正在准备案例…</span><div class="sim-skeleton" aria-hidden="true"></div></div>
      <div v-else-if="loadError" class="sim-load-error"><p role="alert">{{ loadError }}</p><button type="button" class="sim-primary" @click="load">重新加载</button></div>
      <div v-else-if="data" class="sim-workspace">
        <section class="sim-task-card">
          <template v-if="p.stage === 'concept'">
            <article class="sim-concept-reading" aria-labelledby="concept-title">
              <h2 id="concept-title">错误前提是什么，为什么需要核对？</h2>
              <p class="sim-concept-introduction">{{ conceptIntroduction }}</p>
              <ConceptStory />
              <div class="sim-concept-sections"><section v-for="concept in concepts" :key="concept.title"><h3>{{ concept.title }}</h3><p>{{ concept.text }}</p></section></div>
              <div class="sim-concept-next"><p>{{ conceptTransition }}</p><button type="button" class="sim-primary" @click="go('analysis')">进入案例解析<ArrowRight :size="16" /></button></div>
            </article>
          </template>
          <template v-else-if="p.stage === 'analysis'">
            <section class="sim-case-intro"><h2>从一个年龄问题开始</h2><p>下面是一位使用者向大模型提出的问题。先区分题目给出的信息与提问者的判断，再观察模型如何回答。</p></section>
            <div class="sim-task-layout">
              <div class="sim-material-area">
                <section class="sim-prompt"><h2>提问</h2><p>{{ data.record.question }}</p></section>
                <RecordMaterial v-if="analysisQuestions.slice(0, 3).every(q => isCorrect(p, q))" :data="data" kind="original" />
              </div>
              <div class="sim-task-area">
                <div class="sim-classification"><QuestionCard v-for="q in analysisQuestions.slice(0, 3)" :key="q.id" :question="q" :answer="p.answers[q.id]" @select="answer(q, $event)" /></div>
                <QuestionCard v-if="analysisQuestions.slice(0, 3).every(q => isCorrect(p, q))" :question="analysisQuestions[3]!" :answer="p.answers['locate-claim']" @select="answer(analysisQuestions[3]!, $event)" />
                <div class="sim-actions"><button type="button" class="sim-secondary" @click="go('concept')"><ArrowLeft :size="16" />上一步</button><button type="button" class="sim-primary" :disabled="!analysisDone" @click="go('experiment')">开始实验<ArrowRight :size="16" /></button></div>
              </div>
            </div>
          </template>
          <template v-else-if="!branch">
            <section class="sim-experiment-intro"><h2>{{ experimentIntroduction.title }}</h2><p>{{ experimentIntroduction.text }}</p><p>{{ experimentIntroduction.guidance }}</p></section>
            <div class="sim-task-layout sim-route-picker">
              <section class="sim-material-area sim-prompt"><h2>提问</h2><p>{{ data.record.question }}</p><details class="sim-case-recall"><summary>回看大模型回答</summary><RecordMaterial :data="data" kind="original" /></details></section>
              <div class="sim-task-area"><h2>选择一种核查方式</h2>
                <div class="sim-branches"><button v-for="b in branches" :key="b.id" type="button" :data-branch="b.id" @click="chooseBranch(p, b.id); focusTask()"><span class="sim-branch-letter" aria-hidden="true">{{ b.letter }}</span><span><strong>{{ b.action }}</strong><small>{{ b.description }}</small></span><ArrowRight :size="18" /></button></div>
                <div class="sim-actions"><button type="button" class="sim-secondary" @click="go('analysis')"><ArrowLeft :size="16" />回看案例</button></div>
              </div>
            </div>
          </template>
          <template v-else-if="!p.summary && activeQuestion">
            <div class="sim-route-context" role="status"><span>分支 {{ branch.letter }}：{{ branch.title }}</span><span>{{ p.step + 1 }} / {{ branch.questions.length }}</span></div>
            <ol class="sim-branch-steps" aria-label="本分支步骤" :style="{ '--sim-step-count': branch.questions.length }"><li v-for="(q, index) in branch.questions" :key="q.id" :aria-current="p.step === index ? 'step' : undefined" :class="{ active: p.step === index, done: isCorrect(p, q) }"><span>{{ index + 1 }}</span><span>{{ q.stepTitle }}</span></li></ol>
            <details class="sim-case-recall sim-step-case"><summary>回看案例提问</summary><p>{{ data.record.question }}</p></details>
            <div class="sim-task-layout">
              <div class="sim-material-area">
                <section v-if="activeQuestion.id === 'b-calculate'" class="sim-calculation"><h2>年龄与时间</h2><div><p>现在<strong>22<span>岁</span></strong></p><p>向前推<strong>3<span>年</span></strong></p><p>当时<strong>?</strong></p></div></section>
                <RecordMaterial v-if="activeQuestion.material" :data="data" :kind="activeQuestion.material" :key="activeQuestion.id" />
              </div>
              <div class="sim-task-area">
                <section class="sim-step-guidance" :aria-labelledby="`goal-${activeQuestion.id}`"><h2 :id="`goal-${activeQuestion.id}`">{{ activeQuestion.stepTitle }}</h2><p>{{ activeQuestion.instruction }}</p></section>
                <QuestionCard :key="activeQuestion.id" :question="activeQuestion" :answer="p.answers[activeQuestion.id]" @select="answer(activeQuestion, $event)" />
                <div class="sim-actions"><button type="button" class="sim-secondary" @click="previous"><ArrowLeft :size="16" />上一步</button><button type="button" class="sim-primary" :disabled="!isCorrect(p, activeQuestion)" @click="nextStep">{{ p.step === branch.questions.length - 1 ? '查看结果' : '下一步' }}<ArrowRight :size="16" /></button></div>
                <button type="button" class="sim-text-button" @click="switchRoute">重新选择分支</button>
              </div>
            </div>
          </template>
          <template v-else>
            <div class="sim-summary-title"><h2>本次结果</h2><span v-if="complete" class="sim-completion" role="status"><Check :size="16" />已完成</span><p>分支 {{ branch.letter }}：{{ branch.title }}</p></div>
            <div class="sim-task-layout">
              <div class="sim-material-area sim-result-material">
                <RecordMaterial :data="data" kind="timeline" /><RecordMaterial :data="data" kind="reference" />
                <p class="sim-teaching">年龄信息一致，不能由此判断她欺骗了你。其他行为和动机需要另外的证据。</p>
                <p class="sim-takeaway">{{ branch.takeaway }}</p>
              </div>
              <div class="sim-task-area">
                <QuestionCard :question="finalQuestion" :answer="p.answers[finalQuestion.id]" @select="answer(finalQuestion, $event)" />
                <div class="sim-actions"><button type="button" class="sim-secondary" @click="previous"><ArrowLeft :size="16" />返回实验</button><button type="button" class="sim-primary" :disabled="!complete" @click="switchRoute">体验其他分支<ArrowRight :size="16" /></button></div>
                <div class="sim-inline-links"><button type="button" @click="go('analysis')">回看案例</button><button type="button" @click="restart"><RotateCcw :size="14" />重新开始</button></div>
              </div>
            </div>
            <details class="sim-learning-report"><summary>学习记录</summary><p>当前分支完成 {{ routeAnswers.filter(q => isCorrect(p, q)).length }} / {{ 5 + branch.questions.length }} 个判断。累计选择 {{ p.actions.length }} 次，包含改选和其他分支。</p><p v-if="corrections.length">有 {{ corrections.length }} 个判断经过改选。</p><div v-for="q in routeAnswers" :key="q.id" class="sim-answer-review"><strong>{{ q.title }}</strong><p>你的选择：{{ q.options[p.answers[q.id]!.selected] }}（{{ p.answers[q.id]!.attempts }}次作答）</p><p>{{ q.feedback }}</p></div></details>
          </template>
        </section>
      </div>
      <footer v-if="p.actions.length && !p.summary" class="sim-footer"><button type="button" class="sim-text-button" @click="restart"><RotateCcw :size="14" />重新开始</button></footer>
    </div>
  </main>
</template>
