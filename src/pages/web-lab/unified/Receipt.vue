<script setup lang="ts">
import { ArrowRight, CircleAlert, Eye, EyeOff, FileText, Info, LockKeyhole, MapPin, Search } from 'lucide-vue-next'
import ResultCompare from '../sql-cases/ResultCompare.vue'
import { cookie, money, type Result } from './model'
import type { courseResponse } from './courseResponse'
defineProps<{ r: Result; course?: ReturnType<typeof courseResponse> }>()
</script>
<template>
  <div class="receipt">
    <section v-if="course" class="course" :data-state="course.state" aria-label="课程检索结果">
      <div v-if="r.req.incident" class="rooms">
        <div>
          <small><MapPin />报名表记录</small>
          <strong>{{ course.expected }}</strong>
          <bdi>{{ course.course }}</bdi>
        </div>
        <ArrowRight aria-hidden="true" />
        <div class="actual">
          <small><Search />本次检索</small>
          <strong>{{ course.actual }}</strong>
          <bdi>{{ r.submitted }}</bdi>
        </div>
      </div>
      <div v-else-if="course.state === 'found'" class="line-box">
        <b>{{ r.input }}</b>
        <strong><MapPin /> {{ course.actual }}</strong>
      </div>
      <div v-if="r.error" class="student-view">
        <strong>
          <Eye v-if="r.details.length" /><EyeOff v-else /> {{ course.viewer
          }}{{ r.details.length ? '看到了内部错误详情' : '只看到通用提示' }}
        </strong>
        <p>{{ course.message }}</p>
        <dl v-if="r.details.length">
          <div v-for="[key, value] in r.details" :key="key">
            <dt>{{ key }}</dt>
            <dd>{{ value }}</dd>
          </div>
        </dl>
      </div>
      <p v-if="r.error && r.logged" class="feedback">
        <FileText />{{
          r.details.length ? '服务端已记录异常，学生仍能看到详情。' : '服务端已记录异常，详情未发给学生。'
        }}
      </p>
      <p v-else-if="r.bound && r.req.incident" class="feedback">
        <Info />{{ r.shown.length ? '按完整课程名匹配，未触发报错。' : '完整课程名没有匹配项，查询正常完成。' }}
      </p>
      <p v-else-if="!r.error && course.message" class="feedback">
        <LockKeyhole v-if="r.stopped" /><Info v-else />{{ course.message }}
      </p>
    </section>
    <div v-else-if="r.stopped" class="line-box" :class="r.req.incident ? 'safe' : 'loss'">
      <LockKeyhole />{{ r.req.incident ? '风险请求已被拒绝' : '正常请求也被拒绝' }}，后续步骤未执行。
    </div>
    <template v-else-if="r.report">
      <ResultCompare
        before-label="应计费用"
        after-label="本次报表"
        :before="money(r.report.target)"
        :after="money(r.report.total)"
        :tone="r.report.excess.length ? 'risk' : r.req.incident && r.bound ? 'safe' : 'neutral'"
      />
      <div class="totals">
        <span>应计 {{ r.report.expected.length }} 笔 · 实计 {{ r.shown.length }} 笔</span>
        <b v-if="r.report.excess.length" class="bad">多计 {{ r.report.excess.length }} 笔</b>
        <b v-else-if="r.bound && r.req.incident" class="good">留言按原文匹配</b>
      </div>
      <p v-if="r.report.excess.length" class="extra-rows">
        多计的报名号　<bdi v-for="item in r.report.excess" :key="item.id">{{ item.id }}</bdi>
      </p>
      <p v-if="r.denied.length">已排除 {{ r.denied.length }} 笔他人报名费用。</p>
    </template>
    <template v-else-if="r.personal">
      <div class="totals">
        <span>匹配 {{ r.affectedRows.length }} 条 · 返回 {{ r.shown.length }} 条</span>
        <b v-if="r.foreign.length" class="bad">含 {{ r.foreign.length }} 条他人记录</b>
        <b v-else-if="r.denied.length" class="good">已拦下 {{ r.denied.length }} 条</b>
      </div>
      <div v-for="row in r.shown" :key="row.id" class="line-box" :class="{ danger: row.name !== r.req.actor }">
        <div>
          <strong>{{ row.name }} · {{ row.id }}</strong
          ><small>{{ row.course }}</small>
        </div>
        <b v-if="row.name !== r.req.actor" class="bad">越权可见</b
        ><strong class="price">¥{{ row.amount.toLocaleString('zh-CN') }}</strong>
      </div>
      <p v-if="!r.shown.length">
        {{ r.denied.length ? '匹配到的记录均不属于当前学生。' : '没有找到与完整输入相同的记录。' }}
      </p>
      <p v-if="r.denied.length && r.shown.length">只显示{{ r.req.actor }}本人的报名记录。</p>
    </template>
    <template v-else-if="r.k === 'stacked'">
      <ResultCompare
        v-if="r.affectedRows.length"
        before-label="原成绩"
        after-label="本次成绩"
        :before="r.entry.score + ' 分'"
        :after="(r.written ? r.proposal : r.entry.score) + ' 分'"
        :tone="r.written ? 'risk' : r.requested ? 'safe' : 'neutral'"
        :note="
          r.requested
            ? r.written
              ? '账号有写权限，额外写入获准。'
              : '只读账号拒绝了改分请求。'
            : '正常查分没有产生写入。'
        "
      />
      <p v-else>
        {{ r.bound && r.req.incident ? '整段输入未匹配报名号，没有发出改分请求。' : '没有匹配的报名号，原成绩未变。' }}
      </p>
      <p v-if="r.audited">审计已记录{{ r.written ? '改分成功' : '写入被拒绝' }}。</p>
    </template>
    <template v-else-if="r.k === 'reflected'">
      <p>
        搜索词　<bdi>{{ r.display }}</bdi>
      </p>
      <ResultCompare
        before-label="报名表记录"
        after-label="页面教室"
        :before="r.originalRoom"
        :after="r.room"
        :tone="r.changed ? 'risk' : r.req.incident ? 'safe' : 'neutral'"
        :note="r.changed ? '' : r.matchedCourse ? '页面与报名表一致。' : '未找到课程，没有教室可对照。'"
      />
    </template>
    <template v-else-if="r.k === 'dom'">
      <p>
        预览标题　<bdi>{{ r.display }}</bdi>
      </p>
      <div class="line-box" :class="{ danger: r.exposedId, safe: !r.exposedId && r.req.incident }">
        <span>报名号　{{ r.minimized ? '未下发' : r.entry.id }}</span
        ><b>{{ r.exposedId ? '可被读取' : '未被读取' }}</b>
      </div>
      <div class="line-box" :class="{ danger: r.exposedCookie, safe: !r.exposedCookie && r.req.incident }">
        <span>偏好 Cookie　{{ cookie }}</span
        ><b>{{ r.exposedCookie ? '可被读取' : '未被读取' }}</b>
      </div>
    </template>
    <template v-else>
      <div class="message">
        <small>{{ r.entry.name }} 发布 · {{ r.req.actor }} 查看</small>
        <template v-if="r.k === 'rich' && !r.text">
          <template v-for="(part, i) in r.source.parts" :key="i">
            <strong v-if="part.style === 'b'">{{ part.text }}</strong>
            <em v-else-if="part.style === 'i'">{{ part.text }}</em>
            <span v-else>{{ part.text }}</span>
          </template>
        </template>
        <span v-else>{{ r.display }}</span>
      </div>
      <div v-if="r.fake" class="line-box danger">
        <CircleAlert />
        <div>
          <b>{{ r.k === 'rich' ? '来自留言的通知区' : '从留言的 notice 字段生成' }}</b>
          <p>{{ r.noticeText }}</p>
        </div>
      </div>
      <p v-if="!r.fake && r.k === 'rich'" :class="{ loss: r.text }">
        {{
          r.text
            ? '标签显示为文字，排版也被取消。'
            : r.sanitized && r.source.event
              ? '保留正文格式，移除附加通知区。'
              : '正文按原有格式显示。'
        }}
      </p>
      <p v-else-if="!r.fake">
        <Info />
        {{
          r.text && r.source.event
            ? '完整留言按文字展示，没有添加通知。'
            : r.policy
              ? '浏览器未运行通知组件。'
              : '只有留言正文，没有额外通知。'
        }}
      </p>
    </template>
  </div>
