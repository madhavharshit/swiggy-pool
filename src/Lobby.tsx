import { Checkout } from './Checkout'
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  LockKeyhole,
  LockKeyholeOpen,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  UserRoundPlus,
  UsersRound,
  X,
} from 'lucide-react'
import { Modal } from './Modal'
import type { SharedPool } from './poolTypes'
import { dishKey, maxFood } from './campusCart'
import { campuses, gateLabel, students, type Dish } from './catalog'
import { countdown, rupees } from './PoolActions'
import type { PoolConnection } from './usePools'
import { offer } from './pools'
import type { ReactNode } from 'react'
import './lobby.css'

function Counter({ value }: { value: number }) {
  const [shown, set] = useState(value)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      set(value)
      return
    }
    const start = performance.now(),
      from = shown
    let id = 0
    function frame(time: number) {
      const part = Math.min(1, Math.max(0, (time - start) / 360))
      set(Math.round(from + (value - from) * (1 - (1 - part) ** 3)))
      if (part < 1) id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [value])
  return <>{rupees(shown)}</>
}
export function Lobby({
  pool,
  student,
  now,
  connection,
  photo,
  back,
  exit,
}: {
  pool: SharedPool
  student: string
  now: number
  connection: PoolConnection
  photo: (d: Dish) => ReactNode
  back: () => void
  exit: () => void
}) {
  const [dialog, open] = useState<'menu' | 'cancel' | 'leave' | null>(null)
  const [search, find] = useState('')
  const { shop, carts, estimate, id } = pool
  const mine = carts.find((m) => m.student === student)!
  const bill = estimate?.bills.find((b) => b.student === student)
  const { error, send } = connection
  const busy = connection.busy || pool.closesAt <= now
  const ready = carts.filter((m) => m.ready).length
  const confirmed = carts.filter(
    (c) => c.payment?.status === 'confirmed',
  ).length
  const full = carts.length >= pool.capacity
  const remaining = estimate?.remaining ?? offer.threshold
  const unlocked = !!estimate?.discount
  const [campus, gate] = pool.pickup.split('/')
  const guest = connection.feed?.availableStudents[0]
  const campusIndex = campuses.findIndex((c) => c.name === campus)
  const gateIndex = campuses[campusIndex].gates.indexOf(gate)
  const lines = shop.menu.filter((d) => mine.counts[dishKey(d)])
  const suggestion =
    remaining > 0
      ? shop.menu
          .filter(
            (d) => d.price >= remaining && (mine.counts[dishKey(d)] ?? 0) < 20,
          )
          .sort((a, b) => a.price - b.price)[0]
      : null
  const [activity, announce] = useState('')
  const [previous, remember] = useState(pool)
  useEffect(() => {
    if (
      previous.version === pool.version &&
      previous.carts.every(
        (m, i) =>
          m.ready === carts[i]?.ready &&
          m.payment?.status === carts[i]?.payment?.status,
      )
    )
      return
    const joined = carts.find(
      (m) => !previous.carts.some((c) => c.student === m.student),
    )
    const left = previous.carts.find(
      (m) => !carts.some((c) => c.student === m.student),
    )
    const message = joined
      ? joined.student.split(' ')[0] + ' joined the pool'
      : left
        ? left.student.split(' ')[0] + ' left the pool'
        : previous.estimate?.food !== estimate?.food
          ? 'Cart updated · Review the new estimate'
          : 'Checkout status updated'
    announce(message)
    remember(pool)
  }, [pool, previous, carts, estimate])
  function controls(d: Dish) {
    const key = dishKey(d),
      n = mine.counts[key] ?? 0
    return (
      <div className="step">
        {n > 0 && (
          <>
            <button
              aria-label={'Remove ' + d.name}
              disabled={busy}
              onClick={() => send({ type: 'item', id, dish: key, delta: -1 })}
            >
              <Minus />
            </button>
            <span>{n}</span>
          </>
        )}
        <button
          aria-label={'Add ' + d.name}
          disabled={busy || n >= 20 || mine.food + d.price > maxFood}
          onClick={() => send({ type: 'item', id, dish: key, delta: 1 })}
        >
          {!n && 'Add '}
          <Plus />
        </button>
      </div>
    )
  }
  function menuLine(d: Dish) {
    return (
      <div className="lobbyDish" key={dishKey(d)}>
        <div className="miniPhoto">{photo(d)}</div>
        <div>
          <b>{d.name}</b>
          <small>{rupees(d.price)} each</small>
        </div>
        {controls(d)}
      </div>
    )
  }
  const visible = shop.menu.filter((d) =>
    (d.name + ' ' + d.section)
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )
  function close() {
    open(null)
    connection.clearError()
  }
  return (
    <section className="lobby">
      <div className="row lobbyTop">
        <button className="text" onClick={back}>
          <ArrowLeft />
          Campus pools
        </button>
        <span className={'connection ' + (connection.online ? '' : 'offline')}>
          <i />
          {connection.online ? 'Live updates' : 'Reconnecting'}
        </span>
      </div>
      <div className="lobbyHeading">
        <div className="shopPic">{photo(shop.menu[0])}</div>
        <div className="lobbyName">
          <div className="eyebrow">
            POOL #{id}
            {shop.importedAt ? ' · Saved Swiggy menu' : ''}
          </div>
          <h1>{shop.name}</h1>
          <p>
            <MapPin size={16} />
            {gateLabel(gate)} · {campuses[campusIndex].label}
          </p>
        </div>
        <div
          className={
            'timeLeft ' + (pool.closesAt - now < 60000 ? 'ending' : '')
          }
        >
          <span>
            <Clock3 size={17} /> {countdown(pool.closesAt - now)}
          </span>
          Time left
        </div>
      </div>
      <div className="lobbyGrid">
        <div className="lobbyMain">
          <section className="panel friends">
            <div className="row">
              <h3>
                <UsersRound /> In this pool
              </h3>
              <b className="slotBadge">
                {carts.length} / {pool.capacity} joined
              </b>
            </div>
            <div className="members">
              {carts.map((m, i) => {
                const self = m.student === student
                const details = shop.menu
                  .filter((d) => m.counts[dishKey(d)])
                  .map((d) => m.counts[dishKey(d)] + ' × ' + d.name)
                  .join(', ')
                return (
                  <div className="member" key={m.student}>
                    <div className={'avatar tone' + i}>{m.student[0]}</div>
                    <div className="memberDetails">
                      <strong>
                        {m.student.split(' ')[0]}
                        {self ? ' (you)' : ''}
                      </strong>
                      {pool.owner === m.student && <small>Host</small>}
                      {m.simulated && <small>Demo</small>}
                      <p title={details}>{details || 'Choosing food'}</p>
                    </div>
                    <div className="memberCost">
                      <b>{rupees(m.food)}</b>
                      <span className={m.ready ? 'green' : ''}>
                        {m.payment?.status === 'confirmed' ? (
                          'Confirmed'
                        ) : m.payment?.status === 'failed' ? (
                          <span className="red">Retry</span>
                        ) : m.ready ? (
                          <>
                            <Check size={13} />
                            Ready
                          </>
                        ) : (
                          'Choosing'
                        )}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="row simulateRow">
              <span>
                {full
                  ? 'Pool full'
                  : pool.capacity -
                    carts.length +
                    ' ' +
                    (pool.capacity - carts.length === 1 ? 'seat' : 'seats') +
                    ' left'}
              </span>
              <button
                className="text"
                disabled={busy || full}
                onClick={() => send({ type: 'simulate', id })}
              >
                <UserRoundPlus /> Simulate a join
              </button>
            </div>
            {guest && !full && (
              <div className="row guestLink">
                <span>Test in a second tab</span>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={
                    '/?visit=' +
                    id +
                    '&as=' +
                    students.indexOf(guest) +
                    '&campus=' +
                    campusIndex +
                    '&gate=' +
                    gateIndex
                  }
                >
                  Open as {guest.split(' ')[0]} <ArrowUpRight size={15} />
                </a>
              </div>
            )}
            <div className="poolActivity" role="status">
              {activity}
            </div>
          </section>
          <section className="panel myItems">
            <div className="row">
              <h3>
                <ShoppingBag /> Your food
              </h3>
              <button
                className="text"
                onClick={() => {
                  find('')
                  open('menu')
                }}
              >
                Add items <Plus />
              </button>
            </div>
            {lines.map(menuLine)}
            {!lines.length && (
              <p className="muted">
                Add a dish to share delivery costs. Empty carts don’t count
                toward the split.
              </p>
            )}
            <div className="row">
              <span>Food subtotal</span>
              <strong>{rupees(mine.food)}</strong>
            </div>
          </section>
        </div>
        <aside className="lobbySide">
          <section className={'panel unlock ' + (unlocked ? 'unlocked' : '')}>
            <div className="row">
              <h3>
                {unlocked ? <LockKeyholeOpen /> : <LockKeyhole />} Unlock
                together
              </h3>
              <b>{rupees(offer.amount)} off</b>
            </div>
            <div className="row amountProgress">
              <span>Combined cart</span>
              <b>
                <Counter value={estimate?.food ?? 0} />{' '}
                <span>/ {rupees(offer.threshold)}</span>
              </b>
            </div>
            <div
              role="progressbar"
              aria-label="Unlock together"
              aria-valuemin={0}
              aria-valuemax={offer.threshold / 100}
              aria-valuenow={
                Math.min(offer.threshold, estimate?.food ?? 0) / 100
              }
              className="poolTrack"
            >
              <div
                style={{
                  width:
                    100 * Math.min(1, (estimate?.food ?? 0) / offer.threshold) +
                    '%',
                }}
              />
            </div>
            <p key={String(unlocked)}>
              {unlocked ? (
                <>
                  <CheckCircle2 size={16} /> Offer unlocked · shared by food
                  value
                </>
              ) : remaining ? (
                <>
                  Only <b>{rupees(remaining)}</b> more for the demo offer
                </>
              ) : (
                'One more filled cart to unlock this offer'
              )}
            </p>
            {suggestion && (
              <button
                className="suggest"
                onClick={() => {
                  find(suggestion.name)
                  open('menu')
                }}
              >
                Try {suggestion.name} · {rupees(suggestion.price)}{' '}
                <ChevronRight size={16} />
              </button>
            )}
          </section>
          <section className="panel personal">
            <h3>Your estimate</h3>
            {bill ? (
              <>
                <div className="saveBox">
                  <span>You save</span>
                  <strong>
                    <Counter value={bill.savings} />
                  </strong>
                </div>
                <div className="row muted">
                  <span>Ordering solo</span>
                  <b>{rupees(bill.solo)}</b>
                </div>
                <div className="row">
                  <span>Food</span>
                  <span>{rupees(bill.food)}</span>
                </div>
                <div className="row">
                  <span>GST + other charges</span>
                  <span>{rupees(bill.tax + bill.personalFee)}</span>
                </div>
                <div className="row">
                  <span>Delivery ÷ {estimate!.bills.length}</span>
                  <span>{rupees(bill.delivery)}</span>
                </div>
                <div className="row">
                  <span>Offer share</span>
                  <span>
                    {bill.discount ? '−' : ''}
                    {rupees(bill.discount)}
                  </span>
                </div>
                <div className="row poolPayable">
                  <strong>With pool</strong>
                  <strong>{rupees(bill.payable)}</strong>
                </div>
              </>
            ) : (
              <p className="muted">
                Your estimate will appear after you choose food.
              </p>
            )}
            {mine.payment?.status !== 'confirmed' && (
              <button
                className={(mine.ready ? 'secondary' : 'primary') + ' full'}
                disabled={busy || !bill}
                onClick={() =>
                  send({
                    type: 'ready',
                    id,
                    ready: !mine.ready,
                    version: pool.version,
                  })
                }
              >
                <CheckCircle2 size={18} />
                {mine.ready ? 'Ready · Undo' : 'Mark my cart ready'}
              </button>
            )}
            <p className="readyLabel">
              {ready} of {carts.length} ready ·{' '}
              {carts.length === 1
                ? 'Waiting for another student'
                : ready === carts.length
                  ? 'All carts ready'
                  : 'Waiting for carts'}
            </p>
            {confirmed > 0 && (
              <p className="readyLabel green" role="status">
                {confirmed} of {carts.length} payments confirmed
              </p>
            )}
            <Checkout
              pool={pool}
              student={student}
              connection={connection}
              now={now}
            />
          </section>
        </aside>
      </div>
      <div className="row exitRow">
        <button className="back" onClick={() => open('leave')}>
          <LogOut size={17} /> Leave pool
        </button>
        {pool.owner === student && (
          <button className="text red" onClick={() => open('cancel')}>
            Cancel pool
          </button>
        )}
      </div>
      {dialog === 'menu' && (
        <Modal title="Add to your cart" close={close}>
          <div className="menuPicker">
            <div className="search">
              <Search />
              <input
                aria-label="Search menu"
                placeholder="Search this menu"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              {search && (
                <button onClick={() => find('')} aria-label="Clear">
                  <X />
                </button>
              )}
            </div>
            <div className="pickerItems">
              {visible.map(menuLine)}
              {!visible.length && <p>No matching dishes.</p>}
            </div>
            {error && (
              <p role="alert" className="red">
                {error}
              </p>
            )}
            <button className="primary full" onClick={close}>
              Done · {rupees(mine.food)}
            </button>
          </div>
        </Modal>
      )}
      {(dialog === 'cancel' || dialog === 'leave') && (
        <Modal
          title={
            dialog === 'leave' ? 'Leave this pool?' : 'Cancel for everyone?'
          }
          close={close}
        >
          <p>
            {dialog === 'cancel'
              ? 'All participants will return to individual checkout.'
              : 'Your share will be removed and everyone else’s estimate will update.'}{' '}
            You keep your individual cart. No one is charged.
          </p>
          {error && (
            <p role="alert" className="red">
              {error}
            </p>
          )}
          <button
            className="primary full"
            disabled={busy}
            onClick={async () => {
              const result = await send({ type: dialog, id })
              if (result) exit()
            }}
          >
            {dialog === 'leave' ? 'Leave pool' : 'Cancel for everyone'}
          </button>
          <button className="secondary full" onClick={close}>
            Stay in pool
          </button>
        </Modal>
      )}
    </section>
  )
}
