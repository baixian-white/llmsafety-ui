<script setup lang="ts">
import {
  ArrowLeft, CalendarRange, Check, CircleAlert, CircleCheck, ClipboardCheck, LockKeyhole, UserRound,
} from 'lucide-vue-next'
import CampusArt from './sql-cases/CampusArt.vue'
import { campusChecks, campusConclusions, useCampusReview } from './campusReview'

const emit = defineEmits<{ complete: [] }>()
const { checked, selected, ready, canReturn, check, choose } = useCampusReview()
const icons = { own: UserRound, privacy: LockKeyhole, scope: CalendarRange }
</script>

<template>
  <section class="campus-review" aria-labelledby="campus-heading">
    <div class="review-sheet">
      <header>
        <CampusArt class="art" id="enrollment" />
        <div class="heading">
          <p>Web 防护实训 · 模拟记录</p>
          <h1 id="campus-heading">校园活动报名复核</h1>
        </div>
        <div class="progress" role="status">
          已核对 {{ checked.size }} / {{ campusChecks.length }}
          <div aria-hidden="true">
            <span v-for="n in campusChecks.length" :key="n" :class="{ filled: checked.size >= n }" />
          </div>
        </div>
      </header>

      <p class="brief">小安报了一场科创讲座。报名系统修复后，他还能查到自己的报名单吗？会不会看到别人的信息？</p>
      <table aria-label="报名查询修复前后对照">
        <thead>
          <tr>
            <th scope="col">核对样例</th>
            <th scope="col">修复前</th>
            <th scope="col">修复后</th>
            <th scope="col">核对状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in campusChecks" :key="item.id">
            <th scope="row">
              <span><component :is="icons[item.id]" aria-hidden="true" />{{ item.sample }}</span>
            </th>
            <td><small>修复前</small>{{ item.before }}</td>
            <td aria-live="polite">
              <small>修复后</small>
              <strong v-if="checked.has(item.id)">{{ item.after }}</strong>
              <span v-else class="pending">待核对</span>
            </td>
            <td>
              <button type="button" class="verify" :disabled="checked.has(item.id)" @click="check(item.id)">
                <template v-if="checked.has(item.id)"><Check aria-hidden="true" />已核对</template>
                <template v-else><ClipboardCheck aria-hidden="true" />核对{{ item.name }}</template>
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <fieldset :disabled="!ready">
        <legend>哪项结论符合修复后的三组记录？</legend>
        <label v-for="option in campusConclusions" :key="option.id"
          :class="{ chosen: selected?.id === option.id, correct: canReturn }">
          <input type="radio" name="campus-conclusion" :value="option.id" :checked="selected?.id === option.id"
            @change="choose(option.id)" />
          {{ option.label }}
        </label>
      </fieldset>

      <footer>
        <p role="status" :class="{ passed: canReturn, retry: selected && !canReturn }">
          <template v-if="selected">
            <component :is="canReturn ? CircleCheck : CircleAlert" aria-hidden="true" />
            {{ selected.feedback }}
          </template>
          <template v-else-if="!ready"><LockKeyhole aria-hidden="true" />还差 {{ campusChecks.length - checked.size }} 项核对</template>
        </p>
        <button type="button" class="finish" :disabled="!canReturn" @click="canReturn && emit('complete')">
          <ArrowLeft aria-hidden="true" />返回技术验收室
        </button>
      </footer>
    </div>
  </section>
</template>

