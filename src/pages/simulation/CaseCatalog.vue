<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight } from 'lucide-vue-next'
import CategoryFoundation from '@/components/simulation/CategoryFoundation.vue'
import CaseCard from '@/components/simulation/CaseCard.vue'
import { categories, categoryTitle } from '@/simulation/module/catalog'
import { allCategoriesGuide, categoryFoundations } from '@/simulation/module/categoryFoundations'
import { lessons } from '@/simulation/module/registry'
import { restoreLessonProgress, storageKey } from '@/simulation/module/progress'
import type { CategoryId } from '@/simulation/module/types'
import type { LessonProgress } from '@/simulation/module/progress'
import './simulation.css'
import './module.css'
const route = useRoute(),
  router = useRouter(),
  progress = ref<Record<string, LessonProgress>>({}),
  storageError = ref(false)
const selected = computed(() =>
  categories.some((c) => c.id === route.query.category) ? String(route.query.category) : 'all',
)
const foundation = computed(() =>
  selected.value === 'all' ? null : categoryFoundations[selected.value as CategoryId],
)
const expanded = computed(() => route.query.basics !== 'closed')
const filtered = computed(() =>
  lessons.filter((l) => selected.value === 'all' || l.category === selected.value),
)
const continuing = computed(
  () =>
    lessons
      .filter((l) => progress.value[l.id]?.startedAt && !progress.value[l.id]?.completedAt)
      .sort(
        (a, b) => (progress.value[b.id]?.updatedAt || 0) - (progress.value[a.id]?.updatedAt || 0),
      )[0],
)
function refresh() {
  for (const l of lessons) {
    try {
      progress.value[l.id] = restoreLessonProgress(l, localStorage.getItem(storageKey(l.id)))
    } catch {
      progress.value[l.id] = restoreLessonProgress(l, null)
      storageError.value = true
    }
  }
}
function remember() {
  try {
    sessionStorage.setItem(`llmsafety:catalog-scroll:${selected.value}`, String(window.scrollY))
  } catch {
    /* Reading remains available. */
  }
}
async function filter(id: string) {
  remember()
  await router.replace({ path: '/simulation', query: id === 'all' ? {} : { category: id } })
  window.scrollTo({ top: 0, behavior: 'instant' })
}
function link(id: string) {
  return {
    path: `/simulation/${id}`,
    query:
      selected.value === 'all'
        ? {}
        : { category: selected.value, ...(!expanded.value ? { basics: 'closed' } : {}) },
  }
}
function toggleFoundation() {
  return router.replace({
    path: '/simulation',
    query: { ...route.query, basics: expanded.value ? 'closed' : undefined },
    hash: route.hash,
  })
}
onMounted(async () => {
  refresh()
  window.addEventListener('storage', refresh)
  await nextTick()
  if (route.hash === '#category-foundation') {
    document
      .getElementById('category-foundation')
      ?.scrollIntoView({ block: 'start', behavior: 'instant' })
    return
  }
  try {
    window.scrollTo({
      top: Number(sessionStorage.getItem(`llmsafety:catalog-scroll:${selected.value}`)) || 0,
      behavior: 'instant',
    })
  } catch {
    /* Keep default scroll. */
  }
})
onUnmounted(() => window.removeEventListener('storage', refresh))
</script>
<template>
  <main class="simulation-page sim-catalog">
    <div class="sim-shell">
      <header class="sim-page-header">
        <div>
          <h1>仿真实验</h1>
          <p class="sim-catalog-intro">选择一个案例，练习核对事实、辨别指令与安全使用工具。</p>
        </div>
      </header>
      <p v-if="storageError" class="sim-notice" role="status">
        当前浏览器无法保存进度，仍可完成案例学习。
      </p>
      <section v-if="continuing" class="sim-continue" aria-labelledby="continue-heading">
        <div>
          <h2 id="continue-heading">继续学习</h2>
          <p>{{ continuing.title }}</p>
          <span>{{ categoryTitle(continuing.category) }}</span>
        </div>
        <RouterLink :to="link(continuing.id)" class="sim-primary" @click="remember">
          继续学习
          <ArrowRight :size="16" />
        </RouterLink>
      </section>
      <nav class="sim-category-tabs" aria-label="案例类别">
        <button
          type="button"
          :aria-pressed="selected === 'all'"
          :class="{ active: selected === 'all' }"
          @click="filter('all')"
        >
          全部
        </button>
        <button
          v-for="category in categories"
          :key="category.id"
          type="button"
          :data-category="category.id"
          :aria-pressed="selected === category.id"
          :class="{ active: selected === category.id }"
          @click="filter(category.id)"
        >
          {{ category.title }}
        </button>
      </nav>
      <div class="sim-category-select">
        <label for="case-category">案例类别</label>
        <select
          id="case-category"
          :value="selected"
          @change="filter(($event.target as HTMLSelectElement).value)"
        >
          <option value="all">全部</option>
          <option v-for="category in categories" :key="category.id" :value="category.id">
            {{ category.title }}
          </option>
        </select>
      </div>
      <CategoryFoundation
        v-if="foundation"
        :foundation="foundation"
        :expanded="expanded"
        @toggle="toggleFoundation"
      />
      <p v-else id="category-foundation" class="sim-category-guide">{{ allCategoriesGuide }}</p>
      <p class="sim-catalog-status" role="status">
        {{ selected === 'all' ? '全部案例' : categoryTitle(selected as CategoryId) }}，共{{
          filtered.length
        }}个案例
      </p>
      <div id="simulation-cases" class="sim-case-grid">
        <CaseCard
          v-for="lesson in filtered"
          :key="lesson.id"
          :lesson="lesson"
          :progress="progress[lesson.id]"
          :to="link(lesson.id)"
          :show-category="selected === 'all'"
          @open="remember"
        />
      </div>
      <p v-if="!filtered.length" class="sim-notice">当前类别暂无案例，请选择其他类别。</p>
    </div>
  </main>
</template>
