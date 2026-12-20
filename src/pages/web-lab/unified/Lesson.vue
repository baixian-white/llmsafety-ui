<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { TooltipArrow, TooltipContent, TooltipPortal, TooltipProvider, TooltipRoot, TooltipTrigger } from 'reka-ui'
import {
  ArrowRight,
  Braces,
  ChevronRight,
  ClipboardList,
  Database,
  EyeOff,
  FlaskConical,
  ChevronDown,
  Info,
  KeyRound,
  ListFilter,
  LockKeyhole,
  Monitor,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  ClipboardCheck,
  Lightbulb,
  History,
  ListOrdered,
  CodeXml,
  TextCursorInput,
} from 'lucide-vue-next'
import type { Phase } from '../order-lesson/lesson'
import { phases } from '../sql-cases/useSession'
import type { Lesson } from './catalog'
import { strategyHelp } from './strategyHelp'
import { useLab, type Trial, type Workspace } from './useLab'
import { money, noteWrite } from './model'
import Desk from './Desk.vue'
import Trace from './Trace.vue'
import DataEditor from './DataEditor.vue'
import RegisterTable from './RegisterTable.vue'
import HistoryPanel from './History.vue'

const props = defineProps<{ lesson: Lesson; work: Workspace }>()
const route = useRoute()
const emit = defineEmits<{ pick: [item: Lesson] }>()
const expanded = ref(true)
const lessonTop = ref<HTMLElement>()
const { work, lesson } = props
const lab = useLab(lesson, work)
const {
  phase,
  sql,
  free,
  comparing,
  empty,
  done,
  playing,
  strategies,
  metrics,
  enabled,
  pending,
  history,
  pause,
  play,
  seek,
  selectPhase,
  toggle,
  reset,
  summary,
  result,
  rows,
  action,
  staged,
  needsSave,
} = lab
const topicName = sql ? 'SQL 注入' : 'XSS 攻击'
const savedQuery = computed(() =>
  staged.value ? noteWrite(staged.value, !sql || enabled.value.includes('saveBind')) : undefined,
)
const steps: ReadonlyArray<{ id: Phase; title: string }> = [
  { id: 'normal', title: sql ? '正常查询' : '正常展示' },
  { id: 'incident', title: sql ? '异常查询' : '异常展示' },
  phases[2],
]
const panel = ref<'data' | 'trace' | 'history'>('data')
const results = ref<HTMLElement>()
const editor = ref<InstanceType<typeof DataEditor>>()
const selectedNames = computed(() =>
  strategies.value
    .filter((item) => item.on)
    .map((item) => item.title)
    .join(' · '),
)
const layerIcons = {
  length: ListFilter,
  bind: Braces,
  readOnly: KeyRound,
  owner: LockKeyhole,
  format: ListFilter,
  audit: ClipboardList,
  redact: EyeOff,
  log: ClipboardList,
  reuse: Braces,
  csp: Shield,
  http: LockKeyhole,
  text: TextCursorInput,
  sanitize: CodeXml,
  minimize: EyeOff,
  courseList: ListFilter,
  saveBind: Database,
}
const summaryIcons = { risk: ShieldAlert, warn: TriangleAlert, safe: ShieldCheck, neutral: Info }
const detailIcons = { risk: ShieldAlert, warn: Lightbulb, safe: ShieldCheck, neutral: ClipboardList }
function focusLesson() {
  nextTick(() => {
    const top = lessonTop.value
    if (top && top.getBoundingClientRect().top < 56) top.scrollIntoView({ block: 'start' })
  })
}
function showEditor() {
  pause()
  editor.value?.open(rows.value)
}
function openPanel(next: typeof panel.value) {
  if (playing.value && next !== 'trace') seek(3)
  panel.value = next
}
function loadTrial(trial: Trial) {
  const item = trial.result.req.lesson
  if (item.id !== lesson.id) {
    work.pendingRestore.value = trial
    emit('pick', item)
    return
  }
  if (!free.value) selectPhase('practice')
  lab.restore(trial)
  panel.value = 'data'
  focusLesson()
}
function resetLesson() {
  expanded.value = true
  panel.value = 'data'
  reset()
}
watch(
  pending,
  (value) => {
    if (value && panel.value === 'trace') panel.value = 'data'
  },
  { flush: 'sync' },
)
const oldTitle = document.title
onMounted(() => {
  const saved = work.pendingRestore.value
  work.pendingRestore.value = undefined
  if (saved?.result.req.lesson.id === lesson.id) loadTrial(saved)
  else if (route.query.practice === '1') selectPhase('practice')
  document.title = lesson.title + ' · ' + topicName + ' | 大模型安全交互式教学平台'
})
onBeforeUnmount(() => {
  document.title = oldTitle
})
function change(next: Phase) {
  if (phase.value === next) return
  expanded.value = true
  selectPhase(next)
  panel.value = 'data'
  focusLesson()
}
function retest() {
  if (!done.value || !lab.switchSample()) return
  submit()
}
function submit() {
  if (empty.value || playing.value) return
  if (!lab.submit()) {
    if (staged.value) panel.value = 'data'
    return
  }
  if (free.value) panel.value = 'trace'
  else play(true)
  if (window.innerWidth < 880) {
    nextTick(() => {
      const start = comparing.value ? results.value : lessonTop.value?.querySelector('.receipt-title')
      start?.scrollIntoView({ block: 'start' })
    })
  }
}
</script>

