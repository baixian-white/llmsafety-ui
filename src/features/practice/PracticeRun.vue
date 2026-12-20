<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, ArrowUpRight, Check, CheckCircle2, CircleAlert, CircleDashed, Download, History, LockKeyhole,
  MapPin, Play, RotateCcw, Send, ShieldCheck, SlidersHorizontal } from 'lucide-vue-next'
import { cases, evaluate, type Plan } from './catalog'
import { caseNumber, chapterLabel, downloadReport, isCurrent, measureNames, timeLabel, type Notebook, type Trial } from './records'
import { resultMessage, sceneLink, studentOrigin, type Handoff } from './scene'

const { book, handoff } = defineProps<{ book: Notebook; handoff: Handoff | null }>()
const id = Number(useRoute().params.id)
const item = cases.find(c => c.id === id)!
const scene = sceneLink(id)
const plans: Plan[] = ['A', 'B']
const run = handoff?.run ?? 'local'
const history = computed(() => book.forCase(id).filter(t => t.run === run))
const last = history.value[history.value.length - 1]
const plan = ref<Plan>(handoff?.plan ?? last?.plan ?? (id === 1 || id === 7 ? 'A' : 'B'))
const mask = ref(last?.mask ?? 0)
const config = computed(() => ({ caseId: id, plan: plan.value, mask: mask.value, person: book.person, run }))
const viewed = shallowRef<Trial | undefined>(last)
const tested = computed(() => isCurrent(viewed.value, config.value) && history.value.includes(viewed.value) ? viewed.value : undefined)
const baseline = computed(() => evaluate(item, plan.value, 0))
const result = computed(() => tested.value && evaluate(item, tested.value.plan, tested.value.mask))
const busy = ref(false)
const note = ref('')
let timeout = 0
function change(nextPlan: Plan, nextMask: number) {
  if (plan.value === nextPlan && mask.value === nextMask) return
  plan.value = nextPlan
  mask.value = nextMask
  viewed.value = undefined
  note.value = ''
}
function review(t: Trial) {
  if (!history.value.includes(t) || (handoff && handoff.plan !== t.plan)) return
  change(t.plan, t.mask)
  viewed.value = t
}
function retest() {
  viewed.value = book.retest(config.value)
  note.value = ''
}
function selectResult() {
  const trial = tested.value
  if (!trial || busy.value || !book.choose(trial, config.value)) return
  if (!handoff) return
  const message = resultMessage(handoff, trial)
  if (!message) return
  busy.value = true
  note.value = '正在带回情景…'
  window.parent.postMessage(message, studentOrigin())
  timeout = window.setTimeout(() => {
    busy.value = false
    note.value = '情景端未确认接收，当前方案已在实战端选定。请检查课堂后重试。'
  }, 3500)
}
function receive(event: MessageEvent) {
  if (!handoff || !busy.value || event.source !== window.parent || event.origin !== studentOrigin() ||
    event.data?.type !== 'wanan:practice-ack:v1' || event.data.run !== handoff.run) return
  window.clearTimeout(timeout)
  note.value = '情景端已收到方案，待现场验收。'
}
function closeLab() {
  if (handoff) window.parent.postMessage({ type: 'wanan:practice-close:v1', run }, studentOrigin())
}
if (handoff) window.addEventListener('message', receive)
onBeforeUnmount(() => {
  window.removeEventListener('message', receive)
  window.clearTimeout(timeout)
})
</script>

