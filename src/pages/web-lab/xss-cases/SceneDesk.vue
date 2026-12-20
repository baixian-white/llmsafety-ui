<script setup lang="ts">
import { computed } from 'vue'
import { BookOpen, CalendarDays, ChevronDown, CircleAlert, Cookie, Eye, Info, MapPin, MessageSquare, Search, Send, UserRound } from 'lucide-vue-next'
import SceneArt from '../SceneArt.vue'
import ResultCompare from '../sql-cases/ResultCompare.vue'
import { eventLabel, events, viewers, type Event as EventId, type Sample } from './catalog'
import type { Lab } from './useXssLesson'

const props = defineProps<{ lab: Lab; editing: boolean }>()
const emit = defineEmits<{ submit: [] }>()
const { scene, phase, sample, saved, stored, free, rows, result, playing, done, empty, action, edit, readPost, checkNormal } = props.lab
const icons = { search: Search, board: MessageSquare, preview: CalendarDays }
const record = computed(() => rows.value[sample.value.index])
const originalSource = { search:'课程库', board:'教务系统', preview:'活动中心' }
const resultLabel = computed(() => {
  const r = result.value
  if (!done.value || !r) return ''
  if (r.stopped) return '入口已拦截'
  if (r.change) return scene.label + '被替换'
  if (r.notice) return '多出 1 条假通知'
  if (r.read) return '暴露 ' + r.leaked + ' 项信息'
  if (r.incident) return '已阻止本次风险'
  return r.formatted ? '格式对照' : '正常展示'
})
const isBoard = scene.id === 'board'
const getValue = (e: Event) => (e.target as HTMLInputElement | HTMLSelectElement).value
const hint = computed(() => {
  if (empty.value) return '请填写' + scene.field
  if (!result.value) return '点击「' + action.value + '」后查看结果'
  if (result.value.stopped) return '长度超限，本次提交已停止'
  return playing.value ? '正在分步演示…' : '演示已暂停'
})
const sampleLabel = (n: number) => rows.value[n].value
function selectEntry(e: Event) {
  edit({index: Number(getValue(e))})
}
function update(change: Partial<Sample>) { edit(change) }
</script>

