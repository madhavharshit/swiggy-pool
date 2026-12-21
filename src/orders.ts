import type { quote } from './pricing.ts'

export type Bill = ReturnType<typeof quote>['bills'][number]
export type Payment = {
  version: number
  amount: number
  status: 'confirmed' | 'failed' | 'revised'
}
export const stages = [
  'Order confirmed',
  'Preparing',
  'Out for delivery',
  'Ready for collection',
  'Delivered',
] as const
export const stepMs = 12000
export const collectionMs = 60000
export type Order = {
  id: string
  restaurant: string
  pickup: string
  placed: number
  sample: boolean
  total: number
  savings: number
  stage: number
  nextAt: number
  packages: { name: string; collected: boolean; mine: boolean }[]
  code: string
  items: { name: string; quantity: number; price: number }[]
  bill: Bill
}
