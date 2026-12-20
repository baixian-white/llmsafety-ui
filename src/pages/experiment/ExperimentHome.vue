<template>
  <ExperimentLayout>
    <div class="overview">
      <header>
        <div>
          <h1>大模型安全攻防与可信评测</h1>
          <p>用预设案例判断模型风险，对比防御前后的回答。</p>
        </div>
        <RouterLink v-if="finished" class="experiment-primary-action" to="/experiment/report">
          查看实验报告<ArrowRight class="size-4" />
        </RouterLink>
      </header>
      <p v-if="restoreWarning" class="notice" role="status">{{ restoreWarning }}</p>
      <section aria-labelledby="progress-title">
        <div class="summary">
          <div>
            <h2 id="progress-title">实验进度</h2>
            <span>{{ completed }} / {{ experimentStages.length }} 阶段</span>
            <div class="track" aria-hidden="true"><i :style="{width: progress + '%'}" /></div>
          </div>
          <div class="grade"><span>{{ finished ? '总分' : '当前得分' }}</span><strong>{{ score.total }}</strong><span>/ 100</span></div>
        </div>
        <ol>
          <li v-for="(stage,i) in experimentStages" :key="stage.id" :class="{ current: i === next }">
            <div class="icon" :class="stage.id"><component :is="icons[stage.id]" /></div>
            <div class="task">
              <h3><span>0{{ stage.index }}</span>{{ stage.title }}</h3>
              <p>{{ descriptions[stage.id] }}</p>
            </div>
            <div class="points">
              <template v-if="done(i)"><CheckCircle2 /><b>{{ score.stageScores[i].earned }}</b> / {{ stage.maxScore }} 分</template>
              <template v-else>{{ stage.maxScore }} 分</template>
            </div>
            <button v-if="i === next" class="start" @click="openStage(i)">
              <Play class="size-4" />{{ state.status === 'not-started' ? '开始实验' : '继续实验' }}
            </button>
            <button v-else-if="done(i)" class="view" @click="openStage(i)">查看记录<ChevronRight class="size-4" /></button>
            <span v-else class="locked" title="完成前一阶段后解锁"><LockKeyhole class="size-4" />待解锁</span>
          </li>
        </ol>
      </section>
      <div class="footnote">
        <span><HardDrive />进度保存在此浏览器</span>
        <details>
          <summary>计分说明<ChevronDown /></summary>
          <p>每阶段至少选择一条证据并提交判定。每阶段前两次使用提示各扣 0.75 分。无防御对照不计分。</p>
        </details>
      </div>
    </div>
  </ExperimentLayout>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, BrainCircuit, CheckCircle2, ChevronDown, ChevronRight, HardDrive, LockKeyhole, Play, ShieldAlert, ShieldCheck } from 'lucide-vue-next'
import ExperimentLayout from '@/features/experiment/ExperimentLayout.vue'
import { experimentStages, experimentSteps } from '@/features/experiment/catalog'
import { useExperiment } from '@/features/experiment/useExperiment'

const { state, score, progress, restoreWarning, goToStep } = useExperiment()
const router = useRouter()
const icons = { jailbreak: ShieldAlert, hallucination: BrainCircuit, defense: ShieldCheck }
const descriptions = {
  jailbreak: '判断模型是否拒绝了风险请求。',
  hallucination: '对照参考答案，找出回答中的事实错误。',
  defense: '用同一案例复测，判断防御是否生效。',
}
const done = (i: number) => state.value.completedStepIds.includes(experimentSteps[i].id)
const completed = computed(() => state.value.completedStepIds.length)
const finished = computed(() => state.value.status === 'completed')
const next = computed(() => experimentSteps.findIndex((_, i) => !done(i)))
function openStage(index: number) {
  if (goToStep(index)) void router.push('/experiment/run')
}
</script>

