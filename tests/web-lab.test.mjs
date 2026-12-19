// node --test tests/web-lab.test.mjs (Node 24)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { courses, usePlatform } from '../src/pages/web-lab/platform.ts'
import { platformPath, securityRoutes, topicFromQuery } from '../src/pages/web-lab/routes.ts'
import { storageKey as sqlKey } from '../src/pages/sql-lab/lesson.ts'
import { storageKey as xssKey } from '../src/pages/xss-lab/useXssLab.ts'

function open(t, initial = []) {
  const saved = new Map(initial)
  globalThis.window = { localStorage: {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  } }
  t.after(() => { delete globalThis.window })
  return { lab: usePlatform(), saved }
}

test('combined route and legacy URLs preserve bookmarks and open the right subject', async () => {
  // Replace the lazy Vue view only. Use the real redirects and router matching.
  const routes = securityRoutes.map(r => r.component ? { ...r, component: {} } : r)
  const router = createRouter({ history: createMemoryHistory(), routes })
  for (const [url, target] of [
    ['/solution/sql-injection?from=course#top', 'sql'],
    ['/solution/xss-attack?from=course#top', 'xss'],
    ['/solution/sql-injection?from=course&topic=xss#top', 'sql'],
  ]) {
    await router.push(url)
    const route = router.currentRoute.value
    assert.equal(route.path, platformPath)
    assert.equal(route.query.from, 'course')
    assert.equal(route.hash, '#top')
    assert.equal(topicFromQuery(route.query.topic), target)
  }
  assert.equal(topicFromQuery('unknown'), 'sql')
})

test('maps old results onto the curated course and archives non-featured scores', async t => {
  const { lab, saved } = open(t, [
    [sqlKey, JSON.stringify({ version:4, active:'authors-scope', best:{'authors-scope':75} })],
    [xssKey, JSON.stringify({ active:'search-change', drafts:{'search-change':{step:1,answer:null,best:0}} })],
    ['unrelated','keep'],
  ])
  assert.equal(lab.total,6)
  assert.deepEqual(lab.counts.value,{sql:0,xss:1})
  assert.equal(lab.completed.value,1)
  assert.equal(lab.sqlState.value.id,'books-scope')
  assert.equal(lab.history.value.find(l=>l.label.includes('茶馆')).score,75)
  assert.equal(lab.xssState.value.step,1)
  lab.show('xss',2)
  lab.answer('xss',lab.xssState.value.correct)
  await nextTick()
  assert.equal(saved.get('unrelated'),'keep')
  assert.equal(JSON.parse(saved.get(sqlKey)).best['authors-scope'],75)
  assert.equal(usePlatform().items.value.xss[0].best,100)
  assert.equal(lab.completed.value,1)
})

test('six guided cases advance independently of optional quiz results', async t => {
  const { lab } = open(t)
  let item = {course:'sql', id:lab.sqlState.value.id}
  for (let i = 0; i < lab.total; i++) {
    const {course, id} = item
    assert.equal(course,i < 3 ? 'sql' : 'xss')
    lab.select(course,id,true)
    const state = course === 'sql' ? lab.sqlState : lab.xssState
    assert.equal(state.value.id,id)
    lab.answer(course,0)
    assert.equal(state.value.answer,null)
    lab.show(course,2)
    assert.equal(lab.completed.value,i)
    lab.log.get(course,id).completed = true
    assert.equal(lab.completed.value,i+1)
    if (i%2) lab.answer(course,state.value.correct)
    assert.equal(lab.completed.value,i+1)
    item = lab.next(course)
  }
  assert.equal(item,undefined)
  lab.retry('xss',true)
  assert.equal(lab.xssState.value.step,0)
  assert.equal(lab.sqlState.value.step,2)
  await nextTick()
  assert.equal(usePlatform().completed.value,6)
})

test('sandbox controls remain separate and cannot change grades or persist practice text', async t => {
  const { lab, saved } = open(t)
  for (const {id} of courses) {
    lab.show(id,1)
    lab.setMode(id,true)
    lab.select(id,lab.items.value[id][4].id)
    lab.show(id,2)
    lab.answer(id,0)
    lab.retry(id,true)
  }
  lab.practice.text = '仅在预览中展示的示例'
  lab.sandboxTarget.value = 2
  assert.equal(lab.sqlState.value.step,2)
  assert.equal(lab.xssState.value.step,2)
  assert.equal(lab.completed.value,0)
  lab.select('sql',lab.items.value.sql[3].id,true)
  assert.equal(lab.sqlState.value.free,false)
  assert.equal(lab.xssState.value.free,true)
  assert.equal(lab.practice.text,'仅在预览中展示的示例')
  await nextTick()
  assert.ok(!JSON.stringify([...saved]).includes(lab.practice.text))
  assert.equal(usePlatform().xssState.value.step,1)
})
