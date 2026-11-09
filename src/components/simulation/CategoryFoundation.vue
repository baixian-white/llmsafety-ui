<script setup lang="ts">
import type { CategoryFoundation } from '@/simulation/module/types'
import FoundationTeaching from './FoundationTeaching.vue'
defineProps<{ foundation: CategoryFoundation; expanded: boolean }>()
defineEmits<{ toggle: [] }>()
</script>
<template>
  <section
    v-show="expanded"
    id="category-foundation"
    class="sim-category-foundation"
    tabindex="-1"
    :data-foundation="foundation.category"
    aria-labelledby="foundation-title"
  >
    <div class="sim-foundation-header">
      <h2 id="foundation-title">{{ foundation.title }}</h2>
      <div class="sim-foundation-actions">
        <a href="#simulation-cases">选择案例</a>
        <button
          type="button"
          :aria-expanded="expanded"
          aria-controls="foundation-content"
          @click="$emit('toggle')"
        >
          {{ expanded ? '收起基础讲解' : '查看基础讲解' }}
        </button>
      </div>
    </div>
    <div v-if="expanded" id="foundation-content" class="sim-foundation-featured">
      <FoundationTeaching :key="foundation.category" :foundation="foundation" />
      <section class="sim-foundation-practice">
        <h3>接下来练习什么</h3>
        <p>{{ foundation.practice }}</p>
      </section>
    </div>
  </section>
</template>
