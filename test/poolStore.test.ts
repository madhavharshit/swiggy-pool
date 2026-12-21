import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initial, pickup, students, type Profile } from '../src/catalog.ts'
import { PoolStore } from '../src/server/poolStore.ts'
import { catalog } from '../src/server/provider.ts'
import type { Command } from '../src/poolTypes.ts'
import { matches } from '../src/matching.ts'

const demo = (await catalog()).restaurants
const a = initial,
  b = { ...a, student: students[1] },
  c = { ...a, student: students[2] }
const now = 1750000000000
const create = {
  type: 'create',
  restaurant: 'shop-0',
  counts: { 0: 1 },
  minutes: 5,
  capacity: 5,
} as const
const enter = (id: string) =>
  ({
    type: 'join',
    id,
    restaurant: 'shop-0',
    counts: { 8: 1 },
    expectedFood: 8000,
  }) as const
function fixture(path = ':memory:') {
  const db = new PoolStore(path, demo)
  const act = (profile: Profile, action: Command, time = now) =>
    db.act({ profile, action, epoch: db.meta().epoch }, time)
  const pools = (p = a) => db.feed(p, now).pools
  return { db, act, pools }
}
test('seeded demo uses valid dishes and reproduces the ₹176 to ₹146 scenario', () => {
  const { db, act, pools } = fixture()
  db.ensure(pickup(a), now)
  const ranked = matches(
    pools(),
    pickup(a),
    a.student,
    new Map(demo.map((s) => [s.id, { food: s.menu[0].price }])),
    now,
  )
  const best = ranked[0]
  assert.equal(best.pool.restaurant, 'shop-0')
  assert.deepEqual(
    [best.bill.solo, best.bill.payable, best.estimate.remaining],
    [17600, 14600, 3900],
  )
  act(a, { ...enter(best.pool.id), counts: { 0: 1 }, expectedFood: 12000 })
  act(b, enter(best.pool.id))
  const group = pools().find((p) => p.id === best.pool.id)!
  assert.equal(group.estimate?.food, 44000)
  assert.equal(group.estimate?.discount, 10000)
  assert.equal(group.carts.length, 5)
  assert.throws(() => act(c, enter(group.id)), /full/)
  db.close()
})
test('capacity, duplicate membership, mismatched pickup, invalid prices and unauthorized actions', () => {
  const { db, act, pools } = fixture()
  const id = act(a, { ...create, capacity: 2 })
  assert.throws(() => act(a, enter(id)), /already/)
  assert.throws(() => act(a, create), /Leave/)
  assert.throws(() => act({ ...b, gate: 2 }, enter(id)), /pickup/)
  assert.equal(pools({ ...b, gate: 2 }).length, 0)
  assert.throws(
    () => act(b, { ...enter(id), restaurant: 'shop-1' }),
    /restaurant/,
  )
  assert.throws(() => act(b, { ...enter(id), expectedFood: 1 }), /prices/)
  assert.throws(() => act(b, { ...enter(id), counts: { 999: 1 } }), /menu/)
  assert.throws(() => act(b, { type: 'item', id, dish: '0', delta: 1 }), /Join/)
  act(b, enter(id))
  assert.throws(() => act(b, { type: 'cancel', id }), /host/)
  assert.throws(() => act(a, { type: 'simulate', id }), /full/)
  assert.equal(pools()[0].carts.length, 2)
  db.close()
})
test('cart edits reset readiness and revoke offers. Empty carts never share costs', () => {
  const { db, act, pools } = fixture()
  const id = act(a, create)
  act(b, enter(id))
  const current = () => pools()[0]
  const ready = (profile: Profile) =>
    act(profile, { type: 'ready', id, version: current().version, ready: true })
  const add = (profile: Profile, dish: string, delta: 1 | -1) =>
    act(profile, { type: 'item', id, dish, delta })
  add(a, '0', 1)
  add(b, '8', 1)
  assert.equal(current().estimate?.discount, 10000)
  const reviewed = current().version
  ready(a)
  act(b, { type: 'ready', id, ready: true, version: reviewed })
  assert.ok(current().carts.every((m) => m.ready))
  const old = current().version
  add(a, '0', -1)
  assert.ok(current().carts.every((m) => !m.ready))
  assert.throws(
    () => act(b, { type: 'ready', id, version: old, ready: true }),
    /changed/,
  )
  assert.equal(current().estimate?.discount, 0)
  add(a, '0', -1)
  assert.equal(current().estimate?.bills.length, 1)
  assert.equal(current().estimate?.bills[0].delivery, 4000)
  assert.throws(() => ready(a), /Add an item/)
  add(b, '8', -1)
  add(b, '8', -1)
  assert.equal(current().estimate, null)
  assert.equal(
    matches(
      pools(),
      pickup(a),
      c.student,
      new Map([['shop-0', { food: 8000 }]]),
      now,
    )[0].bill.savings,
    0,
  )
  add(a, '0', 1)
  assert.equal(current().estimate?.food, 12000)
  db.close()
})
test('simulated joins, owner transfer, cancellation and expiry are authoritative', () => {
  const { db, act, pools } = fixture()
  const id = act(a, create)
  act(a, { type: 'simulate', id })
  assert.ok(pools()[0].carts[1].simulated)
  act(b, enter(id))
  act(a, { type: 'leave', id })
  assert.equal(pools()[0].owner, b.student)
  act(b, { type: 'cancel', id })
  assert.equal(pools().length, 0)
  assert.throws(() => act(a, enter(id)), /closed/)
  const short = act(a, { ...create, minutes: 1 })
  assert.throws(() => act(b, enter(short), now + 60000), /closed/)
  assert.equal(pools().length, 0)
  db.close()
})
test('failed creation rolls back. Reset invalidates pre-reset commands', () => {
  const { db, act, pools } = fixture()
  assert.throws(() => act(a, { ...create, counts: {} }))
  assert.throws(() => act(a, { ...create, capacity: 7 }))
  assert.equal(pools().length, 0)
  const epoch = db.meta().epoch
  const id = act(a, create)
  act(a, { type: 'reset' })
  assert.ok(pools().every((p) => p.id !== id))
  assert.throws(
    () => db.act({ profile: a, epoch, action: create }, now),
    /reset/,
  )
  db.close()
})
test('SQLite persists membership, cart quantities and timer across reopening', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'swiggy-pool-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'test.sqlite')
  const first = fixture(path)
  const id = first.act(a, create)
  first.act(b, enter(id))
  first.db.close()
  const second = fixture(path)
  assert.equal(second.pools()[0].id, id)
  assert.equal(second.pools()[0].closesAt, now + 300000)
  assert.equal(second.pools()[0].estimate?.food, 20000)
  second.db.close()
})
test('multiple connections serialize the last seat and retain independent deltas', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'swiggy-pool-race-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'race.sqlite')
  const x = fixture(path),
    y = fixture(path)
  const id = x.act(a, { ...create, capacity: 2 })
  const results = await Promise.allSettled([
    Promise.resolve().then(() => x.act(b, enter(id))),
    Promise.resolve().then(() => y.act(c, enter(id))),
  ])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  const winner = x.pools()[0].carts[1].student === b.student ? b : c
  x.act(a, { type: 'item', id, dish: '0', delta: 1 })
  y.act(winner, { type: 'item', id, dish: '8', delta: 1 })
  assert.equal(x.pools()[0].estimate?.food, 40000)
  x.db.close()
  y.db.close()
})
test('imported menus are frozen and scoped to the pickup without account data', () => {
  const { db, act, pools } = fixture()
  const snapshot = {
    ...demo[0],
    id: 'swiggy-42',
    menu: [{ ...demo[0].menu[0], id: 'dish-12', price: 7500 }],
    private: 'sensitive',
  }
  const id = act(a, {
    ...create,
    snapshot,
    restaurant: snapshot.id,
    counts: { 'dish-12': 1 },
    withStudents: true,
  })
  assert.ok(!JSON.stringify(pools()).includes('sensitive'))
  assert.equal(pools()[0].estimate?.food, 30000)
  assert.equal(pools(b)[0].shop.menu[0].price, 7500)
  act(b, {
    type: 'join',
    id,
    restaurant: snapshot.id,
    counts: { 'dish-12': 2 },
    expectedFood: 15000,
  })
  assert.equal(pools()[0].estimate?.discount, 10000)
  db.close()
})
test('reopening after expiry refreshes samples only and resetting from the empty demo pickup restores the default campus', () => {
  const { db, act, pools } = fixture()
  const id = act(a, { ...create, minutes: 10 })
  db.ensure(pickup(a), now)
  const later = now + 300000
  db.expire(later)
  assert.equal(db.ensure(pickup(a), later), true)
  assert.equal(db.ensure(pickup(a), later), false)
  assert.equal(
    db.feed(a, later).pools.find((p) => p.id === id)?.closesAt,
    now + 600000,
  )
  assert.ok(!db.feed(a, later).availableStudents.includes(a.student))
  act({ ...b, gate: 2 }, { type: 'reset' }, later)
  assert.equal(pools().length, 6)
  assert.equal(pools({ ...b, gate: 2 }).length, 0)
  db.close()
})

