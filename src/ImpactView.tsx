import { useEffect, useState } from 'react'
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Bike,
  ChartNoAxesCombined,
  ChevronDown,
  GraduationCap,
  Layers,
  MapPin,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  UsersRound,
} from 'lucide-react'
import { campuses, gateLabel } from './catalog'
import {
  project,
  limits,
  scenarios,
  type Activity,
  type Lever,
  type Assumptions,
} from './impact'
import './impact.css'

const count = (x: number, digits = 0) =>
  x.toLocaleString('en-IN', { maximumFractionDigits: digits })
const money = (x: number, digits = 0) =>
  (x < 0 ? '−' : '') + '₹' + count(Math.abs(x), digits)
const change = (x: number) => (x > 0 ? '+' : '') + money(x)
const pct = (x: number, y: number) => (y ? count((100 * x) / y, 1) + '%' : '—')
const fact = (p: number) => money(p / 100, 2)
const logo = (
  <>
    <img src="/pin.svg" alt="" />
    Swiggy<span>Pool</span>
  </>
)
function useActivity(campus: number) {
  const [stats, set] = useState<Activity>()
  const [status, update] = useState<'Live' | 'Connecting' | 'Reconnecting'>(
    'Connecting',
  )
  const [retry, refresh] = useState(0)
  useEffect(() => {
    set(undefined)
    update('Connecting')
    const stream = new EventSource('/api/pools/impact?campus=' + campus)
    stream.onmessage = (e) => {
      set(JSON.parse(e.data))
      update('Live')
    }
    stream.onerror = () => update('Reconnecting')
    return () => stream.close()
  }, [campus, retry])
  return { stats, status, reconnect: () => refresh((n) => n + 1) }
}

function Delivery({ people }: { people: number }) {
  return (
    <div className="deliveryArt" aria-hidden="true">
      <div className="bags">
        {Array.from({ length: people }, (_, i) => (
          <span key={i}>
            <ShoppingBag size={18} />
          </span>
        ))}
      </div>
      <div className="road">
        <Bike size={27} />
      </div>
      <span className="drop">
        <MapPin size={23} />
      </span>
    </div>
  )
}
function DemoPanel({ campus }: { campus: number }) {
  const { stats: s, status, reconnect } = useActivity(campus)
  const o = s?.latest
  const time = s?.matchMs
  return (
    <section className="demoPanel" aria-label="Demo metrics">
      <div className="demoIntro">
        <div>
          <div className="eyebrow">
            JUDGE VIEW{' '}
            <span className={'signal ' + (status === 'Live' ? '' : 'dim')}>
              <i />
              {status}
            </span>
          </div>
          <h1>Campus impact</h1>
          <p>Recorded in this local demo · All pickup points</p>
        </div>
        <a className="primary" href="#calculator">
          Campus calculator <ArrowDownRight size={17} />
        </a>
      </div>
      {status === 'Reconnecting' && (
        <div role="alert" className="notice">
          Live data is unavailable. {s ? 'Showing the last update. ' : ''}The
          calculator still works.{' '}
          <button className="text" onClick={reconnect}>
            Retry
          </button>
        </div>
      )}
      {!s ? (
        status === 'Connecting' && (
          <div className="skeleton" aria-label="Loading demo activity" />
        )
      ) : (
        <>
          <div className="evidence">
            <article className="lastPool">
              <div className="row">
                <span className="cap">LATEST CONFIRMED POOL</span>
                {o && (
                  <span className="gatePill">
                    <MapPin size={13} />
                    {gateLabel(o.gate)}
                  </span>
                )}
              </div>
              {o ? (
                <>
                  <h2>{o.restaurant}</h2>
                  <Delivery people={o.people} />
                  <p>{o.people} student orders · One shared delivery</p>
                  <div className="lastTotal">
                    <div>
                      <small>Combined solo bills</small>
                      <b>{fact(o.total + o.saved)}</b>
                    </div>
                    <div>
                      <small>Pooled bill</small>
                      <b>{fact(o.total)}</b>
                    </div>
                    <div>
                      <small>Saved</small>
                      <b>{fact(o.saved)}</b>
                    </div>
                  </div>
                  <p className="receiptCaption">
                    {fact(o.saved - o.discount)} saved on delivery +{' '}
                    {fact(o.discount)} in offers
                  </p>
                </>
              ) : (
                <>
                  <h2>Waiting for the first pool</h2>
                  <p>
                    Confirm a pooled demo order to compare the individual bills
                    with the shared total here.
                  </p>
                  <a href="/">
                    Try a campus order <ArrowUpRight size={17} />
                  </a>
                </>
              )}
            </article>
            <div className="demoStats">
              <div>
                <span>
                  <Layers />
                  Active pools
                </span>
                <b>{s.active}</b>
                <small>{s.examples} seeded examples</small>
              </div>
              <div>
                <span>
                  <ReceiptText />
                  Pooled food GMV
                </span>
                <b>{fact(s.food)}</b>
                <small>
                  {s.confirmed} confirmed {s.confirmed === 1 ? 'pool' : 'pools'}
                </small>
              </div>
              <div>
                <span>
                  <UsersRound />
                  Avg. pool size
                </span>
                <b>
                  {s.confirmed ? count(s.participants / s.confirmed, 1) : '—'}
                </b>
                <small>{s.participants} student orders</small>
              </div>
              <div>
                <span>
                  <ChartNoAxesCombined />
                  Avg. saving
                </span>
                <b>{s.participants ? fact(s.saved / s.participants) : '—'}</b>
                <small>Per student order</small>
              </div>
            </div>
          </div>
          <div className="secondaryStats">
            <div>
              <small>Pool formation</small>
              <b>{pct(s.matches, s.attempts)}</b>
              <small>
                {s.matches} of {s.attempts} attempts matched
              </small>
            </div>
            <div>
              <small>Avg. match time</small>
              <b>
                {time == null
                  ? '—'
                  : time < 1000
                    ? '<1 sec'
                    : count(time / 1000, 1) + ' sec'}
              </b>
              <small>
                {s.matches ? 'First compatible cart' : 'No timed matches yet'}
              </small>
            </div>
            <div>
              <small>Est. trips saved</small>
              <b>{s.participants - s.confirmed}</b>
              <small>At one trip per pool</small>
            </div>
            <div>
              <small>Repeat profiles</small>
              <b>{pct(s.repeat, s.students)}</b>
              <small>
                {s.repeat} of {s.students} used pools twice or more
              </small>
            </div>
          </div>
          <details>
            <summary>
              How demo metrics are counted <ChevronDown />
            </summary>
            <p>
              Active pools include full lobbies and seeded examples until
              checkout or closure. An attempt starts with a pool’s first
              student-controlled cart. It forms when at least two nonempty carts
              meet, including simulated students. Joining a waiting group can
              match instantly. Cancelled and expired attempts stay in the
              denominator.
            </p>
            <p>
              Match timing and formation cover attempts recorded since tracking
              began. Confirmed totals include all demo checkouts since the last
              reset. Solo and sample orders are excluded. GMV is the food
              subtotal before discounts, fees and GST. Repeat use counts
              distinct selectable profiles with multiple confirmed pooled
              orders, excluding bots. Trips saved compare one trip per student
              with one per pool.
            </p>
          </details>
        </>
      )}
    </section>
  )
}

