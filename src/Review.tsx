import { useState } from 'react'
import { usePools } from './usePools'
import { ArrowRight, MapPin, UsersRound } from 'lucide-react'
import { campuses, gateLabel, initial } from './catalog'
import { type Basket, type Selection, preview, paise } from './campusCart'
import { Modal, Campus } from './Modal'

const money = (p: number) =>
  '₹' + (p / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })
function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function Review({
  draft,
  lines,
  close,
}: {
  draft: Basket
  lines: Selection[]
  close: () => void
}) {
  const [profile, setProfile] = useState(() => read('student', initial))
  const [changing, change] = useState(false)
  const [error, fail] = useState(false)
  const { feed, online } = usePools(profile)
  const active = feed?.pools.find((p) =>
    p.carts.some((m) => m.student === profile.student),
  )
  const reset =
    feed &&
    sessionStorage.getItem('poolEpoch') &&
    sessionStorage.getItem('poolEpoch') !== feed.epoch
  const carts = reset ? {} : read<Record<string, Basket>>('carts', {})
  const previous = carts[profile.student]
  const replace = !!previous && Object.keys(previous.counts).length > 0
  const campus = campuses[profile.campus]
  const result = preview(draft, profile, draft.snapshot!.importedAt!)
  function confirm() {
    try {
      if (!feed || active || !online) return
      sessionStorage.setItem('poolEpoch', feed.epoch)
      const next = {
        ...draft,
        snapshot: { ...draft.snapshot!, importedAt: Date.now() },
      }
      sessionStorage.setItem('student', JSON.stringify(profile))
      sessionStorage.setItem(
        'carts',
        JSON.stringify({ ...carts, [profile.student]: next }),
      )
      location.assign('/cart')
    } catch {
      fail(true)
    }
  }
  if (changing)
    return (
      <Modal title="Your campus" close={() => change(false)}>
        <Campus
          initialProfile={profile}
          save={(p) => {
            setProfile(p)
            change(false)
          }}
          submitLabel="Review cart"
        />
      </Modal>
    )
  return (
    <Modal title="Review campus cart" close={close}>
      <div className="transfer">
        <div className="row">
          <strong className="inline">
            <MapPin />
            {gateLabel(campus.gates[profile.gate])}
          </strong>
          <button className="text" onClick={() => change(true)}>
            Change
          </button>
        </div>
        <small className="muted">
          {profile.student} · {campus.label}
        </small>
        <h3>{draft.snapshot?.name}</h3>
        {lines.map(({ item, count }) => (
          <div className="row orderLine" key={item.id}>
            <span>
              {count} × {item.name}
            </span>
            <b>{money(paise(item) * count)}</b>
          </div>
        ))}
        {result ? (
          <section className="compareBox">
            <strong className="inline green">
              <UsersRound /> Save {money(result.bill.savings)} with{' '}
              {result.pool.carts.length} demo students
            </strong>
            <div className="row">
              <span>Ordering solo</span>
              <b>{money(result.bill.solo)}</b>
            </div>
            <div className="row">
              <span>Campus pool</span>
              <b>{money(result.bill.payable)}</b>
            </div>
          </section>
        ) : (
          <p className="notice">
            No demo pool at this gate. Choose another pickup or continue to solo
            checkout.
          </p>
        )}
        <p className="muted">
          Swiggy base prices with simulated fees, taxes and pool offers. Your
          real cart stays unchanged.
        </p>
        {!active && replace && (
          <p className="red">
            This replaces {profile.student.split(' ')[0]}’s existing campus cart
            {previous.snapshot ? ' from ' + previous.snapshot.name : ''}.
          </p>
        )}
        {error && (
          <p role="alert">
            Couldn’t save the campus cart. Check browser storage and try again.
          </p>
        )}
        {active ? (
          <p className="notice">
            This student has a cart in {active.shop.name}. Leave the pool first
            or choose another student.
          </p>
        ) : (
          <>
            {!online && (
              <p role="status">
                Waiting for the campus server to check your cart…
              </p>
            )}
            <button
              className="primary full"
              disabled={!online}
              onClick={confirm}
            >
              {replace ? 'Replace campus cart' : 'Continue to campus cart'}{' '}
              <ArrowRight />
            </button>
          </>
        )}
        <button className="secondary full" onClick={close}>
          Keep browsing
        </button>
      </div>
    </Modal>
  )
}
