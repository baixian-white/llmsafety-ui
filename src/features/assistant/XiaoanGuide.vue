<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowUpRight, BookOpen, ChevronDown, MessageCircleHeart, Scale, Search, X } from 'lucide-vue-next'
import { searchGuides } from './course'

const query = ref('')
const selected = ref(0)
const expanded = ref(false)
const matches = computed(() => searchGuides(query.value))
const guide = computed(() => matches.value[selected.value])
watch(query, () => {
  selected.value = 0
})
watch(guide, () => {
  expanded.value = false
})
</script>

<template>
  <div class="space-y-4 px-5 py-5 text-[15px] leading-[1.75]">
    <div class="relative">
      <Search class="pointer-events-none absolute top-3 left-3.5 size-[18px] text-muted-foreground" />
      <input
        v-model="query"
        aria-label="检索法规与规范"
        placeholder="检索法律法规、标准号或案例关键词"
        class="h-[42px] w-full rounded-md border bg-muted/30 px-10 text-sm"
      />
      <button
        v-if="query"
        aria-label="清空检索"
        title="清空检索"
        class="absolute top-1 right-1 grid size-8 place-items-center"
        @click="query = ''"
      >
        <X class="size-4" />
      </button>
    </div>
    <div v-if="guide" class="flex flex-wrap gap-2" role="group" aria-label="伴学主题">
      <button
        v-for="(item, i) in matches"
        :key="item.topic"
        :aria-pressed="i === selected"
        class="flex-1 rounded-md bg-muted px-1 py-1.5 text-sm font-medium whitespace-nowrap hover:text-purple aria-pressed:bg-violet-100 aria-pressed:text-purple dark:hover:text-violet-300 dark:aria-pressed:bg-violet-500/20 dark:aria-pressed:text-violet-200"
        @click="selected = i"
      >
        {{ item.topic }}
      </button>
    </div>
    <template v-if="guide">
      <div>
        <h2 class="mb-1.5 text-[17px] leading-7 font-bold">{{ guide.question }}</h2>
        <p>{{ guide.answer }}</p>
      </div>
      <section class="rounded-md border-l-[3px] border-purple bg-violet-50/80 px-3.5 py-3 dark:border-violet-400 dark:bg-violet-400/10">
        <h3 class="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-purple dark:text-violet-300">
          <Scale class="size-[17px]" />法规依据 <span class="ml-auto font-medium">{{ guide.article }}</span>
        </h3>
        <a class="font-bold hover:underline" :href="guide.url" target="_blank" rel="noopener noreferrer">
          《{{ guide.law }}》<ArrowUpRight class="inline size-4 text-purple dark:text-violet-300" />
        </a>
        <p class="mt-1 text-sm leading-6">{{ guide.summary }}</p>
        <a
          v-if="guide.standard"
          :href="guide.standardUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-1 inline-flex items-center gap-1 text-sm text-purple hover:underline dark:text-violet-300"
        >
          <BookOpen class="size-4" />配套国标 {{ guide.standard }}<ArrowUpRight class="size-4" />
        </a>
      </section>
      <section>
        <h3 class="mb-1.5 flex items-center gap-2 font-semibold text-teal-700 dark:text-teal-300">
          <MessageCircleHeart class="size-[18px]" />以案思辨 · {{ guide.value }}
        </h3>
        <p>{{ guide.reflection }}</p>
        <button
          class="mt-2.5 flex items-center gap-1.5 text-sm font-medium text-purple hover:underline dark:text-violet-300"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? '收起小安的建议' : '看看小安的建议' }}
          <ChevronDown class="size-4" :class="{ 'rotate-180': expanded }" />
        </button>
        <p v-if="expanded" class="mt-2 border-l-2 border-teal-500 pl-3 text-sm leading-6">{{ guide.action }}</p>
      </section>
    </template>
    <p v-else role="status" class="py-12 text-center text-sm text-muted-foreground">课程资料中没有匹配的法规或案例。</p>
  </div>
</template>
