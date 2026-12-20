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
button:focus-visible { outline: 2px solid var(--cyan); outline-offset: 3px }
svg { flex-shrink: 0; width: 21px; height: 21px; stroke-width: 1.8 }
.roles {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 4px; margin-bottom: 20px;
  border: 1px solid #8ad3dc47; background: #03181ff5; border-radius: 7px;
}
.roles button { height: 42px; gap: 7px; border-radius: 4px; color: #bfced2; font-weight: 600; white-space: nowrap }
.roles button:hover, .entry button:hover { color: white }
.roles [aria-pressed=true] { color: var(--cyan); background: #0b4149; box-shadow: inset 0 0 0 1px #55dfda63 }
.entry {
  height: 54px; padding-inline: 17px 5px; color: #93bdc2; gap: 14px;
  background: #021a22f5; border: 1px solid #8ad3dc70; border-radius: 6px;
}
.entry + .entry { margin-top: 15px }
.entry:focus-within { border-color: var(--cyan); color: var(--cyan); box-shadow: 0 0 0 3px #65f5eb1c }
input { min-width: 0; flex: 1; height: 100%; color: white; box-shadow: none; outline: none; font-size: 16px }
input::placeholder { color: #abc1c7 }
.entry button { width: 44px; height: 42px; border-radius: 4px }
.submit {
  position: relative; height: 54px; width: 100%; margin-top: 24px;
  background: var(--cyan); color: #03242a; font-weight: 700; font-size: 18px; gap: 12px;
  clip-path: polygon(0 0, calc(100% - 13px) 0, 100% 13px, 100% 100%, 13px 100%, 0 calc(100% - 13px));
}
.submit:hover, .submit:focus-visible { background: #a3fff8 }
.submit:focus-visible { box-shadow: inset 0 0 0 3px #087671 }
.submit:active { background: #42d6cc }
.submit svg { stroke-width: 2.2 }
p { margin-top: 6px; min-height: 26px; font-size: 14px; color: #ffb8a8; gap: 6px; text-shadow: 0 1px 4px #001516 }
p:not(:empty) { background: #07171ef2; box-shadow: 0 0 9px 5px #07171ef2 }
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
  form { width: min(89%, 420px); margin: -8px auto 0 }
  p { font-size: 13px }
}
@media (max-width: 410px), (min-width: 761px) and (max-width: 870px) {
  .roles button { gap: 5px; font-size: 14px }
  .roles svg { width: 18px; height: 18px }
}
</style>
