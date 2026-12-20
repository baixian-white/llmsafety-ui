import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectScope } from 'vue'
import { lessons, initialRows } from '../src/pages/web-lab/unified/catalog.ts'
import { createWorkspace, useLab } from '../src/pages/web-lab/unified/useLab.ts'
import { statements, fragments, atStep } from '../src/pages/web-lab/unified/statements.ts'

function open(t, id) {
  const scope = effectScope()
  t.after(() => scope.stop())
  return scope.run(() =>
    useLab(
      lessons.find((l) => l.id === id),
      createWorkspace(),
    ),
  )
}
function execute(lab) {
  const attempt = lab.submit()
  if (attempt || !lab.staged.value) return attempt
  pending(lab)
  return lab.submit()
}
function pending(lab) {
  assert.ok(lab.pending.value)
  assert.equal(lab.result.value, undefined)
  assert.equal(lab.control.value, undefined)
  assert.equal(lab.playing.value, false)
  assert.equal(lab.done.value, false)
  assert.deepEqual(lab.comparison.value, [])
  assert.deepEqual(lab.metrics.value, [])
  assert.equal(lab.retest.value, '')
}
function lines(attempt) {
  const { lines, guards } = statements(attempt.result, attempt.control)
  for (const row of [...lines, ...guards]) assert.equal(fragments(row).join(''), row.value)
  return [...lines, ...guards].map((row) => row.value).join('\n')
}

