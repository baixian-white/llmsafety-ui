<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowRight, BookOpen, Braces, LayoutGrid, LockKeyhole,
  Scale, Search, Settings2, ShieldCheck, X,
} from 'lucide-vue-next'
import CategoryFoundation from '@/components/simulation/CategoryFoundation.vue'
import CaseCard from '@/components/simulation/CaseCard.vue'
import CatalogHero from '@/components/simulation/CatalogHero.vue'
import { categories, categoryTitle } from '@/simulation/module/catalog'
import { categoryFoundations } from '@/simulation/module/categoryFoundations'
import { casePresentations } from '@/simulation/module/presentation'
import { lessons } from '@/simulation/module/registry'
import { restoreLessonProgress, storageKey } from '@/simulation/module/progress'
import type { CategoryId } from '@/simulation/module/types'
import type { LessonProgress } from '@/simulation/module/progress'
import './simulation.css'
import './module.css'
import './catalog.css'

const route = useRoute()
const router = useRouter()
const progress = ref<Record<string, LessonProgress>>({})
const storageError = ref(false)
const searchInput = ref<HTMLInputElement>()
const categoryTabs = ref<HTMLElement>()
const categoryControls = {
  hallucination: { label: '事实核查', icon: Search },
  jailbreak: { label: '越狱', icon: ShieldCheck },
  injection: { label: '提示词注入', icon: Braces },
  privacy: { label: '隐私', icon: LockKeyhole },
  fairness: { label: '公平性', icon: Scale },
  tools: { label: '工具安全', icon: Settings2 },
}
const featuredIds = ['quote-source-001', 'webpage-instruction-001', 'chat-redaction-001']
const featured = featuredIds.flatMap((id) => lessons.filter((lesson) => lesson.id === id))
const catalog = [...featured, ...lessons.filter((lesson) => !featuredIds.includes(lesson.id))]
const selected = computed(
  () => categories.find((category) => category.id === route.query.category)?.id ?? 'all',
)
const foundation = computed(() =>
  selected.value === 'all' ? null : categoryFoundations[selected.value],
)
const expanded = computed(
  () => route.query.basics === 'open' ||
    (route.query.basics !== 'closed' && route.hash === '#category-foundation'),
)
const searchQuery = computed(() => (typeof route.query.q === 'string' ? route.query.q.trim() : ''))
const searchDraft = ref(searchQuery.value)
watch(searchQuery, (value) => { searchDraft.value = value })

const filtered = computed(() => {
  const terms = searchQuery.value.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean)
  const source = selected.value === 'all' && !terms.length ? catalog : lessons
  return source.filter((lesson) => {
    if (selected.value !== 'all' && lesson.category !== selected.value) return false
    if (!terms.length) return true
    const copy = casePresentations[lesson.id]
    const searchable = [
      lesson.title, lesson.goal, ...lesson.tags, categoryTitle(lesson.category),
      copy?.title, copy?.summary, ...(copy?.cues ?? []),
    ].join(' ').normalize('NFKC').toLowerCase()
    return terms.every((term) => searchable.includes(term))
  })
})
const continuing = computed(
  () =>
    lessons
      .filter((l) => progress.value[l.id]?.startedAt && !progress.value[l.id]?.completedAt)
      .sort(
        (a, b) => (progress.value[b.id]?.updatedAt || 0) - (progress.value[a.id]?.updatedAt || 0),
      )[0],
)
const scrollKey = computed(
  () => `llmsafety:catalog-scroll:${selected.value}${searchQuery.value ? `:${searchQuery.value}` : ''}`,
)

function revealCategory() {
  const tabs = categoryTabs.value
  const active = tabs?.querySelector('button.active')
  if (!tabs || !active || tabs.scrollWidth <= tabs.clientWidth) return
  const selectedBounds = active.getBoundingClientRect()
  const bounds = tabs.getBoundingClientRect()
  tabs.scrollLeft += selectedBounds.left + selectedBounds.width / 2 - bounds.left - bounds.width / 2
}
watch(selected, revealCategory, { flush: 'post' })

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
    sessionStorage.setItem(scrollKey.value, String(window.scrollY))
  } catch {
    /* Reading remains available. */
  }
}
async function filter(id: CategoryId | 'all') {
  if (id === selected.value) return
  remember()
  await router.replace({
    path: '/simulation',
    query: { category: id === 'all' ? undefined : id, q: searchQuery.value || undefined },
  })
}

function submitSearch() {
  searchDraft.value = searchDraft.value.trim()
  return router.replace({
    path: '/simulation',
    query: {
      category: selected.value === 'all' ? undefined : selected.value,
      q: searchDraft.value || undefined,
    },
  })
}