<template>
  <section ref="lessonTop" class="lesson" :class="{ comparing, practicing: free }" aria-labelledby="lesson-heading">
    <header class="lesson-bar" :class="{ protected: enabled.length > 0 }">
      <div class="title-row">
        <h2 id="lesson-heading" aria-live="polite">
          <component :is="sql ? Database : Monitor" />{{ lesson.heading }}
        </h2>
        <div class="extras">
          <button class="plain" :aria-pressed="free" @click="change(free ? 'normal' : 'practice')">
            <FlaskConical />自由演练
          </button>
          <button class="plain" title="重置当前演练设置，保留报名表和实验记录" @click="resetLesson">
            <RotateCcw />重置
          </button>
        </div>
      </div>
      <nav :aria-label="lesson.title + '实验步骤'">
        <template v-for="(item, index) in steps" :key="item.id">
          <ChevronRight class="divider" v-if="index" />
          <button :aria-current="phase === item.id ? 'step' : undefined" @click="change(item.id)">
            <span>{{ index + 1 }}</span
            >{{ item.title }}
          </button>
        </template>
      </nav>
    </header>
    <div v-if="comparing" class="defense-group">
      <button
        type="button"
        class="disclosure"
        :aria-expanded="expanded"
        aria-controls="defense-list"
        @click="expanded = !expanded"
      >
        <ShieldCheck />安全防御策略 <small>{{ enabled.length ? '已选 ' + enabled.length + ' 项' : '未开启' }}</small
        ><ChevronDown />
      </button>
      <section v-show="expanded" id="defense-list" class="defenses" aria-label="防御策略">
        <TooltipProvider v-for="item in strategies" :key="item.key" :delay-duration="230" ignore-non-keyboard-focus>
          <TooltipRoot v-slot="{ open }">
            <TooltipTrigger as-child>
              <button
                type="button"
                role="switch"
                :aria-checked="item.on"
                v-bind="open ? {} : { 'aria-describedby': 'status-' + item.key }"
                :data-effective="done && item.on && item.effective"
                :aria-label="item.title"
                class="sheet"
                @click="toggle(item.key)"
              >
                <span><component :is="layerIcons[item.key]" />{{ item.title }}<i /></span>
                <small :id="'status-' + item.key">
                  {{ item.hint }}
                  <b v-if="done && item.on" class="strategy-result">{{ item.status }}</b>
                </small>
              </button>
            </TooltipTrigger>
            <TooltipPortal :to="lessonTop">
              <TooltipContent
                class="strategy-help"
                side="top"
                :side-offset="6"
                :collision-padding="{ top: 64, right: 12, bottom: 12, left: 12 }"
                :aria-label="strategyHelp[item.key](lesson) + (item.on && item.status ? '本次' + item.status : '')"
                hide-when-detached
              >
                <strong><component :is="layerIcons[item.key]" aria-hidden="true" />{{ item.title }}</strong>
                <p>{{ strategyHelp[item.key](lesson) }}</p>
                <TooltipArrow :width="14" :height="7" />
              </TooltipContent>
            </TooltipPortal>
          </TooltipRoot>
        </TooltipProvider>
      </section>
    </div>
    <div class="panels" :key="phase">
      <Desk :lab="lab" @submit="submit" @retest="retest" />
      <div class="trace-wrap" :class="{ 'practice-pane sheet': free }">
        <div v-if="free" class="practice-tabs" role="group" aria-label="演练工作区">
          <button :aria-pressed="panel === 'data'" @click="openPanel('data')"><Database />报名表</button>
          <button :aria-pressed="panel === 'trace'" :disabled="pending" @click="openPanel('trace')">
            <ListOrdered />处理过程
          </button>
          <button :aria-pressed="panel === 'history'" @click="openPanel('history')">
            <History />实验记录 <b>{{ history.length }}</b>
          </button>
        </div>
        <HistoryPanel
          v-if="free && panel === 'history'"
          :trials="history"
          @restore="loadTrial"
          @clear="history = []"
        />
        <Trace v-else-if="result && (!free || panel === 'trace')" :lab="lab" :r="result" @edit="showEditor" />
        <section v-else class="before-run" :class="{ sheet: !free }" aria-label="实验数据">
          <div v-if="pending && staged && savedQuery" class="pending saved" role="status">
            <strong><Database />{{ staged.name }} · {{ staged.id }} · 已保存留言</strong>
            <dl class="write-details">
              <dt>留言原文</dt>
              <dd>
                <code class="saved-value">{{ staged.note }}</code>
              </dd>
              <dt>{{ savedQuery.parameterized ? '写入模板' : '写入语句' }}</dt>
              <dd>
                <code>{{ savedQuery.parameterized ? savedQuery.template : savedQuery.display }}</code>
              </dd>
              <template v-if="savedQuery.parameterized">
                <dt>参数对应</dt>
                <dd>
                  <code>:id ← {{ staged.id }}　:note ← 上方完整原文</code>
                </dd>
              </template>
            </dl>
            <p>
              {{
                sql
                  ? '只更新了留言，报名费仍为 ' + money(staged.amount) + '。报表尚未生成。'
                  : '留言已写入报名表，查看者还没有打开页面。'
              }}
            </p>
          </div>
          <div v-else-if="pending" class="pending">
            <strong><ListOrdered />{{ empty ? '等待输入' : '等待提交' }}</strong>
            <p>
              {{ comparing ? (selectedNames || '未开启防御') + ' · ' : '' }}点击「{{ action }}」{{
                needsSave ? '，再点击「' + lesson.action + '」' : '查看处理过程'
              }}
            </p>
          </div>
          <RegisterTable :lab="lab" @edit="showEditor" />
        </section>
      </div>
    </div>
    <section
      v-if="!pending"
      ref="results"
      class="summary sheet"
      :class="{ assessed: summary.query }"
      :data-tone="summary.tone"
      :aria-label="free ? '演练结果' : comparing ? '防御结果' : '实验结果'"
    >
      <div class="conclusion" role="status" aria-atomic="true">
        <div class="finding">
          <span class="signal" aria-hidden="true"
            ><component
              :is="
                summary.tone === 'warn' && summary.query?.tone === 'neutral' && lab.retest.value
                  ? ClipboardCheck
                  : summaryIcons[summary.tone]
              "
          /></span>
          <div>
            <strong>{{ summary.title }}</strong>
            <p>{{ summary.note }}</p>
          </div>
        </div>
        <div v-if="summary.query" class="query-status" :data-tone="summary.query.tone">
          <strong
            ><component :is="detailIcons[summary.query.tone]" aria-hidden="true" />{{ summary.query.title }}</strong
          >
          <p>{{ summary.query.note }}</p>
        </div>
      </div>
      <div
        v-if="comparing && done"
        class="metrics"
        :aria-label="enabled.length ? '同一输入的防御前后对比' : '未防御时的结果'"
      >
        <small
          >{{ result?.req.incident ? '风险样本' : '正常样本' }} · 未防御
          <template v-if="enabled.length"><ArrowRight /> 防御后</template></small
        >
        <span v-for="[label, before, after] in metrics" :key="label" :data-harm="Number(after) > 0">
          {{ label }}
          <template v-if="enabled.length"
            ><b>{{ label === '多计金额' ? money(before) : before }}</b
            ><ArrowRight /></template
          ><strong>{{ label === '多计金额' ? money(after) : after }}</strong>
        </span>
      </div>
      <button class="primary" v-else-if="!empty && !done && !pending" @click="seek(3)">
        查看结果<ArrowRight />
      </button>
      <button class="primary" v-else-if="done && phase === 'normal'" @click="change('incident')">
        {{ steps[1].title }}<ArrowRight />
      </button>
      <button class="primary" v-else-if="done && phase === 'incident'" @click="change('defense')">
        对比防御效果<ArrowRight />
      </button>
    </section>
    <DataEditor ref="editor" @save="lab.setRows" />
  </section>
