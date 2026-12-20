import assert from 'node:assert/strict'
import { test } from 'node:test'
import { effectScope } from 'vue'
import { initialRows, lessons, resolveLesson, validateRows } from '../src/pages/web-lab/unified/catalog.ts'
import { run, explain } from '../src/pages/web-lab/unified/model.ts'
import { courseResponse } from '../src/pages/web-lab/unified/courseResponse.ts'
import { createWorkspace, useLab, difference } from '../src/pages/web-lab/unified/useLab.ts'

const lesson = (id) => lessons.find((item) => item.id === id)
function request(id, custom = {}) {
  const rows = initialRows()
  const item = lesson(id)
  return {
    lesson: item,
    rows,
    id: rows[0].id,
    actor: rows[0].name,
    value: rows[0][item.field],
    incident: true,
    saved: false,
    ...custom,
  }
}
function execute(lab) {
  const attempt = lab.submit()
  if (attempt || !lab.staged.value) return attempt
  assert.equal(lab.result.value, undefined)
  return lab.submit()
}
function getLab(t, id, work = createWorkspace()) {
  const scope = effectScope()
  t.after(() => scope.stop())
  return scope.run(() => useLab(lesson(id), work))
}

test('eight lessons share one schema and support the old classroom bookmarks', () => {
  assert.equal(lessons.length, 8)
  assert.deepEqual(
    lessons.map((l) => l.topic),
    [...Array(4).fill('sql'), ...Array(4).fill('xss')],
  )
  for (const [old, id] of Object.entries({
    orders: 'condition',
    grades: 'stacked',
    library: 'error',
    enrollment: 'condition',
    search: 'reflected',
    board: 'stored',
    preview: 'dom',
  })) {
    assert.equal(resolveLesson(lesson(id).topic, old), lesson(id))
  }
  assert.equal(resolveLesson('sql', 'stored'), lesson('condition'))
  assert.equal(resolveLesson('xss', null), lesson('reflected'))
  assert.equal(validateRows(initialRows()), '')
  assert.match(validateRows([]), /至少/)
  assert.match(validateRows([...initialRows(), initialRows()[0]]), /重复/)
  for (const invalid of [
    { amount: 1.001 },
    { amount: NaN },
    { score: 101 },
    { score: 1.4 },
    { name: '' },
    { id: 'xx' },
  ]) {
    assert.ok(validateRows([{ ...initialRows()[0], ...invalid }]))
  }
})

for (const item of lessons) {
  test(item.id + ' · normal, unguarded and all 16 combinations', () => {
    const req = request(item.id)
    const copy = structuredClone(req)
    assert.equal(new Set(item.layers).size, 4)
    for (let mask = 0; mask < 16; mask++) {
      const layers = item.layers.filter((_, idx) => mask & (1 << idx))
      const baseline = run({ ...req, incident: false }, layers)
      assert.equal(baseline.impact, 0)
      assert.equal(baseline.stopped, false)
      const r = run(req, layers)
      assert.ok(explain(r).title)
      if (mask === 0) {
        assert.ok(r.impact > 0)
        assert.equal(explain(r).tone, 'risk')
      }
      if (mask & 1) {
        assert.equal(r.impact, 0)
        assert.equal(explain(r).tone, 'safe')
        assert.equal(r.altered, false)
        assert.equal(r.ran, false)
      }
      if (r.impact > 0) assert.notEqual(explain(r).tone, 'safe')
      assert.deepEqual(
        r.checks.filter((c) => c.on).map((c) => c.key),
        layers,
      )
      if (r.stopped) assert.ok(!r.binding && !r.ran && !r.requested && !r.shown.length)
      assert.deepEqual(req, copy)
    }
  })
  test(item.id + ' · every defense change requires a new submission', (t) => {
    const lab = getLab(t, item.id)
    lab.selectPhase('defense')
    assert.equal(lab.result.value, undefined)
    lab.toggle(item.layers[0])
    assert.equal(lab.result.value, undefined)
    assert.deepEqual(lab.metrics.value, [])
    assert.equal(execute(lab).result.impact, 0)
    assert.ok(lab.control.value.impact)
    lab.toggle(item.layers[0])
    lab.toggle(item.layers[0])
    assert.ok(lab.pending.value)
    assert.equal(lab.strategies.value[0].status, undefined)
    assert.equal(execute(lab).result.impact, 0)
    lab.checkNormal()
    assert.ok(lab.pending.value)
    assert.equal(execute(lab).result.req.incident, false)
    lab.select('B201')
    assert.ok(lab.pending.value)
    lab.selectPhase('practice')
    lab.edit({ incident: true })
    execute(lab)
    lab.edit({ value: '其他内容' })
    assert.ok(lab.pending.value)
    lab.edit({ value: ' ' })
    assert.equal(execute(lab), undefined)
    lab.selectPhase('normal')
    lab.selectPhase('practice')
    assert.ok(lab.pending.value)
  })
}

