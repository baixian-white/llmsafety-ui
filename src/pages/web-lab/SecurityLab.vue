<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Check, Database, Layers, Monitor, Swords } from 'lucide-vue-next'
import { setLauncherTarget } from '@/features/assistant/launcher'
import { useLabStage } from './useLabStage'
import { platformName, platformPath, topicFromQuery } from './routes'
import Lesson from './unified/Lesson.vue'
import { lessons, resolveLesson, type Lesson as Case, type Topic } from './unified/catalog'
import { createWorkspace } from './unified/useLab'

const route = useRoute()
const router = useRouter()
const work = createWorkspace()
const lesson = computed(() => resolveLesson(topicFromQuery(route.query.topic), route.query.case))

const stageStyle = useLabStage()
const siblings = computed(() => lessons.filter((item) => item.topic === lesson.value.topic))
const recent = reactive<Partial<Record<Topic, Case>>>({})
watch(
  lesson,
  (current) => {
    recent[current.topic] = current
  },
  { immediate: true },
)

function caseLink(item: Case) {
  const query = { ...route.query }
  query.case = item.id
  delete query.practice
  if (item.topic === 'sql') delete query.topic
  else query.topic = 'xss'
  return { path: platformPath, query, hash: route.hash }
}
function pick(item: Case) {
  if (lesson.value.id !== item.id) router.push(caseLink(item))
}
function switchTopic(topic: Topic) {
  pick(recent[topic] ?? resolveLesson(topic, null))
}

// Keep existing bookmarks on the current lesson, including their topic and case.
watch(
  () => route.query.view,
  (view) => {
    if (view !== 'cases') return
    const query = { ...route.query }
    delete query.view
    router.replace({ path: platformPath, query, hash: route.hash })
  },
  { immediate: true },
)
</script>

<template>
  <main class="web-lab" :style="stageStyle">
    <div class="page">
      <header class="masthead">
        <h1>{{ platformName }}</h1>
        <p>对比 SQL 注入与 XSS 攻击的防御效果</p>
      </header>
      <div :ref="setLauncherTarget" class="web-guide" data-full-figure></div>
      <div class="workspace">
        <aside class="catalog" aria-label="测试选择">
          <section class="rail-card">
            <h2><Layers />测试专题</h2>
            <div class="course-switch" role="group" aria-label="学习专题">
              <button :aria-pressed="lesson.topic === 'sql'" @click="switchTopic('sql')">
                <Database />SQL 注入<Check class="tick" v-if="lesson.topic === 'sql'" />
              </button>
              <button :aria-pressed="lesson.topic === 'xss'" @click="switchTopic('xss')">
                <Monitor />XSS 攻击<Check class="tick" v-if="lesson.topic === 'xss'" />
              </button>
            </div>
          </section>
          <section class="rail-card cases">
            <h2><Swords />攻击类型</h2>
            <nav class="case-tabs" :aria-label="(lesson.topic === 'sql' ? 'SQL 注入' : 'XSS 攻击') + '案例'">
              <RouterLink
                v-for="item in siblings"
                :key="item.id"
                :to="caseLink(item)"
                :aria-current="item.id === lesson.id ? 'page' : 'false'"
                @click="item.id === lesson.id && $event.preventDefault()"
              >
                <span
                  >{{ item.title }}<small>{{ item.scene }}</small></span
                >
                <Check v-if="item.id === lesson.id" class="tick" />
              </RouterLink>
            </nav>
          </section>
        </aside>
        <div class="lab-card">
          <Lesson :key="lesson.id" :lesson="lesson" :work="work" @pick="pick" />
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped src="./unified/workspace.css"></style>