<template>
  <main class="wa-width wa-page wa-run">
    <div class="wa-row run-header">
      <button v-if="handoff" class="wa-text" @click="closeLab"><ArrowLeft />返回情景</button>
      <RouterLink v-else class="wa-text" to="/practice"><ArrowLeft />实战中心</RouterLink>
      <ol aria-label="双平台课堂流程">
        <li v-for="(step, i) in ['研判','抉择','实战','反思']" :key="step" :aria-current="i === 2 ? 'step' : undefined">
          <span>{{ i + 1 }}</span>{{ step }}
        </li>
      </ol>
      <a v-if="!handoff" class="wa-text" :href="scene" target="_blank" rel="noopener">进入情景平台<ArrowUpRight /></a>
      <span v-else>情景课堂 · 方案 {{ handoff.plan }}</span>
    </div>
    <section class="brief">
      <img :src="`/practice/${id}.jpg`" :alt="item.story">
      <div>
        <div class="wa-meta"><strong>案 {{ caseNumber(id) }}</strong><span><MapPin />{{ item.site }}</span>{{ chapterLabel(item) }}<span v-if="!handoff">自主实训</span></div>
        <h1>{{ item.title }}</h1>
        <p>{{ item.objective }}</p>
      </div>
    </section>
    <div class="wa-lab">
      <section class="controls">
        <h2><SlidersHorizontal />防线配置</h2>
        <p>{{ item.summary }}</p>
        <div v-if="handoff" class="locked"><LockKeyhole />课堂抉择 {{ plan }} · {{ item.plans[plan] }}</div>
        <div v-else class="plan" aria-label="自主实训方案" role="group">
          <button v-for="key in plans" :key="key" :aria-pressed="key === plan" @click="change(key, mask)">
            <b>{{ key }}</b>{{ item.plans[key] }}
          </button>
        </div>
        <p v-if="baseline.skipped" class="wa-warning">当前抉择不执行以下措施，设置仅作对照。</p>
        <button v-for="(measure, i) in item.measures" :key="measure.label"
          class="measure" role="switch" :aria-label="measure.label" :aria-checked="!!(mask & (1 << i))"
          :disabled="busy" @click="change(plan, mask ^ (1 << i))">
          <span><b>{{ measure.label }}</b><small>{{ measure.detail }}</small></span><i></i>
        </button>
        <div class="wa-actions">
          <button class="wa-primary" :disabled="!!tested || busy" @click="retest"><Play />运行复测</button>
          <button class="wa-outline" :disabled="!mask || busy" @click="change(plan, 0)"><RotateCcw />重置防线</button>
        </div>
      </section>
      <section class="comparison" aria-live="polite">
        <div class="wa-row">
          <h2><ShieldCheck />复测对照</h2><span class="wa-meta">固定脱敏样本 · 教学模拟</span>
        </div>
        <div class="compare-grid">
          <span></span><b>原始基线</b><b>{{ tested ? `第 ${history.indexOf(tested) + 1} 轮` : '本轮复测' }}</b>
          <template v-for="(check, i) in baseline.checks" :key="check.label">
            <strong>{{ check.label }}</strong>
            <span>{{ check.detail }}</span>
            <span :class="{ pass: result?.checks[i]?.passed }">{{ result?.checks[i]?.detail ?? '待复测' }}</span>
          </template>
        </div>
        <div class="effect" :class="result?.status">
          <h3><component :is="!result ? CircleDashed : result.status === 'good' ? CheckCircle2 : CircleAlert" />{{ result?.headline ?? '等待本轮复测' }}</h3>
          <p>{{ result?.impact ?? (history.length ? '当前配置尚无有效结果。' : `基线：${baseline.impact}`) }}</p>
        </div>
        <div class="wa-actions">
          <button class="wa-primary" :disabled="!tested || busy || (!handoff && tested.chosen)" @click="selectResult">
            <component :is="handoff ? Send : Check" />{{ handoff ? '选定并带回情景' : tested?.chosen ? '已选定此方案' : '选定此方案' }}
          </button>
          <RouterLink v-if="!handoff && history.length" :to="`/practice/reports/${id}`" class="wa-text">查看实验报告<ArrowUpRight /></RouterLink>
        </div>
        <p v-if="note" role="status">{{ note }}</p>
      </section>
    </div>
    <section class="history">
      <div class="wa-row">
        <h2><History />{{ handoff ? '本次课堂' : '自主实训' }}记录</h2>
        <button v-if="history.length" class="wa-text" @click="downloadReport(id, history)"><Download />导出报告</button>
      </div>
      <p v-if="!history.length">暂无复测记录</p>
      <button v-for="(trial, i) in history" :key="i" :aria-pressed="tested === trial"
        :disabled="busy" class="trial" @click="review(trial)">
        <b>第 {{ i + 1 }} 轮</b><span>{{ timeLabel(trial.at) }}</span>
        <span>方案 {{ trial.plan }} · {{ measureNames(item, trial.mask) }}</span>
        <span>{{ evaluate(item, trial.plan, trial.mask).headline }}</span>
        <strong>{{ trial.chosen ? '已选定' : tested === trial ? '当前查看' : '查看对照' }}</strong>
      </button>
    </section>
  </main>
</template>

