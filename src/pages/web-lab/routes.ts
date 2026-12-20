import type { LocationQuery, RouteLocationGeneric, RouteRecordRaw } from 'vue-router'

export const platformName = 'Web攻击测试平台'
export const platformPath = '/solution/sql-xss'
export const topicFromQuery = (topic: LocationQuery[string] | undefined) => topic === 'xss' ? 'xss' : 'sql'

function redirectTo(topic: 'sql' | 'xss') {
  return (to: RouteLocationGeneric) => {
    const query = { ...to.query }
    if (topic === 'xss') query.topic = 'xss'
    else delete query.topic
    return { path: platformPath, query, hash: to.hash }
  }
}

export const securityRoutes: RouteRecordRaw[] = [
  { path: platformPath, name: platformName, component: () => import('./SecurityLab.vue') },
  {
    path: `${platformPath}/classroom`, name: 'CampusClassroom',
    meta: { classroom: true, title: '校园活动报名复核' },
    component: () => import('./CampusClassroom.vue'),
  },
  { path: '/solution/sql-injection', name: 'SQL 注入测试平台', redirect: redirectTo('sql') },
  { path: '/solution/xss-attack', name: 'XSS 攻击测试平台', redirect: redirectTo('xss') },
]
