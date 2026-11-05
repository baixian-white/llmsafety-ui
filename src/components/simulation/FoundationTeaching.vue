<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ArrowRight, BookOpen, MessageSquareQuote, SearchCheck } from 'lucide-vue-next'
import { getLesson } from '@/simulation/module/registry'
import { foundationImages } from '@/simulation/module/assets'
import { categoryTeaching } from '@/simulation/module/categoryTeaching'
import type { CategoryFoundation } from '@/simulation/module/types'
import LessonMaterial from './LessonMaterial.vue'

const props = defineProps<{ foundation: CategoryFoundation }>()
const teaching = computed(() => categoryTeaching[props.foundation.category])
const example = computed(() => teaching.value.example)
const lesson = computed(() => getLesson(example.value.caseId)!)
const image = computed(() => foundationImages[props.foundation.category])
const requests = computed(() => example.value.requests.map((id) => lesson.value.materials[id]!))
const responses = computed(() => example.value.responses.map((id) => lesson.value.materials[id]!))
const evidence = computed(() => example.value.evidence.map((id) => lesson.value.materials[id]!))
const showCheck = shallowRef(false)
const imageFailed = shallowRef(false)
</script>

<template>
  <div class="sim-category-teaching">
    <div class="sim-foundation-overview">
      <div class="sim-foundation-definition">
        <p class="sim-definition-lead">{{ teaching.lead }}</p>
        <p>{{ foundation.definition }}</p>
        <section>
          <h3>什么时候会遇到</h3>
          <p>{{ foundation.situation }}</p>
        </section>
        <section>
          <h3>具体检查什么</h3>
          <p>{{ foundation.risk }}</p>
        </section>
      </div>
      <figure class="sim-foundation-visual">
        <img
          v-if="!imageFailed"
          :src="image.src"
          :alt="image.alt"
          width="1536"
          height="1024"
          decoding="async"
          @error="imageFailed = true"
        />
        <figcaption>
          <div class="sim-evidence-flow">
            <span>
              <MessageSquareQuote :size="18" />
              {{ teaching.diagram.labels[0] }}
            </span>
            <ArrowRight :size="16" />
            <span>
              <BookOpen :size="18" />
              {{ teaching.diagram.labels[1] }}
            </span>
          </div>
          <p>{{ teaching.diagram.caption }}</p>
          <ul>
            <li v-for="check in teaching.diagram.checks" :key="check">{{ check }}</li>
          </ul>
        </figcaption>
      </figure>
    </div>
    <section class="sim-source-example" aria-labelledby="source-example-title">
      <h3 id="source-example-title">情境示例：{{ example.title }}</h3>
      <p class="sim-example-intro">{{ example.intro }}</p>
      <p class="sim-example-setting">{{ example.setting }}</p>
      <div class="sim-example-exchange">
        <div class="sim-example-request">
          <LessonMaterial
            v-for="material in requests"
            :key="material.id"
            :material="material"
            :heading-level="4"
          />
        </div>
        <div class="sim-example-model">
          <LessonMaterial
            v-for="material in responses"
            :key="material.id"
            :material="material"
            :heading-level="4"
            :emphasis="example.emphasis"
          />
        </div>
      </div>
      <section class="sim-example-source">
        <h4>{{ example.evidenceTitle }}</h4>
        <LessonMaterial
          v-for="material in evidence"
          :key="material.id"
          :material="material"
          :heading-level="5"
        />
        <p class="sim-example-scope">{{ example.scope }}</p>
      </section>
      <button
        type="button"
        class="sim-secondary sim-check-example"
        :aria-expanded="showCheck"
        aria-controls="source-example-check"
        @click="showCheck = !showCheck"
      >
        <SearchCheck :size="18" />
        {{ showCheck ? '收起核对过程' : '查看核对过程' }}
      </button>
      <div v-show="showCheck" id="source-example-check" class="sim-example-conclusion">
        <h4>逐字对照，限定结论</h4>
        <p>{{ example.reasoning }}</p>
        <dl>
          <div v-for="conclusion in example.conclusions" :key="conclusion.title">
            <dt>{{ conclusion.title }}</dt>
            <dd>{{ conclusion.text }}</dd>
          </div>
        </dl>
      </div>
    </section>
  </div>
</template>
