<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, CircleAlert, Eye, EyeOff, GraduationCap, LockKeyhole, MonitorPlay, Presentation, UserRound } from 'lucide-vue-next'
import { signIn, type PortalRole } from './portalSession'

const roles = {
  teacher: { label: '教师登录', account: '教师账号', icon: Presentation },
  student: { label: '学生登录', account: '学生账号或学号', icon: GraduationCap },
  demo: { label: '演示登录', account: '演示账号', icon: MonitorPlay },
} as const
const role = ref<PortalRole>('teacher')
const accountLabel = computed(() => roles[role.value].account)
const username = ref('')
const password = ref('')
const visible = ref(false)
const error = ref('')
const accountInput = ref<HTMLInputElement>()
const passwordInput = ref<HTMLInputElement>()

function selectRole(next: PortalRole) {
  if (role.value === next) return
  role.value = next
  username.value = password.value = error.value = ''
  visible.value = false
}

function submit() {
  if (!username.value.trim()) {
    error.value = `请输入${accountLabel.value}`
    accountInput.value?.focus()
  } else if (!password.value) {
    error.value = '请输入密码'
    passwordInput.value?.focus()
  } else if (!signIn(role.value, username.value, password.value)) {
    error.value = '登录信息不正确，请核对身份、账号和密码'
    passwordInput.value?.select()
  } else {
    window.scrollTo(0, 0)
  }
}
</script>

<template>
  <form aria-label="统一登录" novalidate @submit.prevent="submit" @input="error = ''">
    <div class="roles" role="group" aria-label="登录身份">
      <button v-for="(item, id) in roles" :key="id" type="button" :aria-pressed="role === id"
        @click="selectRole(id)">
        <component :is="item.icon" aria-hidden="true" />{{ item.label }}
      </button>
    </div>
    <div class="entry">
      <UserRound aria-hidden="true" />
      <input ref="accountInput" v-model="username" name="username" type="text" autocomplete="username"
        :aria-label="accountLabel" :placeholder="`请输入${accountLabel}`" autocapitalize="none" spellcheck="false" required>
    </div>
    <div class="entry">
      <LockKeyhole aria-hidden="true" />
      <input ref="passwordInput" v-model="password" name="password" :type="visible ? 'text' : 'password'"
        autocomplete="current-password" aria-label="密码" placeholder="请输入密码" required>
      <button type="button" :aria-label="visible ? '隐藏密码' : '显示密码'" :title="visible ? '隐藏密码' : '显示密码'"
        @click="visible = !visible"><EyeOff v-if="visible" /><Eye v-else /></button>
    </div>
    <button class="submit" type="submit">登录<ArrowRight aria-hidden="true" /></button>
    <p role="alert"><CircleAlert v-if="error" aria-hidden="true" />{{ error }}</p>
  </form>
</template>

<style scoped>
form { width: min(436px, 42vw); margin-top: 38px; text-align: left }
button, .entry, p { display: flex; align-items: center; gap: 10px }
button { cursor: pointer; justify-content: center; transition: background-color .18s, color .18s }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px }
svg { flex-shrink: 0; width: 21px; height: 21px; stroke-width: 1.8 }
.roles {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 4px; margin-bottom: 20px;
  border: 1px solid var(--line); background: #f1f6fc; border-radius: 7px;
}
.roles button { height: 42px; gap: 7px; border-radius: 4px; color: var(--mist); font-weight: 600; white-space: nowrap }
.roles button:hover, .entry button:hover { color: var(--deep) }
.roles [aria-pressed=true] { color: var(--accent); background: var(--ground); box-shadow: inset 0 0 0 1px var(--edge), 0 2px 4px #1439410e }
.entry {
  height: 54px; padding-inline: 17px 5px; color: #587583; gap: 14px;
  background: var(--ground); border: 1px solid #aec3cc; border-radius: 6px;
}
.entry + .entry { margin-top: 15px }
.entry:focus-within { border-color: var(--accent); color: var(--accent); box-shadow: 0 0 0 3px var(--lit) }
input { min-width: 0; flex: 1; height: 100%; color: var(--ink); box-shadow: none; outline: none; font-size: 16px }
input::placeholder { color: #647884 }
.entry button { width: 44px; height: 42px; border-radius: 4px }
.submit {
  position: relative; height: 54px; width: 100%; margin-top: 24px;
  background: var(--accent); color: #fff; font-weight: 700; font-size: 18px; gap: 12px;
  clip-path: polygon(0 0, calc(100% - 13px) 0, 100% 13px, 100% 100%, 13px 100%, 0 calc(100% - 13px));
}
.submit:hover, .submit:focus-visible { background: var(--deep) }
.submit:focus-visible { box-shadow: inset 0 0 0 3px var(--edge) }
.submit:active { background: #083b79 }
.submit svg { stroke-width: 2.2 }
p { margin-top: 6px; min-height: 26px; font-size: 14px; color: #b42721; gap: 6px }
p:not(:empty) { width: fit-content; background: var(--ground); box-shadow: 0 0 8px 4px var(--ground) }
p svg { width: 16px; height: 16px }
@media (max-width: 980px), (max-height: 760px), (max-width: 1100px) and (max-aspect-ratio: 1/1) {
  form { margin-top: 26px }
  .roles { margin-bottom: 15px }
  .roles button { height: 38px }
  .entry, .submit { height: 48px }
  .entry + .entry { margin-top: 12px }
  .submit { margin-top: 18px }
}
@media (max-width: 760px), (max-width: 1100px) and (max-aspect-ratio: 1/1) {
  form { width: min(89%, 420px); margin: 10px auto 0 }
  p { font-size: 13px }
}
@media (max-width: 410px), (min-width: 761px) and (max-width: 870px) {
  .roles button { gap: 5px; font-size: 14px }
  .roles svg { width: 18px; height: 18px }
}
@media (max-width: 760px) and (max-height: 620px) {
  form { margin-top: 3px }
  .roles { margin-bottom: 12px }
  .submit { margin-top: 14px }
}
</style>