test('each default sample has a same-course comparison and a distinct report total', () => {
  for (const id of ['condition', 'second']) {
    for (const row of initialRows()) {
      const req = request(id, { id: row.id, actor: row.name, value: row[lesson(id).field] })
      if (id === 'condition') {
        assert.equal(run(req, []).foreign.length, 1)
        assert.equal(run(req, ['owner']).foreign.length, 0)
        assert.equal(run(req, ['bind']).foreign.length, 0)
      } else {
        assert.equal(run(req, []).report.excess.length, 3)
        assert.equal(
          run(req, ['owner']).shown.every((r) => r.name === row.name),
          true,
        )
        assert.equal(run(req, ['reuse']).report.excess.length, 0)
        assert.equal(run(req, ['reuse']).report.total, row.amount)
      }
    }
  }
})

test('authorization can protect records while leaving a structural problem and vice versa', () => {
  const r = run(request('condition'), ['owner'])
  assert.equal(explain(r).tone, 'safe')
  assert.equal(explain(r).query.tone, 'warn')
  assert.deepEqual(
    r.shown.map((x) => x.id),
    ['A101'],
  )
  assert.deepEqual(
    r.denied.map((x) => x.id),
    ['B201'],
  )
  const exact = request('condition', { incident: false, actor: '周宁' })
  assert.equal(run(exact, ['bind']).foreign.length, 1)
  assert.equal(run(exact, ['bind', 'owner']).shown.length, 0)
  assert.equal(explain(run(request('condition', { rows: initialRows().slice(0, 1) }), [])).tone, 'neutral')
})

test('SQL uses one intact value, while redaction and logging affect separate channels', () => {
  const r = run(request('error', { value: '高等数学' }), ['bind'])
  assert.equal(r.binding.value, r.submitted)
  assert.equal(r.binding.literal, "'高等数学（O''Brien）'")
  assert.equal(run(request('error', { value: "O'Brien", incident: false }), ['bind']).binding.literal, "'O''Brien'")
  assert.equal(r.binding.prefix + '?' + r.binding.suffix, r.binding.template)
  const hidden = run(request('error'), ['redact', 'log'])
  assert.ok(hidden.logged && hidden.error && !hidden.details.length)
  assert.equal(explain(hidden).query.tone, 'warn')
  assert.equal(run(request('error'), ['log']).details.length, 3)
})

test('course lookup distinguishes leaked diagnostics, redaction, no match and rejection', () => {
  const req = request('error')
  const exposed = courseResponse(run(req, ['log']))
  assert.equal(exposed.state, 'exposed')
  assert.equal(exposed.expected, '博学楼 302')
  assert.equal(exposed.actual, '未返回教室')
  assert.equal(exposed.badge, '泄露 3 项内部信息')
  const redacted = courseResponse(run(req, ['redact', 'log']))
  assert.equal(redacted.state, 'redacted')
  assert.equal(redacted.actual, '未返回教室')
  assert.equal(redacted.message, '暂时无法检索，请稍后重试')
  const bound = courseResponse(run(req, ['bind']))
  assert.equal(bound.state, 'empty')
  assert.equal(bound.actual, '未找到课程')
  assert.equal(courseResponse(run({ ...req, incident: false }, ['bind'])).actual, '博学楼 302')
  assert.equal(courseResponse(run({ ...req, value: '课'.repeat(25) }, ['length'])).state, 'rejected')
})