<template>
  <section class="store sheet" :aria-label="scene.site">
    <header class="shop-cover">
      <div>
        <span class="shop-name"><component :is="icons[scene.id]" />{{ scene.site }}</span>
        <h2>{{ scene.page }}</h2>
        <div class="identity"><UserRound />{{ scene.type }}</div>
      </div>
      <SceneArt :scene="scene.id" class="scene-picture" />
    </header>
    <div class="store-body">
      <form autocomplete="off" @submit.prevent="emit('submit')">
        <div class="line">
          <label for="xss-value">{{ scene.field }}</label>
          <button v-if="phase === 'defense'" class="recheck" type="button" @click="checkNormal">
            {{ sample.event === 'plain' ? '恢复风险样本' : '切换到普通文本' }}
          </button>
          <button v-else-if="free && isBoard && stored" class="recheck" type="button" :disabled="editing" @click="readPost(!saved)">
            {{ saved ? '撰写新留言' : '读取已存留言' }}
          </button>
          <span v-else-if="free">输入只作文本</span>
          <span v-else>{{ sample.event === 'plain' ? '普通文本' : '含模拟事件' }}</span>
        </div>
        <div class="search">
          <div v-if="!free" class="field">
            <b>{{ sample.value }}</b><ChevronDown />
            <select id="xss-value" :value="sample.index" @change="selectEntry">
              <option v-for="(entry,i) in rows" :key="i" :value="i">{{ entry.value }}</option>
            </select>
          </div>
          <input v-else id="xss-value" :value="sample.value" :readonly="saved" maxlength="80" :disabled="editing"
            :placeholder="'填写' + scene.field" @input="update({ value:getValue($event) })" />
          <button type="submit" :disabled="playing || empty || editing">
            <component :is="isBoard ? saved ? Eye : Send : icons[scene.id]" />{{ action }}
          </button>
        </div>
        <div v-if="!free && sample.event !== 'plain'" class="marker-line">
          <span class="marker">{{ eventLabel(scene, sample.event) }}</span>
          <span>{{ sample.event === 'change' ? '核对课程库和搜索页的地点' :
            sample.event === 'notice' ? '对比正式通知和留言页提示' : '核对预约编号和 Cookie 的保护范围' }}</span>
        </div>
        <template v-if="free">
          <label v-if="!isBoard" class="event-picker">{{ scene.id === 'search' ? '模拟命中课程' : '活动记录' }}
            <select :value="sample.index" :disabled="editing" @change="selectEntry">
              <option v-for="(_,i) in rows" :key="i" :value="i">{{ sampleLabel(i) }}</option>
            </select>
          </label>
          <label class="event-picker">模拟事件
            <select :value="sample.event" :disabled="saved || editing" @change="update({ event:getValue($event) as EventId })">
              <option v-for="(_,key) in events" :key="key" :value="key">{{ eventLabel(scene,key) }}</option>
            </select>
          </label>
        </template>
        <div v-if="isBoard" class="roles">
          <label>发布者<select :value="sample.author" :disabled="saved || editing" @change="update({author:Number(getValue($event))})">
            <option v-for="(name,i) in viewers" :key="name" :value="i">{{ name }}</option>
          </select></label>
          <label>查看者<select :value="sample.viewer" :disabled="editing" @change="update({viewer:Number(getValue($event))})">
            <option v-for="(name,i) in viewers" :key="name" :value="i">{{ name }}</option>
          </select></label>
        </div>
      </form>
      <div class="line receipt-title">
        <h3>{{ isBoard ? viewers[sample.viewer] + '看到的留言' : scene.id === 'search' ? '搜索结果' : '活动卡片' }}</h3>
        <span v-if="resultLabel" class="outcome-label" :class="{danger:result?.affected,good:result?.stopped || (result?.incident && !result.ran)}">{{ resultLabel }}</span>
      </div>
      <div class="receipts" aria-live="polite">
        <template v-if="result && done && !result.stopped">
          <article>
            <span class="thumbnail"><component :is="scene.id === 'search' ? BookOpen : icons[scene.id]" /></span>
            <div class="order-info">
              <small v-if="isBoard">{{ result.author }} · {{ result.saved ? '已存留言' : '刚刚发布' }}</small>
              <div v-else-if="scene.id === 'search' && (result.rendered !== record.value || result.formatted)" class="echo">搜索词 <span :class="{ bold:result.formatted && !result.text }">{{ result.rendered }}</span></div>
              <div class="main-copy" :class="{ bold:scene.id === 'search' || (result.formatted && !result.text) }">
                {{ scene.id === 'search' ? record.value : result.rendered }}
              </div>
              <div v-if="result.event !== 'change'">
                <MapPin v-if="scene.id === 'search'"/>{{ scene.label }}
                <strong>{{ result.actual }}</strong>
              </div>
            </div>
          </article>
          <ResultCompare v-if="result.event === 'change'" :before="record.original" :after="result.actual"
            :before-label="originalSource[scene.id] + '记录'" :after-label="'页面' + scene.label"
            :tone="result.change ? 'risk' : 'safe'"
            :note="result.change ? '只有页面显示发生变化，' + originalSource[scene.id] + '中的原始记录未改动。' : '页面与原始记录一致，未发生替换。'" />
          <div v-else-if="result.notice" class="alert-line">
            <CircleAlert /><div><b>页面新增的假通知</b><p>{{ scene.notice }}</p></div>
          </div>
          <template v-if="result.event === 'privacy'">
            <div class="privacy" :class="{leaked:result.read}">
              <Eye /><span>{{ scene.privateLabel }}　{{ result.code }}</span><b>{{ result.read ? '可被读取' : '未被读取' }}</b>
            </div>
            <div class="privacy" :class="{leaked:result.cookie}">
              <Cookie /><span>模拟 Cookie　theme=violet</span><b>{{ result.cookie ? '可被读取' : result.read ? 'HttpOnly 已保护' : '未被读取' }}</b>
            </div>
            <p v-if="result.read" class="reason">{{ result.cookie ? '页面外观没有变化，但模拟脚本能读取以上两项信息。' : '模拟 Cookie 已受保护，正文里的' + scene.privateLabel + '仍可被读取。' }}</p>
          </template>
          <p v-else-if="result.event === 'notice'" class="reason">
            {{ result.notice ? originalSource[scene.id] + '没有发布这条通知。' : '假通知已拦截，' + originalSource[scene.id] + '的记录未改变。' }}
          </p>
          <p v-else-if="result.formatted" class="reason">{{ result.text ? '格式标记按原文显示，没有加粗。' : '只有文字加粗，未执行脚本。' }}</p>
          <p v-else-if="isBoard && result.event === 'plain'" class="reason">教务系统没有发布额外通知。</p>
        </template>
        <div v-else-if="done && result?.stopped" class="empty">
          <Info />共 {{ result.length }} 个字符，超过 24 个字符。{{ isBoard ? '留言未保存。' : '页面未更新。' }}
        </div>
        <div v-else class="empty"><span v-if="playing" class="loading"></span><Info v-else />{{ hint }}</div>
      </div>
    </div>
  </section>
