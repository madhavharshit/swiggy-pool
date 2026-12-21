import { activity, observeJoin } from './impactStore.ts'
import { OrderStore } from './orderStore.ts'
import type { Payment } from '../orders.ts'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import {
  campuses,
  students,
  initial,
  pickup,
  type Profile,
  type Restaurant,
  type Dish,
} from '../catalog.ts'
import { dishKey, maxFood, type Basket } from '../campusCart.ts'
import { quote } from '../pricing.ts'
import { offer, examples } from '../pools.ts'
import {
  capacities,
  windows,
  type Feed,
  type Member,
  type RequestBody,
  type SharedPool,
} from '../poolTypes.ts'

const bots = ['Riya', 'Neil', 'Zoya', 'Mira', 'Dev', 'Tara', 'Adi', 'Jay']
export class PoolError extends Error {}
function check(
  condition: unknown,
  message = 'Invalid pool request.',
): asserts condition {
  if (!condition) throw new PoolError(message)
}
export function validateProfile(p: Profile) {
  check(
    p &&
      students.includes(p.student) &&
      Number.isInteger(p.campus) &&
      Number.isInteger(p.gate) &&
      Number.isInteger(p.hostel) &&
      campuses[p.campus]?.gates[p.gate] &&
      campuses[p.campus].hostels[p.hostel],
    'Choose a valid student and pickup point.',
  )
}
type Counts = Basket['counts']
function total(r: Restaurant, counts: Counts) {
  check(counts && typeof counts === 'object' && !Array.isArray(counts))
  let value = 0
  for (const [id, n] of Object.entries(counts)) {
    const dish = r.menu.find((d) => dishKey(d) === id)
    check(
      dish,
      'An item is not on this pool’s menu. Choose from its saved menu.',
    )
    check(
      Number.isInteger(n) && n > 0 && n <= 20,
      'Choose between 1 and 20 of each item.',
    )
    value += dish.price * n
  }
  check(value <= maxFood, 'This cart exceeds the demo limit.')
  return value
}

function cleanText(v: unknown, len = 150) {
  return typeof v === 'string' ? v.slice(0, len) : ''
}
function image(v: unknown) {
  return typeof v === 'string' &&
    /^https:\/\/(?:[\w-]+\.)*(?:swiggy\.com|cloudinary\.com)\//i.test(v)
    ? v.slice(0, 1200)
    : ''
}
// Imported menus are demo snapshots. Freeze public fields only once at creation.
// Further joins and cart edits can never submit a subtotal or change these prices.
function freezeMenu(
  id: string,
  source: Restaurant | undefined,
  now: number,
): Restaurant {
  check(
    source &&
      id === source.id &&
      /^swiggy-[\w.-]{1,150}$/.test(id) &&
      source.name &&
      Array.isArray(source.menu) &&
      source.menu.length > 0 &&
      source.menu.length <= 100,
    'Choose an available restaurant or refresh your saved menu.',
  )
  const seen = new Set<string>()
  const menu = source.menu.map((d): Dish => {
    check(
      d &&
        d.id &&
        /^dish-[\w.-]{1,150}$/.test(d.id) &&
        !seen.has(d.id) &&
        cleanText(d.name) &&
        Number.isSafeInteger(d.price) &&
        d.price > 0 &&
        d.price <= maxFood,
      'Invalid saved menu. Choose dishes again.',
    )
    seen.add(d.id)
    return {
      id: d.id,
      name: cleanText(d.name),
      description: cleanText(d.description, 350),
      section: cleanText(d.section),
      price: d.price,
      veg: typeof d.veg === 'boolean' ? d.veg : undefined,
      image: image(d.image),
    }
  })
  return {
    id,
    name: cleanText(source.name),
    cuisine: cleanText(source.cuisine),
    rating: cleanText(source.rating, 6),
    eta: cleanText(source.eta, 40),
    image: image(source.image),
    importedAt: now,
    menu,
  }
}

type Stored = {
  id: string
  point: string
  owner: string | null
  created: number
  until_ms: number
  capacity: number
  version: number
  shop: string
  seed: number
  state: string
}
type Participant = {
  student: string
  counts: string
  ready: number
  sim: number
}

