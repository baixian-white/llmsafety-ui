<script setup lang="ts">
import { computed } from 'vue'
import {
  ArrowRight, BookOpen, CalendarDays, ChevronDown, CircleAlert, FileCheck2, GraduationCap,
  Info, Library, Search, ShieldCheck, Ticket, UserRound,
} from 'lucide-vue-next'
import { markers, scenarios, type CampusCase, type Sample, type Marker } from './catalog'
import type { CampusResult } from './simulate'
import CampusArt from './CampusArt.vue'

const props = defineProps<{
  id: CampusCase; sample: Sample; result?: CampusResult
  free: boolean; defending: boolean; done: boolean; empty: boolean; playing: boolean
}>()
const emit = defineEmits<{ edit: [change: Partial<Sample>]; submit: []; checkNormal: [] }>()
const config = computed(() => scenarios[props.id])
const data = computed(() => props.result?.card)
const icon = { grades: GraduationCap, enrollment: CalendarDays, library: Library }
const valueOf = (e: Event) => (e.target as HTMLInputElement | HTMLSelectElement).value
const waiting = computed(() => {
  if (props.empty) return '请填写' + config.value.field
  if (!props.result) return '提交查询后，查看本次结果'
  if (props.result.stopped) return '入口校验未通过，没有发出查询'
  if (!props.done) return props.playing ? '正在查询…' : '演示已暂停'
  return '没有匹配的' + ({ grades: '课程', enrollment: '活动', library: '图书' }[props.id])
})
</script>

