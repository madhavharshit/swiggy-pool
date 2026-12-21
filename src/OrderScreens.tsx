import { useLayoutEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronRight,
  Clock3,
  History,
  MapPin,
  PackageCheck,
  ReceiptText,
  ShoppingBag,
  Bike,
  Ticket,
  UsersRound,
} from 'lucide-react'
import { pickupLabels } from './catalog'
import { stages, stepMs, type Order } from './orders'
import { Comparison } from './Checkout'
import { rupees as money, countdown } from './PoolActions'
import type { PoolConnection } from './usePools'

const date = (time: number) =>
  new Date(time).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
const icons = [CheckCircle2, ChefHat, Bike, ShoppingBag, PackageCheck]
const label = (order: Order) =>
  order.packages.length === 1
    ? 'Individual'
    : order.packages.length + ' students'
export function Tracking({
  order: o,
  now,
  connection,
  history,
  home,
}: {
  order: Order
  now: number
  connection: PoolConnection
  history: () => void
  home: () => void
}) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [o.id])
  const { stage, bill } = o
  const pooled = o.packages.length > 1
  const mine = o.packages.findIndex((p) => p.mine)
  const collected = o.packages[mine].collected
  const [campus, gate] = pickupLabels(o.pickup)
  const eta = o.nextAt + (2 - stage) * stepMs
  const status = [
    'Everyone confirmed. Your order is in.',
    'The kitchen is packing each meal separately.',
    'Your food is on its way to ' + gate + '.',
    'Your labelled bag is at ' + gate + '.',
    'All packages have been collected.',
  ]
  return (
    <section className="orders tracking">
      <div className="row orderNav">
        <button className="back" onClick={home}>
          <ArrowLeft /> Home
        </button>
        <button className="text" onClick={history}>
          <History /> Savings & orders
        </button>
      </div>
      <div className="orderHeader">
        <span className="orderCheck">
          <Check size={30} strokeWidth={3} />
        </span>
        <div>
          <div className="eyebrow">
            {o.sample ? 'SAMPLE' : 'DEMO'} {pooled ? 'POOL' : 'ORDER'} #{o.id}
          </div>
          <h1>{o.restaurant}</h1>
          <p>
            {date(o.placed)} · {label(o)} ·{' '}
            {pooled ? 'One shared delivery' : 'Individual delivery'}
          </p>
        </div>
      </div>
      <div className="trackGrid">
        <div className="trackLeft">
          <section className="panel timeline">
            <div className="row">
              <h3>Track your order</h3>
              {stage < 3 && (
                <span className="etaBadge">
                  <Clock3 size={14} /> ETA {countdown(eta - now)}
                </span>
              )}
            </div>
            <p className="muted" role="status">
              {stage === 0 && !pooled
                ? 'Your order is in.'
                : stage === 3 && collected
                  ? 'Your bag is collected. Waiting for the other students.'
                  : status[stage]}
            </p>
            <ol>
              {stages.map((name, i) => {
                const Icon = icons[i]
                return (
                  <li
                    key={name}
                    aria-current={stage === i ? 'step' : undefined}
                    className={
                      stage > i ? 'past' : stage === i ? 'present' : ''
                    }
                  >
                    <span>
                      {stage > i ? <Check size={16} /> : <Icon size={17} />}
                    </span>
                    {name}
                    {i === stage && (
                      <small>{stage === 4 ? 'Complete' : 'Now'}</small>
                    )}
                  </li>
                )
              })}
            </ol>
            <div className="row demoPace">
              <span>
                {stage < 3
                  ? 'Simulated delivery'
                  : stage === 3
                    ? 'Demo completes in ' + countdown(o.nextAt - now)
                    : 'Simulated delivery complete'}
              </span>
              {stage < 3 && (
                <button
                  className="text"
                  disabled={connection.busy}
                  onClick={() =>
                    connection.send({ type: 'advance', id: o.id, stage })
                  }
                >
                  Next demo step <ArrowRight />
                </button>
              )}
            </div>
          </section>
          <section className="panel parcels">
            <h3>
              <UsersRound /> {pooled ? 'Labelled packages' : 'Your package'}
            </h3>
            {o.packages.map((p, i) => (
              <div className="row parcel" key={p.name}>
                <span className="inline">
                  <ShoppingBag size={16} /> Bag {i + 1} · {p.name}
                  {p.mine ? ' (you)' : ''}
                </span>
                <small className={p.collected ? 'green' : ''}>
                  {p.collected
                    ? 'Collected'
                    : stage === 3
                      ? 'At pickup'
                      : stage === 2
                        ? 'On the way'
                        : stage === 1
                          ? 'Packing'
                          : 'Confirmed'}
                </small>
              </div>
            ))}
          </section>
        </div>
        <aside className="receiptSide">
          <section className="ticket">
            <div className="ticketHead">
              <MapPin size={24} />
              <div>
                <h3>{gate}</h3>
                <p>{campus}</p>
              </div>
            </div>
            <div className="tear">
              <div className="eyebrow">
                <Ticket size={16} /> {collected ? 'COLLECTED' : 'PICKUP CODE'} ·
                BAG {mine + 1}
              </div>
              <strong data-testid="pickup-code">{o.code}</strong>
              <p>
                {collected
                  ? 'Your demo pickup is complete.'
                  : 'Show your code at pickup to collect your bag.'}
              </p>
              {stage === 3 && !collected && (
                <button
                  className="primary full"
                  disabled={connection.busy}
                  onClick={() => connection.send({ type: 'collect', id: o.id })}
                >
                  <PackageCheck /> Collect my bag
                </button>
              )}
            </div>
          </section>
          <section className="panel receipt">
            <h3>
              <ReceiptText /> Your receipt
            </h3>
            {o.items.map((item, i) => (
              <div className="row itemLine" key={i}>
                <span>
                  {item.quantity} × {item.name}
                </span>
                <b>{money(item.quantity * item.price)}</b>
              </div>
            ))}
            <Comparison bill={bill} pooled={pooled} />
            {pooled && (
              <>
                <div className="saveBox">
                  You saved<strong>{money(bill.savings)}</strong>
                </div>
                <div className="row groupSum">
                  <span>Combined order</span>
                  <b>{money(o.total)}</b>
                </div>
                <div className="row groupSum">
                  <span>Total pool savings</span>
                  <b>{money(o.savings)}</b>
                </div>
              </>
            )}
            <p className="demoNote">
              Simulated payment confirmed. No real order or charge.
            </p>
          </section>
        </aside>
      </div>
    </section>
  )
}
export function OrderHistory({
  orders,
  student,
  home,
  track,
}: {
  orders: Order[]
  student: string
  home: () => void
  track: (id: string) => void
}) {
  const pooled = orders.filter((o) => o.packages.length > 1)
  const [filter, select] = useState('All')
  const shown =
    filter === 'Pools'
      ? pooled
      : filter === 'Individual'
        ? orders.filter((o) => o.packages.length === 1)
        : orders
  const savings = pooled.reduce((s, o) => s + o.bill.savings, 0)
  const trips = pooled.reduce((s, o) => s + o.packages.length - 1, 0)
  return (
    <section className="orders">
      <div className="row orderNav">
        <button className="back" onClick={home}>
          <ArrowLeft /> Home
        </button>
        <span className="muted">{student}</span>
      </div>
      <h1>Savings & orders</h1>
      <div className="savingsHero">
        <div>
          <span>Lifetime savings</span>
          <strong>{money(savings)}</strong>
        </div>
        <div>
          <span>Pooled orders</span>
          <strong>{pooled.length}</strong>
        </div>
        <div>
          <span>Est. trips saved</span>
          <strong>{trips}</strong>
        </div>
      </div>
      <p className="statNote">
        Demo totals include labelled sample orders. Estimated trips saved assume
        one separate delivery per student.
      </p>
      <h2>Order history</h2>
      <div className="historyTabs" role="group" aria-label="Order type">
        {['All', 'Pools', 'Individual'].map((name) => (
          <button
            key={name}
            aria-pressed={name === filter}
            onClick={() => select(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="historyList">
        {shown.map((o) => (
          <button
            key={o.id}
            className="orderRow panel"
            onClick={() => track(o.id)}
          >
            <span className="historyIcon">
              <ShoppingBag size={21} />
            </span>
            <span className="historyName">
              <b>{o.restaurant}</b>
              <small>
                {date(o.placed)} · {label(o)}
                {o.sample ? ' · Sample' : ''}
              </small>
              <small>
                {o.items.map((i) => i.quantity + ' × ' + i.name).join(', ')}
              </small>
            </span>
            <span className="historyBill">
              <b>{money(o.bill.payable)}</b>
              {o.bill.savings > 0 && (
                <small className="green">Saved {money(o.bill.savings)}</small>
              )}
              <small>{stages[o.stage]}</small>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
      </div>
      {!shown.length && (
        <p className="notice">
          No {filter.toLowerCase() === 'all' ? '' : filter.toLowerCase() + ' '}
          orders yet.
        </p>
      )}
    </section>
  )
}