test('course comparisons follow the submitted course and deduplicate rooms, not the selected row', () => {
  const req = request('error', { value: '高等数学', actor: '陈雨' })
  const result = courseResponse(run(req, []))
  assert.equal(result.viewer, '陈雨')
  assert.equal(result.expected, '明理楼 206')
  req.rows[3].room = '明理楼 207'
  assert.equal(courseResponse(run(req, [])).expected, '明理楼 206、明理楼 207')
  assert.equal(courseResponse(run({ ...req, value: '未开设的课程' }, [])).expected, '未找到课程')
})

test('read-only rejects the change while audit alone records it', () => {
  const req = request('stacked')
  const audit = run(req, ['audit'])
  const read = run(req, ['readOnly', 'audit'])
  assert.ok(audit.written && audit.audited)
  assert.ok(read.requested && !read.written && read.audited)
  assert.equal(req.rows[0].score, 86)
  assert.equal(run(req, ['bind']).requested, false)
  assert.ok(run(req, ['format']).stopped)
})

test('the saved note belongs to the report snapshot, and binding the initial save cannot protect its reuse', () => {
  const req = request('second', { value: '新的留言' })
  const first = run(req, ['saveBind'])
  assert.ok(first.saveBinding && first.report.excess.length)
  assert.equal(first.report.total, 1396)
  assert.equal(first.report.target, 299)
  assert.equal(first.report.delta, 1097)
  const report = run({ ...req, saved: true }, ['saveBind', 'reuse'])
  assert.ok(!report.saveBinding && report.binding)
  assert.equal(report.shown.length, 1)
  assert.equal(report.shown[0].note, report.submitted)
  assert.notEqual(req.rows[0].note, report.submitted)
})

test('separate page execution, visible content, Cookie protection, and permitted formatting', () => {
  const dom = request('dom')
  const partial = run(dom, ['http'])
  assert.ok(partial.exposedId && !partial.exposedCookie)
  assert.equal(explain(partial).tone, 'warn')
  const both = run(dom, ['http', 'minimize'])
  assert.equal(both.exposed, 0)
  assert.ok(both.ran)
  assert.equal(explain(both).query.tone, 'warn')
  assert.ok(!run(dom, ['text']).ran)
  assert.ok(run(request('stored'), ['http']).fake)
  const rich = request('rich', { value: '通知 & 备注' })
  assert.equal(run(rich, ['sanitize']).html, '<b>通知 &amp; 备注</b>')
  assert.ok(run(rich, ['text']).display.includes('<b>'))
  assert.equal(run(request('reflected'), ['csp']).changed, false)
  assert.ok(run(request('reflected'), ['courseList']).stopped)
  assert.equal(run(request('reflected', { value: '其他课程', incident: false }), []).room, '没有匹配课程')
})

test('bold and italic alone cannot add a notification, even if a prior run included one', () => {
  const text = '<b>请问作业何时截止？</b><i>附注</i>'
  const plain = request('rich', { saved: true, storedNote: text, incident: true })
  const r = run(plain, [])
  assert.deepEqual(
    r.source.parts.map((x) => x.style),
    ['b', 'i'],
  )
  assert.equal(r.submitted, text)
  assert.equal(r.fake, false)
  assert.equal(r.ran, false)
  assert.equal(r.impact, 0)
  const withAside = { ...plain, storedNote: text + '<aside>教学楼临时关闭</aside>' }
  const extra = run(withAside, [])
  assert.equal(extra.ran, false)
  assert.equal(extra.noticeText, '教学楼临时关闭')
  assert.ok(extra.submitted.includes(extra.noticeText))
  assert.equal(run(withAside, ['csp']).noticeText, extra.noticeText)
  const sanitized = run(withAside, ['sanitize'])
  assert.equal(sanitized.html, text)
  assert.equal(sanitized.noticeText, '')
  assert.equal(sanitized.ran, false)
  assert.equal(run(withAside, ['text']).display, withAside.storedNote)
  for (const id of ['stored', 'second']) {
    const old = run(request(id, { storedNote: '普通留言', incident: true, saved: true }), [])
    assert.equal(old.impact, 0)
    assert.equal(old.ran, false)
    assert.equal(old.altered, false)
  }
})

