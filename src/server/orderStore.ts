import { randomInt } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { students, initial, pickup, type Restaurant } from '../catalog.ts'
import { dishKey } from '../campusCart.ts'
import { quote } from '../pricing.ts'
import { offer } from '../pools.ts'
import { stepMs, collectionMs, type Order } from '../orders.ts'

type Cart = {
  student: string
  counts: Record<string, number>
  food: number
  simulated: boolean
}
type Header = {
  id: string
  restaurant: string
  pickup: string
  placed: number
  sample: number
  total: number
  savings: number
  stage: number
  nextAt: number
}
type Parcel = {
  student: string
  code: string
  details: string
  collected: number
}

// Used within the same transaction as the final student's confirmation.
// A receipt is a snapshot, so later menu or pricing changes cannot affect it.
export class OrderStore {
  private db: DatabaseSync
  constructor(db: DatabaseSync) {
    this.db = db
    db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, restaurant TEXT NOT NULL, pickup TEXT NOT NULL,
    placed INTEGER NOT NULL, sample INTEGER NOT NULL, total INTEGER NOT NULL, savings INTEGER NOT NULL,
    stage INTEGER NOT NULL CHECK(stage BETWEEN 0 AND 4), nextAt INTEGER NOT NULL, request TEXT UNIQUE
  );
  CREATE TABLE IF NOT EXISTS parcels (
    orderId TEXT REFERENCES orders(id) ON DELETE CASCADE, student TEXT NOT NULL, sim INTEGER NOT NULL,
    code TEXT NOT NULL UNIQUE, details TEXT NOT NULL, collected INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(orderId,student)
  );
  CREATE INDEX IF NOT EXISTS personal_history ON parcels(student,orderId);
  CREATE INDEX IF NOT EXISTS upcoming_steps ON orders(nextAt) WHERE stage<4;
  `)
  }
  seed(shops: Restaurant[], now: number) {
    if (this.db.prepare('SELECT 1 FROM orders WHERE sample=1').get()) return
    for (const [i, index] of [2, 3].entries()) {
      const shop = shops[index]
      if (!shop) continue
      const carts = students.map((student, j) => {
        const dish = shop.menu[(i + j) % shop.menu.length]
        return {
          student,
          counts: { [dishKey(dish)]: 1 },
          food: dish.price,
          simulated: false,
        }
      })
      this.place(
        'SAMPLE-' + (i + 1),
        shop,
        pickup(initial),
        carts,
        now - (1 + i * 2) * 86400000,
        true,
      )
    }
  }
  place(
    id: string,
    shop: Restaurant,
    point: string,
    carts: Cart[],
    now: number,
    sample = false,
    request?: string,
  ) {
    const result = quote(carts, carts.length > 1 ? offer : undefined)
    this.db
      .prepare(
        'INSERT INTO orders(id,restaurant,pickup,placed,sample,total,savings,stage,nextAt,request) VALUES(?,?,?,?,?,?,?,?,?,?)',
      )
      .run(
        id,
        shop.name,
        point,
        now,
        Number(sample),
        result.payable,
        result.savings,
        sample ? 4 : 0,
        sample ? 0 : now + stepMs,
        request ?? null,
      )
    for (const cart of carts) {
      const bill = result.bills.find((b) => b.student === cart.student)!
      const items = shop.menu
        .filter((d) => cart.counts[dishKey(d)])
        .map((d) => ({
          name: d.name,
          price: d.price,
          quantity: cart.counts[dishKey(d)],
        }))
      const insert = this.db.prepare(
        'INSERT INTO parcels(orderId,student,sim,code,details,collected) VALUES(?,?,?,?,?,?) ON CONFLICT(code) DO NOTHING',
      )
      const details = JSON.stringify({ items, bill })
      let inserted = false
      for (let n = 0; n < 20 && !inserted; n++) {
        const code = String(randomInt(100000, 1000000))
        inserted = !!insert.run(
          id,
          cart.student,
          Number(cart.simulated),
          code,
          details,
          Number(sample),
        ).changes
      }
      if (!inserted) throw Error('Could not allocate pickup code')
    }
  }
  history(student: string): Order[] {
    const rows = this.db
      .prepare(
        'SELECT o.* FROM orders o JOIN parcels p ON o.id=p.orderId WHERE p.student=? AND p.sim=0 ORDER BY o.sample ASC, placed DESC, o.rowid DESC',
      )
      .all(student) as Header[]
    return rows.map((o) => {
      const parcels = this.db
        .prepare(
          'SELECT student,code,details,collected FROM parcels WHERE orderId=? ORDER BY rowid',
        )
        .all(o.id) as Parcel[]
      const mine = parcels.find((p) => p.student === student)!
      return {
        id: o.id,
        restaurant: o.restaurant,
        pickup: o.pickup,
        placed: o.placed,
        sample: !!o.sample,
        total: o.total,
        savings: o.savings,
        stage: o.stage,
        nextAt: o.nextAt,
        packages: parcels.map((p) => ({
          name: p.student.split(' ')[0],
          mine: p.student === student,
          collected: !!p.collected,
        })),
        code: mine.code,
        ...JSON.parse(mine.details),
      }
    })
  }
  private move(id: string, stage: number, at: number) {
    const next = stage + 1
    this.db
      .prepare('UPDATE orders SET stage=?,nextAt=? WHERE id=?')
      .run(next, next === 4 ? 0 : at + (next === 3 ? collectionMs : stepMs), id)
    if (next >= 3)
      this.db
        .prepare(
          'UPDATE parcels SET collected=1 WHERE orderId=? AND (sim=1 OR ?=4)',
        )
        .run(id, next)
  }
  // Catch up from persisted deadlines even after server restarts.
  tick(now: number) {
    let updated = false
    for (let step = 0; step < 4; step++) {
      const due = this.db
        .prepare(
          'SELECT id,stage,nextAt FROM orders WHERE stage<4 AND nextAt<=?',
        )
        .all(now) as Header[]
      if (!due.length) break
      for (const o of due) this.move(o.id, o.stage, o.nextAt)
      updated = true
    }
    return updated
  }
  change(student: string, id: string, stage: number | undefined, now: number) {
    const row = this.db
      .prepare(
        'SELECT stage FROM orders JOIN parcels ON orders.id=parcels.orderId WHERE id=? AND student=? AND sim=0',
      )
      .get(id, student)
    if (!row) return false
    if (stage !== undefined) {
      if (row.stage !== stage || stage >= 3) return false
      this.move(id, stage, now)
    } else {
      if (row.stage !== 3) return false
      if (
        !this.db
          .prepare(
            'UPDATE parcels SET collected=1 WHERE student=? AND orderId=? AND collected=0',
          )
          .run(student, id).changes
      )
        return false
      if (
        !this.db
          .prepare('SELECT 1 FROM parcels WHERE orderId=? AND collected=0')
          .get(id)
      )
        this.move(id, 3, now)
    }
    return true
  }
}