function checkout(path = ':memory:') {
  const { db, act, pools } = fixture(path)
  const id = act(a, create)
  act(b, enter(id))
  const pool = () => pools().find((p) => p.id === id)!
  const ready = (profile: Profile) =>
    act(profile, { type: 'ready', id, ready: true, version: pool().version })
  const payment = (profile: Profile) =>
    ({
      type: 'pay',
      id,
      version: pool().version,
      amount: pool().estimate!.bills.find((s) => s.student === profile.student)!
        .payable,
    }) as const
  const history = (profile = a) =>
    db.feed(profile, now).orders.filter((o) => !o.sample)
  return { db, act, id, pool, ready, payment, history }
}
test('payment checks readiness, member, amount, duplicate, withdrawal, failure and retry', () => {
  const { db, act, id, pool, ready, payment, history } = checkout()
  const pay = payment(a)
  assert.throws(() => act(a, pay), /ready/)
  ready(a)
  ready(b)
  assert.throws(() => act(c, pay), /Join/)
  assert.throws(() => act(a, { ...pay, amount: 1 }), /Bill changed/)
  act(a, pay)
  assert.throws(() => act(a, pay), /already/)
  act(a, { type: 'withdraw', version: pay.version, id })
  assert.equal(pool().carts[0].payment, undefined)
  act(b, { ...payment(b), fail: true })
  assert.equal(pool().carts[1].payment?.status, 'failed')
  act(a, pay)
  assert.equal(history().length, 0)
  const last = payment(b)
  act(b, last)
  assert.throws(() => act(b, last), /closed/)
  assert.equal(history().length, 1)
  assert.equal(history(c).length, 0)
  const first = history()[0],
    second = history(b)[0]
  assert.equal(first.total, first.bill.payable + second.bill.payable)
  assert.equal(first.savings, first.bill.savings + second.bill.savings)
  assert.notEqual(first.code, second.code)
  assert.equal(first.items[0].name, 'Classic Veg Burger')
  assert.equal(second.items[0].name, 'Classic Fries')
  assert.equal(first.packages.filter((p) => p.mine).length, 1)
  assert.equal(first.id, second.id)
  assert.equal(first.stage, 0)
  db.close()
})
test('late joins, leaves and edits require fresh approvals even if the price returns to the same amount', () => {
  const { db, act, id, pool, ready, payment, history } = checkout()
  ready(a)
  ready(b)
  const original = payment(a)
  act(a, original)
  act(c, enter(id))
  assert.equal(pool().carts[0].payment?.status, 'revised')
  ready(a)
  ready(b)
  ready(c)
  act(a, payment(a))
  act(c, { type: 'leave', id })
  ready(a)
  ready(b)
  assert.throws(() => act(a, original), /Bill changed/)
  act(a, payment(a))
  act(b, { type: 'item', id, dish: '8', delta: 1 })
  assert.ok(pool().carts.every((m) => !m.ready))
  ready(a)
  ready(b)
  act(b, payment(b))
  assert.equal(history().length, 0)
  act(a, payment(a))
  assert.equal(history()[0].bill.payable, original.amount)
  db.close()
})
test('cancellation, expiry and empty carts cannot commit pending payments', () => {
  for (const reason of ['expiry', 'cancel', 'empty']) {
    const { db, act, id, ready, payment, history } = checkout()
    ready(a)
    ready(b)
    act(a, payment(a))
    const pay = payment(b)
    if (reason === 'cancel') act(a, { type: 'cancel', id })
    if (reason === 'empty') act(b, { type: 'item', id, dish: '8', delta: -1 })
    assert.throws(() => act(b, pay, now + (reason === 'expiry' ? 300000 : 0)))
    assert.equal(history().length, 0)
    db.close()
  }
})
test('tracking respects deadlines and private collection, and reset restores only sample orders', () => {
  const { db, act, id, ready, payment, history } = checkout()
  ready(a)
  ready(b)
  act(a, payment(a))
  act(b, payment(b))
  assert.throws(() => act(c, { type: 'advance', id, stage: 0 }), /status/)
  assert.throws(() => act(a, { type: 'collect', id }), /status/)
  act(a, { type: 'advance', stage: 0, id })
  assert.throws(() => act(a, { type: 'advance', stage: 0, id }), /status/)
  assert.equal(history()[0].stage, 1)
  db.expire(now + 12000)
  assert.equal(history(b)[0].stage, 2)
  db.expire(now + 24000)
  assert.equal(history()[0].stage, 3)
  assert.throws(() => act(c, { type: 'collect', id }), /status/)
  act(a, { type: 'collect', id }, now + 25000)
  assert.equal(history(b)[0].stage, 3)
  assert.ok(history(b)[0].packages[0].collected)
  assert.throws(() => act(a, { type: 'collect', id }), /status/)
  act(b, { type: 'collect', id }, now + 26000)
  assert.equal(history()[0].stage, 4)
  act(a, { type: 'reset' })
  assert.equal(history().length, 0)
  assert.equal(db.feed(a, now).orders.length, 2)
  db.close()
})
test('simulated participants, discounts, restart and automatic delivery reconcile', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'orders-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  const path = join(dir, 'history.sqlite')
  const { db, act, pools } = fixture(path)
  const id = act(a, { ...create, withStudents: true, counts: { 0: 2 } })
  const { version, estimate } = pools()[0]
  act(a, { type: 'ready', version, id, ready: true })
  const bill = estimate!.bills.find((b) => b.student === a.student)!
  act(a, { type: 'pay', version, id, amount: bill.payable })
  const receipt = db.feed(a, now).orders[0]
  assert.equal(receipt.savings, 22000)
  assert.equal(receipt.bill.discount, bill.discount)
  db.close()
  const x = fixture(path)
  x.db.expire(now + 96000)
  const delivered = x.db.feed(a, now + 96000).orders[0]
  assert.equal(delivered.code, receipt.code)
  assert.equal(delivered.stage, 4)
  assert.ok(delivered.packages.every((p) => p.collected))
  x.db.close()
})
test('individual orders persist at solo pricing and retrying the same request is idempotent', () => {
  const { db, act } = fixture()
  const cmd = {
    type: 'solo',
    request: 'example-solo',
    restaurant: create.restaurant,
    counts: create.counts,
    amount: 17600,
  } as const
  assert.throws(() => act(a, { ...cmd, amount: 14600 }), /total/)
  const id = act(a, cmd)
  assert.equal(act(a, cmd), id)
  const orders = db.feed(a, now).orders.filter((o) => !o.sample)
  assert.equal(orders.length, 1)
  assert.equal(orders[0].bill.savings, 0)
  assert.equal(orders[0].total, 17600)
  db.close()
})

