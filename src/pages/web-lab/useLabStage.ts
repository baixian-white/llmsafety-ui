import { computed, onMounted, ref } from 'vue'
import { useMutationObserver, useWindowSize } from '@vueuse/core'

// Only reserve the navigation height. Let CSS size text and cards in real pixels.
// Only manual hiding frees space. Reacting to scroll hiding would cause resize loops.
export function useLabStage() {
  const { width, height } = useWindowSize()
  const nav = ref<HTMLElement | null>(null)
  const top = ref(56)

  function measure() {
    const header = nav.value
    top.value = header?.classList.contains('navbar-manually-hidden') ? 0 : header?.offsetHeight || 56
  }
  onMounted(() => {
    nav.value = document.querySelector('header.fixed')
    measure()
  })
  useMutationObserver(nav, measure, { attributes: true, attributeFilter: ['class'] })

  const stageStyle = computed(() => {
    if (width.value < 1024 || height.value < 670) return undefined
    return { '--nav-height': top.value + 'px' }
  })
  return stageStyle
}
