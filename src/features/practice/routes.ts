import type { RouteRecordRaw } from 'vue-router'

export const practiceRoutes: RouteRecordRaw[] = [{
  path: '/',
  name: 'Portal',
  component: () => import('./CoursePortal.vue'),
  meta: { portal: true },
}, {
  path: '/practice',
  component: () => import('./PracticeLayout.vue'),
  meta: { practice: true },
  children: [
    { path: '', name: 'Home', meta: { title: '实战中心' }, component: () => import('./PracticeHome.vue') },
    { path: ':id([1-9])', name: 'PracticeCase', meta: { title: '防护工作台' }, component: () => import('./PracticeRun.vue') },
    { path: 'course', name: 'Course', meta: { title: '课程目录' }, component: () => import('./CourseIndex.vue') },
    { path: 'reports/:id([1-9])?', name: 'Reports', meta: { title: '实验报告' }, component: () => import('./Reports.vue') },
    { path: 'profile', name: 'Profile', meta: { title: '成长档案' }, component: () => import('./Profile.vue') },
    { path: 'library', name: 'Library', meta: { title: '资源库' }, component: () => import('./Library.vue') },
  ],
}]
