// Projection inputs use rupees and percentage points. Observed receipts use paise.
export type Activity = {
  active: number
  examples: number
  attempts: number
  matches: number
  matchMs: number | null
  confirmed: number
  participants: number
  saved: number
  food: number
  students: number
  repeat: number
  latest?: {
    restaurant: string
    gate: string
    people: number
    food: number
    total: number
    saved: number
    discount: number
  }
}

export const limits = {
  population: ['Campus population', 100, 100000, 100, ''],
  addressable: ['Students who order food', 0, 100, 1, '%'],
  adoption: ['Adoption among food buyers', 0, 100, 1, '%'],
  frequency: ['Monthly orders per adopter', 1, 30, 1, ''],
  value: ['Food value per student', 10, 2000, 10, '₹'],
  size: ['Average students per pool', 2, 6, 0.1, ''],
  incremental: ['Orders otherwise lost', 0, 100, 1, '%'],
  commission: ['Commission on food', 0, 40, 1, '%'],
  cost: ['Delivery cost per trip', 0, 200, 1, '₹'],
  fee: ['Delivery fee per trip', 0, 150, 1, '₹'],
  extra: ['Extra cost per pooled trip', 0, 150, 1, '₹'],
  subsidy: ['Offer funding per student', 0, 100, 1, '₹'],
} as const
export type Lever = keyof typeof limits
export type Assumptions = Record<Lever, number>
const base: Assumptions = {
  population: 10000,
  addressable: 60,
  adoption: 20,
  frequency: 4,
  value: 150,
  size: 4,
  incremental: 15,
  commission: 20,
  cost: 50,
  fee: 40,
  extra: 8,
  subsidy: 3,
}
export const scenarios = {
  Pilot: {
    ...base,
    adoption: 5,
    frequency: 2,
    size: 2.5,
    incremental: 5,
    extra: 12,
  },
  'Base case': base,
  'High adoption': {
    ...base,
    adoption: 35,
    frequency: 6,
    size: 4.5,
    incremental: 25,
  },
}
export function project(a: Assumptions) {
  for (const key of Object.keys(limits) as Lever[]) {
    const [, low, high] = limits[key]
    if (!Number.isFinite(a[key]) || a[key] < low || a[key] > high)
      throw RangeError('Check ' + key)
  }
  // Expected monthly volumes can be fractional. Round only for display.
  const buyers = (a.population * a.addressable) / 100
  const adopters = (buyers * a.adoption) / 100
  const orders = adopters * a.frequency
  const recovered = (orders * a.incremental) / 100
  const trips = orders / a.size
  function economics(n: number, drops: number, pooled: boolean) {
    const gmv = n * a.value
    const commission = (gmv * a.commission) / 100
    const deliveryFees = drops * a.fee
    const revenue = commission + deliveryFees
    const deliveryCost = drops * (a.cost + (pooled ? a.extra : 0))
    const funding = pooled ? n * a.subsidy : 0
    const contribution = revenue - deliveryCost - funding
    return {
      gmv,
      commission,
      deliveryFees,
      revenue,
      deliveryCost,
      funding,
      contribution,
    }
  }
  const baseline = economics(orders - recovered, orders - recovered, false)
  const solo = economics(orders, orders, false)
  const pool = economics(orders, trips, true)
  return {
    buyers,
    adopters,
    orders,
    recovered,
    trips,
    baseline,
    solo,
    pool,
    incrementalGmv: recovered * a.value,
    fewerTrips: orders - trips,
    feesLost: solo.deliveryFees - pool.deliveryFees,
    costAvoided: solo.deliveryCost - pool.deliveryCost,
    sameVolumeChange: pool.contribution - solo.contribution,
    change: pool.contribution - baseline.contribution,
    repeatOrders: orders - adopters,
    deliverySaving: (1 - 1 / a.size) * a.fee,
  }
}
