import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/server/provider.ts'
import { examples } from '../src/pools.ts'
import { matches } from '../src/matching.ts'
import { initial, pickup } from '../src/catalog.ts'

test('missing, rejected or empty catalog uses demo without leaking provider errors', async () => {
  const fallback = await catalog()
  assert.equal(fallback.source, 'demo')
  assert.equal(fallback.restaurants.length, 8)
  assert.deepEqual(
    await catalog({
      load: async () => {
        throw Error('private info')
      },
    }),
    fallback,
  )
  assert.deepEqual(await catalog({ load: async () => [] }), fallback)
  for (const r of fallback.restaurants) {
    assert.equal(new Set(r.menu.map((d) => d.photo)).size, r.menu.length)
  }
})
test('campus catalog matches the walkthrough, isolates campuses and expires', async () => {
  const { restaurants } = await catalog()
  const point = pickup(initial)
  const pools = examples(restaurants, point, 0)
  const choices = new Map(
    restaurants.map((r) => [r.id, { food: r.menu[0].price }]),
  )
  const [best] = matches(pools, point, initial.student, choices, 1)
  assert.equal(best.pool.restaurant, restaurants[0].id)
  assert.deepEqual(
    [best.bill.food, best.bill.solo, best.bill.payable],
    [12000, 17600, 14600],
  )
  assert.equal(
    matches(
      pools,
      pickup({ ...initial, campus: 1 }),
      initial.student,
      choices,
      1,
    ).length,
    0,
  )
  assert.equal(
    matches(pools, point, initial.student, choices, 300000).length,
    0,
  )
  assert.equal(
    examples(restaurants, pickup({ ...initial, gate: 2 }), 0).length,
    0,
  )
})
