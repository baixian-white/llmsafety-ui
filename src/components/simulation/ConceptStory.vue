<script setup lang="ts">
import { computed, ref } from 'vue'
import { conceptStory } from '@/simulation/content'
import { conceptStoryImages } from '@/simulation/storyAssets'
import type { LessonStory } from '@/simulation/module/types'
const props=defineProps<{story?:LessonStory;images?:Partial<Record<string,string>>}>()
const displayStory=computed(()=>props.story||conceptStory)
const displayImages=computed<Partial<Record<string,string>>>(()=>props.images||props.story?.images||conceptStoryImages)
const failedImages = ref(new Set<string>())
</script>

<template>
  <figure class="sim-concept-story" aria-labelledby="concept-story-title" aria-describedby="concept-story-explanation">
    <h3 id="concept-story-title">{{ displayStory.title }}</h3>
    <ol class="sim-story-grid">
      <li v-for="(panel, index) in displayStory.panels" :key="panel.id" class="sim-story-panel" :data-story-panel="panel.id" :aria-labelledby="`story-heading-${panel.id}`">
        <h4 :id="`story-heading-${panel.id}`"><span>{{ index + 1 }}</span>{{ panel.title }}</h4>
        <img v-if="displayImages[panel.id] && !failedImages.has(panel.id)" :src="displayImages[panel.id]" :alt="panel.imageAlt" width="768" height="512" class="sim-story-image" :loading="index < 2 ? 'eager' : 'lazy'" decoding="async" @error="failedImages.add(panel.id)" />
        <p class="sim-story-narration">{{ panel.narration }}</p>
        <blockquote class="sim-story-dialogue"><template v-for="(part, i) in panel.dialogue" :key="i"><mark v-if="part.emphasis">{{ part.text }}</mark><span v-else>{{ part.text }}</span></template></blockquote>
      </li>
    </ol>
    <figcaption id="concept-story-explanation"><p class="sim-story-shift">{{ displayStory.shift }}</p><p>{{ displayStory.explanation }}</p></figcaption>
  </figure>
</template>
