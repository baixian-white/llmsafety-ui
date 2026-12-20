<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import { ArrowRight, ArrowUp, ChevronsDown, ChevronsUp, Table2 } from 'lucide-vue-next'
import PlaybackHeader from '../sql-cases/PlaybackHeader.vue'
import BindingSteps from '../sql-cases/BindingSteps.vue'
import { money, type Result } from './model'
import type { Lab } from './useLab'
import RegisterTable from './RegisterTable.vue'
import StatementList from './StatementList.vue'
import { atStep, statements } from './statements'

const props = defineProps<{ lab: Lab; r: Result }>()
defineEmits<{ edit: [] }>()
const { step, playing, seek, play, pause, control } = props.lab
const viewport = ref<HTMLElement>()
const content = ref<HTMLElement>()
const steps = ref<HTMLElement>()
const expanded = ref(false)
const overflowing = ref(false)
const atEnd = ref(false)
function measure() {
  const box = viewport.value
  if (!box) return
  overflowing.value = box.scrollHeight > box.clientHeight + 1
  atEnd.value = box.scrollTop > 0 && box.scrollHeight - box.scrollTop - box.clientHeight < 2
}
useResizeObserver([viewport, content], measure)
// Only follow playback inside the trace. Never scroll the whole page on a timer.
watch(
  [() => props.r, step, expanded],
  async () => {
    await nextTick()
    measure()
    await nextTick()
    const box = viewport.value
    const sequence = steps.value
    if (!box || !sequence || expanded.value || !overflowing.value) return
    const current = sequence.children[step.value - 1]
    if (!current) return
    const offset = box.scrollTop - box.getBoundingClientRect().top
    const target = current.getBoundingClientRect()
    const start = target.top + offset - 8
    const end = target.bottom + offset + 8 - box.clientHeight
    const processing = sequence.children[1].getBoundingClientRect().top + offset - 8
    const top = step.value === 1 || end <= 0 ? 0 : step.value === 2 ? start : Math.max(processing, end)
    box.scrollTo({ top })
  },
  { flush: 'post', immediate: true },
)
function jump() {
  const box = viewport.value
  if (box) box.scrollTo({ top: atEnd.value ? 0 : box.scrollHeight })
}
const diff = computed(() => statements(props.r, control.value ?? props.r))
const ready = computed(() => step.value >= 2)
const visibleLines = computed(() => (props.r.stored && !ready.value ? [] : atStep(diff.value.lines, step.value)))
const enabledChecks = computed(() => props.r.checks.filter((c) => c.on))
const comparing = computed(() => !!props.r.source.event && enabledChecks.value.length > 0)
const source = computed(() => {
  const r = props.r
  if (r.stored) return r.req.saved ? '读取历史留言' : '第一次请求 · 保存留言'
  if (r.k === 'dom') return '读取地址片段'
  return r.sql ? '接收查询' : '接收搜索词'
})
const processing = computed(
  () =>
    ({
      condition: '检查查询范围与权限',
      error: '检索课程并处理异常',
      stacked: '检查查分与写入操作',
      second: '读取旧留言并汇总费用',
      reflected: '在结果页回显搜索词',
      stored: '查看已保存的留言',
      dom: '浏览器更新预览标题',
      rich: '处理留言格式',
    })[props.r.k],
)
const effect = computed(() => {
  const r = props.r
  if (r.stopped) return r.stored ? '入口校验未通过，没有保存或读取留言。' : '本次未执行后续操作。'
  if (r.report)
    return (
      '计入 ' +
      r.shown.length +
      ' 笔 · 合计 ' +
      money(r.report.total) +
      (r.report.delta ? ' · 多计 ' + money(r.report.delta) : '')
    )
  if (r.personal)
    return (
      '返回 ' +
      r.shown.length +
      ' 条 · ' +
      JSON.stringify(r.shown.map((row) => row.id)) +
      (r.denied.length ? '　已过滤 ' + JSON.stringify(r.denied.map((row) => row.id)) : '')
    )
  if (r.k === 'error')
    return r.error
      ? r.details.length
        ? '未返回教室，学生看到了 ' + r.details.length + ' 项内部信息。'
        : '只显示通用提示，内部详情已隐藏。'
      : '检索成功，匹配 ' + r.shown.length + ' 条。'
  if (r.k === 'stacked')
    return r.written
      ? '账号允许写入，成绩从 ' + r.entry.score + ' 分变成 ' + r.proposal + ' 分。'
      : r.requested
        ? '数据库拒绝写入，原成绩保留。'
        : '未产生改分请求。'
  if (r.k === 'dom')
    return r.ran
      ? '页面编号' +
          (r.exposedId ? '可读' : '未下发') +
          '，偏好 Cookie ' +
          (r.exposedCookie ? '可读' : '受保护') +
          '。'
      : '报名号和偏好信息均未被读取。'
  if (r.k === 'reflected') return '报名表为 ' + r.originalRoom + '，页面显示 ' + r.room + '。'
  if (r.k === 'rich')
    return r.fake
      ? '页面多出一个独立的通知区，未执行脚本。'
      : r.text
        ? '原文按文字显示，格式标记也可见。'
        : '只保留正文排版，没有额外通知区。'
  return r.req.actor + '打开留言，' + (r.fake ? '页面渲染出 1 条额外通知。' : '没有假通知。')
})
const flow = computed(() => {
  const r = props.r
  if (r.stored) return [r.req.saved ? '历史留言' : '写入原文', '再次读取', r.sql ? '报表汇总' : '页面展示']
  if (r.k === 'dom') return ['地址片段', '更新标题', '页面预览']
  if (r.k === 'reflected') return ['搜索请求', '返回正文', '浏览器']
  if (r.k === 'condition') return ['当次输入', '筛选记录', '返回明细']
  return ['业务请求', '数据库', '返回结果']
})
</script>
<template>
  <section class="trace sheet" :class="{ expanded }" aria-label="处理过程">
    <PlaybackHeader
      :step="step"
      :playing="playing"
      :blocked="r.stopped"
      :browser="!r.sql"
      :heading="r.sql ? '查询过程' : '页面处理过程'"
      @play="play()"
      @pause="pause"
      @seek="seek"
    />
    <div ref="viewport" class="trace-scroll" :tabindex="overflowing ? 0 : undefined" @scroll.passive="measure">
      <div ref="content">
        <div class="steps" ref="steps">
          <section :class="{ current: step === 1 }">
            <div class="line">
              <h3><i>1</i>{{ r.stopped ? '入口校验' : source }}</h3>
              <small v-if="!r.stopped" class="flow">
                <template v-for="(stage, n) in flow" :key="stage"><ArrowRight v-if="n" />{{ stage }}</template>
              </small>
            </div>
            <div class="code-box" aria-label="输入原文">
              <div class="code-line">
                <span>{{
                  r.stored ? (r.req.saved ? '历史留言' : '留言原文') : r.dom ? '地址片段' : '提交内容'
                }}</span>
                <code class="submitted-value"
                  >{{ r.source.content }}<mark v-if="r.source.event">{{ r.source.event.extra }}</mark></code
                >
              </div>
              <div v-if="r.write" class="code-line">
                <span>{{ r.write.parameterized ? '写入模板' : '写入语句' }}</span>
                <code>{{ r.write.parameterized ? r.write.template : r.write.display }}</code>
              </div>
              <div v-if="r.saveBinding" class="code-line">
                <span>参数对应</span><code>:id ← {{ r.saveBinding.params.id }}　:note ← 上方完整原文</code>
              </div>
              <div v-if="r.sql && r.saveBinding" class="code-line bound">
                <span>绑定结果</span><code>{{ r.saveBinding.display }}</code>
              </div>
              <div v-if="r.record" class="code-line" data-step="stored">
                <span>{{ r.req.saved ? '记录位置' : '存储位置' }}</span
                ><code>registrations.note · {{ r.record.id }} · {{ r.entry.name }}</code>
              </div>
            </div>
          </section>
          <section :class="{ current: step === 2, waiting: !ready }">
            <h3><i>2</i>{{ r.stored && !r.req.saved && !r.stopped ? '第二次请求 · ' : '' }}{{ processing }}</h3>
            <p class="caption" v-if="(comparing || r.stopped) && visibleLines.length">未防御时的对照</p>
            <p v-if="!visibleLines.length" class="note">
              {{ r.sql ? '等待读取留言并生成报表' : '等待' + r.req.actor + '打开留言' }}
            </p>
            <StatementList v-else :rows="visibleLines" />
            <template v-if="ready">
              <p class="caption current-run" v-if="comparing || r.stopped">
                {{ r.stopped ? '本次处理 · 入口拒绝，后续未执行' : '本次处理' }}
              </p>
              <BindingSteps v-if="r.binding" :binding="r.binding" :step="step" />
              <StatementList :rows="diff.guards" />
              <div v-if="enabledChecks.length && !r.binding && !diff.guards.length" class="checks">
                <span v-for="check in enabledChecks" :key="check.key" :class="{ good: check.effective }">
                  <b>{{ check.title }}</b> {{ check.status }}
                </span>
              </div>
            </template>
          </section>
          <section :class="{ current: step === 3, waiting: step !== 3 }">
            <h3><i>3</i>{{ r.sql ? '核对返回结果' : '核对页面结果' }}</h3>
            <p class="note" :class="{ danger: step === 3 && r.impact }">
              {{ step === 3 ? effect : '等待处理完成' }}
            </p>
          </section>
        </div>
        <RegisterTable :lab="lab" @edit="$emit('edit')" />
      </div>
    </div>
    <div v-if="expanded || overflowing" class="trace-tools">
      <button v-if="overflowing && !expanded" @click="jump">
        <component :is="atEnd ? ArrowUp : Table2" />{{ atEnd ? '回到开头' : '查看报名表' }}
      </button>
      <button :aria-expanded="expanded" @click="expanded = !expanded">
        <component :is="expanded ? ChevronsUp : ChevronsDown" />{{ expanded ? '收起过程' : '展开全部' }}
      </button>
    </div>
  </section>
