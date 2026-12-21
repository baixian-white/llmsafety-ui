import { ref, shallowRef, type ComponentPublicInstance } from 'vue'

// A lesson can host the global assistant button without remounting the conversation.
export const launcherTarget = shallowRef<HTMLElement | null>(null)
export const assistantOpen = ref(false)
export function setLauncherTarget(el: Element | ComponentPublicInstance | null) {
  launcherTarget.value = el instanceof HTMLElement ? el : null
}