export class PoolStore {
  private db: DatabaseSync
  private catalog: Restaurant[]
  private orders: OrderStore
  constructor(path: string, catalog: Restaurant[]) {
    this.catalog = catalog
    this.db = new DatabaseSync(path)
    this.db.exec(`
 PRAGMA foreign_keys=ON;
 PRAGMA busy_timeout=3000;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS meta (id INTEGER PRIMARY KEY CHECK(id=1), epoch TEXT NOT NULL, revision INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS pools (
 id TEXT PRIMARY KEY, point TEXT NOT NULL, shop TEXT NOT NULL, owner TEXT,
 created INTEGER NOT NULL, until_ms INTEGER NOT NULL, capacity INTEGER NOT NULL CHECK(capacity BETWEEN 2 AND 6),
 version INTEGER NOT NULL DEFAULT 1, seed INTEGER NOT NULL, state TEXT NOT NULL CHECK(state IN ('OPEN','CANCELLED','EXPIRED'))
 );
 CREATE INDEX IF NOT EXISTS active_pools ON pools(state,point,until_ms);
 CREATE TABLE IF NOT EXISTS members (
 pool TEXT REFERENCES pools(id) ON DELETE CASCADE, student TEXT NOT NULL, counts TEXT NOT NULL,
 ready INTEGER NOT NULL DEFAULT 0, sim INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(pool, student)
 );
 CREATE TABLE IF NOT EXISTS attempts (
   id TEXT PRIMARY KEY, point TEXT NOT NULL, started INTEGER NOT NULL, matched INTEGER
 );
 CREATE TABLE IF NOT EXISTS payments (
  pool TEXT NOT NULL,student TEXT NOT NULL,version INTEGER NOT NULL,amount INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('confirmed','failed','revised')),
  PRIMARY KEY(pool,student), FOREIGN KEY(pool,student) REFERENCES members(pool,student) ON DELETE CASCADE
 );

 `)
    this.db
      .prepare('INSERT OR IGNORE INTO meta VALUES(1,?,0)')
      .run(randomUUID())
    this.orders = new OrderStore(this.db)
    this.transaction(() => this.orders.seed(this.catalog, Date.now()))
  }
  close() {
    this.db.close()
  }
  private transaction<T>(task: () => T) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = task()
      this.db.exec('COMMIT')
      return result
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }
  meta() {
    return this.db.prepare('SELECT epoch,revision FROM meta').get() as {
      epoch: string
      revision: number
    }
  }
  activity(campus: number, now = Date.now()) {
    check(Number.isInteger(campus) && campuses[campus], 'Choose a campus.')
    return activity(this.db, campus, now)
  }
  private bump() {
    this.db.exec('UPDATE meta SET revision=revision+1')
  }
  expire(now: number) {
    return this.transaction(() => {
      const changed = this.db
        .prepare(
          "UPDATE pools SET state='EXPIRED' WHERE state='OPEN' AND until_ms<=?",
        )
        .run(now).changes
      if (changed)
        this.db.exec(
          "DELETE FROM payments WHERE pool IN (SELECT id FROM pools WHERE state='EXPIRED')",
        )
      const advanced = this.orders.tick(now)
      if (changed || advanced) this.bump()
      return !!changed || advanced
    })
  }
  private read(p: Stored): SharedPool {
    const shop = JSON.parse(p.shop) as Restaurant
    const rows = this.db
      .prepare(
        'SELECT student,counts,ready,sim FROM members WHERE pool=? ORDER BY rowid',
      )
      .all(p.id) as Participant[]
    const carts: Member[] = rows.map((m) => {
      const counts = JSON.parse(m.counts)
      return {
        student: m.student,
        counts,
        food: total(shop, counts),
        ready: !!m.ready,
        simulated: !!m.sim,
        payment: this.db
          .prepare(
            'SELECT version,amount,status FROM payments WHERE pool=? AND student=?',
          )
          .get(p.id, m.student) as Payment | undefined,
      }
    })
    const included = carts.filter((c) => c.food > 0)
    return {
      id: p.id,
      pickup: p.point,
      restaurant: shop.id,
      shop,
      owner: p.owner,
      created: p.created,
      capacity: p.capacity,
      closesAt: p.until_ms,
      state: p.state,
      version: p.version,
      carts,
      offer,
      estimate: included.length ? quote(included, offer) : null,
    }
  }
  private pool(id: string, now: number) {
    const row = this.db
      .prepare("SELECT * FROM pools WHERE id=? AND state='OPEN' AND until_ms>?")
      .get(id, now)
    check(row, 'This pool has closed. You can still order individually.')
    return this.read(row as Stored)
  }
  private active(student: string) {
    return this.db
      .prepare(
        "SELECT p.id FROM pools p JOIN members m ON m.pool=p.id WHERE m.student=? AND p.state='OPEN' AND m.sim=0",
      )
      .get(student)
  }
  private insert(
    point: string,
    shop: Restaurant,
    owner: string | null,
    cap: number,
    now: number,
    until: number,
    seed = false,
  ) {
    const id = randomUUID().slice(0, 8).toUpperCase()
    this.db
      .prepare(
        "INSERT INTO pools(id,point,shop,owner,created,until_ms,capacity,seed,state) VALUES(?,?,?,?,?,?,?,?,'OPEN')",
      )
      .run(
        id,
        point,
        JSON.stringify(shop),
        owner,
        now,
        until,
        cap,
        Number(seed),
      )
    return id
  }
  private changed(id: string) {
    this.db.prepare('UPDATE pools SET version=version+1 WHERE id=?').run(id)
    this.db.prepare('UPDATE members SET ready=sim WHERE pool=?').run(id)
    this.db
      .prepare("DELETE FROM payments WHERE pool=? AND status='failed'")
      .run(id)
    this.db.prepare("UPDATE payments SET status='revised' WHERE pool=?").run(id)
  }
  private join(
    id: string,
    point: string,
    student: string,
    restaurant: string,
    counts: Counts,
    now: number,
    sim = false,
    expected?: number,
  ) {
    const pool = this.pool(id, now)
    check(pool.pickup === point, 'This pool has a different pickup point.')
    check(
      pool.restaurant === restaurant,
      'Your cart is from another restaurant.',
    )
    check(
      !pool.carts.some((c) => c.student === student),
      'You already joined this pool.',
    )
    check(sim || !this.active(student), 'Leave your current pool first.')
    check(pool.carts.length < pool.capacity, 'This pool is full.')
    const food = total(pool.shop, counts)
    check(food, 'Add a dish before joining.')
    check(
      expected === undefined || expected === food,
      'Menu prices changed. Check the saved pool menu.',
    )
    this.db
      .prepare(
        'INSERT INTO members(pool,student,counts,ready,sim) VALUES(?,?,?,?,?)',
      )
      .run(id, student, JSON.stringify(counts), Number(sim), Number(sim))
    observeJoin(
      this.db,
      id,
      point,
      now,
      sim,
      1 + pool.carts.filter((c) => c.food > 0).length,
    )
    this.changed(id)
  }
  private simulate(id: string, now: number, dish?: Dish, preferred?: string) {
    const p = this.pool(id, now)
    const name =
      preferred ?? bots.find((b) => !p.carts.some((m) => m.student === b))
    check(name, 'This pool is full.')
    const item = dish ?? p.shop.menu[p.carts.length % p.shop.menu.length]
    this.join(
      id,
      p.pickup,
      name,
      p.restaurant,
      { [dishKey(item)]: 1 },
      now,
      true,
    )
  }
  private seed(point: string, now: number) {
    for (const sample of examples(this.catalog, point, now)) {
      const shop = this.catalog.find((r) => r.id === sample.restaurant)!
      const existing = this.db
        .prepare(
          "SELECT shop FROM pools WHERE point=? AND state='OPEN' AND seed=1",
        )
        .all(point)
      if (existing.some((r) => JSON.parse(String(r.shop)).id === shop.id))
        continue
      const id = this.insert(
        point,
        shop,
        null,
        sample.capacity,
        now,
        sample.closesAt,
        true,
      )
      for (const c of sample.carts) {
        const item =
          shop.menu.find((d) => d.price === c.food) ??
          shop.menu.reduce((a, b) => (a.price < b.price ? a : b))
        this.simulate(id, now, item, c.student)
      }
    }
  }
  ensure(point: string, now: number) {
    return this.transaction(() => {
      if (
        point.endsWith('South Gate') ||
        this.db
          .prepare(
            "SELECT 1 FROM pools WHERE point=? AND seed=1 AND state='OPEN' AND until_ms>?",
          )
          .get(point, now)
      )
        return false
      this.seed(point, now)
      this.bump()
      return true
    })
  }
  feed(profile: Profile, now: number): Feed {
    validateProfile(profile)
    const rows = this.db
      .prepare(
        `SELECT * FROM pools WHERE state='OPEN' AND until_ms>? AND
 (point=? OR id IN(SELECT pool FROM members WHERE student=? AND sim=0)) ORDER BY seed ASC, created DESC`,
      )
      .all(now, pickup(profile), profile.student) as Stored[]
    return {
      ...this.meta(),
      now,
      availableStudents: students.filter((s) => !this.active(s)),
      pools: rows.map((p) => this.read(p)),
      orders: this.orders.history(profile.student),
    }
  }
  private pay(
    pool: SharedPool,
    member: Member,
    action: Extract<RequestBody['action'], { type: 'pay' }>,
    now: number,
  ) {
    const { id, carts, version, estimate } = pool
    const bill = estimate?.bills.find((b) => b.student === member.student)
    check(
      bill && version === action.version && action.amount === bill.payable,
      'Bill changed. Review your updated share.',
    )
    check(
      carts.length >= 2 && carts.every((c) => c.ready && c.food > 0),
      'Wait for every student to mark a non-empty cart ready.',
    )
    check(
      member.payment?.status !== 'confirmed',
      'You have already confirmed this bill.',
    )
    check(action.fail === undefined || typeof action.fail === 'boolean')
    const save = this.db
      .prepare(`INSERT INTO payments(pool,student,version,amount,status) VALUES(?,?,?,?,?)
      ON CONFLICT(pool,student) DO UPDATE SET version=excluded.version,amount=excluded.amount,status=excluded.status`)
    save.run(
      id,
      member.student,
      version,
      bill.payable,
      action.fail ? 'failed' : 'confirmed',
    )
    if (action.fail) return
    for (const c of carts.filter((c) => c.simulated)) {
      const share = estimate!.bills.find((b) => b.student === c.student)!
      save.run(id, c.student, version, share.payable, 'confirmed')
    }
    const approved = this.db
      .prepare(
        "SELECT student,amount FROM payments WHERE pool=? AND version=? AND status='confirmed'",
      )
      .all(id, version)
    if (
      !estimate!.bills.every((b) =>
        approved.some((a) => a.student === b.student && a.amount === b.payable),
      )
    )
      return
    // Atomically replace the open pool with a single immutable order.
    this.orders.place(id, pool.shop, pool.pickup, carts, now)
    this.db.prepare('DELETE FROM pools WHERE id=?').run(id)
  }
  act(body: RequestBody, now = Date.now()) {
    const { profile, action: a } = body
    validateProfile(profile)
    check(a && typeof a.type === 'string')
    const student = profile.student,
      point = pickup(profile)
    this.expire(now)
    return this.transaction(() => {
      check(this.meta().epoch === body.epoch, 'The demo was reset. Try again.')
      let id = ''
      if (a.type === 'reset') {
        this.db.exec(
          'DELETE FROM pools; DELETE FROM orders; DELETE FROM attempts',
        )
        this.orders.seed(this.catalog, now)
        this.db.prepare('UPDATE meta SET epoch=?').run(randomUUID())
        this.seed(pickup(initial), now)
      } else if (a.type === 'seed') {
        this.seed(point, now)
      } else if (a.type === 'advance' || a.type === 'collect') {
        check(
          typeof a.id === 'string' &&
            (a.type !== 'advance' || Number.isInteger(a.stage)),
        )
        id = a.id
        check(
          this.orders.change(
            student,
            id,
            a.type === 'advance' ? a.stage : undefined,
            now,
          ),
          'Order status changed. Check your latest tracking update.',
        )
      } else if (a.type === 'solo') {
        check(
          typeof a.request === 'string' &&
            /^[a-zA-Z0-9-]{10,80}$/.test(a.request),
        )
        const request = student + '/' + a.request
        const existing = this.db
          .prepare('SELECT id FROM orders WHERE request=?')
          .get(request)
        if (existing) return String(existing.id)
        check(!this.active(student), 'Leave your current pool first.')
        const shop =
          this.catalog.find((r) => r.id === a.restaurant) ??
          freezeMenu(a.restaurant, a.snapshot, now)
        const food = total(shop, a.counts)
        check(
          food && quote([{ student, food }]).payable === a.amount,
          'Check your solo total again.',
        )
        id = 'S-' + randomUUID().slice(0, 8).toUpperCase()
        this.orders.place(
          id,
          shop,
          point,
          [{ student, counts: a.counts, food, simulated: false }],
          now,
          false,
          request,
        )
      } else if (a.type === 'create') {
        check(!this.active(student), 'Leave your current pool first.')
        check(
          capacities.includes(a.capacity) && windows.includes(a.minutes),
          'Choose a valid pool size and wait time.',
        )
        const shop =
          this.catalog.find((s) => s.id === a.restaurant) ??
          freezeMenu(a.restaurant, a.snapshot, now)
        id = this.insert(
          point,
          shop,
          student,
          a.capacity,
          now,
          now + a.minutes * 60000,
        )
        this.join(id, point, student, shop.id, a.counts, now)
        if (a.withStudents === true) {
          const sorted = [...shop.menu].sort((a, b) => a.price - b.price)
          for (let i = 0; i < Math.min(3, a.capacity - 1); i++)
            this.simulate(id, now, sorted[i % sorted.length])
        }
      } else {
        check(typeof a.id === 'string')
        id = a.id
        const pool = this.pool(id, now)
        if (a.type === 'join') {
          check(Number.isSafeInteger(a.expectedFood))
          this.join(
            id,
            point,
            student,
            a.restaurant,
            a.counts,
            now,
            false,
            a.expectedFood,
          )
        } else {
          const member = pool.carts.find(
            (c) => c.student === student && !c.simulated,
          )
          check(member, 'Join this pool first.')
          if (a.type === 'pay') {
            this.pay(pool, member, a, now)
          } else if (a.type === 'withdraw') {
            check(
              a.version === pool.version &&
                member.payment?.status === 'confirmed',
              'This confirmation is no longer current.',
            )
            this.db
              .prepare('DELETE FROM payments WHERE pool=? AND student=?')
              .run(id, student)
          } else if (a.type === 'cancel') {
            this.db.prepare('DELETE FROM payments WHERE pool=?').run(id)
            check(student === pool.owner, 'Only the host can cancel this pool.')
            this.db
              .prepare("UPDATE pools SET state='CANCELLED' WHERE id=?")
              .run(id)
          } else if (a.type === 'leave') {
            this.db
              .prepare('DELETE FROM members WHERE pool=? AND student=?')
              .run(id, student)
            if (pool.owner === student) {
              const next = pool.carts.find(
                (c) => !c.simulated && c.student !== student,
              )
              this.db
                .prepare('UPDATE pools SET owner=?,state=? WHERE id=?')
                .run(next?.student ?? null, next ? 'OPEN' : 'CANCELLED', id)
            }
            this.changed(id)
          } else if (a.type === 'simulate') {
            this.simulate(id, now)
          } else if (a.type === 'item') {
            check(
              typeof a.dish === 'string' && (a.delta === 1 || a.delta === -1),
            )
            check(
              pool.shop.menu.some((d) => dishKey(d) === a.dish),
              'Dish unavailable.',
            )
            const counts = member.counts
            const qty = (counts[a.dish] ?? 0) + a.delta
            if (qty === 0) delete counts[a.dish]
            else counts[a.dish] = qty
            total(pool.shop, counts)
            this.db
              .prepare('UPDATE members SET counts=? WHERE pool=? AND student=?')
              .run(JSON.stringify(counts), id, student)
            if (!member.food && qty > 0 && pool.carts.some((c) => c.food > 0))
              observeJoin(this.db, id, pool.pickup, now, false, 2)
            this.changed(id)
          } else if (a.type === 'ready') {
            check(
              typeof a.ready === 'boolean' && pool.version === a.version,
              'The pool changed. Review the new estimate.',
            )
            check(member.food > 0, 'Add an item to mark your cart ready.')
            if (!a.ready)
              this.db
                .prepare(
                  "DELETE FROM payments WHERE pool=? AND student=? AND status!='revised'",
                )
                .run(id, student)
            this.db
              .prepare('UPDATE members SET ready=? WHERE pool=? AND student=?')
              .run(Number(a.ready), id, student)
          } else throw new PoolError('Unknown pool action.')
        }
      }
      this.bump()
      return id
    })
  }
}
