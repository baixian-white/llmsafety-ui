<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useClipboard, useMediaQuery } from '@vueuse/core'
import {
  ArrowUp, ArrowUpRight, BookOpen, BotMessageSquare, Check, Copy, LoaderCircle,
  MessageCircleQuestion, Minus, RefreshCw, RotateCcw, Sparkles, Square, SquarePen,
} from 'lucide-vue-next'
import {
  DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal,
  DialogRoot, DialogTitle, DialogTrigger,
} from 'reka-ui'
import { Button } from '@/components/ui/button'
import { courseAnswer, courseQuestions } from './course'
import { questionLimit, useXiaoan } from './useXiaoan'
import { launcherTarget } from './launcher'

const { turns, last, pending, online, checkAvailability, ask, stop, clear, retry } = useXiaoan()
const { copy, copied, text: clipboard, isSupported } = useClipboard({ legacy: true })
const compact = useMediaQuery('(max-width: 560px)')
const route = useRoute()
const open = ref(false)
const draft = ref('')
const input = ref<HTMLTextAreaElement>()
const transcript = ref<HTMLElement>()
const offset = ref(0)
const questions = computed(() => courseQuestions.slice(offset.value, offset.value + 3))
const followUps = computed(() => {
  if (last.value?.source === 'unknown') return questions.value
  if (last.value?.source !== 'course') return []
  return ['举个例子', '怎么防范呢？'].filter(q => {
    const answer = courseAnswer(q, last.value?.topic)
    return answer && !turns.value.slice(-2).some(turn => turn.answer === answer)
  })
})

// Article and privacy pages have their own floating controls in this corner.
const launcherPosition = computed(() => {
  if (route.path.startsWith('/zhishiku/md/')) return 'bottom-[136px]'
  if (route.name === 'yinsizhengce') return 'bottom-[80px]'
  return 'bottom-5 sm:bottom-6'
})

function scrollToLatest() {
  const el = transcript.value
  if (el) el.scrollTop = el.scrollHeight
}

