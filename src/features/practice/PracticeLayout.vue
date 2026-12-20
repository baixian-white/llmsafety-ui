<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { BookOpen, ChartNoAxesCombined, ChevronDown, FileText, LayoutGrid, LibraryBig, UserRound } from 'lucide-vue-next'
import { setLauncherTarget } from '../assistant/launcher'
import { activeNotebook, createNotebook } from './records'
import { readHandoff, studentOrigin, validPerson } from './scene'
import './practice.css'

const nav = [
  { title: '实战中心', path: '/practice', icon: LayoutGrid, name: 'Home' },
  { title: '课程目录', path: '/practice/course', icon: BookOpen, name: 'Course' },
  { title: '实验报告', path: '/practice/reports', icon: FileText, name: 'Reports' },
  { title: '成长档案', path: '/practice/profile', icon: ChartNoAxesCombined, name: 'Profile' },
  { title: '资源库', path: '/practice/library', icon: LibraryBig, name: 'Library' },
]
const route = useRoute()
const embedded = window.parent !== window
const fromClassroom = embedded && !!document.referrer && new URL(document.referrer).origin === studentOrigin()
const handoff = computed(() => route.name === 'PracticeCase'
  ? readHandoff(Number(route.params.id), route.query, fromClassroom) : null)
const aliasKey = 'wanan:practice:alias'
function loadAlias() {
  try {
    const saved = sessionStorage.getItem(aliasKey)
    if (validPerson(saved)) return saved
  } catch { /* Private mode can deny storage. */ }
  return 'WA-01'
}
const alias = ref(loadAlias())
const person = computed(() => handoff.value?.person ?? alias.value)
const book = shallowRef(createNotebook(person.value))
activeNotebook.value = book.value
watch(person, value => {
  activeNotebook.value = book.value = createNotebook(value)
  if (!handoff.value) {
    try { sessionStorage.setItem(aliasKey, value) } catch { /* In-memory alias */ }
  }
})
function onStorage(e: StorageEvent) {
  if (e.key === book.value.key && !book.value.warning.value) book.value.restore()
}
window.addEventListener('storage', onStorage)
onBeforeUnmount(() => {
  window.removeEventListener('storage', onStorage)
  activeNotebook.value = undefined
})
</script>

<template>
  <div class="wa-practice" :class="{ 'is-embedded': embedded }">
    <header class="wa-header">
      <div class="wa-width">
        <component :is="embedded ? 'div' : 'RouterLink'" class="wa-brand" to="/" :title="!embedded ? '返回双平台首页' : undefined">
          <img src="/wanan.svg" width="42" height="46" alt="">
          <span><b>守护皖安<span> · 实战</span></b><small>网络空间安全交互式攻防实战平台</small></span>
        </component>
        <nav v-if="!embedded" aria-label="实战平台主导航">
          <RouterLink v-for="item in nav" :key="item.name" :to="item.path"
            :class="{ current: route.name === item.name || (route.name === 'PracticeCase' && item.name === 'Home') }">
            <component :is="item.icon" />{{ item.title }}
          </RouterLink>
        </nav>
        <div class="wa-tools">
          <span :ref="setLauncherTarget" class="wa-helper"></span>
          <label class="wa-identity" :title="embedded ? '课堂代号' : '切换本机守护者代号'">
            <i><UserRound /></i>{{ person }}<ChevronDown v-if="!embedded" />
            <select v-if="!embedded" v-model="alias" aria-label="切换本机守护者代号">
              <option v-for="i in 30" :key="i">{{ `WA-${String(i).padStart(2, '0')}` }}</option>
            </select>
          </label>
        </div>
      </div>
    </header>
    <p v-if="book.warning.value" class="wa-warning" role="alert">{{ book.warning.value }}</p>
    <p v-if="embedded && !handoff" class="wa-warning" role="alert">课堂信息不完整，请从原情景重新打开实战平台。</p>
    <RouterView v-else v-slot="{ Component }">
      <component :is="Component" :key="`${person}:${route.name?.toString()}:${route.params.id}:${handoff?.run ?? ''}`"
        :book="book" :handoff="handoff" />
    </RouterView>
    <footer v-if="!embedded" class="wa-width wa-foot">
      <span>《网络攻击与防护》 · ZH39908</span>
      <span>教学模拟数据 · 记录保存在本机 · 不计入正式成绩</span>
    </footer>
  </div>
</template>