async function clearSearch() {
  searchDraft.value = ''
  await submitSearch()
  searchInput.value?.focus()
}
function link(id: string) {
  return {
    path: `/simulation/${id}`,
    query: {
      category: selected.value === 'all' ? undefined : selected.value,
      basics: selected.value === 'all' ? undefined : expanded.value ? 'open' : 'closed',
      q: searchQuery.value || undefined,
    },
  }
}
async function toggleFoundation() {
  const opening = !expanded.value
  await router.replace({
    path: '/simulation',
    query: { ...route.query, basics: opening ? 'open' : 'closed' },
    hash: opening ? '#category-foundation' : '',
  })
  await nextTick()
  const target = document.getElementById(opening ? 'category-foundation' : 'sim-foundation-toggle')
  target?.scrollIntoView({ block: 'start' })
  target?.focus({ preventScroll: true })
}
onMounted(async () => {
  document.title = '案例实验｜大模型安全交互式教学平台'
  refresh()
  window.addEventListener('storage', refresh)
  await nextTick()
  revealCategory()
  if (route.hash === '#category-foundation' || route.hash === '#simulation-cases') {
    document
      .getElementById(route.hash.slice(1))
      ?.scrollIntoView({ block: 'start', behavior: 'instant' })
    return
  }
  try {
    window.scrollTo({
      top: Number(sessionStorage.getItem(scrollKey.value)) || 0,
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
      <CatalogHero />
      <p v-if="storageError" class="sim-notice" role="status">
        当前浏览器无法保存进度，仍可完成案例学习。
      </p>
      <form class="sim-catalog-search" role="search" @submit.prevent="submitSearch">
        <label class="sr-only" for="sim-case-search">搜索案例名称或关键词</label>
        <Search aria-hidden="true" :size="21" />
        <input
          id="sim-case-search"
          ref="searchInput"
          v-model="searchDraft"
          type="search"
          placeholder="搜索案例名称或关键词"
        />
        <button v-if="searchDraft || searchQuery" type="button" class="sim-search-clear" aria-label="清除搜索" @click="clearSearch">
          <X aria-hidden="true" :size="17" />
        </button>
        <button type="submit" class="sim-primary">搜索</button>
      </form>
      <nav ref="categoryTabs" class="sim-category-tabs" aria-label="案例类别">
        <button
          type="button"
          :aria-pressed="selected === 'all'"
          :class="{ active: selected === 'all' }"
          @click="filter('all')"
        >
          <LayoutGrid aria-hidden="true" :size="18" />
          全部
        </button>
        <button
          v-for="category in categories"
          :key="category.id"
          type="button"
          :data-category="category.id"
          :aria-label="category.title"
          :aria-pressed="selected === category.id"
          :class="{ active: selected === category.id }"
          @click="filter(category.id)"
        >
          <component :is="categoryControls[category.id].icon" aria-hidden="true" :size="18" />
          {{ categoryControls[category.id].label }}
        </button>
      </nav>
      <section id="simulation-cases" aria-labelledby="sim-catalog-title">
        <div class="sim-catalog-heading">
          <div class="sim-catalog-heading-text">
            <h2 id="sim-catalog-title">{{ selected === 'all' ? '案例库' : categoryTitle(selected) }}</h2>
            <p class="sim-catalog-status" role="status">{{ filtered.length }} 个案例</p>
          </div>
          <div class="sim-catalog-actions">
            <RouterLink v-if="continuing" :to="link(continuing.id)" class="sim-catalog-action" @click="remember">
              <span class="sim-resume-title">{{ casePresentations[continuing.id]?.title ?? continuing.title }}</span>
              继续学习 <ArrowRight aria-hidden="true" :size="16" />
            </RouterLink>
            <button
              v-if="foundation"
              id="sim-foundation-toggle"
              class="sim-catalog-action"
              type="button"
              :aria-expanded="expanded"
              aria-controls="category-foundation"
              @click="toggleFoundation"
            >
              <BookOpen aria-hidden="true" :size="17" />
              {{ expanded ? '收起概念' : '看概念' }}
            </button>
          </div>
        </div>
        <div class="sim-case-grid">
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
        <div v-if="!filtered.length" class="sim-catalog-empty">
          <p>{{ searchQuery ? '未找到匹配的案例' : '当前类别暂无案例' }}</p>
          <button v-if="searchQuery" type="button" class="sim-secondary" @click="clearSearch">清除搜索</button>
        </div>
      </section>
      <CategoryFoundation
        v-if="foundation"
        :foundation="foundation"
        :expanded="expanded"
        @toggle="toggleFoundation"
      />
    </div>
  </main>
</template>
