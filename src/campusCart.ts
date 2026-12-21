import type { Restaurant, Dish, Profile } from './catalog.ts'
import { pickup } from './catalog.ts'
import type { FoodResponse } from './server/food.ts'
import { matches, type Pool } from './matching.ts'
import { offer } from './pools.ts'

type Shop = NonNullable<FoodResponse['restaurants']>[number]
type Item = NonNullable<FoodResponse['items']>[number]
export type Selection = { item: Item; count: number }
export type Basket = {
  restaurant: string
  counts: Record<string, number>
  poolId?: string
  snapshot?: Restaurant
}
export const empty: Basket = { restaurant: '', counts: {} }
export const maxFood = 10_000_000
export function dishKey(d: Dish) {
  return d.id ?? String(d.photo)
}
export function paise(item: Item) {
  const amount = Math.round((item.price ?? 0) * 100)
  return item.available &&
    item.id &&
    item.name &&
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    amount <= maxFood
    ? amount
    : 0
}

// Keep the public menu fields only. A source ID is scoped by restaurant, never by address.
export function fromSwiggy(
  shop: Shop,
  menu: Item[],
  selections: Selection[],
  now: number,
): Basket {
  if (!shop.id || !selections.length)
    throw Error('Select a restaurant and at least one dish.')
  const dishes = new Map<string, Dish>()
  const counts: Record<string, number> = {}
  let total = 0
  function include(item: Item) {
    const price = paise(item)
    if (!price) return
    const id = 'dish-' + item.id
    if (!dishes.has(id))
      dishes.set(id, {
        id,
        name: item.name,
        description: (item.description ?? '').slice(0, 350),
        price,
        veg: item.veg,
        section: item.group || 'Menu',
        image: item.image || '',
      })
    return id
  }
  for (const { item, count } of selections) {
    const id = include(item)
    if (
      !id ||
      counts[id] ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 20
    )
      throw Error('Check your dish selection.')
    counts[id] = count
    total += paise(item) * count
  }
  if (total > maxFood) throw Error('Outside the demo pricing range.')
  // Keep selected dishes across searches and bound the rest of the cached menu.
  for (const item of menu) {
    if (dishes.size >= 100) break
    include(item)
  }
  const snapshot: Restaurant = {
    id: 'swiggy-' + shop.id,
    name: shop.name,
    cuisine: shop.cuisine.split(',')[0].trim() || 'Swiggy Food',
    rating: shop.rating ? String(shop.rating) : '',
    eta: shop.eta,
    image: shop.image,
    importedAt: now,
    menu: [...dishes.values()],
  }
  return { restaurant: snapshot.id, counts, snapshot }
}

export function campusExample(
  shop: Restaurant,
  profile: Profile,
  restart: number,
): Pool[] {
  const point = pickup(profile)
  if (!shop.importedAt || point.endsWith('South Gate')) return []
  const sample = shop.menu.slice().sort((a, b) => a.price - b.price)
  return [
    {
      id: 'sample-' + shop.id,
      pickup: point,
      restaurant: shop.id,
      state: 'OPEN',
      capacity: 5,
      closesAt: Math.max(shop.importedAt, restart) + 300000,
      offer,
      carts: ['Riya', 'Neil', 'Zoya'].map((student, i) => ({
        student,
        food: sample[i % sample.length].price,
      })),
    },
  ]
}

export function preview(basket: Basket, profile: Profile, now: number) {
  const r = basket.snapshot
  if (!r) return
  const food = r.menu.reduce(
    (sum, d) => sum + (basket.counts[dishKey(d)] ?? 0) * d.price,
    0,
  )
  if (!food) return
  return matches(
    campusExample(r, profile, 0),
    pickup(profile),
    profile.student,
    new Map([[r.id, { food }]]),
    now,
  )[0]
}