type Scenario = keyof typeof scenarios
const groups: { title: string; keys: Lever[] }[] = [
  {
    title: 'Campus demand',
    keys: ['population', 'addressable', 'adoption', 'frequency'],
  },
  { title: 'Basket & conversion', keys: ['value', 'size', 'incremental'] },
  {
    title: 'Revenue & fulfilment',
    keys: ['commission', 'cost', 'fee', 'extra', 'subsidy'],
  },
]
function Slider({
  id,
  value,
  onChange,
}: {
  id: Lever
  value: number
  onChange: (v: number) => void
}) {
  const [label, min, max, step, unit] = limits[id]
  const [draft, setDraft] = useState<string>()
  const display = unit === '₹' ? money(value, 1) : count(value, 1) + unit
  return (
    <div className="lever">
      <div className="row">
        <label htmlFor={'range-' + id}>{label}</label>
        <div className="amountField">
          {unit === '₹' && '₹'}
          <input
            aria-label={label + ' value'}
            type="number"
            inputMode={step === 1 ? 'numeric' : 'decimal'}
            min={min}
            max={max}
            step={step}
            value={draft ?? value}
            onChange={(e) => {
              const v = e.target.value
              setDraft(v)
              if (v !== '' && e.target.validity.valid) onChange(+v)
            }}
            onBlur={(e) => {
              if (e.target.value !== '') {
                const clamped = Math.min(max, Math.max(min, +e.target.value))
                onChange(Number((Math.round(clamped / step) * step).toFixed(1)))
              }
              setDraft(undefined)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
          {unit === '%' && '%'}
        </div>
      </div>
      <input
        type="range"
        id={'range-' + id}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(+e.target.value)}
      />
    </div>
  )
}

function Comparison({ p }: { p: ReturnType<typeof project> }) {
  const { solo, pool, baseline } = p
  const rows = [
    ['Food GMV', 'gmv'],
    ['Commission', 'commission'],
    ['Delivery fees', 'deliveryFees'],
    ['Swiggy revenue', 'revenue'],
    ['Delivery cost', 'deliveryCost'],
    ['Offer funding', 'funding'],
    ['Contribution', 'contribution'],
  ] as const
  return (
    <section className="economics">
      <h3>What changes with pooling?</h3>
      <p>
        Same {count(p.orders)} student orders each month. Costs are shown as
        positive amounts.
      </p>
      <table>
        <thead>
          <tr>
            <th>Monthly</th>
            <th>Solo</th>
            <th>Pooled</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([title, key]) => (
            <tr
              key={key}
              className={
                key === 'contribution' || key === 'revenue' ? 'sumRow' : ''
              }
            >
              <th>{title}</th>
              <td>{money(solo[key])}</td>
              <td>{money(pool[key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="trade">
        <div>
          <span>Delivery fees lost</span>
          <b>{money(p.feesLost)}</b>
        </div>
        <div>
          <span>
            {p.costAvoided < 0 ? 'Extra delivery cost' : 'Delivery cost saved'}
          </span>
          <b>{money(Math.abs(p.costAvoided))}</b>
        </div>
      </div>
      <p>
        After offer funding, pooling changes contribution by{' '}
        <b>{change(p.sameVolumeChange)}</b> at equal volume.
      </p>
      <div className={'delta ' + (p.change < 0 ? 'loss' : '')}>
        <div className="row">
          <strong>Contribution change vs baseline</strong>
          <b>{change(p.change)}</b>
        </div>
        <p>
          Without pooling, {count(p.orders - p.recovered)} orders would generate{' '}
          {money(baseline.contribution)} in contribution. This comparison
          includes the assumed recovered orders.
        </p>
      </div>
    </section>
  )
}
function Sensitivity({
  inputs,
  choose,
}: {
  inputs: Assumptions
  choose: (size: number) => void
}) {
  const points = [2, 3, 4, 5, 6].map((size) => {
    const p = project({ ...inputs, size })
    return { size, value: p.orders ? p.sameVolumeChange / p.orders : 0 }
  })
  const scale = Math.max(...points.map((p) => Math.abs(p.value)), 0.01)
  return (
    <section className="sensitivity">
      <div>
        <div className="eyebrow">POOL SIZE</div>
        <h3>When does pooling pay off?</h3>
        <p>
          Change in contribution per student order versus solo delivery at equal
          volume. Select a group size to update the calculator.
        </p>
      </div>
      <div className="sizePlot" role="group" aria-label="Group size comparison">
        {points.map(({ size, value }) => (
          <button
            key={size}
            aria-pressed={inputs.size === size}
            onClick={() => choose(size)}
          >
            <span>{size} students</span>
            <span className="axis">
              <i
                className={value < 0 ? 'negative' : ''}
                style={{ width: (Math.abs(value) / scale) * 50 + '%' }}
              />
            </span>
            <b>
              {inputs.adoption && inputs.addressable
                ? (value >= 0.005 ? '+' : '') +
                  money(Math.abs(value) < 0.005 ? 0 : value, 2)
                : '—'}
            </b>
          </button>
        ))}
      </div>
    </section>
  )
}
function Calculator({ campus }: { campus: number }) {
  const [a, set] = useState<Assumptions>(scenarios['Base case'])
  const active = (Object.keys(scenarios) as Scenario[]).find((k) =>
    Object.entries(scenarios[k]).every(
      ([key, value]) => a[key as Lever] === value,
    ),
  )
  const p = project(a)
  return (
    <section id="calculator" aria-label="Campus calculator">
      <div className="calcHead">
        <div className="eyebrow">
          <SlidersHorizontal size={15} /> HYPOTHETICAL SCENARIO
        </div>
        <h2>Campus calculator</h2>
        <p>
          {campus === 0
            ? 'The Thapar University example starts with an estimated 10,000 students in Patiala.'
            : 'Model one month at a fictional campus.'}{' '}
          All projections are illustrative and independent of the demo above.
        </p>
      </div>
      <div className="scenarioBar">
        <div role="group" aria-label="Scenario presets">
          {(Object.keys(scenarios) as Scenario[]).map((k) => (
            <button
              key={k}
              aria-pressed={active === k}
              onClick={() => set(scenarios[k])}
            >
              {k}
            </button>
          ))}
        </div>
        <button className="text" onClick={() => set(scenarios['Base case'])}>
          <RotateCcw size={15} />
          Reset assumptions
        </button>
      </div>
      <div className="quickModel">
        <span>
          Incremental GMV<b>{money(p.incrementalGmv)}</b>
        </span>
        <span>
          Contribution change<b>{change(p.change)}</b>
        </span>
        <a href="#results" aria-label="Jump to results">
          <ArrowDownRight size={20} />
        </a>
      </div>
      <div className="modelGrid">
        <aside className="assumptions">
          {groups.map(({ title, keys }) => (
            <section key={title}>
              <h3>{title}</h3>
              {keys.map((key) => (
                <Slider
                  key={key}
                  id={key}
                  value={a[key]}
                  onChange={(v) => set((prev) => ({ ...prev, [key]: v }))}
                />
              ))}{' '}
            </section>
          ))}
        </aside>
        <div className="projections" id="results">
          <section className="outputCard">
            <div className="row">
              <span className="cap">MONTHLY PROJECTION</span>
              <span>{active ?? 'Custom'}</span>
            </div>
            <div className="projectedGmv" aria-live="polite">
              <div>
                <small>Total pooled GMV</small>
                <b>{money(p.pool.gmv)}</b>
              </div>
              <div>
                <small>Incremental GMV</small>
                <b>{money(p.incrementalGmv)}</b>
              </div>
            </div>
            <div
              className="gmvBar"
              role="img"
              aria-label={
                pct(p.incrementalGmv, p.pool.gmv) + ' of GMV is incremental'
              }
            >
              <i
                style={{ width: (p.orders ? 100 - a.incremental : 0) + '%' }}
              />
              <i style={{ width: (p.orders ? a.incremental : 0) + '%' }} />
            </div>
            <div className="legend">
              <span>Existing demand · {money(p.baseline.gmv)}</span>
              <span>Recovered · {p.orders ? a.incremental : 0}%</span>
            </div>
            <div className="forecastStats">
              <div>
                <b>{count(p.adopters)}</b>
                <small>Adopters from {count(p.buyers)} food buyers</small>
              </div>
              <div>
                <b>{count(p.orders)}</b>
                <small>Student orders · {count(p.repeatOrders)} repeats</small>
              </div>
              <div>
                <b>{count(p.recovered)}</b>
                <small>Potential checkout recoveries</small>
              </div>
              <div>
                <b>{count(p.fewerTrips)}</b>
                <small>Fewer trips at equal volume</small>
              </div>
            </div>
            <p className="perOrder">
              <Bike size={19} />{' '}
              {p.orders
                ? money(p.deliverySaving, 2) +
                  ' saved per student on delivery fees'
                : 'No orders at this adoption level'}
            </p>
          </section>
          <Comparison p={p} />
        </div>
      </div>
      <Sensitivity inputs={a} choose={(size) => set({ ...a, size })} />
      <details className="method">
        <summary>
          Projection formulas & limitations <ChevronDown />
        </summary>
        <p>
          Student orders = population × food buyer share × adoption × frequency.
          Repeat occasions assume one first order for each monthly adopter.
          Recovered checkouts = orders × share otherwise lost. All other orders
          are assumed to have occurred individually. Total food GMV = orders ×
          food value. Incremental GMV is the recovered portion only.
        </p>
        <p>
          Modelled Swiggy revenue = commission on food GMV + one delivery fee
          per trip. Pooled trips = orders ÷ average pool size. Contribution
          subtracts trip cost, extra pooled handling and platform offer funding.
          Solo trips incur only the base delivery cost. Other fees, taxes,
          refunds and fixed overhead are outside this comparison. It is a
          simplified contribution estimate.
        </p>
        <p>
          Equal-volume savings assume no existing delivery batching. The
          baseline assumes no pooling and excludes recovered transactions.
          Expected volumes can be fractional. Only displayed numbers are
          rounded. A campus pilot would need to measure incremental demand, cost
          per drop and repeat use against a control group.
        </p>
      </details>
    </section>
  )
}
export function ImpactView() {
  const [campus, choose] = useState(() => {
    const index = Number(new URLSearchParams(location.search).get('campus'))
    return campuses[index] ? index : 0
  })
  return (
    <div className="impact" id="top">
      <header>
        <nav className="wrap">
          <a className="brand" href="/" aria-label="Swiggy Pool home">
            {logo}
          </a>
          <div className="campusScope">
            <GraduationCap size={18} />
            <select
              aria-label="Demo campus"
              value={campus}
              onChange={(e) => {
                choose(+e.target.value)
                history.replaceState(
                  null,
                  '',
                  '/impact?campus=' + e.target.value,
                )
              }}
            >
              {campuses.map((c, i) => (
                <option key={c.name} value={i}>
                  {c.label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </div>
          <a className="text" href="/">
            <ArrowLeft />
            Storefront
          </a>
        </nav>
      </header>
      <main className="wrap">
        <DemoPanel campus={campus} key={campus} />
        <Calculator campus={campus} />
      </main>
      <footer>
        Unofficial hackathon prototype · Simulated orders & illustrative
        projections{' '}
        <a href="#top">
          Back to top <ArrowUp size={15} />
        </a>
      </footer>
    </div>
  )
}