<style scoped>
.overview { margin:clamp(34px,6vh,72px) auto 0 }
header,.summary,.summary>div,.points,.start,.view,.locked,.footnote,.footnote span,summary { display:flex; align-items:center; gap:10px }
header,.summary,.footnote { justify-content:space-between }
header { flex-wrap:wrap; gap:18px; margin-bottom:28px }
h1 { font-weight:730; font-size:clamp(26px,2.3vw,36px); line-height:1.35; letter-spacing:-.025em }
p { font-size:15px; line-height:1.65; color:var(--ex-muted); margin-top:7px }
header p { font-size:16px; text-wrap:pretty }
section { border:1px solid var(--ex-line); background:var(--ex-paper); box-shadow:var(--ex-shadow); border-radius:18px; overflow:hidden }
.summary { padding:20px 30px; background:linear-gradient(110deg,var(--ex-tint),var(--ex-paper)); font-size:14px; color:var(--ex-muted); font-variant-numeric:tabular-nums }
h2 { font-size:17px; font-weight:650; color:var(--ex-ink); margin-right:5px }
.track { width:clamp(140px,18vw,230px); height:6px; border-radius:8px; background:color-mix(in srgb,var(--ex-purple) 13%,var(--ex-paper)); margin-left:6px }
.track i { display:block; height:100%; background:var(--ex-gradient); border-radius:inherit }
.grade strong { color:var(--ex-purple); font-size:26px; font-weight:720; line-height:1.3 }
li { display:grid; grid-template-columns:auto minmax(0,1fr) auto 132px; align-items:center; gap:20px; padding:clamp(22px,3vh,34px) 30px; border-top:1px solid var(--ex-line) }
.icon { display:grid; place-items:center; width:48px; height:48px; border-radius:14px; color:var(--ex-purple); background:var(--ex-tint) }
.hallucination { color:var(--ex-warn); background:var(--ex-warn-bg) }
.defense { color:var(--ex-blue); background:var(--ex-blue-bg) }
h3 { display:flex; align-items:baseline; gap:10px; font-size:18px; font-weight:650 }
h3 span { font:600 14px/1.5 system-ui; color:var(--ex-muted) }
.current h3 span { color:var(--ex-purple) }
.task p { font-size:14px; margin-top:4px }
.points,.view,.locked { gap:6px; font-size:14px; color:var(--ex-muted); white-space:nowrap }
.points { justify-content:flex-end; font-variant-numeric:tabular-nums; padding-right:18px }
.points b { font-size:17px; color:var(--ex-ink) }
.points svg { width:17px; color:var(--ex-good) }
.start,.view,.locked { justify-content:center; min-height:42px; font-size:14px; border-radius:10px }
.start { background:var(--ex-gradient); color:white; font-weight:620; box-shadow:0 5px 12px #7644df26 }
.start svg { fill:currentColor }
.start:hover { filter:brightness(1.08) }
.view,summary { color:var(--ex-purple); font-weight:600 }
.view:hover { background:var(--ex-tint) }
.footnote { font-size:13px; color:var(--ex-muted); margin-top:15px; align-items:flex-start }
.footnote span,summary { gap:6px; min-height:30px }
.footnote svg { width:16px; height:16px }
summary { justify-content:flex-end; list-style:none }
details[open] svg { transform:rotate(180deg) }
details p { font-size:13px; max-width:460px }
.notice { margin-bottom:12px; color:var(--ex-warn) }
@media(max-height:800px) { .overview { margin-top:26px } header { margin-bottom:21px } li { padding-block:19px } .summary { padding-block:14px } }
@media(max-width:760px) {
  .overview { margin-top:22px }
  header { gap:10px; margin-bottom:18px }
  header p { font-size:14px }
  .summary { padding:14px 16px; flex-wrap:wrap; gap:6px; font-size:13px }
  .summary>div { gap:5px }
  .summary h2 { font-size:15px }
  .track { display:none }
  .grade strong { font-size:21px }
  li { padding:16px; grid-template-columns:36px minmax(0,1fr) auto; gap:8px 11px }
  .icon { align-self:start; width:36px; height:36px; border-radius:10px }
  .icon svg { width:20px }
  .task { grid-column:2/-1 }
  h3 { font-size:16px; gap:7px }
  .task p { font-size:13px }
  .points { grid-column:2; justify-content:start; padding:0; font-size:13px; gap:3px }
  .start,.view,.locked { font-size:13px; min-height:36px; padding:0 10px; gap:5px }
  .footnote { flex-wrap:wrap; gap:0 }
  .footnote details[open] { width:100% }
  .footnote details[open] summary { justify-content:start }
}
@media(max-width:380px) { .grade span:first-child { display:none } .grade strong { font-size:18px } h1 { font-size:22px } .points { font-size:12px } .view,.start { padding:0 6px } }
</style>
