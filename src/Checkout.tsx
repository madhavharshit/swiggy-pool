import { useState } from 'react'
import { ArrowRight, CheckCircle2, CreditCard, RefreshCw } from 'lucide-react'
import { Modal } from './Modal'
import { rupees as money, countdown } from './PoolActions'
import type { SharedPool } from './poolTypes'
import type { Bill } from './orders'
import type { PoolConnection } from './usePools'
import { pickupLabels } from './catalog'
import { dishKey } from './campusCart'
import './orders.css'

export function Comparison({
  bill: b,
  pooled = true,
}: {
  bill: Bill
  pooled?: boolean
}) {
  return (
    <table className="billCompare">
      <thead>
        <tr>
          <th>Breakdown</th>
          {pooled && <th>Solo</th>}
          <th>{pooled ? 'Pooled' : 'Solo'}</th>
        </tr>
      </thead>
      <tbody>
        {[
          ['Food', b.food, b.food],
          ['GST', b.tax, b.tax],
          ['Delivery', b.soloDelivery, b.delivery],
          ['Other charges', b.personalFee, b.personalFee],
          ['Offer share', 0, b.discount],
        ].map(([label, solo, group]) => (
          <tr key={label}>
            <th>{label}</th>
            {pooled && <td>{money(Number(solo))}</td>}
            <td className={label === 'Offer share' && group ? 'green' : ''}>
              {label === 'Offer share' && group ? '−' : ''}
              {money(Number(group))}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th>Total</th>
          {pooled && <td>{money(b.solo)}</td>}
          <td>{money(b.payable)}</td>
        </tr>
      </tfoot>
    </table>
  )
}
export function Checkout({
  pool,
  student,
  connection,
  now,
}: {
  pool: SharedPool
  student: string
  connection: PoolConnection
  now: number
}) {
  const { estimate, carts, id, version } = pool
  const me = carts.find((c) => c.student === student)!
  const bill = estimate?.bills.find((b) => b.student === student)
  const [review, show] = useState<{ version: number; bill: Bill }>()
  const changed = review && review.version !== version
  const status = me.payment?.status
  const paid = status === 'confirmed'
  const revised = status === 'revised'
  const failed = status === 'failed'
  const allowed = carts.length > 1 && carts.every((c) => c.ready && c.food > 0)
  const busy = connection.busy || pool.closesAt <= now
  const remaining = carts.filter(
    (c) => !c.simulated && c.payment?.status !== 'confirmed',
  )
  const waiting = remaining.map((c) => c.student.split(' ')[0]).join(', ')
  const close = () => {
    show(undefined)
    connection.clearError()
  }
  async function pay(fail: boolean) {
    if (!review || changed || !allowed || paid) return
    const result = await connection.send({
      type: 'pay',
      id,
      amount: review.bill.payable,
      version: review.version,
      fail,
    })
    if (result && !fail) show(undefined)
  }
  return (
    <div className="checkout">
      {revised && (
        <p className="revision" role="status">
          <b>Bill changed</b> · Your previous approval of{' '}
          {money(me.payment!.amount)} was cancelled. Check your new share and
          confirm again.
        </p>
      )}
      {paid ? (
        <div className="paidNotice" role="status">
          <b>
            <CheckCircle2 size={17} /> {money(me.payment!.amount)} confirmed
          </b>
          <p>Waiting for {waiting}. Your demo payment is on hold.</p>
          <button
            className="text"
            disabled={busy}
            onClick={() => connection.send({ type: 'withdraw', version, id })}
          >
            Withdraw confirmation
          </button>
        </div>
      ) : (
        <>
          {failed && (
            <p className="revision" role="alert">
              Simulated payment failed. No money moved. Retry or leave the pool.
            </p>
          )}
          {bill && allowed && (
            <button
              className="primary full"
              disabled={busy}
              onClick={() => {
                connection.clearError()
                show({ version, bill })
              }}
            >
              {failed
                ? 'Retry payment'
                : revised
                  ? 'Review revised bill'
                  : 'Review & pay'}{' '}
              <ArrowRight />
            </button>
          )}
          {carts.length > 1 && (
            <p className="demoNote">
              {allowed
                ? 'Each student confirms their own share. Demo students confirm automatically.'
                : 'Payment opens when everyone marks their cart ready.'}
            </p>
          )}
        </>
      )}
      <p className="demoNote">
        Any cart or membership change cancels approvals. All payments and orders
        are simulated.
      </p>
      {review && !paid && (
        <Modal title="Your share" close={close}>
          <div className="paySheet">
            <div className="row">
              <strong>{pool.shop.name}</strong>
              <small>{countdown(pool.closesAt - now)} left</small>
            </div>
            <small>
              {student} · {pickupLabels(pool.pickup)[1]} · Bill v
              {review.version}
            </small>
            {changed ? (
              <>
                <div className="revision" role="alert">
                  Your bill changed during review. This estimate can no longer
                  be confirmed.
                </div>
                <button className="secondary full" onClick={close}>
                  Review in lobby
                </button>
              </>
            ) : (
              <>
                <ul>
                  {pool.shop.menu
                    .filter((d) => me.counts[dishKey(d)])
                    .map((d) => (
                      <li key={dishKey(d)}>
                        {me.counts[dishKey(d)]} × {d.name}
                      </li>
                    ))}
                </ul>
                <Comparison bill={review.bill} />
                <div className="saveBox">
                  <span>Estimated savings</span>
                  <b>{money(review.bill.savings)}</b>
                </div>
                <p>
                  Delivery is split {carts.length} ways.{' '}
                  {review.bill.discount
                    ? 'The offer is split by food value. '
                    : ''}
                  The order confirms once everyone approves this bill.
                </p>
                <p className="demoNote">
                  Simulation only. No real charge or restaurant order.
                </p>
                {failed && (
                  <p className="revision" role="alert">
                    Demo payment declined. You can retry now.
                  </p>
                )}
                {!allowed && (
                  <p role="status">Waiting for every cart to be ready.</p>
                )}
                {connection.error && (
                  <p role="alert" className="red">
                    {connection.error}
                  </p>
                )}
                <button
                  className="primary full"
                  disabled={busy || !allowed}
                  onClick={() => pay(false)}
                >
                  <CreditCard size={18} /> {failed ? 'Retry' : 'Confirm'} demo
                  payment · {money(review.bill.payable)}
                </button>
                {!failed && (
                  <button
                    className="text failDemo"
                    disabled={busy || !allowed}
                    onClick={() => pay(true)}
                  >
                    <RefreshCw size={14} /> Simulate payment failure
                  </button>
                )}
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
