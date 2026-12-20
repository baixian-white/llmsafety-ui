<script setup lang="ts">
import { computed } from 'vue'
import {
  ChevronDown,
  GraduationCap,
  Info,
  Search,
  Send,
  UserRound,
  Save,
  Check,
  CircleAlert,
} from 'lucide-vue-next'
import { courseResponse } from './courseResponse'
import { isStored, labels } from './catalog'
import type { Lab } from './useLab'
import Receipt from './Receipt.vue'

const props = defineProps<{ lab: Lab }>()
defineEmits<{ submit: []; retest: [] }>()
const {
  lesson,
  sql,
  entry,
  sample,
  preview,
  switchSample,
  rows,
  free,
  phase,
  playing,
  empty,
  result,
  done,
  action,
  edit,
  select,
  actors,
  usingSaved,
  currentPost,
  readSaved,
  checkNormal,
  retest,
  alternateSaved,
  comparison,
  staged,
  needsSave,
} = props.lab
const stored = isStored(lesson)
const actorLabel = stored && !sql ? '查看者' : '当前学生'
const fieldName = lesson.id === 'dom' ? '地址片段' : lesson.id === 'reflected' ? '搜索词' : labels[lesson.field]
const fullLabel = computed(() =>
  stored ? (staged.value || usingSaved.value ? '已存留言原文' : '将保存的留言') : '完整提交内容',
)
const get = (e: Event) => (e.target as HTMLSelectElement | HTMLInputElement).value
const hint = computed(() =>
  empty.value
    ? '请填写' + fieldName
    : !result.value
      ? '提交后查看本次结果'
      : playing.value
        ? '正在分步演示…'
        : '演示已暂停',
)
const author = computed(() => rows.value.find((row) => row.id === sample.value.id) ?? entry.value)
const course = computed(() =>
  done.value && result.value?.k === 'error' ? courseResponse(result.value) : undefined,
)
</script>
<template>
  <section class="store sheet" aria-label="校园选课系统">
    <header class="shop-cover">
      <div class="scene-title">
        <span class="shop-name"><GraduationCap />校园选课系统</span>
        <h2>{{ lesson.scene }}</h2>
      </div>
      <div class="identity" :title="sample.actor">
        <UserRound aria-hidden="true" />
        <span>{{ actorLabel }}</span>
        <bdi>{{ sample.actor }}</bdi>
        <template v-if="(free && lesson.id !== 'stacked' && lesson.id !== 'dom') || (stored && !sql)">
          <ChevronDown />
          <select :aria-label="actorLabel" :value="sample.actor" @change="edit({ actor: get($event) })">
            <option v-for="name in actors" :key="name">{{ name }}</option>
          </select>
        </template>
      </div>
    </header>
    <div class="store-body">
      <form @submit.prevent="$emit('submit')" autocomplete="off">
        <div v-if="free" class="options">
          <label class="event-picker"
            >报名记录
            <select
              :value="sample.id"
              :title="sample.id + ' · ' + author.name"
              :disabled="usingSaved"
              @change="select(get($event))"
            >
              <option v-for="row in rows" :key="row.id" :value="row.id">{{ row.id }} · {{ row.name }}</option>
            </select>
          </label>
          <label class="event-picker"
            >输入类型
            <select
              :disabled="usingSaved"
              :value="sample.incident ? 'incident' : 'normal'"
              @change="edit({ incident: get($event) === 'incident' })"
            >
              <option value="normal">正常样本</option>
              <option value="incident">风险样本</option>
            </select>
          </label>
        </div>
        <div class="line">
          <label for="lesson-value">{{ fieldName }}</label>
          <button v-if="phase === 'defense'" class="recheck" type="button" @click="checkNormal">
            {{ sample.incident ? '切换到正常样本' : '恢复风险样本' }}
          </button>
          <button v-else-if="free && stored && currentPost" class="recheck" type="button" @click="readSaved()">
            {{ usingSaved ? '撰写新留言' : '读取已存留言' }}
          </button>
          <small v-else-if="!free">{{
            stored ? author.name + ' · ' + author.id : entry.id + ' · ' + entry.name
          }}</small>
        </div>
        <div class="search">
          <div class="field" v-if="!free">
            <b class="submitted-value"
              >{{ preview.content }}<mark v-if="preview.event">{{ preview.event.extra }}</mark></b
            ><ChevronDown />
            <select id="lesson-value" :value="entry.id" @change="select(get($event))">
              <option v-for="row in rows" :key="row.id" :value="row.id">
                {{ row.id }} · {{ row.name }} · {{ row.course }}
              </option>
            </select>
          </div>
          <input
            v-else
            id="lesson-value"
            :value="preview.embedded && !sample.incident ? preview.content : sample.value"
            maxlength="80"
            :readonly="usingSaved"
            :placeholder="'输入' + fieldName"
            @input="edit({ value: get($event) })"
          />
          <button type="submit" :disabled="empty || playing">
            <component :is="needsSave ? Save : sql ? Search : Send" />{{ action }}
          </button>
        </div>
        <div v-if="phase === 'incident'" class="source-actions">
          <small>{{ preview.event ? preview.option.label + '已加入' : '只保留原始输入' }}</small>
          <button type="button" class="recheck" @click="switchSample">
            {{ preview.event ? '移除并对照' : '恢复附加项' }}
          </button>
        </div>
        <div v-if="free && !empty && (sample.incident || stored)" class="preview">
          <small>{{ fullLabel }}</small>
          <code class="submitted-value"
            >{{ preview.content }}<mark v-if="preview.event">{{ preview.event.extra }}</mark></code
          >
        </div>
        <div v-if="stored" class="stage-bar" aria-label="留言处理步骤">
          <span :class="{ complete: staged || usingSaved, active: needsSave, affected: result?.stopped }">
            <CircleAlert v-if="result?.stopped" />
            <Check v-else-if="staged || usingSaved" />
            {{ result?.stopped ? '未保存' : usingSaved ? '已存留言' : staged ? '留言已保存' : '1　保存留言' }}
          </span>
          <span
            :class="{
              active: !needsSave && !done,
              complete: done && result && !result.stopped && !result.impact,
              affected: done && result?.impact,
            }"
          >
            <CircleAlert v-if="done && result?.impact" />
            <Check v-else-if="done && !result?.stopped" />
            {{
              done && result?.impact
                ? sql
                  ? '汇总异常'
                  : '展示异常'
                : done && !result?.stopped
                  ? sql
                    ? '报表已生成'
                    : '已打开留言'
                  : '2　' + lesson.action
            }}
          </span>
        </div>
        <p v-if="alternateSaved" class="guide">使用同一留言的对照副本，已存原文不变。</p>
        <p v-if="!result && !staged && !usingSaved" class="guide">{{ lesson.task }}</p>
      </form>
      <div class="line receipt-title" :class="{ 'course-heading': course }">
        <h3>{{ lesson.id === 'second' ? '费用合计' : sql ? '本次返回' : '页面显示' }}</h3>
        <small v-if="course" class="course-state" :data-state="course.state">{{ course.badge }}</small>
        <small v-else-if="done && result && result.impact" class="course-state" data-state="exposed">{{
          result.report
            ? '费用多计'
            : result.changed
              ? '地点被替换'
              : result.fake
                ? result.k === 'rich'
                  ? '额外通知区'
                  : '假通知'
                : result.written
                  ? '成绩被改写'
                  : result.dom
                    ? '资料暴露'
                    : '越权读取'
        }}</small>
      </div>
      <div
        class="receipts"
        :class="{ 'course-results': course || result?.impact || result?.report }"
        aria-live="polite"
      >
        <Receipt v-if="done && result" :r="result" :course="course" />
        <div v-else class="empty">
          <span v-if="playing" class="loading"></span><Info v-else />{{
            staged && !result ? '点击「' + action + '」查看结果' : hint
          }}
        </div>
      </div>
      <div v-if="comparison.length" class="pair" aria-label="同一策略下的两次提交">
        <div v-for="record in comparison" :key="record.label" :data-tone="record.tone">
          <small>{{ record.label }}</small>
          <bdi v-if="record.input">{{ record.input }}</bdi>
          <strong>{{ record.output }}</strong>
        </div>
      </div>
      <button v-if="retest" class="verify" type="button" @click="$emit('retest')">
        <component :is="sql ? Search : Send" />{{ retest }}
      </button>
    </div>
  </section>
