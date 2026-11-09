<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { usePreferredReducedMotion, useRafFn } from '@vueuse/core'
import { ArrowRight, Pause, Play } from 'lucide-vue-next'

const paused = shallowRef(false)
const motionPreference = usePreferredReducedMotion()
const reducedMotion = computed(() => motionPreference.value === 'reduce')

// Motion Prompt #165 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#165
// Port its 511px waves to the hero's bottom band. The source's y=100/110 becomes y=22/32.
function wavePath(
  base: number,
  amplitude: number,
  wavelength: number,
  phase: number,
  secondAmplitude: number,
  secondWavelength: number,
  secondPhase: number,
) {
  let path = 'M0 69'
  for (let x = 0; x <= 512; x += 4) {
    const y = base
      + amplitude * Math.sin(2 * Math.PI * x / wavelength + phase)
      + secondAmplitude * Math.sin(2 * Math.PI * x / secondWavelength + secondPhase)
    path += `L${x} ${y.toFixed(3)}`
  }
  return `${path}L512 69Z`
}

const backPath = shallowRef(wavePath(22, 8, 260, 1, 4, 130, 0))
const frontPath = shallowRef(wavePath(32, 9, 300, 0, 3.5, 110, .5))
let elapsed = 0
const { pause, resume } = useRafFn(({ delta }) => {
  elapsed = (elapsed + delta) % 4700
  const phase = 2 * Math.PI * elapsed / 4700
  backPath.value = wavePath(22, 8, 260, phase + 1, 4, 130, -2 * phase)
  frontPath.value = wavePath(32, 9, 300, -phase, 3.5, 110, 2 * phase + .5)
}, { immediate: false })

watch([paused, reducedMotion], ([isPaused, isReduced]) => {
  if (isPaused || isReduced) pause()
  else resume()
}, { immediate: true })
</script>

<template>
  <header class="sim-catalog-hero">
    <div class="sim-hero-art" aria-hidden="true">
      <img src="/simulation-illustrations/catalog/quote-desk.webp" alt="" fetchpriority="high" />
    </div>
    <svg class="sim-hero-waves" viewBox="0 0 511 68" preserveAspectRatio="none" aria-hidden="true">
      <path class="sim-hero-wave-back" :d="backPath" />
      <path class="sim-hero-wave-front" :d="frontPath" />
    </svg>
    <div class="sim-hero-copy">
      <h1>案例实验</h1>
      <p>选一个案例，核查 AI 的回答和操作。</p>
      <a href="#simulation-cases" class="sim-primary">
        浏览案例 <ArrowRight aria-hidden="true" :size="18" />
      </a>
    </div>
    <button
      class="sim-hero-motion"
      type="button"
      :aria-label="reducedMotion ? '横幅静态模式' : paused ? '继续横幅动效' : '暂停横幅动效'"
      :title="reducedMotion ? '已按系统设置减少动态效果' : paused ? '继续横幅动效' : '暂停横幅动效'"
      :disabled="reducedMotion"
      @click="paused = !paused"
    >
      <Play v-if="paused" aria-hidden="true" :size="15" />
      <Pause v-else aria-hidden="true" :size="15" />
    </button>
  </header>
</template>
