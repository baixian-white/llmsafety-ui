<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowRight, BookOpen, Braces, ChevronRight, ClipboardList, Database, EyeOff, FlaskConical, GraduationCap,
  Info, KeyRound, ListFilter, LockKeyhole, Monitor, RotateCcw, Shield, ShieldAlert, ShieldCheck,
  ShoppingBag, Ticket, TriangleAlert, History, ListOrdered,
} from 'lucide-vue-next'
import { useLabStage } from '../useLabStage'
import { setLauncherTarget } from '@/features/assistant/launcher'
import type { Phase } from '../order-lesson/lesson'
import { useOrderLesson } from '../order-lesson/useOrderLesson'
import Storefront from '../order-lesson/Storefront.vue'
import QueryTrace from '../order-lesson/QueryTrace.vue'
import PracticeData from '../order-lesson/PracticeData.vue'
import PracticeHistory from '../order-lesson/PracticeHistory.vue'
import type { Trial } from '../order-lesson/practice'
import { lessons, type Lesson } from './catalog'
import { phases } from './useSession'
import { useCampusLesson } from './useCampusLesson'
import CampusDesk from './CampusDesk.vue'
import CampusTrace from './CampusTrace.vue'

const props = defineProps<{ lesson: Lesson }>()
defineEmits<{ xss: [] }>()
const route = useRoute()
const stageStyle = useLabStage()
// A keyed page owns one lesson, including its timer and practice draft.
const order = props.lesson.id === 'orders' ? useOrderLesson() : null
const campus = props.lesson.id !== 'orders' ? useCampusLesson(props.lesson.id) : null
const {
  phase, free, comparing, empty, step, done, playing, strategies, metrics, enabled, pending,
  pause, play, seek, selectPhase, checkNormal, reset, submit: runQuery,
} = order ?? campus!
const summary = order?.display ?? campus!.summary
const practicing = computed(() => !!order && free.value)
const selectedNames = computed(() => strategies.value.filter(item => item.on).map(item => item.title).join(' · '))
const editing = ref(false)
const panel = ref<'data' | 'trace' | 'history'>('data')
const trialCount = computed(() => order?.history.value.length ?? 0)
const results = ref<HTMLElement>()
function openPanel(next: typeof panel.value) {
  if (next !== 'trace' && order?.active.value) seek(3)
  else pause()
  panel.value = next
}
function editDatabase(value: boolean) {
  editing.value = value
  pause()
}
function pickOrder(id: string) {
  order?.edit({ id })
  if (window.innerWidth < 880) document.getElementById('lesson-order')?.scrollIntoView({ block: 'center' })
}
function loadTrial(trial: Trial) {
  order?.restore(trial)
  panel.value = 'data'
  if (window.innerWidth < 880) window.scrollTo(0,0)
}
function resetLesson() {
  panel.value = 'data'
  reset()
}
watch(pending, value => {
  if (value && panel.value === 'trace') panel.value = 'data'
}, { flush: 'sync' })
const caseIcons = { orders: ShoppingBag, grades: GraduationCap, enrollment: Ticket, library: BookOpen }
const layerIcons = {
  length: ListFilter, binding: Braces, readOnly: KeyRound, owner: LockKeyhole,
  format: ListFilter, audit: ClipboardList, view: Database, redact: EyeOff, log: ClipboardList,
}
const summaryIcons = { risk: ShieldAlert, warn: TriangleAlert, safe: ShieldCheck, neutral: Info }
function caseLink(id: Lesson['id']) {
  const query = { ...route.query }
  delete query.practice
  if (id === 'orders') delete query.case
  else query.case = id
  return { path: route.path, query, hash: route.hash }
}
const trace = ref<HTMLElement>()
const oldTitle = document.title
onMounted(() => {
  if (order && route.query.practice === '1') selectPhase('practice')
  document.title = props.lesson.title + ' · SQL 注入 | 大模型安全交互式教学平台'
  window.scrollTo(0, 0)
})
onBeforeUnmount(() => { document.title = oldTitle })
function showTrace() {
  if (window.innerWidth < 880) nextTick(() => trace.value?.scrollIntoView({ block: 'start' }))
}
function change(next: Phase) {
  if (editing.value) return
  selectPhase(next)
  if (next === 'practice') panel.value = order?.active.value ? 'trace' : 'data'
  if (next === 'incident') showTrace()
  else window.scrollTo(0, 0)
}
function submit() {
  if (empty.value || playing.value || editing.value) return
  if (comparing.value && !runQuery()) return
  if (practicing.value) panel.value = 'trace'
  else play(true)
  if (comparing.value && window.innerWidth < 880) {
    nextTick(() => results.value?.scrollIntoView({ block: 'start' }))
  } else showTrace()
}
</script>

