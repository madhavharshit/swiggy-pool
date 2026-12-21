// All amounts are integer paise. The demo tax is assessed before discounts.
export const demoRates = { taxBps: 500, delivery: 4000, personalFee: 1000 }
export type Cart = { student: string, food: number, eligibleFood?: number }
export type Offer = { poolEligible: boolean, threshold: number, amount: number }

function amount(value: number) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 10_000_000)
    throw new RangeError('Invalid demo amount')
  return value
}

// Largest remainder allocation. Stable student order breaks exact ties.
function split(total: number, weights: number[]) {
  if (!total) return weights.map(() => 0)
  const sum = weights.reduce((a,b) => a+b, 0)
  const shares = weights.map(w => Math.floor(total*w/sum))
  const priority = weights.map((w,i) => ({i, remainder: total*w % sum}))
    .sort((a,b) => b.remainder-a.remainder)
  const leftover = total - shares.reduce((a,b) => a+b, 0)
  for (const {i} of priority.slice(0,leftover)) shares[i]++
  return shares
}

export function quote(carts: Cart[], offer?: Offer, rates = demoRates) {
  if (!carts.length || carts.length > 6 || new Set(carts.map(c => c.student)).size !== carts.length)
    throw new Error('Expected 1–6 distinct students')
  Object.values(rates).forEach(amount)
  const ordered = [...carts].sort((a,b) => a.student < b.student ? -1 : 1)
  const eligible = ordered.map(({student, food, eligibleFood = food}) => {
    if (!student || !amount(food) || amount(eligibleFood) > food)
      throw new Error('Expected a non-empty cart with valid eligible food')
    return eligibleFood
  })
  const eligibleTotal = eligible.reduce((a,b) => a+b, 0)
  const remaining = offer?.poolEligible ? Math.max(0, amount(offer.threshold)-eligibleTotal) : null
  const discount = offer && ordered.length > 1 && remaining === 0
    ? Math.min(eligibleTotal, amount(offer.amount)) : 0
  const discounts = split(discount, eligible)
  const fees = split(rates.delivery, ordered.map(() => 1))
  const bills = ordered.map(({student, food},i) => {
    const tax = Math.round(food*rates.taxBps/10000)
    const base = food + tax + rates.personalFee
    const solo = base + rates.delivery
    const payable = base + fees[i] - discounts[i]
    return {student, food, tax, personalFee: rates.personalFee, soloDelivery: rates.delivery,
      solo, delivery: fees[i], discount: discounts[i], payable, savings: solo-payable}
  })
  return {bills, remaining, discount, eligibleTotal,
    food: bills.reduce((sum,b) => sum+b.food,0),
    payable: bills.reduce((sum,b) => sum+b.payable,0),
    savings: bills.reduce((sum,b) => sum+b.savings,0)}
}