function onOpen() {
  void checkAvailability()
  scrollToLatest()
  if (!compact.value) input.value?.focus({ preventScroll: true })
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
onBeforeUnmount(stop)
</script>

<template>
  <DialogRoot v-model:open="open" :modal="compact">
    <Teleport :to="launcherTarget ?? 'body'" :disabled="!launcherTarget">
      <DialogTrigger
        :class="launcherTarget ? 'lesson-launcher' : launcherPosition"
        class="no-print fixed right-4 z-40 inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border border-white/40 bg-purple px-4 text-[15px] font-semibold text-white shadow-lg shadow-purple/25 transition hover:-translate-y-0.5 hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple data-[state=open]:invisible sm:right-6 sm:h-[52px] sm:px-5"
        aria-label="打开 AI 助手小安" title="向小安提问"
      >
        <BotMessageSquare class="size-6" aria-hidden="true" />
        问小安
      </DialogTrigger>
    </Teleport>

    <DialogPortal>
      <DialogOverlay class="no-print fixed inset-0 z-[70] bg-black/35" />
      <DialogContent
        class="xiaoan-panel no-print fixed z-[71] flex flex-col overflow-hidden rounded-lg border bg-background text-foreground shadow-2xl outline-none"
        @open-auto-focus.prevent="onOpen"
      >
        <header class="flex shrink-0 items-center gap-2.5 border-b px-4 py-3">
          <div class="grid size-9 place-items-center rounded-lg bg-purple text-white">
            <BotMessageSquare class="size-[22px]" aria-hidden="true" />
          </div>
          <DialogTitle class="text-lg font-bold">小安</DialogTitle>
          <DialogDescription class="mr-auto text-sm text-muted-foreground">AI 助手</DialogDescription>
          <Button v-if="turns.length" size="icon" variant="ghost" title="新建对话" aria-label="新建对话" @click="newChat">
            <SquarePen class="size-[18px]" />
          </Button>
          <DialogClose as-child>
            <Button size="icon" variant="ghost" title="收起小安" aria-label="收起小安"><Minus class="size-5" /></Button>
          </DialogClose>
        </header>

        <div ref="transcript" class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div v-if="!turns.length" class="px-5 pt-7 pb-4">
            <h2 class="flex items-center gap-2 text-[22px] font-bold">
              你好，我是小安<Sparkles class="size-5 text-purple dark:text-violet-300" aria-hidden="true" />
            </h2>
            <p class="mt-1.5 text-sm text-muted-foreground">关于大模型安全，你想了解什么？</p>
            <div class="mt-6 mb-2 flex items-center justify-between">
              <h3 class="text-sm font-semibold">常见问题</h3>
              <button class="flex items-center gap-1.5 py-2 text-xs text-muted-foreground hover:text-purple dark:hover:text-violet-300"
                @click="offset = (offset + 3) % courseQuestions.length">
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

          <div v-else role="log" aria-label="与小安的对话" aria-live="polite" class="space-y-6 p-5 text-[15px] leading-7">
            <div v-for="(turn, i) in turns" :key="i" class="space-y-4">
              <p class="ml-auto w-fit max-w-[90%] rounded-lg rounded-tr-sm bg-purple px-3.5 py-2 whitespace-pre-wrap text-white [overflow-wrap:anywhere]">{{ turn.question }}</p>
              <div>
                <div class="mb-1.5 flex items-center gap-2 text-sm">
                  <BotMessageSquare class="size-5 text-purple dark:text-violet-300" aria-hidden="true" />
                  <strong>小安</strong>
                  <span v-if="turn.source === 'course' || turn.source === 'deepseek'" class="text-xs text-muted-foreground">
                    {{ turn.source === 'course' ? '课程知识库' : 'DeepSeek' }}
                  </span>
                  <Button v-if="isSupported && (turn.source === 'course' || turn.source === 'deepseek')"
                    class="ml-auto size-7 text-muted-foreground" variant="ghost" size="icon"
                    aria-label="复制回答" title="复制回答" @click="copy(turn.answer)">
                    <Check v-if="copied && clipboard === turn.answer" class="size-4 text-emerald-600" />
                    <Copy v-else class="size-3.5" />
                  </Button>
                </div>
                <p v-if="turn.source === 'pending'" class="flex items-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />正在思考…
                </p>
                <p v-else class="whitespace-pre-wrap [overflow-wrap:anywhere]">{{ turn.answer }}</p>
              </div>
            </div>
            <button v-if="last?.source === 'error'" class="flex items-center gap-1.5 text-sm text-purple dark:text-violet-300" @click="retry">
              <RotateCcw class="size-4" />重新回答
            </button>
            <div v-if="followUps.length" class="flex flex-wrap gap-2">
              <button v-for="q in followUps" :key="q" class="xiaoan-question !min-h-9" @click="send(q)">
                {{ q }}<ArrowUpRight class="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <footer class="shrink-0 px-4 pt-2 pb-3">
          <form class="rounded-lg border border-border p-2.5 focus-within:border-purple/70 focus-within:ring-2 focus-within:ring-purple/10 dark:focus-within:border-violet-400"
            @submit.prevent="send()">
            <textarea ref="input" v-model="draft" :maxlength="questionLimit" :readonly="pending" rows="2"
              aria-label="向小安提问" placeholder="向小安提问…" class="block w-full resize-none bg-transparent px-1 text-base leading-6 outline-none focus:ring-0 sm:text-[15px]"
              @keydown.enter="onEnter" />
            <div class="mt-1 flex items-center gap-2">
              <span class="mr-auto flex items-center gap-1.5 pl-1 text-xs text-muted-foreground">
                <Sparkles v-if="online" class="size-3.5" /><BookOpen v-else class="size-3.5" />
                {{ online ? 'DeepSeek' : '本地课程问答' }}
              </span>
              <span v-if="draft.length > questionLimit - 100" class="text-xs text-muted-foreground">{{ draft.length }}/{{ questionLimit }}</span>
              <Button v-if="pending" type="button" size="icon" class="rounded-full bg-purple text-white hover:bg-violet-700" title="停止回答" aria-label="停止回答" @click="cancel">
                <Square class="size-3.5 fill-current" />
              </Button>
              <Button v-else type="submit" size="icon" class="rounded-full bg-purple text-white hover:bg-violet-700 disabled:opacity-40" :disabled="!draft.trim()" title="发送" aria-label="发送">
                <ArrowUp class="size-5" />
              </Button>
            </div>
          </form>
          <p v-if="online" class="mt-2 text-center text-xs text-muted-foreground">AI 回答仅供参考，请勿输入敏感信息</p>
        </footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
@reference "../../index.css";

.lesson-launcher {
  position:static;
  height:auto;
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
.lesson-launcher svg { width:17px; height:17px }

.xiaoan-panel {
  right: 24px;
  bottom: 24px;
  width: 392px;
  height: min(568px, calc(100vh - 48px));
  height: min(568px, calc(100dvh - 48px));
}

.xiaoan-panel button:enabled { cursor: pointer; }
.xiaoan-question {
  @apply flex min-h-12 items-center gap-2.5 rounded-lg bg-violet-50/80 px-3 py-2 text-left text-sm transition-colors
    hover:bg-violet-100 hover:text-purple dark:bg-white/5 dark:hover:bg-white/10 dark:hover:text-violet-200;
}

@media (max-width: 560px) {
  .xiaoan-panel {
    inset: auto 0 0;
    width: 100%;
    height: min(576px, calc(100vh - 12px));
    height: min(576px, calc(100dvh - 12px));
    padding-bottom: env(safe-area-inset-bottom);
    border-radius: 8px 8px 0 0;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .xiaoan-panel[data-state="open"] { animation: reveal 160ms ease-out; }
  @keyframes reveal {
    from { opacity: 0; transform: translateY(10px); }
  }
}
</style>