</template>

<style scoped src="../sql-cases/lesson.css"></style>
<style scoped src="../sql-cases/practicePane.css"></style>
<style scoped>
.before-run {
  padding: var(--inset);
}
.pending {
  border-radius: 12px;
  background: var(--lab-wash);
  margin-bottom: var(--gap);
  padding: 12px 16px;
}
.pending strong {
  color: var(--lab-ink);
  display: flex;
  align-items: center;
  gap: 6px;
}
.pending p {
  margin-top: 4px;
  font-size: var(--minor);
  color: var(--lab-muted);
}
.pending.saved p {
  overflow-wrap: anywhere;
  color: var(--lab-secondary);
}
.write-details {
  display: grid;
  grid-template-columns: 5em minmax(0, 1fr);
  gap: 6px 10px;
  margin: 10px 0;
  font-size: var(--minor);
}
.write-details dt {
  color: var(--lab-muted);
  font-weight: 600;
}
.write-details code {
  display: block;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: var(--minor);
  line-height: 1.6;
  color: var(--lab-text);
}
@media (max-width: 560px) {
  .write-details {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
  .write-details dd {
    margin-bottom: 6px;
  }
}
.pending.saved strong {
  color: var(--lab-success);
}
</style>
<style scoped src="./lessonLayout.css"></style>