<style scoped>
.wa-run { padding-top: 20px }
.run-header, .run-header ol, .run-header li, .brief, h2, .locked, .measure, h3 { display: flex; align-items: center }
.run-header { color: var(--muted); font-size: 14px }
.run-header ol { gap: 16px }
.run-header li { gap: 7px }
.run-header li + li::before { content: ""; width: 44px; height: 1px; background: var(--line); margin-right: 9px }
.run-header li span { font-size: 13px; display: grid; place-items: center; height: 23px; width: 23px; background: #edf2f1; border-radius: 50% }
.run-header [aria-current] { color: var(--accent); font-weight: 700 }
.run-header [aria-current] span { background: var(--accent); color: white }
.brief { gap: 21px; padding-block: 23px; border-bottom: 1px solid var(--line) }
.brief img { width: 168px; aspect-ratio: 13 / 8; border-radius: var(--radius) }
.brief h1 { margin: 6px 0 4px; font-size: 25px }
p { color: var(--muted) }
.wa-lab { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); margin-block: 26px 34px }
h2, h3, .locked { gap: 8px }
h2 { font-size: 19px }
h2 svg.lucide { color: var(--accent); width: 20px; height: 20px }
.controls { padding-right: 32px; border-right: 1px solid var(--line) }
.controls p { margin-top: 12px }
.locked, .plan { margin: 16px 0 10px; font-size: 14px }
.locked { padding: 10px; color: var(--deep); background: var(--tint); border-radius: var(--radius) }
.plan { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px }
.plan button { display: flex; gap: 9px; padding: 10px 12px; align-items: center; text-align: left; border: 1px solid #cddbd8; border-radius: var(--radius) }
.plan button[aria-pressed=true] { background: var(--tint); color: var(--deep); border-color: var(--accent) }
.measure { padding-block: 14px; width: 100%; gap: 22px; justify-content: space-between; text-align: left; border-bottom: 1px solid var(--line) }
.measure small { display: block; font-size: 13px; color: var(--muted); margin-top: 2px }
.measure i { border-radius: 12px; background: #afbfbe; width: 40px; height: 23px; flex: none; padding: 3px }
.measure i::after { content: ''; display: block; border-radius: 50%; width: 17px; height: 17px; background: white; transition: transform .18s }
.measure[aria-checked=true] i { background: var(--accent) }
.measure[aria-checked=true] i::after { transform: translateX(17px) }
.measure:hover b, .trial strong { color: var(--accent) }
.wa-actions { margin-top: 22px }
.controls .wa-primary { flex: 1 }
.comparison { padding-left: 32px }
.compare-grid { display: grid; grid-template-columns: minmax(85px, .65fr) 1fr 1fr; margin-top: 17px; font-size: 14px }
.compare-grid > * { padding: 13px; border-bottom: 1px solid var(--line); overflow-wrap: anywhere }
.compare-grid > :nth-child(-n+3) { background: var(--pale); color: var(--ink) }
.compare-grid > :nth-child(3n+2) { color: var(--muted) }
.compare-grid .pass { color: var(--accent) }
.effect { margin-top: 19px; border-radius: var(--radius); background: var(--pale); padding: 15px 17px }
.effect.good { background: var(--tint); color: var(--deep) }
.effect.partial, .effect.bad { color: var(--caution); background: #fff5e5 }
.effect p { font-size: 14px; margin-top: 5px; color: inherit }
.history { border-top: 1px solid var(--line); padding-top: 22px }
.history .wa-row { margin-bottom: 14px }
.history p { font-size: 14px }
.trial { display: grid; grid-template-columns: .6fr 1.4fr 2.3fr 1.5fr .7fr; gap: 10px; padding: 13px; width: 100%; border-bottom: 1px solid var(--line); font-size: 14px; text-align: left }
.trial[aria-pressed=true], .trial:hover { background: var(--pale) }
.trial :nth-child(2) { color: var(--muted) }
.trial strong { text-align: right }
@media (max-width: 940px) {
  .run-header { flex-wrap: wrap; gap: 9px; font-size: 13px }
  .run-header ol { order: 3; width: 100%; justify-content: center }
  .wa-lab { display: block }
  .controls { padding-right: 0; border: 0; margin-bottom: 30px }
  .comparison { padding-left: 0 }
  .trial { grid-template-columns: 90px 1fr 68px; gap: 4px }
  .trial :nth-child(2) { font-size: 12px }
  .trial :nth-child(3), .trial :nth-child(4) { grid-column: 1 / -1 }
  .trial strong { grid-column: 3; grid-row: 1 }
}
@media (max-width: 640px) {
  .run-header ol { gap: 8px; justify-content: space-between }
  .run-header li { gap: 4px }
  .run-header li + li::before { width: 14px; margin-right: 3px }
  .brief { padding-block: 18px }
  .brief h1 { font-size: 21px }
  .brief img { display: none }
  .compare-grid { grid-template-columns: 80px 1fr 1fr; font-size: 13px }
  .compare-grid > * { padding: 10px 6px }
  .comparison .wa-row { gap: 6px }
  .comparison .wa-meta { font-size: 12px }
  .plan button { font-size: 13px; padding: 9px 8px; gap: 6px }
  .trial { padding-inline: 4px; grid-template-columns: 65px 1fr 66px }
  .wa-actions { gap: 9px }
}
</style>