<template>
  <main class="web-lab lesson" :class="{ comparing, practicing }">
    <div class="page" :style="stageStyle">
      <header class="intro">
        <h1><span class="brand-mark" aria-hidden="true"><Shield /></span>{{ practicing ? '个人订单 · 自由演练' : lesson.question }}</h1>
        <div class="course-nav">
          <div class="case-tabs" role="navigation" aria-label="SQL 注入案例">
            <RouterLink v-for="item in lessons" :key="item.id" :to="caseLink(item.id)"
              :aria-current="item.id === lesson.id ? 'page' : 'false'">
              <component :is="caseIcons[item.id]" />{{ item.title }}
            </RouterLink>
          </div>
          <div class="course-switch" role="group" aria-label="学习专题">
            <button aria-pressed="true" @click="change('normal')"><Database />SQL 注入</button>
            <button aria-pressed="false" @click="$emit('xss')"><Monitor />XSS 攻击</button>
          </div>
        </div>
      </header>
      <div class="lesson-bar">
        <nav :aria-label="lesson.title + '实验步骤'">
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
          <button class="plain" :disabled="editing" :title="practicing ? '恢复示例订单和默认设置，保留实验记录' : '重置'" @click="resetLesson"><RotateCcw />重置</button>
        </div>
      </div>
      <section v-if="comparing" class="defenses" aria-label="防御策略">
        <button v-for="item in strategies" :key="item.key" role="switch" :aria-checked="item.on"
          :aria-describedby="'status-' + item.key" :disabled="editing"
          :data-effective="done && item.on && item.effective" :aria-label="item.title" :title="item.hint"
          class="sheet" @click="item.toggle()">
          <span><component :is="layerIcons[item.key]" />{{ item.title }}<i /></span>
          <small :id="'status-' + item.key">
            {{ item.hint }}
            <b v-if="done && item.on" class="strategy-result">{{ item.status }}</b>
          </small>
        </button>
      </section>
      <div class="panels">
        <Storefront v-if="order" :sample="order.sample.value" :result="order.result.value"
          :products="order.products.value" :trial="order.active.value?.number" :editing="editing"
          :free="free" :empty="empty" :done="done" :playing="playing" :defending="phase === 'defense'"
          @edit="order.edit" @submit="submit" @check-normal="checkNormal" />
        <CampusDesk v-else-if="campus && lesson.id !== 'orders'" :id="lesson.id"
          :sample="campus.sample.value" :result="campus.result.value" :free="free" :empty="empty"
          :done="done" :playing="playing" :defending="phase === 'defense'"
          @edit="campus.edit" @submit="submit" @check-normal="checkNormal" />
        <div class="trace-wrap" ref="trace" :class="{ 'practice-pane sheet': practicing }">
          <div v-if="practicing" class="practice-tabs" role="group" aria-label="演练工作区">
            <button :aria-pressed="panel === 'data'" @click="openPanel('data')"><Database />模拟数据库</button>
            <button :aria-pressed="panel === 'trace'" :disabled="editing || pending" @click="openPanel('trace')"><ListOrdered />查询过程</button>
            <button :aria-pressed="panel === 'history'" :disabled="editing" @click="openPanel('history')"><History />实验记录 <b>{{ trialCount }}</b></button>
          </div>
          <PracticeData v-if="order && practicing && panel === 'data'" :rows="order.database.value"
            :editing="editing" @editing="editDatabase" @save="order.changeDatabase" @pick="pickOrder" />
          <PracticeHistory v-else-if="order && practicing && panel === 'history'" :history="order.history.value" @restore="loadTrial" />
          <section v-else-if="pending" class="sheet waiting-query" aria-label="查询过程">
            <h2><Database />查询过程</h2>
            <div>
              <span class="signal"><ListOrdered /></span>
              <strong>{{ empty ? '等待输入' : '等待提交查询' }}</strong>
              <p>{{ selectedNames || '未开启防御' }}</p>
            </div>
          </section>
          <QueryTrace v-else-if="order?.result.value && order.control.value" :result="order.result.value" :control="order.control.value" :empty="empty"
            :step="step" :playing="playing" @seek="seek" @pause="pause" @play="play()" />
          <CampusTrace v-else-if="campus?.result.value && lesson.id !== 'orders'" :id="lesson.id" :result="campus.result.value"
            :empty="empty" :step="step" :playing="playing" @seek="seek" @pause="pause" @play="play()" />
        </div>
      </div>
      <section ref="results" class="summary sheet" :class="{ assessed: summary.query && !editing }" :data-tone="editing ? 'neutral' : summary.tone"
        :aria-label="practicing ? '演练结果' : comparing ? '防御结果' : '实验结果'">
        <div v-if="editing" class="conclusion" role="status">
          <div><strong>正在编辑模拟订单</strong><p>保存后重新提交查询。修改仅用于本次自由演练，不影响预设案例或历史记录。</p></div>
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
          <small>{{ practicing && enabled.length ? '同一输入，未防御' : '未防御' }} <template v-if="enabled.length"><ArrowRight /> 防御后</template></small>
          <span v-for="[label, before, after] in metrics" :key="label" :data-harm="Number(after) > 0">
            {{ label }} <template v-if="enabled.length"><b>{{ before }}</b><ArrowRight /></template><strong>{{ after }}</strong>
          </span>
        </div>
        <button class="primary" v-else-if="!empty && !done && !pending" @click="seek(3)">查看结果<ArrowRight /></button>
        <button class="primary" v-else-if="phase === 'normal'" @click="change('incident')">模拟注入<ArrowRight /></button>
        <button class="primary" v-else-if="phase === 'incident'" @click="change('defense')">对比防御效果<ArrowRight /></button>
        </template>
      </section>
      <div class="footnote"><ShieldCheck />{{ practicing ? '本地模拟 · 仅使用虚构数据，刷新或离开本案例后清空' : '本地教学模拟 · 所有数据均为虚构，不执行 SQL' }}</div>
    </div>
  </main>
</template>

<style scoped src="../classroom.css"></style>
<style scoped src="../platform.css"></style>
<style scoped src="./lesson.css"></style>
<style scoped src="./practicePane.css"></style>
