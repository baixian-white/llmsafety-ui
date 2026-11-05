<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { LessonCase } from '@/simulation/module/types'
import { lessonImages } from '@/simulation/module/assets'
import LessonMaterial from './LessonMaterial.vue'
import ConceptStory from './ConceptStory.vue'

const props = defineProps<{ lesson: LessonCase }>()
const imageFailed = shallowRef(false)
const materials = computed(() =>
  (props.lesson.concept.materialIds || []).map((id) => props.lesson.materials[id]!),
)
</script>

<template>
  <div class="sim-lesson-concept">
    <div class="sim-lesson-concept-opening" :class="{ 'sim-story-opening': lesson.concept.story }">
      <div>
        <h2 class="sim-lesson-concept-heading">
          {{ lesson.concept.heading || lesson.concept.blocks[0]?.title }}
        </h2>
        <p class="sim-concept-introduction">{{ lesson.concept.intro }}</p>
        <p class="sim-lesson-goal">本例练习：{{ lesson.goal }}</p>
      </div>
      <figure
        v-if="!lesson.concept.story && !imageFailed && lessonImages[lesson.concept.imageKey]"
        class="sim-lesson-story"
      >
        <img
          :src="lessonImages[lesson.concept.imageKey]"
          :alt="lesson.concept.imageAlt"
          width="1536"
          height="1024"
          decoding="async"
          @error="imageFailed = true"
        />
        <figcaption>{{ lesson.concept.imageCaption }}</figcaption>
      </figure>
    </div>
    <ConceptStory v-if="lesson.concept.story" :story="lesson.concept.story" />
    <div
      v-if="materials.length"
      class="sim-lesson-first-look"
      :class="{ 'sim-first-look-extended': materials.length !== 2 }"
    >
      <LessonMaterial v-for="material in materials" :key="material.id" :material="material" />
    </div>
    <div class="sim-lesson-methods">
      <section v-for="block in lesson.concept.blocks" :key="block.title">
        <h3>{{ block.title }}</h3>
        <p>{{ block.text }}</p>
      </section>
    </div>
    <details v-if="lesson.concept.visualNotes" class="sim-lesson-image-notes">
      <summary>图中发生了什么</summary>
      <dl>
        <div v-for="note in lesson.concept.visualNotes" :key="note.title">
          <dt>{{ note.title }}</dt>
          <dd>{{ note.text }}</dd>
        </div>
      </dl>
    </details>
  </div>
</template>

<style scoped>
/* Hallmark · scope: app · theme: inherited purple · signature: model task and reviewed evidence */
/* Hallmark · pre-emit critique: long concept headings retain a readable measure. */
.sim-lesson-concept-heading {
  overflow-wrap: break-word;
  min-width: 0;
}
</style>