</template>
<style scoped src="../sql-cases/desk.css"></style>
<style scoped>
.store .shop-cover {
  background: var(--lab-wash);
  border-bottom: 1px solid var(--lab-line);
  padding: 16px var(--inset);
  flex-wrap: wrap;
  gap: 8px 12px;
  justify-content: space-between;
}
.scene-title {
  display: grid;
  gap: 3px;
}
.shop-cover .shop-name {
  font-weight: 550;
  color: var(--lab-ink);
}
.shop-cover h2 {
  font-size: clamp(17px, 1.25vw, 20px);
  margin: 0;
  font-weight: 700;
}
.shop-cover .identity {
  max-width: 100%;
  min-width: 0;
  white-space: nowrap;
  gap: 6px;
}
.identity:has(select) {
  min-height: 34px;
  padding: 5px 9px;
  border: 1px solid var(--lab-line);
  border-radius: 8px;
}
.identity:has(select):hover {
  border-color: var(--lab-tint);
}
.identity bdi {
  font-weight: 650;
  color: var(--lab-text);
  overflow: hidden;
  text-overflow: ellipsis;
}
.shop-cover .identity svg {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--lab-muted);
}
.store .search button {
  background: linear-gradient(120deg, var(--color-purple-500), var(--color-purple-600));
  border-radius: 8px;
  box-shadow: 0 3px 8px #9333ea22;
}
.store .field,
.store input {
  border-color: var(--lab-tint);
  border-radius: 8px;
}
.store .empty {
  border: 1px dashed var(--lab-line);
  background: var(--lab-ground);
  flex: 1;
}
.store .receipts {
  flex: none;
  max-height: none;
  overflow: visible;
}
.store .receipts:has(.empty) {
  flex: 1;
}
.store .receipt-title {
  border-top-style: solid;
}
@media (max-height: 805px), (max-width: 600px) {
  .store .shop-cover {
    padding-block: 10px;
  }
}
@media (max-width: 360px) {
  .shop-cover .identity {
    gap: 4px;
    padding-inline: 6px;
    font-size: 12px;
  }
  .shop-cover h2 {
    font-size: 15px;
  }
}
.identity select,
.event-picker select {
  appearance: auto;
}
.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
.options .event-picker {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  margin: 0;
  gap: 5px;
  font-size: var(--body);
}
.event-picker select {
  width: 100%;
  height: 38px;
  padding-inline: 8px;
  border-radius: 8px;
  font-size: var(--minor);
  text-overflow: ellipsis;
}
.event-picker select:enabled {
  cursor: pointer;
}
.event-picker select:enabled:hover {
  border-color: var(--lab-tint);
}
.event-picker select:disabled {
  background: var(--lab-wash);
  color: var(--lab-muted);
}
.options ~ .search {
  margin-top: 5px;
}
@media (max-width: 360px) {
  .options {
    gap: 8px;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  }
  .event-picker select {
    padding-inline: 5px;
  }
}
@media (max-width: 380px) {
  .search {
    gap: 5px;
  }
  .search button {
    font-size: 13px;
  }
}
.field {
  min-height: 40px;
  height: auto;
  padding-block: 8px;
}
.field b {
  overflow-wrap: anywhere;
  min-width: 0;
}
.field b:has(+ svg) {
  font-size: var(--minor);
}
.search button {
  padding-inline: 13px;
  flex: none;
}
.guide,
small {
  overflow-wrap: anywhere;
  font-size: var(--minor);
  color: var(--lab-muted);
  line-height: 1.55;
}
.guide,
.stage-bar {
  margin-top: 9px;
}
.source-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 7px;
}
.preview {
  background: var(--lab-wash);
  padding: 8px 10px;
  border-radius: 10px;
  margin-top: 8px;
}
.submitted-value {
  display: block;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  min-width: 0;
  font-size: var(--minor);
  line-height: 1.6;
}
.submitted-value mark {
  background: var(--sand);
  color: var(--amber);
  padding: 1px 2px;
  border-radius: 4px;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
}
.field .submitted-value:has(mark) {
  font-family: Consolas, 'Microsoft YaHei', monospace;
}
.pair bdi {
  white-space: pre-wrap;
}
.stage-bar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  font-size: var(--minor);
  color: var(--lab-muted);
}
.stage-bar span {
  display: flex;
  gap: 5px;
  align-items: center;
  justify-content: center;
  padding: 6px;
  background: var(--lab-wash);
  border-radius: 8px;
}
.stage-bar .active {
  background: var(--step);
  color: var(--lab-ink);
  font-weight: 600;
}
.stage-bar .complete {
  background: var(--lab-ok-bg);
  color: var(--lab-success);
}
.stage-bar .affected {
  background: var(--lab-error-bg);
  color: var(--lab-warn);
}
.course-state {
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--lab-wash);
}
@media (max-width: 480px) {
  .course-heading {
    justify-content: flex-start;
    gap: 12px;
  }
}
.course-state[data-state='exposed'] {
  background: var(--lab-error-bg);
  color: var(--lab-warn);
}
.course-state[data-state='redacted'],
.course-state[data-state='rejected'] {
  background: var(--sand);
  color: var(--amber);
}
.course-state[data-state='found'] {
  background: var(--lab-ok-bg);
  color: var(--lab-success);
}
.store-body {
  min-width: 0;
}
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;
  font-size: var(--minor);
}
.pair > div {
  background: var(--lab-wash);
  border-radius: 10px;
  padding: 9px 11px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-wrap: anywhere;
}
.pair strong {
  margin-top: auto;
  color: var(--lab-muted);
}
.pair [data-tone='safe'] strong {
  color: var(--lab-success);
}
.pair [data-tone='warn'] strong {
  color: var(--amber);
}
.pair [data-tone='risk'] strong {
  color: var(--lab-warn);
}
.pair bdi {
  font-size: 12px;
  color: var(--lab-secondary);
}
@media (max-width: 390px) {
  .pair > div {
    padding: 8px;
  }
}
.store .verify {
  align-self: flex-start;
  height: 36px;
  margin-top: 12px;
  padding: 0 12px;
  background: var(--lab-soft);
  color: var(--lab-ink);
  border: 1px solid var(--lab-tint);
  font-size: var(--minor);
}
@media (min-width: 880px) and (max-height: 920px) {
  .store-body {
    padding-block: 14px;
  }
  .shop-cover {
    padding-block: 10px;
  }
  .receipt-title {
    margin-top: 14px;
    padding-top: 10px;
  }
  .receipts {
    margin-top: 9px;
  }
}
@media (min-width: 880px) and (max-height: 800px) {
  .store-body {
    padding-block: 11px;
  }
  .stage-bar,
  .guide {
    margin-top: 6px;
  }
  .shop-cover {
    padding-block: 7px;
  }
}
@media (max-width: 1120px) {
  .search button {
    padding-inline: 9px;
  }
}
</style>
