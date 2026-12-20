<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useFullscreen, useMediaQuery } from '@vueuse/core'
import { PopoverContent, PopoverRoot, PopoverTrigger } from 'reka-ui'
import {
  ArrowRight, ArrowUpRight, BookOpen, Building2, ChevronDown, ChevronRight, CircleUserRound, Clock3, FileCheck2,
  Fingerprint, GraduationCap, LogOut, MapPin, Maximize, Menu, Minimize, MonitorCheck, ScanEye, Scale, ShieldCheck, X,
} from 'lucide-vue-next'
import { setLauncherTarget } from '../assistant/launcher'
import { originalSceneLink, sceneLink } from './scene'
import { portalUser, signOut } from './portalSession'
import PortalLogin from './PortalLogin.vue'

const scene = computed(() => originalSceneLink())
const sceneLabels = { teacher: '皖安城教师同屏', student: '皖安城学生课堂', demo: '皖安城同屏演示' }
const library = computed(() => scene.value.replace(/#stage$/, '#cases'))
const { isFullscreen, isSupported, toggle } = useFullscreen()
const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
const menuOpen = ref(false)
const menuButton = ref<HTMLButtonElement>()
const navigation = ref<HTMLElement>()
const course = ref<HTMLElement>()
const active = ref(0)
const steps = [
  {
    title: '研判', icon: ScanEye, label: '核查授权边界', time: '17:30',
    heading: '查自己的参保进度，为什么多了一条记录？',
    task: '市民在政务大厅反映查询结果异常。对照脱敏的前台、服务和存储记录，区分已确认的事实与仍待查证的问题。',
  },
  {
    title: '抉择', icon: Scale, label: '权衡处置方案', time: '17:40',
    heading: '暂停异常查询，还是暂停全部线上办理？',
    task: '急诊备案即将截止。核实独立受理通道能否继续服务，提出小组方案，说明如何兼顾隐私保护和紧急就医。',
  },
  {
    title: '实战', icon: ShieldCheck, label: '验证防护效果', time: '17:50',
    heading: '两条防线，能否同时守住查询和权限边界？',
    task: '在脱敏样本上分别复测参数化查询和服务端权限隔离。比较各轮结果，记录仍需核查的风险与恢复条件。',
  },
  {
    title: '反思', icon: FileCheck2, label: '回访业务现场', time: '18:00',
    heading: '急件有没有受理，市民能不能得到答复？',
    task: '回到政务大厅，核对受理凭据和市民回访记录。结合业务结果重新审视最初的判断，说明哪些决定需要修正。',
  },
]
const current = computed(() => steps[active.value]!)

function selectStep(index: number) {
  active.value = index
  course.value?.scrollIntoView({ block: 'start', behavior: reduceMotion.value ? 'instant' : 'smooth' })
}
function closeMenu() {
  if (!menuOpen.value) return
  menuOpen.value = false
  menuButton.value?.focus()
}
function logout() {
  menuOpen.value = false
  active.value = 0
  signOut()
  window.scrollTo(0, 0)
}
async function toggleMenu() {
  menuOpen.value = !menuOpen.value
  if (menuOpen.value) {
    await nextTick()
    navigation.value?.querySelector('a')?.focus({ preventScroll: true })
  }
}
function onFocusOut(event: FocusEvent) {
  if (event.currentTarget instanceof HTMLElement && event.relatedTarget instanceof Node
    && !event.currentTarget.contains(event.relatedTarget)) menuOpen.value = false
}
</script>

<template>
  <div class="portal" :class="{ 'signed-out': !portalUser }" @keydown.esc="closeMenu">
    <header class="portal-head" @focusout="onFocusOut">
      <div class="portal-wrap top-row">
        <RouterLink class="brand" to="/" @click="menuOpen = false">
          <img src="/guanyuwomen/hezuohuoban/logos/安徽大学.webp" width="192" height="46" alt="安徽大学">
          <b>守护皖安</b>
        </RouterLink>
        <nav v-if="portalUser" id="portal-menu" ref="navigation" :class="{ open: menuOpen }" aria-label="首页主导航" @click="menuOpen = false">
          <RouterLink to="/" class="current">平台首页</RouterLink>
          <RouterLink to="/practice/course">课程目录</RouterLink>
          <a v-if="portalUser.role === 'teacher'" :href="library" target="_blank" rel="noopener">思政案例库</a>
          <RouterLink to="/practice/reports">实验报告</RouterLink>
          <RouterLink to="/practice/profile">成长档案</RouterLink>
        </nav>
        <div class="utilities">
          <span v-if="portalUser" :ref="setLauncherTarget" class="assistant-slot"></span>
          <span v-else class="login-heading"><Fingerprint aria-hidden="true" />统一身份登录</span>
          <button v-if="isSupported" class="screen" :title="isFullscreen ? '退出全屏' : '全屏展示'"
            :aria-label="isFullscreen ? '退出全屏' : '全屏展示'" @click="toggle()">
            <component :is="isFullscreen ? Minimize : Maximize" />
          </button>
          <PopoverRoot v-if="portalUser">
            <PopoverTrigger class="account-toggle" :aria-label="`${portalUser.label} ${portalUser.username}，账号菜单`"
              title="账号菜单" @click="menuOpen = false">
              <CircleUserRound aria-hidden="true" />
              <span>{{ portalUser.username }}<small>{{ portalUser.label }}<template v-if="portalUser.role === 'student'"> · {{ portalUser.studentId }}</template></small></span>
              <ChevronDown aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="end" :side-offset="14" aria-label="当前账号">
              <div class="account-menu">
                <strong>{{ portalUser.username }}</strong>
                <p>{{ portalUser.label }}<template v-if="portalUser.role === 'student'"> · 学号 {{ portalUser.studentId }}</template></p>
                <button type="button" @click="logout"><LogOut aria-hidden="true" />退出登录</button>
              </div>
            </PopoverContent>
          </PopoverRoot>
          <button v-if="portalUser" ref="menuButton" class="menu-toggle" :aria-expanded="menuOpen" aria-controls="portal-menu"
            :aria-label="menuOpen ? '关闭导航' : '打开导航'" @click="toggleMenu">
            <component :is="menuOpen ? X : Menu" />
          </button>
        </div>
      </div>
    </header>
    <main @click="menuOpen = false">
      <section class="city" aria-labelledby="course-title">
        <div class="panorama">
          <img src="/wanan-hefei.png" alt="以合肥天鹅湖为原型的皖安城夜景，山形光盾悬于环湖楼宇与大剧院上空" fetchpriority="high">
          <div aria-hidden="true" class="beacon"><i></i><i></i></div>
        </div>
        <div class="portal-wrap cover">
          <div class="intro">
            <p class="school"><i aria-hidden="true"></i>网络空间安全核心课程<span></span>ZH39908</p>
            <h1 id="course-title" aria-describedby="course-theme">网络攻击与<em>防护</em></h1>
            <p id="course-theme" class="motto">莫让屠龙少年成为恶龙</p>
            <div v-if="portalUser" class="gates">
              <a :href="scene" class="gate" target="_blank" rel="noopener" aria-label="进入情景平台">
                <Building2 /><span>情景平台<small>{{ sceneLabels[portalUser.role] }}</small></span><ArrowUpRight />
              </a>
              <RouterLink to="/practice" class="gate lab" aria-label="进入实战平台">
                <MonitorCheck /><span>实战平台<small>交互式攻防实训</small></span><ArrowRight />
              </RouterLink>
            </div>
            <ul v-if="portalUser" class="facts" aria-label="课程信息">
              <li><Clock3 />72 学时</li>
              <li><BookOpen />12 章</li>
              <li><GraduationCap />4 学分</li>
            </ul>
          </div>
          <PortalLogin v-if="!portalUser" />
          <div class="city-caption"><MapPin />皖安城<span></span>合肥天鹅湖意象</div>
        </div>
      </section>

      <section v-if="portalUser" ref="course" class="lesson" aria-labelledby="lesson-heading">
        <div class="portal-wrap">
          <div class="flow">
            <h2 id="lesson-heading"><small>COURSE FLOW</small>四步课堂</h2>
            <div class="steps" role="group" aria-label="课堂环节">
              <button v-for="(step, i) in steps" :key="step.title" :aria-pressed="active === i"
                aria-controls="lesson-detail" @click="selectStep(i)">
                <component :is="step.icon" />
                <span><b>{{ step.title }}</b><small>{{ step.label }}</small></span>
                <ChevronRight v-if="i !== steps.length - 1" />
              </button>
            </div>
          </div>
          <div id="lesson-detail" class="lesson-detail">
            <img src="/practice/7.jpg" alt="皖安市政务服务中心的医保服务大厅" loading="lazy">
            <div aria-live="polite">
              <p class="case-label"><span>{{ current.time }}</span>第 11 章 · 数字为民</p>
              <h3>{{ current.heading }}</h3>
              <p class="task">{{ current.task }}</p>
              <RouterLink v-if="active === 2" to="/practice/7">进入防护工作台 <ArrowRight /></RouterLink>
              <a v-else :href="sceneLink(7)" target="_blank" rel="noopener">进入九案联动课堂 <ArrowUpRight /></a>
            </div>
          </div>
          <p class="principle">以情景立界，以实战验技，以数智伴学</p>
        </div>
      </section>
    </main>
    <footer v-if="portalUser" class="portal-wrap">
      <span>安徽大学 · 网络攻击与防护</span>
      <RouterLink to="/practice/library">课程资源库<ArrowRight /></RouterLink>
    </footer>
  </div>
</template>

<style scoped src="@/features/practice/portal.css"></style>
