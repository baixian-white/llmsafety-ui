<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, LockKeyhole } from 'lucide-vue-next'
import PlaybackHeader from '../sql-cases/PlaybackHeader.vue'
import type { Result } from './simulation'

const props = defineProps<{ result: Result; step: number; playing: boolean }>()
const emit = defineEmits<{ play: []; pause: []; seek: [step: number] }>()
const r = computed(() => props.result)
const ready = computed(() => props.step >= 2)
const done = computed(() => props.step === 3)
const operation = computed(() => {
  const v = r.value
  if (v.policy) return '页面仍解析标记，策略拒绝这段未授权的内联脚本。'
  if (v.ran) return v.change ? '模拟执行后，页面上的' + v.scene.label + '被替换'
    : v.notice ? '模拟执行后，页面多出一条非官方通知' : '模拟执行后，检查页面编号与 Cookie 的读取权限'
  if (v.formatted) return '加粗只改变排版，不触发脚本'
  return '按普通文本显示'
})
const rows = computed(() => {
  const v = r.value
  const changes = [
    { label:v.scene.label, before:v.entry.original, after:v.actual, changed:v.change, blocked:v.event === 'change' && !v.change },
    { label:'页面通知', before:'无', after:v.notice ? v.scene.notice : '无', changed:v.notice, blocked:v.event === 'notice' && !v.notice },
    { label:v.scene.privateLabel, before:v.code, after:v.read ? '可被读取' : '无读取', changed:v.read, blocked:v.event === 'privacy' && !v.read },
    { label:'模拟 Cookie', before:'theme=violet', after:v.cookie ? '可被读取' : v.read ? '禁止读取' : '无读取', changed:v.cookie, blocked:v.event === 'privacy' && !v.cookie },
  ]
  return changes
})
</script>