</template>
<style scoped>
.receipt {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  font-size: var(--minor);
  overflow-wrap: anywhere;
  min-width: 0;
}
.extra-rows bdi {
  display: inline-block;
  margin: 2px 5px 2px 0;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--lab-error-bg);
  color: var(--lab-warn);
  font-weight: 600;
}
.totals,
.line-box,
.student-view strong {
  display: flex;
  align-items: center;
  gap: 9px;
}
.totals,
.line-box {
  justify-content: space-between;
  flex-wrap: wrap;
}
.line-box,
.message {
  padding: 11px 13px;
  background: var(--lab-wash);
  border-radius: 10px;
}
.line-box > div {
  flex: 1;
  min-width: 90px;
}
strong,
.message span {
  font-size: var(--body);
}
small {
  display: block;
  font-size: var(--minor);
  color: var(--lab-muted);
}
.message small {
  margin-bottom: 4px;
}
.message span,
bdi {
  white-space: pre-wrap;
}
p,
.totals {
  color: var(--lab-secondary);
}
svg {
  width: 16px;
  height: 16px;
  vertical-align: middle;
  display: inline-block;
}
.bad,
.danger {
  color: var(--lab-warn);
}
.good,
.safe {
  color: var(--lab-success);
}
.danger {
  background: var(--lab-error-bg);
}
.safe {
  background: var(--lab-ok-bg);
}
.loss {
  background: var(--sand);
  color: var(--amber);
}
.course {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  --accent-ink: var(--lab-ink);
  --wash: var(--lab-soft);
}
.course[data-state='exposed'] {
  --accent-ink: var(--lab-warn);
  --wash: var(--lab-error-bg);
}
.course[data-state='redacted'],
.course[data-state='rejected'] {
  --accent-ink: var(--amber);
  --wash: var(--sand);
}
.course[data-state='found'] {
  --accent-ink: var(--lab-success);
  --wash: var(--lab-ok-bg);
}
.rooms {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 18px minmax(0, 1.12fr);
  align-items: center;
  gap: 8px;
  color: var(--lab-muted);
}
.rooms > div,
.student-view {
  background: var(--lab-wash);
  border-radius: 10px;
  padding: 10px 12px;
}
.rooms > div {
  display: grid;
  align-content: start;
  gap: 3px;
  height: 100%;
}
.rooms small,
.feedback {
  display: flex;
  align-items: center;
  gap: 5px;
}
.rooms strong {
  color: var(--lab-text);
  font-size: calc(var(--body) + 1px);
}
.rooms .actual {
  background: var(--wash);
}
.actual strong,
.actual small {
  color: var(--accent-ink);
}
.rooms bdi {
  font-size: 12px;
  color: var(--lab-secondary);
}
.student-view {
  border: 1px solid var(--lab-line);
  background: var(--lab-panel);
}
.student-view strong {
  color: var(--accent-ink);
  gap: 6px;
}
.student-view p {
  margin-top: 3px;
}
.student-view dl {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding-top: 7px;
  margin-top: 7px;
  border-top: 1px dashed var(--lab-line);
  flex-wrap: wrap;
}
.student-view dl div {
  min-width: 0;
}
.feedback {
  align-items: flex-start;
}
.feedback svg {
  flex: none;
  margin-top: 2px;
  color: var(--lab-muted);
}
dt {
  color: var(--lab-muted);
}
dd {
  font-weight: 650;
  color: var(--lab-warn);
}
@media (max-height: 830px) {
  .line-box,
  .student-view,
  .rooms > div,
  .message {
    padding: 7px 10px;
  }
  .receipt,
  .course {
    gap: 5px;
  }
}
@media (max-width: 480px) {
  .student-view dl {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }
  .student-view dl div {
    display: grid;
    grid-template-columns: 4em minmax(0, 1fr);
    align-items: baseline;
  }
}
@media (max-width: 390px) {
  .rooms {
    gap: 4px;
  }
  .rooms > div {
    padding: 8px;
  }
  .rooms strong {
    font-size: var(--body);
  }
}
</style>
