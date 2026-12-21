import type { DatabaseSync } from 'node:sqlite'
import type { Activity } from '../impact.ts'
import { campuses } from '../catalog.ts'

// A pool becomes an attempt when its first non-simulated cart joins. Keep the
// first match timestamp even if someone subsequently leaves or cancels.
export function observeJoin(
  db: DatabaseSync,
  id: string,
  point: string,
  now: number,
  sim: boolean,
  filled: number,
) {
  if (!sim)
    db.prepare(
      'INSERT OR IGNORE INTO attempts(id,point,started) VALUES(?,?,?)',
    ).run(id, point, now)
  if (filled >= 2)
    db.prepare(
      'UPDATE attempts SET matched=? WHERE id=? AND matched IS NULL',
    ).run(now, id)
}

export function activity(
  db: DatabaseSync,
  campus: number,
  now: number,
): Activity {
  const pattern = campuses[campus].name + '/%'
  const active = db
    .prepare(
      `SELECT count(*) AS n,coalesce(sum(seed),0) AS examples FROM pools
 WHERE point LIKE ? AND state='OPEN' AND until_ms>?`,
    )
    .get(pattern, now)!
  const attempts = db
    .prepare(
      `SELECT count(*) AS n,count(matched) AS matches,avg(matched-started) AS ms
 FROM attempts WHERE point LIKE ?`,
    )
    .get(pattern)!
  const rows = db
    .prepare(
      `SELECT o.restaurant,o.pickup,o.total,o.savings,count(*) AS people,
 sum(json_extract(p.details,'$.bill.food')) AS food,sum(json_extract(p.details,'$.bill.discount')) AS discount
 FROM orders o JOIN parcels p ON p.orderId=o.id
 WHERE o.pickup LIKE ? AND o.sample=0 AND o.request IS NULL
 GROUP BY o.id ORDER BY o.placed DESC,o.rowid DESC`,
    )
    .all(pattern) as {
    restaurant: string
    pickup: string
    total: number
    savings: number
    people: number
    food: number
    discount: number
  }[]
  const repeat = db
    .prepare(
      `SELECT count(*) AS n,count(*) FILTER (WHERE uses>1) AS repeats FROM
 (SELECT count(*) AS uses FROM parcels p JOIN orders o ON p.orderId=o.id
 WHERE o.pickup LIKE ? AND o.sample=0 AND o.request IS NULL AND p.sim=0 GROUP BY p.student)`,
    )
    .get(pattern)!
  const last = rows[0]
  return {
    active: Number(active.n),
    examples: Number(active.examples),
    attempts: Number(attempts.n),
    matches: Number(attempts.matches),
    matchMs: attempts.ms === null ? null : Number(attempts.ms),
    confirmed: rows.length,
    participants: rows.reduce((n, r) => n + r.people, 0),
    saved: rows.reduce((n, r) => n + r.savings, 0),
    food: rows.reduce((n, r) => n + r.food, 0),
    students: Number(repeat.n),
    repeat: Number(repeat.repeats),
    latest: last && {
      restaurant: last.restaurant,
      gate: last.pickup.split('/')[1],
      people: last.people,
      food: last.food,
      total: last.total,
      saved: last.savings,
      discount: last.discount,
    },
  }
}
