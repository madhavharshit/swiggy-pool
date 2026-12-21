import type { Pool } from './matching.ts'
import type { Restaurant } from './catalog.ts'

export const offer = { amount: 10000, threshold: 39900, poolEligible: true }
export function examples(
  shops: Restaurant[],
  pickup: string,
  start: number,
): Pool[] {
  const totals = [[80, 90, 70], [169], [80, 80], [95, 125], [110], [139, 80]]
  return shops.slice(0, pickup.endsWith('South Gate') ? 0 : 6).map((r, i) => ({
    id: 'demo-' + i,
    pickup,
    restaurant: r.id,
    state: 'OPEN',
    capacity: 5,
    offer,
    closesAt: start + [284, 228, 175, 251, 198, 295][i] * 1000,
    carts: totals[i].map((n, j) => ({
      student: ['Riya', 'Neil', 'Zoya', 'Mira', 'Dev', 'Tara', 'Adi', 'Jay'][
        i + j
      ],
      food: n * 100,
    })),
  }))
}