test('the same request with its extra component removed has no spurious effects in any case', (t) => {
  for (const lesson of lessons) {
    const lab = getLab(t, lesson.id)
    lab.selectPhase('incident')
    const initial = lab.preview.value
    assert.ok(initial.event, lesson.id)
    const first = execute(lab).result
    assert.equal(first.submitted, initial.submitted)
    assert.ok(first.impact > 0)
    lab.switchSample()
    assert.equal(lab.result.value, undefined)
    assert.equal(lab.staged.value, undefined)
    assert.equal(lab.preview.value.submitted, initial.content)
    const clean = execute(lab).result
    assert.equal(clean.entry.id, first.entry.id)
    assert.equal(clean.impact, 0)
    assert.equal(clean.source.event, undefined)
    assert.equal(clean.ran, false)
    assert.equal(clean.altered, false)
    lab.switchSample()
    assert.equal(lab.result.value, undefined)
    assert.equal(execute(lab).result.submitted, first.submitted)
  }
})
test('custom rich text is read back verbatim and edited messages do not inherit previous notifications', (t) => {
  const lab = getLab(t, 'rich')
  lab.selectPhase('practice')
  const body = '<b>查询费用</b><i>附注</i>'
  lab.edit({ value: body + '<aside>带好凭证</aside>' })
  assert.equal(execute(lab).result.noticeText, '带好凭证')
  lab.edit({ value: body })
  const clean = execute(lab).result
  assert.equal(clean.submitted, body)
  assert.equal(clean.fake, false)
  assert.equal(clean.noticeText, '')
  lab.edit({ value: '   ' })
  assert.equal(lab.submit(), undefined)
})

test('history, saved messages, viewer, and table edits persist across topics without changing earlier trials', (t) => {
  const work = createWorkspace()
  const sql = getLab(t, 'condition', work)
  const rows = initialRows()
  rows[0].amount = 88.5
  sql.setRows(rows)
  sql.selectPhase('practice')
  sql.edit({ incident: true })
  sql.submit()
  sql.toggle('owner')
  sql.submit()
  const [second, first] = work.history.value
  assert.match(difference(first, second), /开启访问授权/)
  const xss = getLab(t, 'stored', work)
  assert.equal(xss.entry.value.amount, 88.5)
  xss.selectPhase('practice')
  xss.edit({ value: '测试'.repeat(16), incident: true })
  execute(xss)
  xss.readSaved()
  xss.edit({ actor: '陈雨' })
  xss.toggle('length')
  const copied = xss.submit().result
  assert.ok(copied.req.saved && copied.fake && !copied.stopped)
  assert.equal(copied.req.actor, '陈雨')
  xss.toggle('text')
  assert.equal(xss.submit().result.fake, false)
  const latest = work.history.value[0]
  xss.setRows(initialRows().slice(1))
  assert.ok(xss.pending.value)
  assert.deepEqual(xss.enabled.value, ['length', 'text'])
  assert.ok(!xss.currentPost.value)
  assert.equal(first.result.req.rows[0].amount, 88.5)
  assert.match(difference(first, latest), /案例/)
  xss.restore(latest)
  assert.ok(xss.pending.value && xss.usingSaved.value)
  assert.equal(xss.entry.value.amount, 88.5)
  assert.equal(xss.submit().result.fake, false)
})
