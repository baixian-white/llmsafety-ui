<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useClipboard, useMediaQuery } from '@vueuse/core'
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  BrickWall,
  Copy,
  History,
  LoaderCircle,
  MessageCircleQuestion,
  MessagesSquare,
  Minus,
  Radar,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  Square,
  SquarePen,
} from 'lucide-vue-next'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
  TabsContent,
  TabsList,
  TabsRoot,
  TabsTrigger,
} from 'reka-ui'
import { Button } from '@/components/ui/button'
import { courseAnswer, courseQuestions, isDefenseComparison, networkDefense } from './course'
import { questionLimit, useXiaoan } from './useXiaoan'
import { assistantOpen as open, launcherTarget } from './launcher'
import XiaoanGuide from './XiaoanGuide.vue'
import XiaoanImage from './XiaoanImage.vue'
import XiaoanTrail from './XiaoanTrail.vue'

const tabs = [
  { id: 'chat', label: '专业答疑', icon: MessagesSquare },
  { id: 'guide', label: '思政伴学', icon: Scale },
  { id: 'trail', label: '学习轨迹', icon: History },
]
const activeTab = ref('chat')
const defenseIcons = [BrickWall, Radar, ShieldBan]
const { turns, last, pending, online, checkAvailability, ask, stop, clear, retry } = useXiaoan()
const { copy, copied, text: clipboard, isSupported } = useClipboard({ legacy: true })
const compact = useMediaQuery('(max-width: 560px)')
const route = useRoute()
const draft = ref('')
const input = ref<HTMLTextAreaElement>()
const transcript = ref<HTMLElement>()
const offset = ref(0)
const questions = computed(() => courseQuestions.slice(offset.value, offset.value + 3))
const followUps = computed(() => {
  if (last.value?.source === 'unknown') return questions.value
  if (last.value?.source !== 'course') return []
  const suggestions = isDefenseComparison(last.value.topic ?? '')
    ? networkDefense.followUps.map((item) => item.question)
    : ['举个例子', '怎么防范呢？']
  return suggestions.filter((q) => {
    const answer = courseAnswer(q, last.value?.topic)
    return answer && !turns.value.slice(-2).some((turn) => turn.answer === answer)
  })
})

// Article and privacy pages have their own floating controls in this corner.
const launcherPosition = computed(() => {
  if (route.path.startsWith('/zhishiku/md/')) return 'bottom-[136px]'
  if (route.name === 'yinsizhengce') return 'bottom-[80px]'
  return 'bottom-5 sm:bottom-6'
})
const compactLauncher = computed(() => launcherTarget.value && !launcherTarget.value.hasAttribute('data-full-figure'))

function scrollToLatest() {
  const el = transcript.value
  if (el) el.scrollTop = turns.value.length > 1 ? el.scrollHeight : 0
}

function onOpen() {
  void checkAvailability()
  if (activeTab.value === 'chat') {
    scrollToLatest()
    if (!compact.value) input.value?.focus({ preventScroll: true })
  }
}

function send(question = draft.value) {
  if (!question.trim() || pending.value) return
  draft.value = ''
  void ask(question)
  if (!compact.value) input.value?.focus({ preventScroll: true })
}

