<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, ArrowUpRight, BookOpen, Bot, CalendarDays, ChevronLeft, ChevronRight, CodeXml, Database,
  Map, MapPin, Search, SearchX, X } from 'lucide-vue-next'
import { cases, chapters } from './catalog'
import { caseNumber, chapterLabel, type Notebook } from './records'
import { sceneLink } from './scene'
import { platformPath } from '@/pages/web-lab/routes'
import XiaoanStandee from '../assistant/XiaoanStandee.vue'

const { book } = defineProps<{ book: Notebook }>()
const featured = ref((book.lastCase.value ?? 8) - 1)
const current = computed(() => cases[featured.value]!)
const query = ref('')
const level = ref(0)
const levels = ['全部', '第一阶', '第二阶', '第三阶']
const tasks = computed(() => {
  const q = query.value.trim().toLowerCase()
  return cases.filter(c => (!level.value || Math.ceil(c.id / 3) === level.value) &&
    [c.title, c.site, c.story, c.summary, `案 ${caseNumber(c.id)}`, `案${c.id}`, ...c.keywords,
      ...c.chapters.map(n => `第${n}章 ${chapters[n - 1]}`)].join(' ').toLowerCase().includes(q))
})
const specials = [
  { icon: Database, title: 'SQL 查询安全', topic: '参数化与权限隔离', to: platformPath, color: 'blue' },
  { icon: CodeXml, title: 'XSS 防护', topic: '页面渲染与输出安全', to: `${platformPath}?topic=xss`, color: 'amber' },
  { icon: Bot, title: '大模型安全', topic: '可信评测与分层防御', to: '/experiment', color: 'violet' },
]
const complete = computed(() => cases.filter(item => book.chosen(item.id)).length)
function flip(offset: number) {
  featured.value = (featured.value + cases.length + offset) % cases.length
}
</script>

<template>
  <main>
    <section class="wa-feature" :class="{ 'is-civic': current.id === 7 }" aria-label="情景实战选案">
      <div class="wa-width">
        <div class="wa-feature-copy" aria-live="polite">
          <div class="wa-meta">
            <strong>案 {{ caseNumber(current.id) }}</strong>
            <span><MapPin />{{ current.site }}</span>
            <span><BookOpen />{{ chapterLabel(current) }}</span>
            <span><CalendarDays />{{ current.weeks }}</span>
          </div>
          <h1>{{ current.title }}</h1>
          <p>{{ current.summary }}</p>
          <div class="wa-actions">
            <RouterLink :to="`/practice/${current.id}`" class="wa-primary">
              {{ book.forCase(current.id).length ? '继续实战' : '进入实战' }}<ArrowRight />
            </RouterLink>
            <a :href="sceneLink(current.id)" target="_blank" rel="noopener" class="wa-outline"><Map />进入情景平台<ArrowUpRight /></a>
          </div>
        </div>
        <img class="wa-scene" :src="`/practice/${current.id}.jpg`" :alt="`${current.site}：${current.story}`">
        <XiaoanStandee class="wa-guide" />
        <div class="wa-pager">
          <button aria-label="上一案" title="上一案" @click="flip(-1)"><ChevronLeft /></button>
          <span>{{ caseNumber(current.id) }} / 09</span>
          <button aria-label="下一案" title="下一案" @click="flip(1)"><ChevronRight /></button>
        </div>
      </div>
    </section>
    <div class="wa-width wa-home">
      <section>
        <div class="wa-row wa-title">
          <h2>实战任务<span>{{ tasks.length }}</span></h2>
          <div class="wa-search">
            <Search /><input v-model="query" aria-label="搜索任务" placeholder="搜索任务、章节或场景">
            <button v-if="query" aria-label="清空搜索" title="清空搜索" @click="query = ''"><X /></button>
          </div>
        </div>
        <div class="wa-tabs" role="group" aria-label="按阶段筛选">
          <button v-for="(name, i) in levels" :key="name" :aria-pressed="level === i" @click="level = i">{{ name }}</button>
        </div>
        <ul class="wa-list">
          <li v-for="item in tasks" :key="item.id">
            <RouterLink :to="`/practice/${item.id}`" class="wa-task">
              <img :src="`/practice/${item.id}.jpg`" width="118" height="73" loading="lazy" alt="">
              <div class="wa-task-copy">
                <h3><span>案 {{ caseNumber(item.id) }}</span>{{ item.title }}</h3>
                <div class="wa-meta">
                  <span><MapPin />{{ item.site }}</span>
                  <span>{{ chapterLabel(item) }}</span>
                  <span>{{ item.weeks }}</span>
                </div>
              </div>
              <span v-if="book.chosen(item.id)" class="wa-state good">已选定</span>
              <span v-else-if="book.forCase(item.id).length" class="wa-state partial">已复测</span>
              <span v-else class="wa-state">未开始</span>
              <ChevronRight />
            </RouterLink>
          </li>
        </ul>
        <div v-if="!tasks.length" class="wa-empty" role="status">
          <SearchX /><h3>没有匹配的实战任务</h3>
          <button class="wa-text" @click="query = ''; level = 0">清除筛选</button>
        </div>
      </section>
      <aside class="wa-side">
        <h2>专项实验</h2>
        <RouterLink v-for="lab in specials" :key="lab.to" :to="lab.to" class="wa-shortcut">
          <i class="wa-icon" :class="lab.color"><component :is="lab.icon" /></i>
          <div><h3>{{ lab.title }}</h3><p>{{ lab.topic }}</p></div><ArrowUpRight />
        </RouterLink>
        <div class="wa-row wa-progress-title">
          <h2>我的进度</h2>
          <RouterLink to="/practice/profile" class="wa-text">成长档案<ChevronRight /></RouterLink>
        </div>
        <div class="wa-tally">
          <div><strong>{{ complete }}<small> / 9</small></strong>已选定方案</div>
          <div><strong>{{ book.trials.value.length }}</strong>复测次数</div>
        </div>
        <div class="wa-progress" aria-hidden="true">
          <span v-for="c in cases" :key="c.id" :class="{ done: book.chosen(c.id), tested: book.forCase(c.id).length }"></span>
        </div>
        <RouterLink v-if="book.trials.value.length" class="wa-text" to="/practice/reports">查看实验报告 <ArrowRight /></RouterLink>
      </aside>
    </div>
  </main>
</template>
