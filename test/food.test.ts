import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalize,
  parseFoodResult,
  requestFor,
  type Action,
} from '../src/server/food.ts'
const ids = { restaurantId: '42', addressId: 'home' }
test('allowlist rejects mutations and scopes dish searches to the chosen restaurant', () => {
  for (const name of [
    'place_food_order',
    'update_food_cart',
    'apply_food_coupon',
    'constructor',
  ])
    assert.throws(() => requestFor(name as Action, ids))
  assert.throws(() => requestFor('menu', {}))
  assert.deepEqual(requestFor('dishes', { ...ids, query: ' Dosa ' }), {
    name: 'search_menu',
    arguments: {
      addressId: 'home',
      restaurantIdOfAddedItem: '42',
      query: 'Dosa',
    },
  })
})
test('expose only location labels and cart summary fields', () => {
  const locations = normalize(
    'locations',
    {
      addresses: [
        {
          id: 'home',
          addressTag: 'Home',
          phoneNumber: 'private',
          addressLine: 'private',
        },
      ],
    },
    {},
  ).locations
  assert.deepEqual(locations, [{ id: 'home', label: 'Home · 1' }])
  const cart = normalize(
    'cart',
    {
      addressId: 'home',
      paymentOptions: { upi: 'private' },
      data: {
        cart_id: 'private',
        items: [{ name: 'Dosa', quantity: 2 }],
        pricing: { to_pay: 310 },
      },
    },
    ids,
  )
  assert.equal(cart.cart?.total, 310)
  assert.ok(!JSON.stringify(cart).includes('private'))
  assert.throws(() => normalize('cart', { addressId: 'other' }, ids))
})
test('return open restaurants, skip unavailable listings and reject closed menus', () => {
  const restaurants = ['OPEN', 'CLOSED', 'UNAVAILABLE'].map(
    (availabilityStatus) => ({ id: '42', name: 'Cafe', availabilityStatus }),
  )
  assert.equal(
    normalize('restaurants', { restaurants }, ids).restaurants?.length,
    1,
  )
  assert.throws(() =>
    normalize(
      'menu',
      { restaurant: { id: '42', isOpen: false }, categories: [] },
      ids,
    ),
  )
})
test('nested categories, unavailable dishes, paging and offer applicability', () => {
  const items = [{ id: '1', price: 120, name: 'Dosa', inStock: 0 }]
  const data = normalize(
    'menu',
    {
      restaurant: { id: '42' },
      categories: [{ subcategories: [{ title: 'Breakfast', items }] }],
      hasMore: true,
    },
    ids,
  )
  assert.equal(data.items?.[0].available, false)
  assert.equal(data.items?.[0].group, 'Breakfast')
  assert.equal(data.next, 2)
  assert.equal(
    normalize('dishes', { items: [{ restaurant_id: 'wrong' }] }, ids).items
      ?.length,
    0,
  )
  assert.equal(
    normalize(
      'coupons',
      { coupon_sections: [{ coupons: [{ title: 'SAVE' }] }] },
      ids,
    ).coupons?.[0].applicable,
    false,
  )
})
test('cart response keeps the address and handles nested or plain item lists', () => {
  const cart = {
    items: [{ name: 'Dosa', quantity: 1 }],
    pricing: { to_pay: 127 },
    offers: { coupon_applied: 'SUGGESTED', coupon_discount: 0 },
  }
  const body = { addressId: 'home', data: cart }
  for (const structuredContent of [
    body,
    { success: true, data: body },
    { success: true, data: cart },
    cart,
  ]) {
    const res = parseFoodResult('cart', { structuredContent }, ids)
    assert.equal(res.cart?.total, 127)
    assert.equal(res.cart?.coupon, '')
  }
  assert.throws(
    () =>
      parseFoodResult(
        'cart',
        { structuredContent: { ...body, addressId: 'other' } },
        ids,
      ),
    /location/,
  )
})
test('unknown or failed cart reads do not pretend that a cart is empty', () => {
  const response = (message: string) => ({
    isError: true,
    content: [{ type: 'text', text: message }],
  })
  assert.equal(
    parseFoodResult('cart', response('Your cart is empty.'), ids).cart?.items
      .length,
    0,
  )
  assert.throws(
    () => parseFoodResult('cart', response('Timeout'), ids),
    /provider/,
  )
  assert.throws(
    () => parseFoodResult('cart', { structuredContent: { data: {} } }, ids),
    /format/,
  )
})

test('empty Swiggy cart may include a placeholder location and additional guidance', () => {
  const result = {
    content: [
      { type: 'text', text: 'Cart is empty. Cart details are unavailable.' },
    ],
    structuredContent: { addressId: 'placeholder' },
  }
  const empty = parseFoodResult('cart', result, ids).cart
  assert.deepEqual(empty?.items, [])
  assert.equal(empty?.total, undefined)
  for (const text of [
    'Cart is emptying.',
    'Cart is not empty.',
    'Request failed. Cart is empty.',
  ]) {
    assert.throws(
      () =>
        parseFoodResult(
          'cart',
          { ...result, content: [{ type: 'text', text }] },
          ids,
        ),
      /location/,
    )
  }
  assert.throws(
    () =>
      parseFoodResult(
        'cart',
        {
          ...result,
          structuredContent: {
            addressId: 'other',
            data: { items: [{ name: 'Dosa' }] },
          },
        },
        ids,
      ),
    /location/,
  )
})
