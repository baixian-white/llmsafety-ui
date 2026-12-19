import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { bindingFor } from '../src/pages/web-lab/sql-cases/binding.ts'
import { evaluateCase } from '../src/pages/web-lab/sql-cases/simulate.ts'
import { scenarios } from '../src/pages/web-lab/sql-cases/catalog.ts'
import { evaluate, example, orders } from '../src/pages/web-lab/order-lesson/lesson.ts'

test('order binding retains the full template and a single independent text value', () => {
  const sample = example()
  assert.equal(bindingFor(evaluate(sample, ['owner', 'readOnly'])), undefined)
  const result = evaluate(sample, ['binding'])
  const shown = bindingFor(result)
  assert.equal(shown.template, 'SELECT order_id, product, amount FROM orders WHERE order_id = ?;')
  assert.equal(shown.value, 'A101 · 手机')
  assert.equal(shown.prefix + shown.literal + shown.suffix,
    "SELECT order_id, product, amount FROM orders WHERE order_id = 'A101 · 手机';")
  assert.equal(result.matches.length, 0)
  const normal = bindingFor(evaluate({ ...sample, product: null }, ['binding']))
  assert.equal(normal.template, shown.template)
  assert.equal(normal.value, 'A101')
  assert.equal(normal.literal, "'A101'")
  const text = bindingFor(evaluate({ ...sample, product: null, id: "O'Neil?" }, ['binding']))
  assert.equal(text.value, "O'Neil?")
  assert.equal(text.literal, "'O''Neil?'")
  assert.equal(text.template, shown.template)
})

test('prepared order query matches simulated rows and amounts, including edited free practice data', () => {
  const db = new DatabaseSync(':memory:')
  try {
    const data = [...orders, { id: 'D403', owner: 2, product: '雨伞', amount: 32.75 }]
    db.exec('CREATE TABLE orders (order_id TEXT, product TEXT, amount REAL)')
    const insert = db.prepare('INSERT INTO orders VALUES (?, ?, ?)')
    for (const row of data) insert.run(row.id, row.product, row.amount)
    for (const id of ['A101', 'B201', 'D403', '未匹配']) {
      for (const product of ['手机', null]) {
        const result = evaluate({ actor: 0, id, product }, ['binding', 'owner'], data)
        const bound = bindingFor(result)
        const rows = db.prepare(bound.template).all(bound.value)
        assert.deepEqual(rows.map(r => [r.order_id,r.product,r.amount]),
          result.matches.map(r => [r.id,r.product,r.amount]))
        assert.ok(result.shown.every(r => r.owner === 0))
      }
    }
  } finally {
    db.close()
  }
})

test('all campus cases bind the complete value and preserve constant conditions', () => {
  for (const [id, scenario] of Object.entries(scenarios)) {
    const sample = { input: scenario.options[0].value, event: scenario.events[0] }
    assert.equal(bindingFor(evaluateCase(id, sample)), undefined)
    const run = evaluateCase(id, sample, ['binding'])
    const binding = bindingFor(run)
    assert.equal(binding.value,run.submitted)
    assert.equal(binding.template, binding.prefix + '?' + binding.suffix)
    assert.equal(binding.template.split('?').length, 2)
    assert.match(binding.template, /^SELECT .* FROM .* WHERE .*;$/)
    const normal = bindingFor(evaluateCase(id, { ...sample, event: null }, ['binding']))
    assert.equal(normal.template,binding.template)
    assert.equal(normal.value,sample.input)
    assert.notEqual(binding.value,normal.value)
    assert.ok(!run.altered)
    if (id === 'enrollment') {
      assert.match(binding.suffix,/AND status = 'confirmed'/)
      const view = bindingFor(evaluateCase(id,sample,['binding','view']))
      assert.match(view.template,/FROM confirmed_signups /)
      assert.equal(view.value,binding.value)
    }
  }
})

test('rejected requests never present a parameterization that did not happen', () => {
  assert.equal(bindingFor(evaluate({ ...example(), id:'单'.repeat(20) }, ['binding','length'])), undefined)
  assert.equal(bindingFor(evaluateCase('grades', { input:'K101', event:'lower' }, ['format','binding'])), undefined)
})
