<script setup lang="ts">
import { ArrowUpRight, BookOpen, Bot, Building2, Database, GraduationCap, Landmark, LibraryBig, Scale, ShieldCheck } from 'lucide-vue-next'
import { sceneLink } from './scene'
import { portalUser } from './portalSession'

const groups = [
  { title: '合规与治理', links: [
    { title: '国内政策', icon: Landmark, to: '/law5' },
    { title: '国外政策', icon: Building2, to: '/law4' },
    { title: '政策解读', icon: Scale, to: '/law6' },
  ] },
  { title: '安全知识库', links: [
    { title: 'AI 安全生命周期', icon: ShieldCheck, to: '/aisec/LifecycleIndex' },
    { title: 'AI 风险与防控措施', icon: BookOpen, to: '/zhishiku/md/md3' },
    { title: '大模型安全评测数据集', icon: Database, to: '/aisec/DatasetsIndex' },
  ] },
  { title: '教学与研究', links: [
    { title: 'SafeLLM 原平台', icon: Bot, to: '/safellm' },
    ...(portalUser.value?.role === 'student' ? [] : [
      { title: '大模型专项教师演示看板', icon: GraduationCap, to: '/experiment/dashboard' },
    ]),
    { title: '大模型安全框架解读', icon: LibraryBig, to: '/zhishiku/md/md1' },
  ] },
]
</script>

<template>
  <main class="wa-width wa-page">
    <div class="wa-row wa-page-head">
      <div><h1>资源库</h1><p>《网络攻击与防护》课程资料</p></div>
      <a class="wa-outline" :href="sceneLink()" target="_blank" rel="noopener">守护皖安 · 情景平台<ArrowUpRight /></a>
    </div>
    <section v-for="(group, i) in groups" :key="group.title">
      <h2>{{ group.title }}</h2>
      <div class="resources">
        <RouterLink v-for="link in group.links" :key="link.to" class="wa-shortcut" :to="link.to">
          <i class="wa-icon" :class="['', 'blue', 'violet'][i]"><component :is="link.icon" /></i>
          <div><h3>{{ link.title }}</h3></div><ArrowUpRight />
        </RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
section { margin-block: 34px }
.resources { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0 40px; margin-top: 12px }
@media (max-width: 820px) { .resources { grid-template-columns: 1fr } }
</style>
