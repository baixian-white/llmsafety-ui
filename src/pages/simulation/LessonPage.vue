<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, ArrowRight, Check, RotateCcw } from 'lucide-vue-next'
import LessonConcept from '@/components/simulation/LessonConcept.vue'
import LessonQuestion from '@/components/simulation/LessonQuestion.vue'
import LessonMaterial from '@/components/simulation/LessonMaterial.vue'
import LessonTutor from '@/components/simulation/LessonTutor.vue'
import { loadLesson } from '@/simulation/module/api'
import { categories } from '@/simulation/module/catalog'
import { categoryCaseFocus, categoryFoundations } from '@/simulation/module/categoryFoundations'
import {
  analysisComplete,
  chooseLessonBranch,
  correct,
  currentComplete,
  freshLessonProgress,
  recordAnswer,
  restoreLessonProgress,
  storageKey,
  touch,
} from '@/simulation/module/progress'
import type { LessonProgress } from '@/simulation/module/progress'
import type { LessonCase, LessonQuestion as Question, LessonStage } from '@/simulation/module/types'
import type { LessonTutorContext } from '@/simulation/module/api'
import './simulation.css'
import './module.css'
import './learning.css'
const route = useRoute(),
  lesson = ref<LessonCase | null>(null),
  p = ref<LessonProgress | null>(null),
  loading = ref(true),
  storageError = ref(false),
  loadError = ref(false),
  restored = ref(false),
  heading = ref<HTMLElement>()
