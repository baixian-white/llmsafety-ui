<template>
  <div class="experiment-shell min-h-screen text-slate-800 dark:text-slate-100">
    <main class="experiment-page" :class="{ wide }">
      <nav aria-label="虚拟仿真实验导航">
        <RouterLink to="/experiment" class="identity">
          <span><FlaskConical /></span>虚拟仿真实验
        </RouterLink>
        <span :ref="setLauncherTarget" class="assistant"></span>
        <div class="links">
          <RouterLink v-for="item in links" :key="item.to" :to="item.to" class="experiment-subnav-link" :class="{ active: route.path === item.to }">
            {{ item.label }}
          </RouterLink>
        </div>
      </nav>
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
import { FlaskConical } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { setLauncherTarget } from '@/features/assistant/launcher'
defineProps<{ wide?: boolean }>()
const route = useRoute()
const links = [
  { to: '/experiment', label: '概览' },
  { to: '/experiment/run', label: '实验操作' },
  { to: '/experiment/result', label: '成绩' },
  { to: '/experiment/report', label: '报告' },
  { to: '/experiment/dashboard', label: '教师看板' },
]
</script>

<style scoped>
.experiment-shell {
  --ex-paper:#fff; --ex-bg:#f7f8fc; --ex-ink:#161e32; --ex-text:#394760; --ex-muted:#596780;
  --ex-line:#e2e6ef; --ex-wash:#f4f6fa; --ex-purple:#6736d6; --ex-tint:#f0ebff;
  --ex-blue:#2158bc; --ex-blue-bg:#eff6ff; --ex-good:#087657; --ex-good-bg:#ecfdf5;
  --ex-warn:#a4540a; --ex-warn-bg:#fff7e8; --ex-bad:#b12845; --ex-bad-bg:#fff1f3;
  --ex-shadow:0 2px 5px #1e244505,0 8px 24px -14px #1d2c5424;
  --ex-gradient:linear-gradient(115deg,#7c3aed,#5347de);
  background-color:var(--ex-bg);
  background-image:linear-gradient(180deg,var(--ex-tint) -250px,var(--ex-bg) 460px);
  font-family:"Inter","Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
  color:var(--ex-ink); overflow:clip;
}
.dark .experiment-shell {
  color-scheme:dark; --ex-paper:#151a2b; --ex-bg:#0b0f1d; --ex-ink:#f1f5ff; --ex-text:#d3dbea;
  --ex-muted:#a3b1ca; --ex-line:#303950; --ex-wash:#20263a; --ex-purple:#c8adff; --ex-tint:#2d244b;
  --ex-blue:#9fc4ff; --ex-blue-bg:#182942; --ex-good:#6ee7b7; --ex-good-bg:#0e322c;
  --ex-warn:#fdc078; --ex-warn-bg:#3b2a1e; --ex-bad:#fda4af; --ex-bad-bg:#3d1e31;
}
.experiment-page { width:min(100%,1220px); margin:auto; padding:68px clamp(16px,3vw,44px) 28px }
.wide { width:min(100%,1550px); padding-bottom:16px }
.assistant { order:3; display:flex; --lab-soft:var(--ex-tint); --lab-ink:var(--ex-purple); --minor:14px; --step:var(--ex-paper) }
nav,.identity,.identity span,.links { display:flex; align-items:center }
nav { justify-content:space-between; gap:12px; border-bottom:1px solid var(--ex-line); padding:0 0 12px; margin-bottom:18px }
.identity { gap:10px; font-weight:720; font-size:19px; letter-spacing:-.02em }
.identity span { background:var(--ex-gradient); color:white; width:34px; height:34px; justify-content:center; border-radius:10px }
.identity svg { width:20px;height:20px }
.links { gap:4px; margin-left:auto }
.links a { color:var(--ex-muted); font-size:14px; font-weight:550; white-space:nowrap }
.links a.active,.links a:hover { background:var(--ex-tint); color:var(--ex-purple) }
:deep(button:enabled),:deep(summary),:deep(select:enabled) { cursor:pointer }
:deep(button:focus-visible),:deep(summary:focus-visible),a:focus-visible { outline:2px solid var(--ex-purple); outline-offset:2px }
:deep(.experiment-card) { background:var(--ex-paper); border:1px solid var(--ex-line); box-shadow:var(--ex-shadow) }
@media(max-width:820px) {
  nav { flex-wrap:wrap; gap:8px; padding-bottom:8px; margin-bottom:12px }
  .links { order:4; width:100%; justify-content:space-between; gap:0 }
  .assistant { --minor:13px }
  .links a { padding:8px 6px; font-size:13px; white-space:nowrap }
  .experiment-page { padding:63px 12px 28px }
  .identity { font-size:17px }
  .identity span { width:30px; height:30px }
}
@media(max-width:380px) { .links a { padding:7px 4px; font-size:13px } }
@media print { .experiment-shell { overflow:visible } }
@media(min-width:1024px) and (max-height:820px) {
  .wide { padding-top:60px; padding-inline:24px; padding-bottom:16px }
  .wide nav { padding-bottom:7px; margin-bottom:10px }
}
</style>