<template>
  <section class="trace sheet" aria-label="页面处理过程">
    <PlaybackHeader browser :playing="playing" :step="step" :blocked="r.stopped"
      @play="emit('play')" @pause="emit('pause')" @seek="emit('seek', $event)" />
    <div v-if="r.stopped" class="stop">
      <LockKeyhole /><strong>长度校验未通过</strong>
      <p>共 {{ r.length }} 个字符，最多允许 24 个。{{ r.board ? '本次留言未写入讨论区。' : '页面没有处理这次输入。' }}</p>
    </div>
    <div v-else class="steps">
      <section :class="{current:step===1}">
        <div class="line">
          <h3><i>1</i>{{ r.saved ? '读取已存留言' : r.scene.source }}</h3>
          <small class="path"><template v-for="(name,n) in r.scene.path" :key="name">
            <ArrowRight v-if="n"/>{{ r.saved && n===0 ? '历史留言' : r.saved && n===1 ? '读取原文' : name }}
          </template></small>
        </div>
        <div class="source-line">
          <span>{{ r.dom ? '片段文本' : r.board ? '留言原文' : '搜索词' }}</span>
          <code><bdi>{{ r.formatted ? r.raw : r.value }}</bdi><mark v-if="r.incident">{{ r.raw.slice(r.value.length) }}</mark></code>
        </div>
        <p class="explain">{{ r.sourceNote }}</p>
      </section>
      <section :class="{current:step===2,waiting:!ready}">
        <div class="line"><h3><i>2</i>{{ r.dom ? '更新标题节点' : '浏览器解析正文' }}</h3>
          <small :class="{danger:ready && r.ran,good:ready && (r.text || r.policy)}">{{ !ready ? '等待处理' : r.text ? '仅作文本' : r.policy ? 'CSP 已拦截' : r.ran ? '模拟执行' : '无脚本执行' }}</small>
        </div>
        <div v-if="ready" class="code-box">
          <div class="code-line">
            <span>{{ r.text ? '防御前' : r.dom ? '更新方式' : '返回正文' }}</span>
            <code v-if="r.dom">按页面结构解析 <bdi>{{ r.incident ? r.value : r.raw }}</bdi><mark v-if="r.incident">{{ r.raw.slice(r.value.length) }}</mark></code>
            <code v-else>&lt;p&gt;<bdi>{{ r.incident ? r.value : r.raw }}</bdi><mark v-if="r.incident">{{ r.raw.slice(r.value.length) }}</mark>&lt;/p&gt;</code>
          </div>
          <div v-if="r.policy" class="code-line bound">
            <span>执行限制</span><code>script-src 'self'</code>
          </div>
          <div v-else-if="r.read && !r.cookie" class="code-line bound">
            <span>模拟 Cookie</span><code>theme=violet <mark>+ HttpOnly</mark></code>
          </div>
          <div v-if="r.text" class="code-line bound">
            <span>{{ r.dom ? '文本写入' : '编码后' }}</span>
            <code v-if="r.dom">heading.textContent = title</code>
            <code v-else>&lt;p&gt;<bdi>{{ r.encodedValue }}</bdi><mark v-if="r.incident">{{ r.encodedMarker }}</mark>&lt;/p&gt;</code>
          </div>
          <div v-if="r.text" class="code-line bound"><span>显示原文</span><code><bdi>{{ r.rendered }}</bdi></code></div>
          <div v-else class="code-line"><span>{{ r.policy ? '策略检查' : '处理结果' }}</span><div :class="{ danger:r.ran, good:r.policy }">{{ r.read && !r.cookie ? '脚本无法读取此 Cookie，仍能读取页面上的' + r.scene.privateLabel + '。' : operation }}</div></div>
        </div>
        <div v-else class="placeholder">下一步查看输入在页面里如何显示</div>
        <p v-if="ready && r.incident" class="legend">尖括号内的中文是教学标记，仅用于表示预设事件。</p>
      </section>
      <section :class="{current:done,waiting:!done}">
        <div class="line"><h3><i>3</i>{{ r.board ? r.viewer + '的页面' : '核对页面结果' }}</h3>
          <small>{{ done ? '原始记录未改动' : '等待展示' }}</small></div>
        <div class="records">
          <table aria-label="页面与原始记录对照">
            <thead><tr><th>核对项</th><th>原始记录</th><th>本次结果</th><th>影响</th></tr></thead>
            <tbody>
              <tr v-for="row in rows" :key="row.label" :class="{ leak:done && row.changed, denied:done && row.blocked }">
                <td>{{ row.label }}</td><td>{{ row.before }}</td>
                <td>{{ done ? row.after : '—' }}</td>
                <td>{{ !done ? '—' : row.changed ? '受影响' : row.blocked ? '已保护' : '无变化' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped src="../sql-cases/trace.css"></style>
<style scoped>
.source-line { display:grid; grid-template-columns:5.5em minmax(0,1fr); gap:5px; margin-top:8px; padding:9px 13px; background:var(--lab-wash); border-radius:9px; font-size:var(--minor) }
.source-line>span { color:var(--lab-muted) }
code,bdi { white-space:pre-wrap; overflow-wrap:anywhere }
.source-line mark { margin-left:4px }
.legend { margin-top:5px; font-size:12px; color:var(--lab-muted) }
.path { display:flex; flex-wrap:wrap; align-items:center; gap:5px }
.path svg { width:13px; height:13px }
.line { flex-wrap:wrap; gap:4px 8px }
.code-line>div { color:var(--lab-secondary) }
.code-box .danger,.danger { color:var(--lab-warn) }
.code-box .good,.good { color:var(--lab-success) }
.code-line mark { display:inline; padding-inline:1px; overflow-wrap:anywhere; white-space:pre-wrap }
.code-line.bound code { color:var(--lab-success) }
.placeholder { background:var(--lab-wash); color:var(--lab-muted); border-radius:9px; margin-top:8px; padding:18px 12px; font-size:var(--minor); text-align:center }
.records table { table-layout:fixed }
th,td { white-space:normal; overflow-wrap:anywhere; padding-block:7px }
th:last-child,td:last-child { text-align:center; width:17% }
@media(min-width:880px) and (max-height:900px) {
  .trace { padding-block:10px }
  .steps { gap:9px; margin-top:9px }
  .source-line { padding-block:6px; margin-top:6px }
  .code-line { padding-block:4px }
  .code-box { padding-block:4px }
  .explain { margin-top:4px }
  th,td { padding-block:4px }
}
@media(max-height:795px) and (min-width:880px) {
  .legend { display:none }
  .trace { padding-block:7px }
  .steps { gap:6px; margin-top:6px }
  .source-line,.code-box,.records { margin-top:4px }
  .source-line,.code-box { padding-block:3px }
  .code-line { padding-block:2px }
  th,td { padding-block:3px }
}
@media(max-width:620px) {
  .trace :deep(.top-line) { flex-wrap:wrap }
  .trace :deep(.top-line h2) { font-size:15px }
  .trace :deep(.player) { gap:1px }
  .trace :deep(.player button) { padding-inline:2px }
  .trace :deep(.top-line h2 svg) { display:none }
  .path { flex-basis:100% }
  .source-line { grid-template-columns:1fr; padding:8px 10px }
  .records th:first-child { width:23% }
  td,th { padding-inline:3px }
}
</style>
