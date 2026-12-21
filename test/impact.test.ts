import test from 'node:test'
import assert from 'node:assert/strict'
import { project, scenarios } from '../src/impact.ts'

const base = scenarios['Base case']
test('monthly projection distinguishes all food demand, incremental GMV, revenue and contribution', () => {
  const p = project(base)
  assert.deepEqual(
    [p.buyers, p.adopters, p.orders, p.repeatOrders, p.trips, p.fewerTrips],
    [6000, 1200, 4800, 3600, 1200, 3600],
  )
  assert.equal(p.recovered, 720)
  assert.equal(p.pool.gmv, 720000)
  assert.equal(p.incrementalGmv, 108000)
  assert.equal(p.pool.gmv, p.baseline.gmv + p.incrementalGmv)
  assert.equal(p.pool.revenue, 192000)
  assert.equal(p.pool.contribution, 108000)
  assert.equal(p.baseline.contribution, 81600)
  assert.equal(p.change, 26400)
  assert.equal(p.sameVolumeChange, 12000)
  assert.equal(p.deliverySaving, 30)
})
test('delivery cost, lost fee revenue and promo costs reconcile even when pooling loses money', () => {
  for (const a of Object.values(scenarios)) {
    const p = project(a)
    assert.equal(
      p.sameVolumeChange,
      p.costAvoided - p.feesLost - p.pool.funding,
    )
    assert.equal(
      p.pool.contribution,
      p.pool.revenue - p.pool.funding - p.pool.deliveryCost,
    )
  }
  assert.equal(project(scenarios.Pilot).change, -480)
  assert.equal(project({ ...base, size: 2 }).change, 4800)
  assert.equal(project({ ...base, size: 2, incremental: 0 }).change, -9600)
})
test('zero buyers, zero adoption, full recovery and invalid inputs', () => {
  for (const input of [{ adoption: 0 }, { addressable: 0 }]) {
    const p = project({ ...base, ...input })
    assert.equal(p.pool.revenue, 0)
    assert.equal(p.change, 0)
    assert.equal(p.recovered, 0)
  }
  const all = project({ ...base, incremental: 100 })
  assert.equal(all.incrementalGmv, all.pool.gmv)
  assert.equal(all.change, all.pool.contribution)
  assert.throws(() => project({ ...base, size: 0 }), RangeError)
  assert.throws(() => project({ ...base, adoption: 101 }), RangeError)
  assert.throws(() => project({ ...base, cost: NaN }), RangeError)
})
