import { useState } from 'react'
import {
  ArrowRight,
  MapPin,
  Minus,
  Plus,
  UsersRound,
  Timer,
} from 'lucide-react'
import { capacities, windows, type SharedPool } from './poolTypes'
import type { PoolConnection } from './usePools'
import {
  campuses,
  gateLabel,
  pickupLabels,
  type Restaurant,
  type Profile,
} from './catalog'
import { dishKey, maxFood, type Basket } from './campusCart'
import { matches } from './matching'
import { quote } from './pricing'
import { Modal } from './Modal'

export const rupees = (n: number) =>
  '₹' +
  (n / 100).toLocaleString('en-IN', {
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })
export const countdown = (ms: number) =>
  new Date(Math.max(0, ms)).toISOString().slice(14, 19)
export function PoolActions({
  profile,
  shops,
  basket,
  initial,
  joinId,
  connection,
  now,
  close,
  enter,
}: {
  profile: Profile
  shops: Restaurant[]
  basket: Basket
  initial: Restaurant
  joinId?: string
  connection: PoolConnection
  now: number
  close: () => void
  enter: (id: string, p: Profile) => void
}) {
  const [selected, select] = useState(initial.id)
  const [capacity, setCapacity] = useState(5)
  const [minutes, setMinutes] = useState(5)
  const [gate, setGate] = useState(profile.gate)
  const [withStudents, simulate] = useState(
    !!initial.importedAt &&
      campuses[profile.campus].gates[profile.gate] !== 'South Gate',
  )
  const [choice, choose] = useState('')
  const [qty, setQty] = useState(1)
  const { feed, busy, error, send } = connection
  const pool = feed?.pools.find((p) => p.id === joinId)
  const shop = pool?.shop ?? shops.find((r) => r.id === selected)
  const gates = campuses[profile.campus].gates.map(gateLabel)
  if (
    !shop ||
    (joinId &&
      (!pool || pool.closesAt <= now || pool.carts.length >= pool.capacity))
  )
    return (
      <Modal title="Pool unavailable" close={close}>
        <p>This pool is closed or full. Your own cart is unchanged.</p>
        <button className="primary full" onClick={close}>
          Go back
        </button>
      </Modal>
    )
  const same =
    basket.restaurant === shop.id &&
    Object.keys(basket.counts).every((key) => {
      const dish = shop.menu.find((d) => dishKey(d) === key)
      return (
        dish &&
        (!basket.snapshot ||
          basket.snapshot.menu.find((d) => dishKey(d) === key)?.price ===
            dish.price)
      )
    })
  const useCart = same && !!Object.keys(basket.counts).length && !choice
  const dish = shop.menu.find((d) => dishKey(d) === choice) ?? shop.menu[0]
  const counts = useCart ? basket.counts : { [dishKey(dish)]: qty }
  const lines = shop.menu.filter((d) => counts[dishKey(d)])
  const food = lines.reduce((sum, d) => sum + counts[dishKey(d)] * d.price, 0)
  const estimate = pool
    ? matches(
        [pool],
        pool.pickup,
        profile.student,
        new Map([[shop.id, { food }]]),
        now,
      )[0]?.bill
    : undefined
  const replace = !!Object.keys(basket.counts).length && !useCart
  async function submit() {
    if (!shop) return
    const actor = gate === profile.gate ? profile : { ...profile, gate }
    const result = await send(
      pool
        ? {
            type: 'join',
            id: pool.id,
            restaurant: shop.id,
            expectedFood: food,
            counts,
          }
        : {
            type: 'create',
            restaurant: shop.id,
            counts,
            minutes,
            capacity,
            withStudents,
            snapshot: shop.importedAt ? shop : undefined,
          },
      actor,
    )
    if (result) enter(result.id, actor)
  }
  return (
    <Modal title={pool ? 'Join pool' : 'Create a pool'} close={close}>
      <div className="poolForm">
        {pool ? (
          <>
            <h3>{shop.name}</h3>
            <div className="inline muted">
              <MapPin />
              {gates[gate]} · {pool.carts.length}/{pool.capacity} students ·{' '}
              {countdown(pool.closesAt - now)} left
            </div>
          </>
        ) : (
          <>
            <label>
              Restaurant
              <select
                value={shop.id}
                onChange={(e) => {
                  select(e.target.value)
                  simulate(false)
                  choose('')
                  setQty(1)
                }}
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Campus pickup
              <select
                value={gate}
                onChange={(e) => setGate(Number(e.target.value))}
              >
                {gates.map((g, i) => (
                  <option key={g} value={i}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            {gate !== profile.gate && (
              <small>This also changes your selected campus pickup.</small>
            )}
            <div className="duo">
              <label>
                <UsersRound size={16} /> Max students
                <select
                  value={capacity}
                  onChange={(e) => setCapacity(+e.target.value)}
                >
                  {capacities.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                <Timer size={16} /> Wait time
                <select
                  value={minutes}
                  onChange={(e) => setMinutes(+e.target.value)}
                >
                  {windows.map((n) => (
                    <option value={n} key={n}>
                      {n} min
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
        {useCart ? (
          <div className="basketPreview">
            <b>Your cart</b>
            {lines.map((d) => (
              <div key={dishKey(d)} className="row">
                <span>
                  {counts[dishKey(d)]} × {d.name}
                </span>
                <b>{rupees(counts[dishKey(d)] * d.price)}</b>
              </div>
            ))}
          </div>
        ) : (
          <>
            <label>
              Your first dish
              <select
                value={dishKey(dish)}
                onChange={(e) => {
                  choose(e.target.value)
                  setQty(1)
                }}
              >
                {shop.menu.map((d) => (
                  <option key={dishKey(d)} value={dishKey(d)}>
                    {d.name} · {rupees(d.price)}
                  </option>
                ))}
              </select>
            </label>
            <div className="row">
              <div className="step">
                <button
                  disabled={qty <= 1}
                  aria-label="Decrease quantity"
                  onClick={() => setQty(qty - 1)}
                >
                  <Minus />
                </button>
                {qty}
                <button
                  disabled={qty >= 20 || dish.price * (qty + 1) > maxFood}
                  aria-label="Increase quantity"
                  onClick={() => setQty(qty + 1)}
                >
                  <Plus />
                </button>
              </div>
              <strong>{rupees(food)}</strong>
            </div>
          </>
        )}
        {replace && (
          <p className="red">
            Continuing will replace your existing campus cart. Your Swiggy cart
            is unchanged.
          </p>
        )}
        {!pool && (
          <label className="inline checkSim">
            <input
              type="checkbox"
              checked={withStudents}
              onChange={(e) => simulate(e.target.checked)}
            />
            Simulate {Math.min(3, capacity - 1)} students joining at the start
          </label>
        )}
        {estimate ? (
          <div className="compareBox">
            <div className="row">
              <span>Your estimated total</span>
              <b>{rupees(estimate.payable)}</b>
            </div>
            <div className="row green">
              <b>Estimated savings</b>
              <b>{rupees(estimate.savings)}</b>
            </div>
          </div>
        ) : (
          <p className="muted">
            Solo total{' '}
            {rupees(quote([{ food, student: profile.student }]).payable)}. Your
            share updates as others join.
          </p>
        )}
        <p className="muted">
          Edit your food in the lobby. No payment or real order.
        </p>
        {!connection.online && <p role="alert">Waiting for the pool server…</p>}
        {error && (
          <p className="red" role="alert">
            {error}
          </p>
        )}
        <button className="primary full" disabled={busy} onClick={submit}>
          {pool ? 'Join pool' : 'Create pool'} <ArrowRight />
        </button>
      </div>
    </Modal>
  )
}
export function ActiveBanner({
  pool,
  now,
  onClick,
}: {
  pool: SharedPool
  now: number
  onClick: () => void
}) {
  return (
    <button className="activePool row" onClick={onClick}>
      <span>
        <b>
          {pool.shop.name} · {pool.carts.length}/{pool.capacity}
        </b>
        <small>
          {pickupLabels(pool.pickup)[1]} · {countdown(pool.closesAt - now)} left
        </small>
      </span>
      <strong className="inline">
        View lobby <ArrowRight size={18} />
      </strong>
    </button>
  )
}