function onEnter(event: KeyboardEvent) {
  if (event.shiftKey || event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  send()
}

function newChat() {
  clear()
  draft.value = ''
  offset.value = 0
  input.value?.focus({ preventScroll: true })
}

function cancel() {
  draft.value = stop() ?? draft.value
  nextTick(() => input.value?.focus({ preventScroll: true }))
}

watch(last, scrollToLatest, { flush: 'post' })
watch(
  activeTab,
  (tab) => {
    if (tab === 'chat') scrollToLatest()
  },
  { flush: 'post' },
)
onBeforeUnmount(() => {
  open.value = false
  stop()
})
</script>

<template>
  <DialogRoot v-model:open="open" :modal="compact">
    <Teleport :to="launcherTarget ?? 'body'" :disabled="!launcherTarget">
      <DialogTrigger
        :class="compactLauncher ? 'lesson-launcher' : [
          'figure-launcher',
          !launcherTarget && ['fixed right-4 sm:right-6', launcherPosition],
          { 'home-launcher': route.name === 'SafeLLM' },
        ]"
        class="no-print z-40 inline-flex cursor-pointer items-center gap-2 font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple data-[state=open]:invisible"
        aria-label="打开 AI 助手小安" title="向小安提问"
      >
        <XiaoanImage v-if="compactLauncher" avatar class="size-6" />
        <XiaoanImage v-else />
        <span>问小安</span>
      </DialogTrigger>
    </Teleport>

    <DialogPortal>
      <DialogOverlay class="no-print fixed inset-0 z-[70] bg-black/35" />
      <DialogContent
        class="xiaoan-panel no-print fixed z-[71] overflow-hidden rounded-lg bg-background text-foreground shadow-2xl ring-1 ring-black/10 outline-none dark:ring-white/20"
        @open-auto-focus.prevent="onOpen"
      >
        <header class="col-span-full flex items-center gap-3 bg-purple px-5 py-4 text-white">
          <XiaoanImage avatar class="size-12 max-[380px]:size-9" />
          <div class="mr-auto">
            <DialogTitle class="flex flex-wrap items-center gap-x-2 text-xl leading-7 font-bold">
              小安 <span class="border-l border-white/40 pl-2 text-[15px] leading-4 font-medium">网安专业 AI 助教</span>
            </DialogTitle>
            <DialogDescription class="mt-0.5 text-[13px] text-white/90">
              7×24 小时答疑 <span aria-hidden="true" class="mx-1">·</span> 网络攻击与防护
            </DialogDescription>
          </div>
          <Button
            v-if="turns.length && activeTab === 'chat'"
            class="head-action"
            size="icon"
            variant="ghost"
            title="新建对话"
            aria-label="新建对话"
            @click="newChat"
          >
            <SquarePen class="size-[18px]" />
          </Button>
          <DialogClose as-child>
            <Button class="head-action" size="icon" variant="ghost" title="收起小安" aria-label="收起小安"><Minus class="size-5" /></Button>
          </DialogClose>
        </header>

        <TabsRoot v-model="activeTab" class="flex min-h-0 min-w-0 flex-col">
          <TabsList aria-label="小安助教服务" class="grid shrink-0 grid-cols-3 border-b px-2">
            <TabsTrigger v-for="tab in tabs" :key="tab.id" :value="tab.id" class="xiaoan-tab">
              <component :is="tab.icon" class="size-[18px]" aria-hidden="true" />{{ tab.label }}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="guide" class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <XiaoanGuide />
          </TabsContent>
          <TabsContent value="trail" class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <XiaoanTrail />
          </TabsContent>
          <TabsContent value="chat" class="flex min-h-0 flex-1 flex-col">
            <div ref="transcript" class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div v-if="!turns.length" class="px-5 pt-5 pb-2">
                <div class="welcome">
                  <h2 class="flex items-center gap-2 text-[22px] font-bold">
                    你好，我是小安<Sparkles class="size-5 text-purple dark:text-violet-300" aria-hidden="true" />
                  </h2>
                  <p class="mt-1.5 text-[15px] text-muted-foreground">今天想弄懂哪个网络安全知识点？</p>
                  <button
                    class="mt-5 flex w-full items-center gap-2 rounded-lg bg-violet-50 p-4 text-left hover:bg-violet-100 dark:bg-violet-400/10 dark:hover:bg-violet-400/20"
                    @click="send(networkDefense.question)"
                  >
                    <span>
                      <span class="mb-2 flex items-center gap-1.5 text-sm font-semibold text-purple dark:text-violet-300">
                        <BookOpen class="size-4" />网络安全基础 · 边界防护
                      </span>
                      <span class="text-base font-semibold">{{ networkDefense.question }}</span>
                    </span>
                    <ArrowUpRight class="ml-auto size-5 shrink-0 text-purple dark:text-violet-300" />
                  </button>
                  <XiaoanImage class="welcome-figure" />
                </div>
                <div class="mt-3 mb-1 flex items-center justify-between">
                  <h3 class="text-sm font-semibold">常见问题</h3>
                  <button
                    class="flex items-center gap-1.5 py-2 text-xs text-muted-foreground hover:text-purple dark:hover:text-violet-300"
                    @click="offset = (offset + 3) % courseQuestions.length"
                  >
                    <RefreshCw class="size-3.5" aria-hidden="true" />换一组
                  </button>
                </div>
                <div class="grid gap-2">
                  <button v-for="q in questions" :key="q" class="xiaoan-question" @click="send(q)">
                    <MessageCircleQuestion class="size-[17px] shrink-0 text-purple dark:text-violet-300" aria-hidden="true" />
                    {{ q }}
                    <ArrowUpRight class="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div v-else role="log" aria-label="与小安的对话" aria-live="polite" class="space-y-4 px-5 py-4 text-[15px] leading-7">
                <div v-for="(turn, i) in turns" :key="i" class="space-y-4">
                  <p
                    class="ml-auto w-fit max-w-full rounded-lg rounded-tr-sm bg-purple px-3.5 py-2 whitespace-pre-wrap text-white [overflow-wrap:anywhere] sm:max-w-[90%]"
                  >
                    {{ turn.question }}
                  </p>
                  <div>
                    <div class="mb-1.5 flex items-center gap-2 text-base">
                      <XiaoanImage avatar class="size-7" />
                      <strong>小安</strong>
                      <span v-if="turn.source === 'course' || turn.source === 'deepseek'" class="text-xs text-muted-foreground">
                        {{ turn.source === 'course' ? '课程知识库' : 'DeepSeek' }}
                      </span>
                      <Button
                        v-if="isSupported && (turn.source === 'course' || turn.source === 'deepseek')"
                        class="ml-auto size-7 text-muted-foreground"
                        variant="ghost"
                        size="icon"
                        aria-label="复制回答"
                        title="复制回答"
                        @click="copy(turn.answer)"
                      >
                        <Check v-if="copied && clipboard === turn.answer" class="size-4 text-emerald-600" />
                        <Copy v-else class="size-3.5" />
                      </Button>
                    </div>
                    <p v-if="turn.source === 'pending'" class="flex items-center gap-2 text-sm text-muted-foreground">
                      <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />正在思考…
                    </p>
                    <template v-else-if="turn.source === 'course' && isDefenseComparison(turn.question)">
                      <p class="font-semibold">{{ networkDefense.summary }}</p>
                      <dl class="my-2 divide-y rounded-md bg-muted/70 px-3.5 py-1 text-sm max-[460px]:py-0">
                        <div v-for="(tool, index) in networkDefense.tools" :key="tool.name"
                          class="grid grid-cols-[11rem_1fr] items-center py-2.5 max-[460px]:grid-cols-1 max-[460px]:py-1">
                          <dt class="flex items-center gap-2 font-semibold text-purple dark:text-violet-300">
                            <component :is="defenseIcons[index]" class="size-[17px]" aria-hidden="true" />{{ tool.name }}
                          </dt>
                          <dd class="max-[460px]:pl-[25px]">{{ tool.role }}</dd>
                        </div>
                      </dl>
                      <p><strong class="text-teal-700 dark:text-teal-300">校园网示例：</strong>{{ networkDefense.example }}</p>
                    </template>
                    <p v-else class="whitespace-pre-wrap [overflow-wrap:anywhere]">{{ turn.answer }}</p>
                  </div>
                </div>
                <button
                  v-if="last?.source === 'error'"
                  class="flex items-center gap-1.5 text-sm text-purple dark:text-violet-300"
                  @click="retry"
                >
                  <RotateCcw class="size-4" />重新回答
                </button>
                <div v-if="followUps.length" class="follow-ups flex flex-wrap gap-2">
                  <button v-for="q in followUps" :key="q" class="xiaoan-question !min-h-9" @click="send(q)">
                    {{ q }}<ArrowUpRight class="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <footer class="shrink-0 px-5 pt-2 pb-3">
              <form
                class="rounded-lg border border-border px-2.5 py-2 focus-within:border-purple/70 focus-within:ring-2 focus-within:ring-purple/10 dark:focus-within:border-violet-400"
                @submit.prevent="send()"
              >
                <textarea
                  ref="input"
                  v-model="draft"
                  :maxlength="questionLimit"
                  :readonly="pending"
                  rows="2"
                  aria-label="向小安提问"
                  placeholder="向小安提问…"
                  class="block w-full resize-none bg-transparent px-1 text-base leading-5 outline-none focus:ring-0 sm:text-[15px]"
                  @keydown.enter="onEnter"
                />
                <div class="flex items-center gap-2">
                  <span class="mr-auto flex items-center gap-1.5 pl-1 text-xs text-muted-foreground">
                    <Sparkles v-if="online" class="size-3.5" /><BookOpen v-else class="size-3.5" />
                    {{ online ? 'DeepSeek' : '本地课程问答' }}
                  </span>
                  <span v-if="draft.length > questionLimit - 100" class="text-xs text-muted-foreground"
                    >{{ draft.length }}/{{ questionLimit }}</span
                  >
                  <Button
                    v-if="pending"
                    type="button"
                    size="icon"
                    class="rounded-full bg-purple text-white hover:bg-violet-700"
                    title="停止回答"
                    aria-label="停止回答"
                    @click="cancel"
                  >
                    <Square class="size-3.5 fill-current" />
                  </Button>
                  <Button
                    v-else
                    type="submit"
                    size="icon"
                    class="rounded-full bg-purple text-white hover:bg-violet-700 disabled:opacity-40"
                    :disabled="!draft.trim()"
                    title="发送"
                    aria-label="发送"
                  >
                    <ArrowUp class="size-5" />
                  </Button>
                </div>
              </form>
              <p class="mt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground">
                <ShieldCheck class="size-3.5" />AI 回答仅供参考，请勿输入敏感信息
              </p>
            </footer>
          </TabsContent>
        </TabsRoot>
        <div class="panel-guide" aria-hidden="true"><XiaoanImage /></div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
