import { quote, demoRates, type Cart, type Offer } from './pricing.ts'

export type Pool = {
  id: string
  pickup: string
  restaurant: string
  state: string
  closesAt: number
  capacity: number
  carts: Cart[]
  offer?: Offer
}
// Pickup IDs include campus. Flexible searches supply a sample cart per restaurant.
export function matches(
  pools: Pool[],
  pickup: string,
  student: string,
  choices: ReadonlyMap<string, Omit<Cart, 'student'>>,
  now = Date.now(),
) {
  return pools
    .flatMap((pool) => {
      const choice = choices.get(pool.restaurant)
      const seconds = (pool.closesAt - now) / 1000
      if (
        !choice ||
        pool.pickup !== pickup ||
        pool.state !== 'OPEN' ||
        !(seconds > 0) ||
        !Number.isInteger(pool.capacity) ||
        pool.capacity > 6 ||
        !pool.carts.length ||
        pool.carts.length >= pool.capacity ||
        pool.carts.some((c) => c.student === student)
      )
        return []
      const estimate = quote(
        [...pool.carts.filter((c) => c.food > 0), { ...choice, student }],
        pool.offer,
      )
      const bill = estimate.bills.find((b) => b.student === student)!
      const progress = pool.offer?.poolEligible
        ? Math.min(
            1,
            estimate.eligibleTotal / Math.max(1, pool.offer.threshold),
          )
        : 0
      const score =
        0.55 * Math.min(1, bill.savings / demoRates.delivery) +
        0.2 * progress +
        (0.15 * estimate.bills.length) / pool.capacity +
        0.1 * (1 - Math.min(1, seconds / 300))
      return [{ pool, estimate, bill, score }]
    })
    .sort((a, b) => b.score - a.score || b.bill.savings - a.bill.savings)
}
