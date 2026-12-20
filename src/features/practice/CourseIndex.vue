<script setup lang="ts">
import { ArrowRight, Map, MapPin } from 'lucide-vue-next'
import { cases, chapters } from './catalog'
import { caseNumber, chapterLabel, type Notebook } from './records'
import { sceneLink } from './scene'

defineProps<{ book: Notebook }>()
const stages = ['先守规矩、护住一线', '守住系统、守住良心', '服务民生、护住自主']
</script>

<template>
  <main class="wa-width wa-page">
    <div class="wa-row wa-page-head">
      <div><h1>课程目录</h1><p>网络攻击与防护 · 12 章 / 18 周 / 72 学时（理论 35，实践 37）</p></div>
      <a class="wa-outline" :href="sceneLink()" target="_blank" rel="noopener"><Map />皖安城</a>
    </div>
    <section v-for="(stage, i) in stages" :key="stage">
      <h2>第{{ '一二三'[i] }}阶 <span>{{ stage }}</span></h2>
      <article v-for="item in cases.slice(i * 3, i * 3 + 3)" :key="item.id">
        <div><b>{{ chapterLabel(item) }}</b><p>{{ item.weeks }}</p></div>
        <div>
          <h3>{{ item.chapters.map(n => chapters[n - 1]).join('、') }}</h3>
          <p>案 {{ caseNumber(item.id) }} · {{ item.story }}</p>
        </div>
        <a :href="sceneLink(item.id)" class="wa-text" target="_blank" rel="noopener"><MapPin />{{ item.site }}</a>
        <RouterLink class="wa-text" :to="`/practice/${item.id}`">{{ book.forCase(item.id).length ? '继续实战' : '进入实战' }}<ArrowRight /></RouterLink>
      </article>
    </section>
  </main>
</template>

<style scoped>
section { margin-top: 25px }
h2 { font-size: 18px; color: var(--deep); background: var(--tint); padding: 10px 15px }
h2 span { font-size: 15px; font-weight: 500; margin-left: 12px }
article { padding: 17px 15px; display: grid; grid-template-columns: 130px 1fr 210px 98px; gap: 12px; align-items: center; border-bottom: 1px solid var(--line) }
article p { color: var(--muted); font-size: 14px; margin-top: 4px }
article a { justify-self: start }
@media (max-width: 900px) {
  article { grid-template-columns: 1fr auto; padding: 16px 2px; gap: 8px }
  article div { grid-column: 1/-1 }
  article div:first-child { display: flex; align-items: center; gap: 14px }
  article div:first-child p { margin: 0 }
  article a { font-size: 13px }
}
</style>