<template>
  <section class="store sheet" :aria-label="config.site">
    <header class="shop-cover">
      <div>
        <span class="shop-name"><component :is="icon[id]" />{{ config.site }}</span>
        <h2>{{ config.page }}</h2>
        <div class="identity"><UserRound v-if="id === 'grades'" /><Info v-else />{{ config.user }}</div>
      </div>
      <CampusArt :id="id" class="parcel" />
    </header>
    <div class="store-body">
      <form @submit.prevent="emit('submit')">
        <div class="line">
          <label for="campus-input">{{ config.field }}</label>
          <button v-if="defending" class="recheck" type="button" @click="emit('checkNormal')">
            {{ sample.event ? '切换到正常' + config.field : '恢复模拟注入样本' }}
          </button>
          <span v-else-if="free">输入仅作文本</span>
          <span v-else-if="sample.event">含模拟注入标记</span>
        </div>
        <div class="search">
          <div v-if="!free" class="field">
            <b v-if="result?.bound" class="single-value">{{ result.submitted }}</b>
            <template v-else>
              <b>{{ sample.input }}</b>
              <span v-if="sample.event" class="marker">· {{ markers[sample.event] }}</span>
            </template>
            <ChevronDown />
            <select id="campus-input" :value="sample.input" @change="emit('edit', { input: valueOf($event) })">
              <option v-for="row in config.options" :key="row.value" :value="row.value">{{ row.label }}</option>
            </select>
          </div>
          <template v-else>
            <input id="campus-input" :value="sample.input" list="campus-samples" maxlength="40"
              :placeholder="'例如 ' + config.options[0].value" autocomplete="off" @input="emit('edit', { input: valueOf($event) })" />
            <datalist id="campus-samples">
              <option v-for="row in config.options" :key="row.value" :value="row.value">{{ row.label }}</option>
            </datalist>
          </template>
          <button :disabled="empty || playing" type="submit"><Search />查询</button>
        </div>
        <label v-if="free" class="event-picker">模拟事件
          <select :value="sample.event ?? ''" @change="emit('edit', { event: (valueOf($event) || null) as Marker | null })">
            <option value="">无 · 正常查询</option>
            <option v-for="event in config.events" :key="event" :value="event">{{ markers[event] }}</option>
          </select>
        </label>
      </form>
      <div class="line receipt-title">
        <h3>{{ id === 'grades' ? '本次成绩单' : id === 'enrollment' ? '活动详情' : '检索结果' }}</h3>
        <span v-if="id === 'grades'">每次从原成绩重新演示</span>
      </div>
      <div class="receipts" aria-live="polite">
        <template v-if="done && result && !result.stopped && data?.kind === 'grades' && data.course">
          <article :class="{ leak: data.changed, protected: data.denied }">
            <span class="thumbnail"><FileCheck2 /></span>
            <div class="order-info"><strong>{{ data.course.title }}</strong>
              <div>{{ data.changed ? '成绩已被改写' : data.denied ? '写入被拒绝' : '成绩未变' }}</div>
            </div>
            <div class="score" :class="{ danger: data.changed }">
              <template v-if="data.changed"><s>{{ data.course.score }}</s><ArrowRight /></template>
              <strong>{{ data.score }}<small> 分</small></strong>
            </div>
          </article>
          <div v-if="data.requested" class="effect-path" :class="{ blocked: data.denied }" aria-label="查分与写入的区别">
            <span>读到 {{ data.course.score }} 分</span><ArrowRight />
            <span>{{ data.permission === 'denied' ? '只读账号拒绝写入' : '账号允许写入' }}</span><ArrowRight />
            <strong>{{ data.denied ? '保留' : '改为' }} {{ data.score }} 分</strong>
          </div>
          <p v-if="data.journal" class="detail">{{ data.journal }}。</p>
        </template>
        <article v-else-if="done && result && !result.stopped && data?.kind === 'enrollment' && data.activity" class="event-card" :class="{ leak: data.extra }">
          <div class="line"><strong><Ticket />{{ data.activity.title }}</strong>
            <b :class="{ danger: data.extra }">{{ data.available ? '剩余 ' + data.available + ' 个名额' : '名额已满' }}</b>
          </div>
          <div class="seats" :aria-label="'显示已报名 ' + data.count + ' 人'">
            <span v-for="i in data.capacity" :key="i" :class="{ taken: i <= data.count, excess: i > data.activity.confirmed && i <= data.count }">
              <UserRound />{{ i > data.count ? '空位' : i > data.activity.confirmed ? '误计' : '已报' }}
            </span>
          </div>
          <p class="detail">页面显示 {{ data.count }} / {{ data.capacity }} 人　实际有效 {{ data.activity.confirmed }} 人</p>
        </article>
        <template v-else-if="done && result && !result.stopped && data?.kind === 'library' && data.error">
        <article :class="{ leak: !data.redacted, protected: data.redacted }">
          <span class="thumbnail"><ShieldCheck v-if="data.redacted" /><CircleAlert v-else /></span>
          <div class="order-info">
            <strong>{{ data.redacted ? '暂时无法检索，请稍后重试' : '检索失败 · 查询解析异常' }}</strong>
            <div v-if="!data.redacted" class="danger">{{ data.message }}</div>
          </div>
        </article>
        <div class="effect-path" :class="{ blocked: data.redacted }" aria-label="读者收到的错误提示">
          <span>解析失败</span><ArrowRight />
          <span>{{ data.redacted ? '隐藏内部详情' : '原样转发' }}</span><ArrowRight />
          <strong>{{ data.redacted ? '只显示通用提示' : '泄露 ' + result.metrics.泄露 + ' 项信息' }}</strong>
        </div>
        </template>
        <article v-else-if="done && result && !result.stopped && data?.kind === 'library' && data.book">
          <span class="thumbnail"><BookOpen /></span>
          <div class="order-info"><strong>《{{ data.book.title }}》</strong><div>{{ data.book.author }} · {{ data.book.area }}</div></div>
          <strong class="price">{{ data.book.stock ? data.book.stock + ' 本可借' : '已借完' }}</strong>
        </article>
        <div v-else class="empty">
          <span v-if="playing" class="loading"></span><Info v-else />{{ waiting }}
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped src="./desk.css"></style>
<style scoped>
.score,.event-card strong,.seats span { display:flex; align-items:center; gap:6px }
.score { margin-left:auto; white-space:nowrap }
.score s,.detail { color:var(--lab-muted); font-size:var(--minor) }
.score strong { font-size:1.5em }
.score small { font-size:var(--minor) }
.protected { color:var(--lab-success); background:var(--lab-ok-bg) }
.effect-path { display:flex; flex-wrap:wrap; align-items:center; gap:5px 8px; color:var(--lab-secondary); font-size:var(--minor) }
.effect-path svg { width:15px; height:15px; color:var(--lab-muted) }
.effect-path strong { color:var(--lab-warn) }
.effect-path.blocked strong { color:var(--lab-success) }
@media(max-width:1080px) { .effect-path { gap:4px; font-size:12px } }
.danger,.order-info .danger { color:var(--lab-warn) }
.event-card { display:grid; gap:10px }
.event-card strong { color:var(--lab-text); font-size:var(--body) }
.event-card b { color:var(--lab-ink) }
.event-card .danger { color:var(--lab-warn) }
.seats { display:grid; gap:7px; grid-template-columns:repeat(4,1fr) }
.seats span { justify-content:center; background:var(--lab-panel); color:var(--lab-muted); font-size:var(--minor); border-radius:7px; padding:8px 2px; border:1px dashed var(--lab-line) }
.seats .taken { background:var(--step); color:var(--lab-ink); border:1px solid transparent }
.seats .excess { color:var(--lab-warn); background:var(--mark); border-color:var(--risk-line) }
@media (max-width:1090px), (max-height:790px) {
  .event-card { gap:6px }
  .seats span { gap:3px; padding:5px 2px }
  .score { gap:4px }
  .score strong { font-size:1.25em }
}
@media(max-width:380px) { .score small, .seats svg { display:none } }
</style>