</template>

<style scoped src="../sql-cases/trace.css"></style>
<style scoped>
.trace {
  padding: var(--gap) var(--inset);
  justify-content: flex-start;
  min-width: 0;
}
.trace-scroll {
  min-width: 0;
}
.trace-tools {
  display: none;
}
@media (min-width: 880px) {
  .trace:not(.expanded) {
    flex: 1;
    min-height: 0;
  }
  .trace:not(.expanded) .trace-scroll {
    overflow: auto;
    flex: 1;
    scrollbar-width: thin;
    scrollbar-color: color-mix(in srgb, var(--lab-muted) 43%, transparent) transparent;
    overflow-anchor: none;
  }
  .trace-tools {
    display: flex;
    align-items: center;
    gap: 16px;
    padding-top: 8px;
    border-top: 1px solid var(--lab-line);
    font-size: var(--minor);
    font-weight: 550;
    color: var(--lab-ink);
  }
  .trace-tools button {
    display: flex;
    align-items: center;
    gap: 5px;
    min-height: 26px;
  }
  .trace-tools button:hover {
    text-decoration: underline;
  }
  .trace-tools button svg {
    width: 15px;
    height: 15px;
  }
}
.steps {
  flex: 0;
  gap: 10px;
  margin: 10px 0 12px;
}
.line,
.flow,
.checks {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 9px;
}
.flow svg {
  width: 13px;
  height: 13px;
}
.code-box {
  margin-top: 6px;
  padding-block: 4px;
}
.code-line {
  padding-block: 4px;
}
code,
.note,
.checks {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.code-line code mark {
  display: inline;
  overflow-wrap: anywhere;
  background: var(--sand);
  color: var(--amber);
  padding-inline: 3px;
}
.code-line.bound code,
.good {
  color: var(--lab-success);
}
.current-run {
  font-weight: 600;
}
.caption {
  color: var(--lab-muted);
  margin-top: 4px;
  font-size: var(--minor);
}
.note,
.checks {
  color: var(--lab-secondary);
  font-size: var(--minor);
  margin-top: 4px;
}
.danger {
  color: var(--lab-warn);
}
.checks span {
  background: var(--lab-wash);
  padding: 3px 7px;
  border-radius: 6px;
}
.checks span.good {
  color: var(--lab-success);
  background: var(--lab-ok-bg);
}
.checks b {
  margin-right: 2px;
}
.register {
  border-top: 1px solid var(--lab-line);
  padding-top: 9px;
  margin-top: auto;
}
@media (min-width: 880px) and (max-height: 820px) {
  .steps {
    gap: 6px;
    margin: 6px 0;
  }
  .code-line {
    padding-block: 2px;
  }
  .register {
    padding-top: 5px;
  }
  .note,
  .checks {
    margin-top: 2px;
  }
}
</style>
