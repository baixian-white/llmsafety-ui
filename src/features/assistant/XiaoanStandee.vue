<script setup lang="ts">
import { MessageCircleMore, Sparkles } from 'lucide-vue-next'
import { assistantOpen } from './launcher'
import XiaoanImage from './XiaoanImage.vue'

defineProps<{ welcome?: boolean; lab?: boolean }>()
</script>

<template>
  <div class="xiaoan-standee no-print" :class="{ lab, invisible: assistantOpen }">
    <XiaoanImage />
    <span v-if="welcome" class="nameplate"><Sparkles />AI 助教小安</span>
    <button v-else type="button" aria-label="向小安提问" aria-haspopup="dialog" @click="assistantOpen = true">
      <span class="nameplate"><MessageCircleMore />{{ lab ? '问小安' : 'AI 助教小安' }}</span>
    </button>
  </div>
</template>

<style scoped>
.xiaoan-standee {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: max-content;
  --plate: #062832;
  --highlight: #72fff1;
}
.xiaoan-standee.lab {
  --plate: var(--purple);
  --highlight: #fff;
}
.lab .xiaoan-figure { filter: drop-shadow(0 6px 8px #35206526) }
.lab .nameplate { border: 0; box-shadow: 0 5px 14px #5830d63b }
.lab button:is(:focus-visible, :hover) .nameplate { background: #4726ad }
.lab button:focus-visible { outline-color: var(--purple) }
.xiaoan-figure {
  height: calc(100% - 41px);
  width: auto;
  filter: drop-shadow(0 0 2px #ecffffa6) drop-shadow(0 8px 12px #01121c55);
}
button {
  display: flex;
  cursor: pointer;
}
button::before { content: ""; position: absolute; inset: 0 }
.nameplate {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #fff;
  background: var(--plate);
  border: 1px solid var(--highlight);
  border-radius: 999px;
  box-shadow: 0 4px 14px #01121c45;
  font-size: var(--plate-font, 16px);
  line-height: 1.5;
  font-weight: 600;
  white-space: nowrap;
  padding: var(--plate-padding, 7px 18px);
}
.nameplate svg { width: 19px; height: 19px; color: var(--highlight) }
button:is(:focus-visible, :hover) .nameplate { background: #07524e }
button:focus-visible { outline: 2px solid var(--highlight); outline-offset: 4px; border-radius: 999px }
@media (max-width: 980px) {
  .xiaoan-figure { height: calc(100% - 30px) }
  .nameplate { gap: 4px; padding: var(--plate-padding, 4px 10px); font-size: var(--plate-font, 13px) }
  .nameplate svg { width: 15px; height: 15px }
}
</style>
