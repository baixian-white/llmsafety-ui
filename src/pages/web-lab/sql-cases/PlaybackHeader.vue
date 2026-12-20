<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight, Database, Monitor, Pause, Play, RotateCcw } from 'lucide-vue-next'
const props = defineProps<{ playing: boolean; step: number; blocked: boolean; browser?: boolean; heading?: string }>()
const emit = defineEmits<{ play: []; pause: []; seek: [step: number] }>()
const label = computed(() => props.playing ? '暂停' : props.step === 3 ? '重播过程' : '继续')
</script>
<template>
  <div class="line top-line">
    <h2><component :is="browser ? Monitor : Database" />{{ heading ?? (browser ? '页面处理过程' : '查询过程') }}</h2>
    <div class="player" v-if="!blocked">
      <button aria-label="上一步" :disabled="step === 1" @click="emit('seek', step - 1)"><ChevronLeft /></button>
      <button class="play" @click="playing ? emit('pause') : emit('play')">
        <component :is="playing ? Pause : step === 3 ? RotateCcw : Play"/>{{ label }}
      </button>
      <span>{{ step }} / 3</span>
      <button aria-label="下一步" :disabled="step === 3" @click="emit('seek', step + 1)"><ChevronRight /></button>
    </div>
  </div>
</template>
<style scoped src="./trace.css"></style>
