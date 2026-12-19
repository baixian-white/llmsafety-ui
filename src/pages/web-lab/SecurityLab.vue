<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { platformPath, topicFromQuery } from './routes'
import SqlLesson from './sql-cases/SqlLesson.vue'
import { lessonFromQuery } from './sql-cases/catalog'
import XssLesson from './xss-cases/XssLesson.vue'
import { resolveCase } from './xss-cases/catalog'

const route = useRoute()
const router = useRouter()
const course = computed(() => topicFromQuery(route.query.topic))
const sqlLesson = computed(() => lessonFromQuery(route.query.case))
const xssLesson = computed(() => resolveCase(route.query.case))

// Keep existing bookmarks on the current lesson, including their topic and case.
watch(() => route.query.view, view => {
  if (view !== 'cases') return
  const query = { ...route.query }
  delete query.view
  router.replace({ path: platformPath, query, hash: route.hash })
}, { immediate: true })

function switchCourse(id: 'sql' | 'xss') {
  const query = { ...route.query }
  delete query.practice
  delete query.case
  if (id === 'sql') delete query.topic
  else query.topic = 'xss'
  return router.push({ path: platformPath, query, hash: route.hash })
}
</script>

<template>
  <SqlLesson v-if="course === 'sql'" :key="sqlLesson.id" :lesson="sqlLesson" @xss="switchCourse('xss')" />
  <XssLesson v-else :key="xssLesson.id" :lesson="xssLesson" @sql="switchCourse('sql')" />
</template>
