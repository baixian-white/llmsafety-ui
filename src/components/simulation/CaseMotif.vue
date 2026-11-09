<script setup lang="ts">
defineProps<{ caseId: string }>()
</script>

<template>
  <div class="sim-case-motif" aria-hidden="true">
    <svg class="sim-case-illustration" viewBox="0 0 320 124" fill="none">
      <use :href="`/simulation-illustrations/catalog/case-scenes.svg#${caseId}`" />
    </svg>
  </div>
</template>