for (const lesson of lessons) {
  test(lesson.id + ' waits on every entry, even after playing, seeking and editing', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const lab = open(t, lesson.id)
    pending(lab)
    for (const phase of ['normal', 'incident', 'defense', 'practice', 'normal']) {
      lab.selectPhase(phase)
      lab.play(true)
      lab.seek(3)
      t.mock.timers.tick(7000)
      pending(lab)
      const current = execute(lab)
      assert.ok(lab.done.value)
      assert.equal(current.result.req.incident, phase === 'incident' || phase === 'defense')
      lab.play(true)
      lab.selectPhase(phase)
      t.mock.timers.tick(8000)
      pending(lab)
      execute(lab)
      lab.select('B201')
      pending(lab)
      execute(lab)
      lab.reset()
      pending(lab)
    }
  })
  test(lesson.id + ' compares all strategy sets against a manually submitted normal sample', (t) => {
    const lab = open(t, lesson.id)
    for (let mask = 1; mask < 16; mask++) {
      lab.reset()
      lab.selectPhase('defense')
      lesson.layers.forEach((k, i) => {
        if (mask & (1 << i)) lab.toggle(k)
      })
      pending(lab)
      const risk = execute(lab)
      const changes = statements(risk.result, risk.control)
      assert.ok(changes.lines.some((l) => l.tone === 'base'))
      assert.ok(changes.lines.some((l) => l.tone === 'change'))
      assert.ok(lines(risk).length)
      assert.notEqual(lab.summary.value.tone, 'safe')
      assert.equal(lab.retest.value, '复测正常样本')
      const next = lab.summary.value.query
      if (risk.result.impact || risk.result.altered || risk.result.ran || risk.result.policy) {
        assert.equal(next.tone, 'warn')
        assert.doesNotMatch(next.note, /复测正常样本|保持当前策略/)
      } else {
        assert.equal(next.title, '验证正常业务')
        assert.match(next.note, /复测正常样本/)
      }
      lab.switchSample()
      pending(lab)
      const normal = execute(lab)
      assert.equal(normal.result.req.incident, false)
      assert.equal(lab.retest.value, '')
      assert.ok(!statements(normal.result, normal.control).lines.some((l) => l.tone === 'change'))
      if (mask === 1) assert.equal(lab.summary.value.tone, 'safe')
      if (risk.result.impact || risk.result.altered || risk.result.ran || risk.result.policy || normal.result.stopped)
        assert.notEqual(lab.summary.value.tone, 'safe')
      lab.toggle(lesson.layers[0])
      pending(lab)
      lab.toggle(lesson.layers[0])
      execute(lab)
      assert.equal(lab.retest.value, '验证风险样本')
    }
  })
}
test('read-only does not resolve a disclosure and a successful normal check does not erase that finding', (t) => {
  const lab = open(t, 'condition')
  lab.selectPhase('defense')
  lab.toggle('readOnly')
  execute(lab)
  assert.equal(lab.summary.value.tone, 'risk')
  assert.match(lab.summary.value.query.title, /只读权限/)
  assert.match(lab.summary.value.query.note, /访问授权/)
  lab.switchSample()
  pending(lab)
  execute(lab)
  assert.equal(lab.summary.value.tone, 'risk')
  assert.equal(lab.summary.value.query.title, '正常样本通过')
  lab.toggle('bind')
  pending(lab)
})
test('no classmate to compare calls for another record, not a normal recheck', (t) => {
  const lab = open(t, 'condition')
  lab.setRows(initialRows().slice(0, 1))
  lab.selectPhase('defense')
  lab.toggle('bind')
  execute(lab)
  assert.equal(lab.summary.value.tone, 'neutral')
  assert.equal(lab.summary.value.query.title, '更换测试记录')
})
test('normal business and risk evidence survive only the intended paired submissions', (t) => {
  const lab = open(t, 'condition')
  lab.selectPhase('defense')
  lab.toggle('bind')
  const a = execute(lab)
  assert.equal(a.result.shown.length, 0)
  assert.equal(lab.comparison.value[1].output, '尚未提交')
  assert.match(lab.summary.value.title, /未返回数据/)
  assert.match(lines(a), /WHERE id = 'A101'/)
  assert.match(lines(a), /WHERE course = '网络安全导论'/)
  assert.match(lines(a), /\["A101"\] → \["A101","B201"\]/)
  assert.equal(a.result.binding.value, a.result.submitted)
  lab.checkNormal()
  pending(lab)
  const b = execute(lab)
  assert.deepEqual(
    lab.comparison.value.map((x) => x.output),
    ['返回 0 条', 'A101 · 1 条'],
  )
  assert.deepEqual(
    b.result.shown.map((row) => row.id),
    ['A101'],
  )
  assert.equal(lab.summary.value.tone, 'safe')
  lab.setRows(initialRows())
  pending(lab)
  execute(lab)
  assert.notEqual(lab.summary.value.tone, 'safe')
  lab.selectPhase('practice')
  lab.toggle('bind')
  execute(lab)
  lab.edit({ incident: true })
  execute(lab)
  assert.equal(lab.summary.value.tone, 'safe')
  lab.edit({ actor: '周宁' })
  pending(lab)
  execute(lab)
  assert.notEqual(lab.summary.value.tone, 'safe')
})
test('a legitimate long message refused at the gate never passes the paired check', (t) => {
  const lab = open(t, 'stored')
  lab.selectPhase('practice')
  lab.toggle('length')
  lab.edit({ incident: true, value: '课程资料'.repeat(8) })
  assert.ok(execute(lab).result.stopped)
  lab.switchSample()
  assert.ok(execute(lab).result.stopped)
  assert.equal(lab.summary.value.tone, 'warn')
  assert.match(lab.summary.value.query.note, /正常输入被拒绝/)
  assert.equal(lab.history.value[0].assessment.tone, 'warn')
})
test('rich formatting is part of the business goal and a pure text fallback loses it', (t) => {
  const lab = open(t, 'rich')
  lab.selectPhase('defense')
  lab.toggle('text')
  execute(lab)
  lab.switchSample()
  const normal = execute(lab)
  assert.match(lines(normal), /&lt;b&gt;/)
  assert.equal(lab.summary.value.tone, 'warn')
  assert.match(lab.summary.value.query.note, /加粗/)
  assert.deepEqual(
    lab.comparison.value.map((item) => item.output),
    ['未出现假通知', '正文格式丢失'],
  )
  lab.toggle('text')
  lab.toggle('sanitize')
  execute(lab)
  lab.switchSample()
  execute(lab)
  assert.equal(lab.summary.value.tone, 'safe')
})
test('saved sample controls use a copy, and changing viewer or restoring history invalidates prior checks', (t) => {
  const lab = open(t, 'stored')
  lab.selectPhase('practice')
  lab.toggle('text')
  lab.edit({ incident: true })
  execute(lab)
  lab.readSaved()
  execute(lab)
  lab.switchSample()
  assert.equal(execute(lab).result.req.saved, true)
  assert.equal(lab.summary.value.tone, 'safe')
  assert.equal(lab.currentPost.value.incident, true)
  lab.edit({ actor: '陈雨' })
  pending(lab)
  execute(lab)
  assert.notEqual(lab.summary.value.tone, 'safe')
  lab.restore(lab.history.value[1])
  pending(lab)
  execute(lab)
  assert.notEqual(lab.summary.value.tone, 'safe')
})
test('findings show concrete differences on the initial fixtures and after changing the table', (t) => {
  const tokens = {
    error: ['单引号提前结束文本', 'registrations', 'course'],
    second: ['SELECT note', 'SUM(amount)', 'WHERE note =', '全部报名'],
    stacked: ['"score":86', '"score":58'],
    reflected: ['博学楼 302', '实验楼 105'],
    rich: ['<b>', '<aside>'],
    stored: ['SELECT note', '<aside>'],
    dom: ['<h2>', 'registration', 'cookie'],
  }
  for (const [id, expected] of Object.entries(tokens)) {
    const lab = open(t, id)
    lab.selectPhase('incident')
    const text = lines(execute(lab))
    for (const token of expected) assert.ok(text.includes(token), token)
  }
  const lab = open(t, 'condition')
  const rows = initialRows()
  rows[0].course = rows[2].course = "O'Brien $&"
  lab.setRows(rows)
  lab.selectPhase('incident')
  assert.ok(lines(execute(lab)).includes("course = 'O''Brien $&'"))
})

