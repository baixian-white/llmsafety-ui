<script setup lang="ts">
import { computed } from 'vue'
import {
  ArrowRight, BookOpen, CalendarDays, ChevronDown, CircleAlert, FileCheck2, GraduationCap,
  Info, Library, Search, ShieldCheck, Ticket, UserRound, LockKeyhole,
} from 'lucide-vue-next'
import { books, courses, activities, markers, scenarios, type CampusCase, type Sample, type Marker } from './catalog'
import type { CampusResult } from './simulate'
import CampusArt from './CampusArt.vue'
import ResultCompare from './ResultCompare.vue'

const props = defineProps<{
  id: CampusCase; sample: Sample; result?: CampusResult
  free: boolean; defending: boolean; done: boolean; empty: boolean; playing: boolean
}>()
const emit = defineEmits<{ edit: [change: Partial<Sample>]; submit: []; checkNormal: [] }>()
const config = computed(() => scenarios[props.id])
const data = computed(() => props.result?.card)
const originalBook = computed(() => books.find(b => b.title === props.result?.input))
const normalMatch = computed(() => {
  const result = props.result
  if (!result?.event || !result.bound) return ''
  if (result.card.kind === 'grades') {
    const item = courses.find(c => c.id === result.input)
    return item ? item.title + ' ' + item.score + ' 分' : ''
  }
  if (result.card.kind === 'enrollment') {
    const item = activities.find(a => a.title === result.input)
    return item ? '剩余 ' + (result.card.capacity - item.confirmed) + ' 个名额' : ''
  }
  const book = originalBook.value
  return book ? '《' + book.title + '》' + (book.stock ? book.stock + ' 本可借' : '已借完') : ''
})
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
        <span v-if="done && result?.stopped" class="receipt-state safe">入口已拦截</span>
        <span v-else-if="done && data?.kind === 'library' && data.error" class="receipt-state" :class="data.redacted ? 'safe' : 'danger'">
          {{ data.redacted ? '已隐藏错误详情' : '泄露 ' + data.visibleDetails.length + ' 项内部信息' }}
        </span>
        <span v-else-if="id === 'grades'">每次从原成绩重新演示</span>
      </div>
      <div class="receipts" aria-live="polite">
        <template v-if="done && result?.stopped">
          <article class="protected">
            <span class="thumbnail"><LockKeyhole /></span>
            <div class="order-info"><strong>请求被拒绝，未查询数据库</strong>
              <div>{{ id === 'grades' ? '课程号须为 K 加三位数字。' : '输入有 ' + result.size + ' 个字符，最多允许 16 个。' }}</div>
            </div>
          </article>
        </template>
        <template v-else-if="done && result && result.bound && result.event">
          <ResultCompare v-if="normalMatch" :before="normalMatch" :before-label="'只查「' + result.input + '」'"
            after="未匹配记录" after-label="按完整输入查询" tone="safe"
            :note="'系统把「' + result.submitted + '」当作一个' + config.field + '。' + (id === 'library' ? '检索已完成，没有报错。' : id === 'grades' ? '没有改写成绩。' : '没有统计其他报名。')" />
          <div v-else class="empty"><Info />查询完成，未找到对应的{{ config.field }}。</div>
        </template>
        <template v-else-if="done && result && data?.kind === 'grades' && data.course">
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
          <p v-if="data.requested && data.score !== undefined" class="detail effect-path">
            {{ data.denied ? '只读账号拒绝把成绩改为 ' + data.proposed + ' 分，原分数保留。' :
              '查分账号有写入权限，' + data.course.id + ' 的成绩' + (data.score < data.course.score ? '降低' : '提高') + '了 ' + Math.abs(data.score - data.course.score) + ' 分。' }}
          </p>
          <p v-if="data.journal" class="detail">{{ data.journal }}。</p>
        </template>
        <article v-else-if="done && result && data?.kind === 'enrollment' && data.activity" class="event-card" :class="{ leak: data.extra }">
          <div class="line"><strong><Ticket />{{ data.activity.title }}</strong>
            <b :class="{ danger: data.extra }">{{ data.available ? '剩余 ' + data.available + ' 个名额' : '名额已满' }}</b>
          </div>
          <div class="seats" :aria-label="'显示已报名 ' + data.count + ' 人'">
            <span v-for="i in data.capacity" :key="i" :class="{ taken: i <= data.count, excess: i > data.activity.confirmed && i <= data.count }">
              <UserRound />{{ i > data.count ? '空位' : i > data.activity.confirmed ? '误计' : '已报' }}
            </span>
          </div>
          <p class="detail">已确认 {{ data.activity.confirmed }} 人，页面计入 {{ data.count }} 人，限额 {{ data.capacity }} 人。</p>
          <p v-if="data.extra" class="danger detail">{{ data.extra }} 条取消记录被误计，实际还剩 {{ data.capacity - data.activity.confirmed }} 个名额。</p>
          <p v-else-if="result.altered && data.filtered" class="safe detail">已排除 {{ data.capacity - data.activity.confirmed }} 条取消记录，名额显示正确。</p>
        </article>
        <template v-else-if="done && result && data?.kind === 'library' && data.error">
          <p class="baseline" v-if="originalBook"><BookOpen />正常对照　《{{ originalBook.title }}》 · {{ originalBook.author }} · {{ originalBook.stock ? originalBook.stock + ' 本可借' : '已借完' }}</p>
          <article class="error-response" :class="{ leak: !data.redacted, protected: data.redacted }">
            <strong><ShieldCheck v-if="data.redacted" /><CircleAlert v-else />{{ data.redacted ? '暂时无法检索，请稍后重试' : '本次检索失败 · 书名解析错误' }}</strong>
            <p v-if="!data.redacted">{{ data.message }}</p>
            <dl v-if="data.visibleDetails.length" aria-label="返回给读者的内部信息">
              <div v-for="[field,value] in data.visibleDetails" :key="field"><dt>{{ field }}</dt><dd>{{ value }}</dd></div>
            </dl>
          </article>
          <p class="detail effect-path">{{ data.redacted ? '检索仍然失败，读者只看到通用提示。' : '读者看到了仅供排查的内部信息。' }}{{ data.logged ? '服务端已记录本次异常。' : '' }}</p>
        </template>
        <article v-else-if="done && result && data?.kind === 'library' && data.book">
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
.score svg { width:16px; height:16px }
.score { margin-left:auto; white-space:nowrap }
.score s,.detail { color:var(--lab-muted); font-size:var(--minor) }
.score strong { font-size:1.5em }
.score small { font-size:var(--minor) }
.protected { color:var(--lab-success); background:var(--lab-ok-bg) }
.safe { color:var(--lab-success) }
.receipt-state { font-weight:620 }
.baseline,.error-response strong { display:flex; align-items:center; gap:7px }
.baseline { color:var(--lab-secondary); font-size:var(--minor) }
.error-response { display:grid; align-content:start; gap:5px; font-size:var(--minor) }
.error-response strong { font-size:var(--body) }
.error-response.leak strong { color:var(--lab-warn) }
.error-response dl { display:grid; grid-template-columns:1.2fr 1.1fr 1fr; margin-top:5px; border-top:1px solid var(--risk-line); padding-top:8px }
.error-response dt { color:var(--lab-muted) }
.error-response dd { font-weight:650; margin-top:2px }
.effect-path { line-height:1.55; color:var(--lab-secondary) }
.error-response svg,.baseline svg { width:17px; height:17px; flex:none }
@media(max-height:820px) {
  .error-response { gap:3px }
  .error-response dl { padding-top:4px; margin-top:2px }
}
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