test('match timing excludes untouched examples and preserves first match through churn and expiry', () => {
  const { db, act } = fixture()
  const stats = () => db.activity(0, now)
  db.ensure(pickup(a), now)
  assert.equal(stats().active, 6)
  assert.equal(stats().attempts, 0)
  assert.equal(stats().matchMs, null)
  const id = act(a, create)
  act(b, enter(id), now + 10500)
  act(b, { type: 'leave', id }, now + 12000)
  act(c, enter(id), now + 19000)
  act(a, { type: 'cancel', id }, now + 22000)
  act(a, { ...create, minutes: 1 }, now + 25000)
  db.expire(now + 300000)
  assert.equal(stats().attempts, 2)
  assert.equal(stats().matchMs, 10500)
  assert.equal(stats().matches, 1)
  assert.equal(stats().confirmed, 0)
  assert.equal(db.activity(1, now).attempts, 0)
  assert.throws(() => db.activity(2, now), /campus/)
  db.close()
})
test('aggregate feed excludes sample and solo orders and never returns names, codes or items', () => {
  const { db, act, pools } = fixture()
  const stats = () => db.activity(0, now)
  act(a, {
    type: 'solo',
    request: 'sample-solo-123',
    restaurant: 'shop-0',
    counts: { 0: 1 },
    amount: 17600,
  })
  assert.equal(stats().confirmed, 0)
  for (let n = 1; n <= 2; n++) {
    const id = act(a, { ...create, withStudents: true })
    const { version, estimate } = pools()[0]
    act(a, { type: 'ready', version, id, ready: true })
    act(a, {
      type: 'pay',
      version,
      id,
      amount: estimate!.bills.find((s) => s.student === a.student)!.payable,
    })
    assert.equal(stats().confirmed, n)
    assert.equal(stats().participants, 4 * n)
    assert.equal(stats().students, 1)
    assert.equal(stats().repeat, n - 1)
    assert.equal(stats().food, n * estimate!.food)
    assert.equal(stats().saved, n * estimate!.savings)
    assert.equal(stats().latest?.total, estimate!.payable)
    assert.equal(stats().latest?.discount, estimate!.discount)
    assert.equal(stats().matchMs, 0)
    assert.equal(db.activity(1, now).confirmed, 0)
    assert.doesNotMatch(
      JSON.stringify(stats()),
      /Aarav|code|Classic Veg Burger|Riya/,
    )
  }
  act(a, { type: 'reset' })
  assert.equal(stats().attempts, 0)
  assert.equal(stats().confirmed, 0)
  assert.equal(stats().repeat, 0)
  db.close()
})