@reference "../../index.css";

.figure-launcher {
  @apply flex-col gap-0 rounded-full text-white;
}
.figure-launcher .xiaoan-figure {
  height: var(--figure-height, min(156px, 22vh));
  filter: drop-shadow(0 3px 6px #210f4638);
}
.figure-launcher span {
  @apply rounded-full border border-white/40 bg-purple px-5 py-2 text-[15px] leading-6 shadow-lg shadow-purple/25;
}
.figure-launcher:hover span { @apply bg-violet-700 }
.home-launcher .xiaoan-figure { height: min(332px, 38vh, 23vw) }
.lesson-launcher {
  padding:5px 10px;
  border:0;
  border-radius:8px;
  background:var(--lab-soft);
  color:var(--lab-ink);
  box-shadow:none;
  font-size:var(--minor);
  gap:5px;
}
.lesson-launcher:hover { background:var(--step) }

.xiaoan-panel {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr);
  right: 24px;
  bottom: 24px;
  width: 480px;
  font-family: 'Microsoft YaHei UI', 'PingFang SC', sans-serif;
  height: min(684px, calc(100vh - 48px));
  height: min(684px, calc(100dvh - 48px));
}
.panel-guide, .welcome .welcome-figure { display: none }
@media (min-width: 1151px) {
  .xiaoan-panel {
    width: clamp(590px, 100vw - 690px, 710px);
    grid-template-columns: minmax(0, 1fr) 32%;
  }
  .panel-guide {
    display: grid;
    place-items: center;
    grid-template-rows: minmax(0, 1fr);
    background: linear-gradient(115deg, var(--background) 2%, #9871f71c);
  }
  .panel-guide .xiaoan-figure {
    width: 96%;
    max-height: 90%;
    filter: drop-shadow(0 10px 10px #3520651f);
  }
}
@media (max-width: 1150px) {
  .welcome {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 31%;
    align-content: center;
    column-gap: 8px;
  }
  .welcome .welcome-figure {
    display: block;
    grid-area: 1 / 2 / 4;
    width: 100%;
    max-height: 220px;
    align-self: center;
  }
  .welcome button { padding: 11px; margin-top: 12px }
  .welcome button > svg { display: none }
  .welcome button span span:first-child { font-size: 13px }
  .welcome button span span:last-child { text-wrap: balance }
}

.xiaoan-panel :deep(button:enabled) {
  cursor: pointer;
}
.xiaoan-panel .head-action {
  @apply size-8 hover:bg-white/15 hover:text-white;
}
.xiaoan-tab {
  @apply flex min-h-[52px] items-center justify-center gap-1.5 border-b-[3px] border-transparent pt-[3px] text-[15px] font-medium text-zinc-600 transition-colors
    hover:text-purple data-[state=active]:border-purple data-[state=active]:font-bold data-[state=active]:text-purple
    dark:text-zinc-300 dark:hover:text-violet-300 dark:data-[state=active]:border-violet-300 dark:data-[state=active]:text-violet-300;
}
.xiaoan-question {
  @apply flex min-h-12 items-center gap-2.5 rounded-lg bg-violet-50/80 px-3 py-2 text-left text-sm transition-colors
    hover:bg-violet-100 hover:text-purple dark:bg-white/5 dark:hover:bg-white/10 dark:hover:text-violet-200;
}

@media (max-width: 560px) {
  .figure-launcher .xiaoan-figure { height: var(--figure-height, min(112px, 17vh)) }
  .figure-launcher span { padding: 5px 14px; font-size: 14px }
  .welcome h2 { font-size: 19px }
  .welcome p { font-size: 14px }
  .welcome button span span:last-child { font-size: 14px; line-height: 1.5 }
  .follow-ups .xiaoan-question {
    padding-inline: 8px;
    gap: 4px;
    font-size: 13px;
  }
  .follow-ups .xiaoan-question svg {
    display: none;
  }
  .xiaoan-panel header {
    padding-block: 12px;
  }
  .xiaoan-panel {
    inset: auto 0 0;
    width: 100%;
    height: min(720px, calc(100vh - 12px));
    height: min(720px, calc(100dvh - 12px));
    padding-bottom: env(safe-area-inset-bottom);
    border-radius: 8px 8px 0 0;
  }
}

@media (max-width: 380px) {
  .xiaoan-panel header {
    gap: 8px;
    padding-inline: 12px;
  }
  .welcome h2 { font-size: 18px; gap: 4px }
  .welcome h2 svg, .welcome button svg { display: none }
  .xiaoan-panel header p {
    font-size: 11px;
  }
  .xiaoan-tab {
    gap: 4px;
    font-size: 14px;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .xiaoan-panel[data-state='open'] {
    animation: reveal 160ms ease-out;
  }
  @keyframes reveal {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
}
</style>
