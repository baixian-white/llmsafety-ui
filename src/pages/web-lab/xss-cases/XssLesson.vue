<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowRight, Braces, CalendarDays, ChevronRight, Code2, Database, FlaskConical, History, Info,
  ListFilter, ListOrdered, LockKeyhole, MessagesSquare, Monitor, RotateCcw, Search,
  Shield, ShieldAlert, ShieldCheck, TriangleAlert,
} from 'lucide-vue-next'
import { useLabStage } from '../useLabStage'
import { setLauncherTarget } from '@/features/assistant/launcher'
import { cases, phases, type CaseId, type Lesson } from './catalog'
import { useXssLesson, type RecordItem } from './useXssLesson'
import SceneDesk from './SceneDesk.vue'
import PageTrace from './PageTrace.vue'
import PracticeData from './PracticeData.vue'
import PracticeHistory from './PracticeHistory.vue'

const props = defineProps<{ lesson: Lesson }>()
defineEmits<{ sql: [] }>()
const route = useRoute()
const stageStyle = useLabStage()
const lab = useXssLesson(props.lesson)
const {
  scene, phase, free, comparing, empty, step, done, playing, strategies, metrics, enabled, pending,
  pause, play, seek, selectPhase, reset, submit: run, result, summary, history,
} = lab
const caseIcons = { search:Search, board:MessagesSquare, preview:CalendarDays }
const layerIcons = { length:ListFilter, text:Code2, csp:ShieldCheck, httpOnly:LockKeyhole }
const summaryIcons = { risk:ShieldAlert, warn:TriangleAlert, safe:ShieldCheck, neutral:Info }
const selectedNames = computed(() => strategies.value.filter(item => item.on).map(item => item.title).join(' · '))
const editing = ref(false)
const panel = ref<'data'|'trace'|'history'>('data')
const trace = ref<HTMLElement>()
const results = ref<HTMLElement>()
function caseLink(id: CaseId) {
  const query = { ...route.query, topic:'xss', case:id }
  return { path:route.path, query, hash:route.hash }
}
function scrollTo(target?: HTMLElement) {
  if (window.innerWidth < 880) nextTick(() => target?.scrollIntoView({ block:'start' }))
}
function openPanel(next: typeof panel.value) {
  if (next !== 'trace' && result.value) seek(3)
  else pause()
  panel.value = next
}
function change(next: typeof phase.value) {
  if (editing.value) return
  selectPhase(next)
  if (next === 'practice') panel.value = result.value ? 'trace' : 'data'
  if (next === 'incident') scrollTo(trace.value)
  else window.scrollTo(0,0)
}
function submit() {
  if (empty.value || playing.value || editing.value) return
  if (comparing.value && !run()) return
  if (free.value) panel.value = 'trace'
  else play(true)
  scrollTo(comparing.value ? results.value : trace.value)
}
function pick(index: number) {
  lab.readPost(false)
  lab.edit({ index })
  if (window.innerWidth < 880) document.getElementById('xss-value')?.scrollIntoView({ block:'center' })
}
function restore(trial: RecordItem) {
  lab.restore(trial)
  panel.value = 'data'
  window.scrollTo(0,0)
}
watch(pending, value => {
  if (value && panel.value === 'trace') panel.value = 'data'
}, { flush:'sync' })
const oldTitle = document.title
onMounted(() => {
  if (route.query.practice === '1') change('practice')
  document.title = scene.heading + ' | 大模型安全交互式教学平台'
  window.scrollTo(0,0)
})
onBeforeUnmount(() => { document.title = oldTitle })
</script>

