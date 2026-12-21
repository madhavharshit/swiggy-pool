import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, pickup } from '../src/catalog.ts'
import {
  fromSwiggy,
  campusExample,
  preview,
  paise,
  dishKey,
} from '../src/campusCart.ts'
import { matches } from '../src/matching.ts'
import { normalize } from '../src/server/food.ts'
const shop = normalize(
  'restaurants',
  {
    restaurants: [
      {
        id: '42',
        name: 'Test Cafe',
        cuisines: ['Burgers'],
        availabilityStatus: 'OPEN',
      },
    ],
  },
  {},
).restaurants![0]
const burger = normalize(
  'dishes',
  {
    items: [
      { menu_item_id: '123', name: 'Burger', price: 75, restaurant_id: '42' },
    ],
  },
  { restaurantId: '42' },
).items![0]
const fries = { ...burger, id: '987', price: 55.5, name: 'Fries' }
const started = 1700000000000
test('campus import keeps selections across searches and limits data to public menu fields', () => {
  const item = { ...burger, phoneNumber: 'private', addressId: 'private' }
  const cart = fromSwiggy(
    { ...shop, area: 'private' },
    [fries, burger, { ...burger, id: 'closed', available: false }],
    [{ item, count: 2 }],
    started,
  )
  assert.equal(cart.restaurant, 'swiggy-42')
  assert.equal(cart.snapshot?.menu.length, 2)
  assert.equal(cart.counts[dishKey(cart.snapshot!.menu[0])], 2)
  assert.equal(cart.snapshot?.menu[1].price, 5550)
  assert.equal(JSON.stringify(cart).includes('private'), false)
  assert.equal(preview(cart, initial, started)?.bill.food, 15000)
})
test('practice and campus prices agree on tax and delivery with and without the demo offer', () => {
  const cart = fromSwiggy(shop, [], [{ item: burger, count: 1 }], started)
  const one = preview(cart, initial, started)!
  assert.deepEqual(
    [one.bill.solo, one.bill.payable, one.bill.savings],
    [12875, 9875, 3000],
  )
  cart.counts['dish-123'] = 3
  const three = preview(cart, initial, started)!
  assert.equal(three.estimate.discount, 10000)
  assert.equal(three.bill.discount, 5000)
  assert.equal(three.bill.tax, 1125)
  assert.equal(three.bill.savings, 8000)
})
test('campus snapshot cannot match a different restaurant, gate or expired pool', () => {
  const cart = fromSwiggy(shop, [fries], [{ item: burger, count: 1 }], started)
  const pools = campusExample(cart.snapshot!, initial, 0)
  assert.equal(
    matches(
      pools,
      pickup(initial),
      'A',
      new Map([['swiggy-43', { food: 7500 }]]),
      started,
    ).length,
    0,
  )
  assert.equal(
    matches(
      pools,
      pickup({ ...initial, gate: 1 }),
      'A',
      new Map([[cart.restaurant, { food: 7500 }]]),
      started,
    ).length,
    0,
  )
  assert.equal(preview(cart, { ...initial, gate: 2 }, started), undefined)
  assert.equal(preview(cart, initial, started + 300000), undefined)
})
test('rejects unpriced, unavailable, duplicate or excessive live selections', () => {
  for (const price of [undefined, -3, 0, NaN, Infinity, 100001])
    assert.equal(paise({ ...burger, price }), 0)
  const line = { item: burger, count: 1 }
  for (const lines of [
    [],
    [line, line],
    [{ item: { ...burger, available: false }, count: 1 }],
    [{ ...line, count: 21 }],
    [{ ...line, count: 1.5 }],
    [{ item: { ...burger, price: 99999 }, count: 2 }],
  ]) {
    assert.throws(() => fromSwiggy(shop, [], lines, started))
  }
})