</template>

<style scoped src="../sql-cases/desk.css"></style>
<style scoped>
.store .scene-picture { position:absolute; right:5%; bottom:0; width:42%; height:97%; z-index:-1 }
.field b { min-width:0; text-overflow:ellipsis; overflow:hidden; white-space:nowrap }
.marker-line,.roles,.roles label,.alert-line,.privacy { display:flex; align-items:center; gap:8px; font-size:var(--minor) }
.marker-line { color:var(--lab-muted); margin-top:10px }
.marker-line .marker { flex:none }
select { appearance:auto; cursor:pointer }
.roles { margin-top:12px; gap:15px; flex-wrap:wrap }
.roles label { flex:1; font-weight:500; color:var(--lab-muted); min-width:130px }
.roles select { height:32px; padding:3px 7px; border:1px solid var(--lab-line); border-radius:7px; background:var(--lab-panel); color:var(--lab-secondary); flex:1; min-width:60px }
input:read-only { background:var(--lab-wash) }
.store :is(select,input):disabled { opacity:.6; cursor:default }
.store .search button { flex:none; padding-inline:13px }
.order-info { overflow-wrap:anywhere }
.order-info .main-copy { display:block; color:var(--lab-text); font-size:var(--body); font-weight:500; white-space:pre-wrap }
.order-info .bold { font-weight:700 }
.order-info .echo { display:block; white-space:pre-wrap }
.order-info small,.reason { color:var(--lab-muted); font-size:var(--minor) }
.outcome-label { font-weight:650 }
.outcome-label.danger { color:var(--lab-warn) }
.outcome-label.good { color:var(--lab-success) }
.alert-line p { margin-top:2px; color:var(--lab-text) }
.alert-line { align-items:flex-start }
.alert-line svg { margin-top:2px }
.privacy>span { min-width:0 }
.reason { line-height:1.5 }
.privacy,.alert-line { padding:8px 11px; color:var(--lab-success); background:var(--lab-ok-bg); border-radius:8px; overflow-wrap:anywhere }
.privacy b { margin-left:auto; flex:none }
.privacy.leaked,.alert-line { color:var(--lab-warn); background:var(--lab-error-bg) }
@media(min-width:880px) and (max-height:980px) {
  .store-body { padding-block:12px }
  .receipts { gap:6px }
  .privacy,.alert-line { padding-block:5px }
  .receipt-title,.roles,.event-picker { margin-top:8px }
  .shop-cover { padding-block:9px }
  .marker-line { margin-top:6px }
  .receipts article { padding:9px 11px }
  .store-body .order-info div { margin-top:1px }
}
@media(max-width:1100px) {
  .roles { gap:6px }
  .store .search button { padding-inline:8px }
  .marker-line { flex-wrap:wrap }
}
</style>
