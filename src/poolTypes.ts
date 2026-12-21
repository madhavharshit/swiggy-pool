import type { Payment, Order } from './orders.ts'
import type { Profile, Restaurant } from './catalog.ts'
import type { Pool } from './matching.ts'
import type { quote } from './pricing.ts'
import type { Basket } from './campusCart.ts'

export type Member = {
  student: string
  food: number
  counts: Basket['counts']
  ready: boolean
  simulated: boolean
  payment?: Payment
}
export type SharedPool = Omit<Pool, 'carts'> & {
  carts: Member[]
  owner: string | null
  version: number
  created: number
  shop: Restaurant
  estimate: ReturnType<typeof quote> | null
}
export type Feed = {
  epoch: string
  revision: number
  now: number
  availableStudents: string[]
  pools: SharedPool[]
  orders: Order[]
}
export type Command =
  | {
      type: 'create'
      restaurant: string
      capacity: number
      minutes: number
      counts: Basket['counts']
      snapshot?: Restaurant
      withStudents?: boolean
    }
  | {
      type: 'join'
      id: string
      restaurant: string
      counts: Basket['counts']
      expectedFood: number
    }
  | { type: 'item'; id: string; dish: string; delta: 1 | -1 }
  | { type: 'ready'; id: string; ready: boolean; version: number }
  | { type: 'leave' | 'cancel' | 'simulate'; id: string }
  | { type: 'pay'; id: string; version: number; amount: number; fail?: boolean }
  | { type: 'withdraw'; id: string; version: number }
  | { type: 'advance'; id: string; stage: number }
  | { type: 'collect'; id: string }
  | {
      type: 'solo'
      request: string
      restaurant: string
      counts: Basket['counts']
      snapshot?: Restaurant
      amount: number
    }
  | { type: 'seed' }
  | { type: 'reset' }
export type RequestBody = { profile: Profile; epoch: string; action: Command }
export const windows = [1, 3, 5, 10]
export const capacities = [2, 3, 4, 5, 6]
export function memberBasket(pool: SharedPool, member: Member): Basket {
  return {
    restaurant: pool.restaurant,
    poolId: pool.id,
    counts: member.counts,
    snapshot: pool.shop.importedAt ? pool.shop : undefined,
  }
}