<style scoped>
.campus-review {
  --ink: #192137;
  --muted: #586579;
  --line: #dfe3ec;
  --action: #6735bc;
  --soft: #f5f0ff;
  --pass: #07684f;
  --pass-bg: #eaf9f3;
  --issue: #9c4418;
  --radius: 7px;
  --space: 16px;
  min-height: 100dvh;
  background: #fff;
  color: var(--ink);
  color-scheme: light;
  font: 15px/1.5 Inter, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  letter-spacing: 0;
}
.review-sheet { max-width: 1120px; margin: 0 auto; padding: var(--space) 24px }
header, footer, footer p, th span, button, label { display: flex; align-items: center; gap: 10px }
header { gap: var(--space) }
.art { width: 114px; height: 65px }
.heading p { color: var(--action); font-size: 13px; font-weight: 650 }
h1 { font-size: 24px; font-weight: 720 }
.progress { margin-left: auto; font-size: 14px; color: var(--muted); font-variant-numeric: tabular-nums }
.progress div { display: flex; gap: 4px; margin-top: 6px }
.progress span { width: 32px; height: 5px; background: var(--line); border-radius: 2px }
.progress .filled { background: var(--pass) }
.brief { margin: 12px 0 var(--space) }
table { width: 100%; text-align: left; border-collapse: collapse; table-layout: fixed }
th, td { padding: 10px 12px; border-bottom: 1px solid var(--line) }
th { text-align: left; font-weight: 600 }
thead th { padding-block: 8px; color: var(--muted); background: #f6f7fa; font-size: 13px }
thead th:last-child, td:last-child { width: 164px; text-align: center }
th svg { color: var(--action) }
td small { display: none }
.pending, footer p { color: var(--muted) }
strong, .passed { color: var(--pass) }
.retry { color: var(--issue) }
svg { width: 18px; height: 18px; flex: none }
button, label { border-radius: var(--radius); transition: background-color .16s, color .16s }
button { justify-content: center; gap: 7px; font-size: 14px; font-weight: 650 }
button:enabled, fieldset:enabled label, input:enabled { cursor: pointer }
button:focus-visible, label:has(input:focus-visible) { outline: 2px solid var(--action); outline-offset: 2px }
.verify { width: 100%; min-height: 38px; background: var(--soft); color: var(--action) }
.verify:enabled:hover { background: #e9ddff }
.verify:disabled { background: var(--pass-bg); color: var(--pass) }
fieldset { margin-top: var(--space); min-width: 0 }
legend { margin-bottom: 6px; font-size: 17px; font-weight: 680 }
label { min-height: 36px; padding: 5px 10px }
input { appearance: auto; width: 16px; height: 16px; flex: none; accent-color: var(--action) }
input:focus { box-shadow: none }
fieldset:disabled label { color: var(--muted) }
fieldset:enabled label:hover, label.chosen { color: var(--action); background: var(--soft) }
fieldset:enabled label.chosen.correct { color: var(--pass); background: var(--pass-bg) }
.chosen.correct input { accent-color: var(--pass) }
footer { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); justify-content: space-between }
footer p { font-size: 14px; gap: 7px }
.finish { color: white; background: var(--action); width: 178px; min-height: 42px; flex: none }
.finish:hover:enabled { background: #52289b }
.finish:disabled { background: #e9ecf2; color: #606a7c }
@media (max-width: 880px) {
  .campus-review { --space: 12px; font-size: 14px }
  .review-sheet { padding-inline: 16px }
  th, td { padding-inline: 7px }
  thead th:last-child, td:last-child { width: 142px }
}
@media (max-width: 710px) {
  .art { display: none }
  h1 { font-size: 19px }
  .progress { font-size: 13px }
  .progress span { width: 22px }
  table, tbody { display: block }
  table { border-top: 1px solid var(--line) }
  thead { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden }
  tbody tr {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: center;
    gap: 6px 12px; padding: 10px 0; border-bottom: 1px solid var(--line);
  }
  th, td { padding: 0; border: 0 }
  th span { gap: 5px }
  td { align-self: start }
  td small { display: block; color: var(--muted); font-size: 12px; margin-bottom: 2px }
  td:last-child { grid-area: 1 / 2; width: 100%; max-width: 146px; justify-self: end }
  legend { font-size: 16px }
  label { padding: 8px 4px; min-height: 44px }
  footer { align-items: stretch; flex-direction: column }
  footer p { text-wrap: balance }
  footer p:empty { display: none }
  .finish { width: 100%; min-height: 44px }
}
@media (max-width: 350px) {
  .review-sheet { padding-inline: 10px }
  .verify, th { font-size: 13px }
  th svg { display: none }
}
</style>