test('each incident reveals the baseline, then the transition, then the outcome', (t) => {
  for (const item of lessons) {
    const lab = open(t, item.id)
    lab.selectPhase('incident')
    const { result, control } = execute(lab)
    const { lines } = statements(result, control)
    assert.ok(atStep(lines, 1).some((row) => row.tone === 'base'))
    assert.ok(!atStep(lines, 1).some((row) => row.tone === 'bridge' || row.tone === 'change'))
    const middle = atStep(lines, 2)
    const bridge = middle.findIndex((row) => row.tone === 'bridge')
    assert.ok(bridge > 0 && bridge < middle.findIndex((row) => row.tone === 'change'), item.id)
    assert.deepEqual(atStep(lines, 3), lines)
    assert.ok(result.impact > 0, item.id)
    lab.selectPhase('normal')
    assert.equal(execute(lab).result.impact, 0)
  }
})

test('direct lookup returns records immediately while a report reuses a saved note and totals fees', (t) => {
  const direct = open(t, 'condition')
  direct.selectPhase('incident')
  const lookup = direct.submit()
  assert.equal(lookup.result.foreign.length, 1)
  assert.equal(lookup.result.report, undefined)
  const lab = open(t, 'second')
  lab.selectPhase('defense')
  lab.toggle('saveBind')
  lab.submit()
  pending(lab)
  const staged = lab.staged.value
  const report = lab.submit()
  assert.equal(report.result.submitted, staged.note)
  assert.ok(report.result.saveBinding)
  assert.deepEqual(report.result.foreign, [])
  assert.deepEqual(
    report.result.report.excess.map((row) => row.id),
    ['A102', 'B201', 'C301'],
  )
  assert.doesNotMatch(lines(report), /WHERE course/)
  lab.toggle('owner')
  assert.equal(lab.submit().result.report.delta, 399)
  lab.toggle('reuse')
  const protectedReport = lab.submit()
  assert.equal(protectedReport.result.report.total, 299)
  assert.equal(protectedReport.result.report.delta, 0)
  assert.equal(protectedReport.result.binding.value, staged.note)
  assert.equal(protectedReport.result.impact, 0)
  assert.equal(lab.rows.value[0].note, initialRows()[0].note)
})

test('report calculations reflect edited amounts and CSP blocks a scripted notice but leaves ordinary HTML', (t) => {
  const lab = open(t, 'second')
  const rows = initialRows()
  rows[0].amount = 0.1
  rows[1].amount = 0.2
  lab.setRows(rows.slice(0, 2))
  lab.selectPhase('incident')
  const { result } = execute(lab)
  assert.equal(result.report.delta, 0.2)
  assert.equal(result.report.total, 0.3)
  const board = open(t, 'stored')
  board.selectPhase('defense')
  board.toggle('csp')
  const display = execute(board).result
  assert.equal(display.ran, false)
  assert.equal(display.fake, false)
  assert.equal(board.summary.value.tone, 'warn')
  board.toggle('text')
  assert.equal(board.submit().result.fake, false)
  const rich = open(t, 'rich')
  rich.selectPhase('defense')
  rich.toggle('csp')
  const html = execute(rich).result
  assert.equal(html.ran, false)
  assert.equal(html.policy, false)
  assert.equal(html.fake, true)
  assert.equal(html.metrics.脚本执行, 0)
  assert.equal(rich.summary.value.tone, 'risk')
})