<template>
  <main class="web-lab lesson xss-lesson" :class="{ comparing, practicing:free }">
    <div class="page" :style="stageStyle">
      <header class="intro">
        <h1><span class="brand-mark" aria-hidden="true"><Shield /></span>{{ free ? scene.title + ' · 自由演练' : scene.heading }}</h1>
        <div class="course-nav">
          <div class="case-tabs" role="navigation" aria-label="XSS 案例">
            <RouterLink v-for="item in cases" :key="item.id" :to="caseLink(item.id)" :aria-current="item.id === scene.id ? 'page' : 'false'">
              <component :is="caseIcons[item.id]" />{{ item.title }}
            </RouterLink>
          </div>
          <div class="course-switch" role="group" aria-label="学习专题">
            <button aria-pressed="false" @click="$emit('sql')"><Database />SQL 注入</button>
            <button aria-pressed="true" @click="change('normal')"><Monitor />XSS 攻击</button>
          </div>
        </div>
      </header>
      <div class="lesson-bar">
        <nav :aria-label="scene.title + '实验步骤'">
          <template v-for="(item, index) in phases" :key="item.id">
            <ChevronRight class="divider" v-if="index" />
            <button :disabled="editing" :aria-current="phase === item.id ? 'step' : undefined" @click="change(item.id)">
              <span>{{ index + 1 }}</span>{{ item.title }}
            </button>
          </template>
        </nav>
        <div class="extras">
          <span :ref="setLauncherTarget" class="inline-flex"></span>
          <button class="plain" :disabled="editing" :aria-pressed="free" @click="change(free ? 'normal' : 'practice')"><FlaskConical />自由演练</button>
          <button class="plain" :disabled="editing" @click="reset(); panel='data'"><RotateCcw />重置</button>
        </div>
      </div>
      <section v-if="comparing" class="defenses" aria-label="防御策略">
        <button v-for="item in strategies" :key="item.key" role="switch" :aria-checked="item.on"
          :aria-describedby="'status-' + item.key" :disabled="editing"
          :data-effective="item.effective" :aria-label="item.title" :title="item.hint"
          class="sheet" @click="lab.toggle(item.key)">
          <span><component :is="layerIcons[item.key]" />{{ item.title }}<i /></span>
          <small :id="'status-' + item.key">
            {{ item.hint }}
            <b v-if="done && item.on" class="strategy-result">{{ item.status }}</b>
          </small>
        </button>
      </section>
      <div class="panels">
        <SceneDesk :lab="lab" :editing="editing" @submit="submit"/>
        <div class="trace-wrap" ref="trace" :class="{ 'practice-pane sheet':free }">
          <div v-if="free" class="practice-tabs" role="group" aria-label="演练工作区">
            <button :aria-pressed="panel === 'data'" @click="openPanel('data')"><Database />模拟数据</button>
            <button :aria-pressed="panel === 'trace'" :disabled="editing || pending" @click="openPanel('trace')"><ListOrdered />处理过程</button>
            <button :aria-pressed="panel === 'history'" :disabled="editing" @click="openPanel('history')"><History />实验记录 <b>{{ history.length }}</b></button>
          </div>
          <PracticeData v-if="free && panel === 'data'" :lab="lab" :editing="editing" @editing="editing=$event" @pick="pick"/>
          <PracticeHistory v-else-if="free && panel === 'history'" :history="history" @restore="restore"/>
          <PageTrace v-else-if="result" :result="result" :step="step" :playing="playing" @seek="seek" @pause="pause" @play="play()"/>
          <section v-else class="sheet waiting-query" aria-label="页面处理过程">
            <h2><Monitor />页面处理过程</h2>
            <div>
              <span class="signal"><ListOrdered /></span>
              <strong>{{ empty ? '等待输入' : '等待提交' }}</strong>
              <p>{{ selectedNames || '未开启防御' }}</p>
            </div>
          </section>
        </div>
      </div>
      <section ref="results" class="summary sheet" :class="{ assessed: summary.query && !editing }" :data-tone="editing ? 'neutral' : summary.tone"
        :aria-label="free ? '演练结果' : comparing ? '防御结果' : '实验结果'">
        <div v-if="editing" class="conclusion" role="status">
          <div><strong>正在编辑模拟数据</strong><p>保存后请重新提交。历史记录与预设案例不受影响。</p></div>
        </div>
        <template v-else>
        <div class="conclusion" role="status" aria-atomic="true">
          <div class="finding">
            <span class="signal" aria-hidden="true"><component :is="summaryIcons[summary.tone]" /></span>
            <div><strong>{{ summary.title }}</strong><p>{{ summary.note }}</p></div>
          </div>
          <div v-if="summary.query" class="query-status" :data-tone="summary.query.tone">
            <strong><Braces aria-hidden="true" />{{ summary.query.title }}</strong>
            <p>{{ summary.query.note }}</p>
          </div>
        </div>
        <div v-if="comparing && done" class="metrics"
          :aria-label="enabled.length ? '同一输入的防御前后对比' : '未防御时的结果'">
          <small>{{ free && enabled.length ? '同一输入，未防御' : '未防御' }} <template v-if="enabled.length"><ArrowRight /> 防御后</template></small>
          <span v-for="[label, before, after] in metrics" :key="label" :data-harm="Number(after) > 0">
            {{ label }} <template v-if="enabled.length"><b>{{ before }}</b><ArrowRight /></template><strong>{{ after }}</strong>
          </span>
        </div>
        <button class="primary" v-else-if="!empty && !done && !pending" @click="seek(3)">查看结果<ArrowRight /></button>
        <button class="primary" v-else-if="phase === 'normal'" @click="change('incident')">模拟风险<ArrowRight /></button>
        <button class="primary" v-else-if="phase === 'incident'" @click="change('defense')">对比防御效果<ArrowRight /></button>
        </template>
      </section>
      <div class="footnote"><ShieldCheck />{{ free ? '仅使用虚构数据 · 刷新或离开案例后清空记录' : '本地教学模拟 · 不执行输入或读取真实 Cookie' }}</div>
    </div>
  </main>
</template>

<style scoped src="../classroom.css"></style>
<style scoped src="../platform.css"></style>
<style scoped src="../sql-cases/lesson.css"></style>
<style scoped src="../sql-cases/practicePane.css"></style>
<style scoped>
.xss-lesson .intro h1 { letter-spacing:-.025em }
.xss-lesson .metrics { grid-template-columns:repeat(2,minmax(0,auto)); column-gap:14px }
@media(max-width:1120px) { .xss-lesson .metrics { column-gap:8px } }
@media(max-width:540px) {
  .xss-lesson .metrics { width:100%; gap:4px 10px }
  .metrics small { grid-column:1/-1 }
  .metrics span { font-size:12px; gap:2px }
}
@media(max-width:365px) {
  .xss-lesson .metrics span { flex-wrap:wrap }
  .xss-lesson .metrics span svg { width:11px }
}
</style>
