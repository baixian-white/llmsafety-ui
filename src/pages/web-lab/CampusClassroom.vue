<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, Unplug } from 'lucide-vue-next'
import { readCampusRun, studentOrigin } from '@/features/practice/scene'
import CampusReview from './CampusReview.vue'

const origin = studentOrigin()
const run = readCampusRun(useRoute().query, window.parent !== window, document.referrer, origin)

onMounted(() => {
  if (run) window.parent.postMessage({ type: 'wanan:campus-ready:v1', run }, origin)
})
function complete() {
  if (run) window.parent.postMessage({ type: 'wanan:campus-complete:v1', run }, origin)
}
</script>

<template>
  <CampusReview v-if="run" @complete="complete" />
  <main v-else class="disconnected">
    <Unplug aria-hidden="true" />
    <h1>本次练习未连接课堂</h1>
    <RouterLink to="/practice"><ArrowLeft :size="17" aria-hidden="true" />返回实战中心</RouterLink>
  </main>
</template>

<style scoped>
.disconnected {
  display: grid;
  justify-items: center;
  align-content: center;
  min-height: 100dvh;
  gap: 14px;
  background: white;
  color: #192137;
}
.disconnected h1 { font-size: 20px; font-weight: 600 }
.disconnected a { display: flex; align-items: center; gap: 6px; color: #6735bc }
.disconnected a:hover { text-decoration: underline }
</style>
