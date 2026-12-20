<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, ClipboardCheck, ListFilter, MousePointerClick, ShieldCheck } from 'lucide-vue-next'
import { useExperiment } from '../experiment/useExperiment'
import { eastCase } from './course'
import { localTrail, practiceTrail, type TrailEvent } from './localTrail'
import { activeNotebook } from '../practice/records'

const example: TrailEvent[] = [
  { time: '17:30', platform: '情景平台', kind: '操作', title: '查阅科技馆展牌', detail: '核对展牌与“皖知”的回答。' },
  { time: '17:40', platform: '情景平台', kind: '答题', title: '提交上线决策', detail: '选择分层核验，保留正常科普问答。' },
  { time: '17:50', platform: '实战平台', kind: '操作', title: '标注事实冲突', detail: '选中“连续发电 1066 秒”。' },
  { time: '17:54', platform: '实战平台', kind: '答题', title: '提交风险判定', detail: '事实性幻觉：把实验运行当成发电。' },
  { time: '18:00', platform: '实战平台', kind: '操作', title: '完成原题复测', detail: '确认新回答已说明计时对象。' },
]

const source = ref<'example' | 'local'>(activeNotebook.value ? 'local' : 'example')
const filters = ['全部', '操作', '答题'] as const
const filter = ref<(typeof filters)[number]>('全部')
const isExample = computed(() => source.value === 'example')
const events = computed(() => {
  if (isExample.value) return example
  return activeNotebook.value ? practiceTrail(activeNotebook.value.trials.value) : localTrail(useExperiment().state.value)
})
const filtered = (key: typeof filter.value) => (key === '全部' ? events.value : events.value.filter((event) => event.kind === key))
</script>

<template>
  <div class="flex min-h-full flex-col px-5 pt-5 pb-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-[17px] font-bold">
        <span v-if="isExample" class="max-[405px]:hidden">案 08 · </span>{{ isExample ? eastCase.title : '本机实训记录' }}
      </h2>
      <div class="relative">
        <select
          v-model="source"
          aria-label="轨迹来源"
          @change="filter = '全部'"
          class="h-8 cursor-pointer rounded-md border bg-background pr-7 pl-2.5 text-[13px] font-medium"
        >
          <option value="example">双平台教学示例</option>
          <option value="local">本机实训</option>
        </select>
        <ChevronDown class="pointer-events-none absolute top-2 right-2 size-4" />
      </div>
    </div>
    <div class="my-4 flex items-center gap-2" role="group" aria-label="轨迹类型">
      <ListFilter class="mr-1 size-[18px] text-muted-foreground" />
      <button
        v-for="item in filters"
        :key="item"
        class="inline-flex items-center gap-2 rounded-md bg-muted px-3 py-1.5 text-sm font-medium tabular-nums hover:text-purple aria-pressed:bg-violet-100 aria-pressed:text-purple dark:hover:text-violet-300 dark:aria-pressed:bg-violet-500/20 dark:aria-pressed:text-violet-200"
        :aria-pressed="item === filter"
        @click="filter = item"
      >
        {{ item }} <span>{{ filtered(item).length }}</span>
      </button>
    </div>
    <ol v-if="filtered(filter).length" class="mt-1 flex-1">
      <li v-for="(event, index) in filtered(filter)" :key="event.time + event.kind + index" class="event" :class="{ scene: event.platform === '情景平台' }">
        <span class="pt-1 text-sm font-medium text-zinc-600 tabular-nums dark:text-zinc-300">{{ event.time }}</span>
        <div class="marker">
          <component :is="event.kind === '操作' ? MousePointerClick : ClipboardCheck" class="size-[17px]" aria-hidden="true" />
          <span class="sr-only">{{ event.kind }}</span>
        </div>
        <div class="min-w-0 pt-0.5">
          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <strong class="text-[15px] leading-6">{{ event.title }}</strong>
            <span class="platform">{{ event.platform }}</span>
          </div>
          <p class="mt-1 text-sm leading-[22px] text-zinc-600 dark:text-zinc-300">{{ event.detail }}</p>
        </div>
      </li>
    </ol>
    <p v-else role="status" class="flex-1 py-12 text-center text-sm text-muted-foreground">
      {{ events.length ? '本阶段暂无此类记录' : '本机暂无实训记录' }}
    </p>
    <p class="mt-2 flex items-center gap-1.5 border-t pt-3 text-xs text-muted-foreground">
      <ShieldCheck class="size-4 shrink-0" />
      {{ isExample ? '教学示例，非真实学生记录' : activeNotebook ? '当前代号的本机九案复测记录' : '仅显示本机当前实训各阶段的最新记录' }}
    </p>
  </div>
</template>

<style scoped>
@reference "../../index.css";
.event {
  display: grid;
  grid-template-columns: 44px 30px 1fr;
  gap: 10px;
  min-height: 74px;
  padding-bottom: 12px;
  position: relative;
}
.event:last-child {
  min-height: 60px;
  padding-bottom: 0;
}
.event:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 68px;
  top: 32px;
  bottom: 2px;
  border-left: 2px dashed var(--border);
}
.marker,
.platform {
  @apply bg-violet-100 text-purple dark:bg-violet-400/15 dark:text-violet-300;
}
.scene .marker,
.scene .platform {
  @apply bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300;
}
.marker {
  @apply grid size-[30px] place-items-center rounded-full;
}
.platform {
  @apply rounded px-1.5 py-0.5 text-xs font-medium;
}
</style>