const undoSnapshot = ref<LessonProgress | null>(null)
const contentUpdated = ref(false)
const stages = [
  { id: 'concept' as const, title: '概念学习' },
  { id: 'analysis' as const, title: '案例解析' },
  { id: 'experiment' as const, title: '交互实验' },
]
const back = computed(() => ({
  path: '/simulation',
  query: {
    q: typeof route.query.q === 'string' ? route.query.q : undefined,
    ...(categories.some((c) => c.id === route.query.category)
      ? {
          category: route.query.category,
          basics: route.query.basics === 'open' || route.query.basics === 'closed'
            ? route.query.basics : undefined,
        }
      : {}),
  },
}))
const categoryFocus = computed(() =>
  lesson.value ? categoryCaseFocus(lesson.value.category, lesson.value.id) : '',
)
const branch = computed(() => lesson.value?.branches.find((b) => b.id === p.value?.branch))
const analysisStep = computed(() => lesson.value?.analysis[p.value?.analysisStep || 0])
const experimentStep = computed(() => branch.value?.steps[p.value?.step || 0])
const step = computed(() =>
  p.value?.stage === 'analysis' ? analysisStep.value : experimentStep.value,
)
const materials = computed(
  () => step.value?.materialIds.map((id) => lesson.value!.materials[id]).filter(Boolean) || [],
)
const context = computed<LessonTutorContext>(() => ({
  stage: p.value?.stage || 'concept',
  branch: p.value?.branch || null,
  step:
    p.value?.stage === 'concept'
      ? 'concept-reading'
      : p.value?.stage === 'analysis'
        ? analysisStep.value?.id || ''
        : p.value?.summary
          ? 'summary'
          : experimentStep.value?.id || 'choose-branch',
  selections: Object.fromEntries(
    Object.entries(p.value?.answers || {}).map(([id, a]) => [id, a.optionId]),
  ),
}))
const hint = computed(() =>
  p.value?.stage === 'concept'
    ? '先读情境，找出需要核对的信息，再看概念解释。'
    : p.value?.summary
      ? '检查结论是否超出了本案例提供的证据和授权范围。'
      : step.value?.instruction || '选择一个分支，阅读它的任务说明。',
)
const complete = computed(
  () => !!lesson.value && !!p.value && currentComplete(lesson.value, p.value),
)
const activeQuestions = computed(() =>
  lesson.value
    ? [
        ...lesson.value.analysis.map((s) => s.question),
        ...(branch.value?.steps.map((s) => s.question) || []),
        lesson.value.finalQuestion,
      ]
    : [],
)
const branchResult = computed(() => branch.value?.result || lesson.value?.result)
const resultMaterials = computed(
  () =>
    branchResult.value?.materialIds.map((id) => lesson.value!.materials[id]).filter(Boolean) || [],
)
const resultStepMaterials = computed(
  () =>
    step.value?.resultMaterialIds?.map((id) => lesson.value!.materials[id]).filter(Boolean) || [],
)
async function focus() {
  await nextTick()
  heading.value?.focus({ preventScroll: true })
  window.scrollTo({ top: 0, behavior: 'instant' })
}
function persist() {
  if (!lesson.value || !p.value || p.value.caseId !== lesson.value.id || loading.value) return
  try {
    localStorage.setItem(storageKey(lesson.value.id), JSON.stringify(p.value))
  } catch {
    storageError.value = true
  }
}
let loadSequence = 0
async function load() {
  const sequence = ++loadSequence,
    id = String(route.params.caseId || '')
  loading.value = true
  loadError.value = false
  undoSnapshot.value = null
  contentUpdated.value = false
  try {
    const data = await loadLesson(id)
    if (sequence !== loadSequence) return
    lesson.value = data
    if (data) {
      let raw = null
      try {
        raw = localStorage.getItem(storageKey(id))
        if (raw) {
          try {
            const saved = JSON.parse(raw)
            contentUpdated.value =
              !!saved?.version && saved.version !== data.version && saved.caseId === id
            if (contentUpdated.value)
              localStorage.setItem(`${storageKey(id)}:previous:${saved.version}`, raw)
          } catch {
            /* Malformed progress is handled by restoreLessonProgress. */
          }
        }
      } catch {
        storageError.value = true
      }
      p.value = restoreLessonProgress(data, raw)
      restored.value = !!raw && p.value.startedAt > 0
      touch(p.value)
    }
  } catch {
    if (sequence === loadSequence) loadError.value = true
  } finally {
    if (sequence === loadSequence) {
      loading.value = false
      persist()
    }
  }
}
onUnmounted(() => {
  loadSequence++
})
watch(() => route.params.caseId, load, { immediate: true })
watch(p, persist, { deep: true })
function go(stage: LessonStage) {
  if (!p.value || !lesson.value) return
  if (stage === 'experiment' && !analysisComplete(lesson.value, p.value)) return
  p.value.stage = stage
  touch(p.value)
  focus()
}
function answer(q: Question, id: string) {
  undoSnapshot.value = null
  recordAnswer(lesson.value!, p.value!, q, id)
}
function choose(id: string | null) {
  undoSnapshot.value = null
  chooseLessonBranch(lesson.value!, p.value!, id)
  p.value!.stage = 'experiment'
  focus()
}
function next() {
  if (!step.value || !correct(p.value!, step.value.question)) return
  if (p.value!.stage === 'analysis') {
    if (p.value!.analysisStep < lesson.value!.analysis.length - 1) p.value!.analysisStep++
    else go('experiment')
  } else if (p.value!.step < branch.value!.steps.length - 1) p.value!.step++
  else p.value!.summary = true
  touch(p.value!)
  focus()
}
function previous() {
  if (p.value!.stage === 'analysis') {
    if (p.value!.analysisStep) p.value!.analysisStep--
    else go('concept')
  } else if (p.value!.summary) p.value!.summary = false
  else if (p.value!.step) p.value!.step--
  else choose(null)
  touch(p.value!)
  focus()
}
function restart() {
  undoSnapshot.value ||= JSON.parse(JSON.stringify(p.value))
  p.value = freshLessonProgress(lesson.value!)
  restored.value = false
  try {
    localStorage.removeItem(storageKey(lesson.value!.id))
  } catch {
    storageError.value = true
  }
  focus()
}
function undoRestart() {
  if (undoSnapshot.value?.caseId === lesson.value?.id) {
    p.value = undoSnapshot.value
    undoSnapshot.value = null
    touch(p.value!)
    focus()
  }
}
onMounted(() => {
  document.title = '案例实验｜大模型安全交互式教学平台'
})
</script>
<template>
  <main class="simulation-page sim-module sim-learning-lab">
    <div class="sim-shell">
      <template v-if="loading">
        <div class="sim-loading" role="status">
          正在准备案例…
          <div class="sim-skeleton" aria-hidden="true"></div>
        </div>
      </template>
      <section v-else-if="!lesson || loadError" class="sim-missing">
        <h1>{{ loadError ? '案例暂时无法打开' : '找不到这个案例' }}</h1>
        <p>请返回案例列表重新选择。</p>
        <RouterLink to="/simulation" class="sim-secondary">返回案例列表</RouterLink>
        <button v-if="loadError" type="button" class="sim-primary" @click="load">重新加载</button>
      </section>
      <template v-else-if="p">
        <header class="sim-page-header">
          <h1 ref="heading" tabindex="-1">{{ lesson.title }}</h1>
          <div class="sim-header-actions">
            <RouterLink :to="back">返回案例列表</RouterLink>
            <LessonTutor :lesson="lesson" :context="context" :hint="hint" />
          </div>
        </header>
        <nav class="sim-stages" aria-label="学习阶段">
          <button
            v-for="(s, i) in stages"
            :key="s.id"
            type="button"
            :class="{ active: p.stage === s.id }"
            :aria-current="p.stage === s.id ? 'step' : undefined"
            :disabled="s.id === 'experiment' && !analysisComplete(lesson, p)"
            @click="go(s.id)"
          >
            <span class="sim-stage-number">
              <Check v-if="i < stages.findIndex((x) => x.id === p!.stage)" :size="16" />
              <span v-else>{{ i + 1 }}</span>
            </span>
            {{ s.title }}
          </button>
        </nav>
        <p v-if="contentUpdated" class="sim-notice" role="status">
          本案例内容已更新，请从概念学习开始。
          <button type="button" @click="contentUpdated = false">收起</button>
        </p>
        <p v-if="restored" class="sim-notice" role="status">
          已接着上次的进度继续。
          <button type="button" @click="restored = false">收起</button>
        </p>
        <p v-if="storageError" class="sim-notice" role="status">
          当前无法保存进度，刷新后需要重新开始。
        </p>
        <div v-if="undoSnapshot" class="sim-notice sim-reset-notice" role="status">
          <span>本案例已重新开始。</span>
          <button type="button" aria-label="撤销重新开始" @click="undoRestart">撤销</button>
        </div>
        <section v-if="p.stage === 'concept'" class="sim-concept-reading">
          <LessonConcept :key="lesson.id" :lesson="lesson" />
          <p class="sim-case-foundation-context">
            {{ categoryFocus }}
            <RouterLink
              :to="{
                path: '/simulation',
                query: { category: lesson.category },
                hash: '#category-foundation',
              }"
            >
              回顾{{ categoryFoundations[lesson.category].title }}
            </RouterLink>
          </p>
          <div class="sim-concept-next">
            <p>接下来，阅读案例材料，看看这个问题怎样发生。</p>
            <button type="button" class="sim-primary" @click="go('analysis')">
              进入案例解析
              <ArrowRight :size="16" />
            </button>
          </div>
        </section>
        <template v-else-if="p.stage === 'experiment' && !branch">
          <section class="sim-experiment-intro">
            <h2>完成一次核查</h2>
            <p>{{ lesson.experimentIntro }}</p>
            <p>三个分支代表不同的核查角度，选择本身不判对错。完成后可以体验其他分支。</p>
          </section>
          <div class="sim-branch-selection">
            <h2>选择一种处理方式</h2>
            <div class="sim-branches">
              <button
                v-for="b in lesson.branches"
                :key="b.id"
                :data-branch="b.id"
                type="button"
                @click="choose(b.id)"
              >
                <span class="sim-branch-letter">{{ b.letter }}</span>
                <span>
                  <strong>{{ b.title }}</strong>
                  <small>{{ b.description }}</small>
                </span>
                <ArrowRight :size="18" />
              </button>
            </div>
            <button type="button" class="sim-secondary" @click="go('analysis')">
              <ArrowLeft :size="16" />
              回看案例
            </button>
          </div>
        </template>
        <template v-else-if="p.stage === 'experiment' && p.summary && branch">
          <div class="sim-summary-title">
            <h2>本次结果</h2>
            <span v-if="complete" class="sim-completion" role="status">
              <Check :size="16" />
              已完成
            </span>
            <p>分支 {{ branch.letter }}：{{ branch.title }}</p>
          </div>
          <div class="sim-task-layout">
            <div class="sim-material-area">
              <LessonMaterial v-for="m in resultMaterials" :key="m.id" :material="m" />
              <p class="sim-teaching">{{ branchResult?.body }}</p>
              <p class="sim-takeaway">{{ branch.takeaway }}</p>
            </div>
            <div class="sim-task-area">
              <LessonQuestion
                :question="lesson.finalQuestion"
                :answer="p.answers[lesson.finalQuestion.id]"
                @select="answer(lesson.finalQuestion, $event)"
              />
              <div class="sim-actions">
                <button type="button" class="sim-secondary" @click="previous">
                  <ArrowLeft :size="16" />
                  返回实验
                </button>
                <button
                  type="button"
                  class="sim-primary"
                  :disabled="!complete"
                  @click="choose(null)"
                >
                  体验其他分支
                  <ArrowRight :size="16" />
                </button>
              </div>
              <div class="sim-inline-links">
                <RouterLink :to="back">返回案例列表</RouterLink>
                <button type="button" @click="restart">
                  <RotateCcw :size="14" />
                  重新开始
                </button>
              </div>
            </div>
          </div>
          <section class="sim-methods">
            <h3>这次可以带走的方法</h3>
            <ul>
              <li v-for="takeaway in lesson.result.takeaways" :key="takeaway">{{ takeaway }}</li>
            </ul>
          </section>
          <details class="sim-learning-report">
            <summary>学习记录</summary>
            <p>
              当前分支完成{{ activeQuestions.filter((q) => correct(p!, q)).length }} /
              {{ activeQuestions.length }}个判断。已完成{{ p.completedBranches.length }}个分支。
            </p>
            <div
              v-for="q in activeQuestions.filter((q) => p!.answers[q.id])"
              :key="q.id"
              class="sim-answer-review"
            >
              <strong>{{ q.title }}</strong>
              <p>
                你的选择：{{ q.options.find((o) => o.id === p!.answers[q.id]!.optionId)?.text }}
              </p>
              <p>{{ q.feedback }}</p>
            </div>
          </details>
        </template>
        <template v-else-if="step">
          <section v-if="p.stage === 'analysis'" class="sim-case-intro">
            <h2>阅读这个案例</h2>
            <p>{{ lesson.caseIntro }}</p>
          </section>
          <div class="sim-route-context" role="status">
            <span>
              {{ p.stage === 'analysis' ? '案例解析' : `分支 ${branch?.letter}：${branch?.title}` }}
            </span>
            <span>
              {{ p.stage === 'analysis' ? p.analysisStep + 1 : p.step + 1 }} /
              {{ p.stage === 'analysis' ? lesson.analysis.length : branch?.steps.length }}
            </span>
          </div>
          <ol
            class="sim-branch-steps"
            aria-label="当前阶段步骤"
            :style="{
              '--sim-step-count':
                p.stage === 'analysis' ? lesson.analysis.length : branch?.steps.length,
            }"
          >
            <li
              v-for="(s, i) in p.stage === 'analysis' ? lesson.analysis : branch?.steps"
              :key="s.id"
              :class="{ active: (p.stage === 'analysis' ? p.analysisStep : p.step) === i }"
              :aria-current="
                (p.stage === 'analysis' ? p.analysisStep : p.step) === i ? 'step' : undefined
              "
            >
              <span>{{ i + 1 }}</span>
              <span>{{ s.title }}</span>
            </li>
          </ol>
          <section class="sim-mobile-guidance">
            <h2>{{ step.title }}</h2>
            <p>{{ step.instruction }}</p>
          </section>
          <div class="sim-task-layout">
            <div class="sim-material-area">
              <LessonMaterial v-for="m in materials" :key="m.id" :material="m" />
            </div>
            <div class="sim-task-area">
              <section class="sim-step-guidance">
                <h2>{{ step.title }}</h2>
                <p>{{ step.instruction }}</p>
              </section>
              <LessonQuestion
                :key="step.question.id"
                :question="step.question"
                :answer="p.answers[step.question.id]"
                @select="answer(step.question, $event)"
              />
              <div v-if="correct(p, step.question)" class="sim-step-results">
                <LessonMaterial v-for="m in resultStepMaterials" :key="m.id" :material="m" />
              </div>
              <div class="sim-actions">
                <button type="button" class="sim-secondary" @click="previous">
                  <ArrowLeft :size="16" />
                  上一步
                </button>
                <button
                  type="button"
                  class="sim-primary"
                  :disabled="!correct(p, step.question)"
                  @click="next"
                >
                  {{
                    p.stage === 'analysis' && p.analysisStep === lesson.analysis.length - 1
                      ? '开始实验'
                      : p.stage === 'experiment' && p.step === branch!.steps.length - 1
                        ? '查看结果'
                        : '下一步'
                  }}
                  <ArrowRight :size="16" />
                </button>
              </div>
              <button
                v-if="p.stage === 'experiment'"
                type="button"
                class="sim-text-button"
                @click="choose(null)"
              >
                重新选择分支
              </button>
            </div>
          </div>
        </template>
        <footer v-if="p.stage !== 'experiment' || !p.summary" class="sim-footer">
          <RouterLink :to="back" class="sim-text-button">返回案例列表</RouterLink>
          <button type="button" class="sim-text-button" @click="restart">
            <RotateCcw :size="14" />
            重新开始
          </button>
        </footer>
      </template>
    </div>
  </main>
</template>
