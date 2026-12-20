<template>
  <div class="relative z-10 w-full min-h-screen">
    <TopNavBar v-if="!$route.meta.practice && !$route.meta.portal && !$route.meta.classroom" />
    <RouterView />
    <XiaoanAssistant v-if="!$route.meta.classroom && (!$route.meta.portal || portalUser)" />
  </div>
</template>

<script setup lang="ts">
import TopNavBar from '@/pages/TopNavBar.vue'
import XiaoanAssistant from '@/features/assistant/XiaoanAssistant.vue'
import { portalUser } from '@/features/practice/portalSession'
</script>