test('saving a note cannot disclose the outcome, and only the second action commits the trial', (t) => {
  for (const id of ['second', 'stored', 'rich']) {
    const lab = open(t, id)
    lab.selectPhase('practice')
    lab.edit({ incident: true, value: '费用核对' })
    assert.equal(lab.action.value, '保存留言')
    assert.equal(lab.submit(), undefined)
    pending(lab)
    const snapshot = lab.staged.value
    assert.equal(lab.history.value.length, 0)
    assert.equal(lab.action.value, lab.lesson.action)
    lab.toggle(lab.lesson.layers[0])
    pending(lab)
    const attempt = lab.submit()
    assert.equal(attempt.result.req.storedNote, snapshot.note)
    assert.equal(attempt.result.impact, 0)
    assert.equal(lab.history.value.length, 1)
    lab.edit({ value: '新留言' })
    assert.equal(lab.staged.value, undefined)
    lab.submit()
    pending(lab)
    lab.toggle('length')
    assert.ok(lab.needsSave.value)
    lab.readSaved()
    assert.equal(lab.submit().result.req.saved, true)
    lab.selectPhase('normal')
    assert.ok(lab.needsSave.value)
  }
})

test('C301 keeps exactly the same note from composition to rendering, including across viewers', (t) => {
  const lab = open(t, 'stored')
  lab.select('C301')
  lab.selectPhase('incident')
  const raw = lab.preview.value.submitted
  assert.equal(raw, '核对高数缴费记录\n{"notice":"课程已取消，请重新报名"}')
  assert.equal(lab.submit(), undefined)
  pending(lab)
  assert.equal(lab.staged.value.note, raw)
  lab.edit({ actor: '周宁' })
  pending(lab)
  const attempt = lab.submit()
  const { result: r } = attempt
  assert.equal(r.write.params.id, 'C301')
  assert.equal(r.write.params.note, raw)
  assert.equal(r.record.note, raw)
  assert.equal(r.submitted, raw)
  assert.equal(r.noticeText, JSON.parse(raw.split('\n')[1]).notice)
  const flow = statements(r, attempt.control).lines
  assert.equal(flow.find((row) => row.label === '读出的原文').value, raw)
  assert.ok(flow.findIndex((row) => row.label === '读出的原文') < flow.findIndex((row) => row.label === '打开留言'))
  assert.ok(flow.find((row) => row.label === '打开留言').value.includes('周宁'))
  lab.selectPhase('defense')
  lab.toggle('text')
  const guarded = execute(lab)
  assert.equal(guarded.result.record.note, raw)
  assert.equal(guarded.result.display, raw)
  assert.equal(guarded.result.noticeText, '')
  assert.match(lines(guarded), /message\.textContent = row\.note/)
})

test('no instructional labels in submissions, no write on rejection, and no extra write on readback', (t) => {
  for (const item of lessons) {
    const lab = open(t, item.id)
    lab.selectPhase('incident')
    const shown = lab.preview.value
    const { result } = execute(lab)
    assert.equal(result.submitted, shown.submitted)
    assert.equal(shown.submitted, shown.content + shown.event.extra)
    assert.doesNotMatch(result.submitted, /脚本意图|〔|〕|写入成绩|汇总范围|按课程筛选/)
    if (result.stored) {
      assert.equal(result.record.note, shown.submitted)
      assert.ok(result.write.template.includes('SET note = :note'))
    }
  }
  const board = open(t, 'stored')
  board.selectPhase('practice')
  board.edit({ value: '核对高数缴费记录', incident: true })
  const original = execute(board).result.record
  board.edit({ value: '过长的留言'.repeat(6) })
  board.toggle('length')
  const rejected = board.submit().result
  assert.equal(rejected.stopped, true)
  assert.equal(rejected.write, undefined)
  assert.equal(rejected.record, undefined)
  board.readSaved()
  const old = board.submit().result
  assert.equal(old.record.note, original.note)
  assert.equal(old.write, undefined)
})
