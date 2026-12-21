import { ImpactView } from './ImpactView'
import { Tracking, OrderHistory } from './OrderScreens'
import { stages } from './orders'
import { Modal, Campus } from './Modal'
import { dishKey, maxFood, empty, type Basket } from './campusCart'
import { FoodImage, Live } from './Live'
import { Connection } from './Connection'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BadgePercent,
  ChevronDown,
  ChevronRight,
  Clock3,
  GraduationCap,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Timer,
  UsersRound,
  X,
  ReceiptText,
  Info,
} from 'lucide-react'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-600.css'
import '@fontsource/manrope/latin-700.css'
import '@fontsource/manrope/latin-800.css'
import './style.css'
import {
  campuses,
  gateLabel,
  pickupLabels,
  students,
  initial,
  pickup,
  type Restaurant,
  type Dish,
} from './catalog'
import { quote, demoRates } from './pricing'
import { matches } from './matching'
import { offer } from './pools'
import { usePools } from './usePools'
import { memberBasket } from './poolTypes'
import { Lobby } from './Lobby'
import {
  ActiveBanner,
  PoolActions,
  rupees as money,
  countdown as timer,
} from './PoolActions'

const initials = (s: string) =>
  s
    .split(' ')
    .map((w) => w[0])
    .join('')
function Photo({ dish, shop }: { dish: Dish; shop?: Restaurant }) {
  const n = dish.photo
  if (n === undefined)
    return <FoodImage src={shop?.image || dish.image || ''} />
  return (
    <div className="photo">
      <div
        style={{
          backgroundPosition:
            ((n % 4) * 100) / 3 + '% ' + (Math.floor(n / 4) * 100) / 3 + '%',
        }}
      />
    </div>
  )
}
function eta(r: Restaurant) {
  return r.importedAt ? r.eta || 'ETA unavailable' : r.eta + ' min'
}
function Rating({ r }: { r: Restaurant }) {
  if (!r.rating) return null
  return (
    <span className="rating">
      <Star size={13} fill="currentColor" />
      {r.rating}
    </span>
  )
}
type Page = 'home' | 'pools' | 'menu' | 'cart' | 'estimate' | 'lobby' | 'orders'
type Popup =
  | 'campus'
  | 'help'
  | 'empty'
  | 'replace'
  | 'solo'
  | 'done'
  | 'reset'
  | 'create'
  | 'join'
  | null
function useStored<T>(key: string, fallback: T): [T, (next: T) => void] {
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? fallback
    } catch {
      return fallback
    }
  })
  return [
    v,
    (next: T) => {
      set(next)
      sessionStorage.setItem(key, JSON.stringify(next))
    },
  ]
}
function visitor() {
  const params = new URLSearchParams(location.search)
  const student = students[Number(params.get('as'))]
  const campus = Number(params.get('campus')),
    gate = Number(params.get('gate'))
  if (params.has('visit') && student && campuses[campus]?.gates[gate])
    return { student, campus, gate, hostel: 0 }
  return initial
}
function Shop({ shops: demo }: { shops: Restaurant[] }) {
  const [profile, setProfile] = useStored('student', visitor())
  const [baskets, setBaskets] = useStored<Record<string, Basket>>('carts', {})
  const connection = usePools(profile)
  const { feed, online, busy, send } = connection
  const active = feed?.pools.find((p) =>
    p.carts.some((m) => m.student === profile.student),
  )
  const orders = feed?.orders ?? []
  const latest = orders.find((o) => o.stage < 4)
  const completed = (cart?: Basket) =>
    cart?.poolId && orders.some((o) => o.id === cart.poolId)
  const member = active?.carts.find((m) => m.student === profile.student)
  const basket =
    active && member
      ? memberBasket(active, member)
      : completed(baskets[profile.student])
        ? empty
        : (baskets[profile.student] ?? empty)
  const [lobbyId, setLobby] = useState(
    () => new URLSearchParams(location.search).get('lobby') || '',
  )
  const order = orders.find((o) => o.id === lobbyId)
  const [soloRequest, setSoloRequest] = useState('')
  const [joinId, setJoin] = useState('')
  const [minSaving, setSaving] = useState(0)
  const [maxWait, setWait] = useState(0)
  const [createShop, createFrom] = useState<Restaurant>()
  const [notice, notify] = useState('')

  const snapshot = basket.snapshot
  const sharedMenus = new Map<string, Restaurant>()
  for (const pool of feed?.pools ?? [])
    if (pool.shop.importedAt && pool.pickup === pickup(profile))
      sharedMenus.set(pool.restaurant, pool.shop)
  if (snapshot) sharedMenus.set(snapshot.id, snapshot)
  const shops = [...sharedMenus.values(), ...demo]
  const save = (b: Basket) => setBaskets({ ...baskets, [profile.student]: b })
  const [connected, setConnected] = useState(false)
  useEffect(() => {
    if (location.hostname !== 'localhost') return
    async function check() {
      try {
        const r = await fetch('/api/swiggy/status', {
          signal: AbortSignal.timeout(4000),
        })
        setConnected(r.ok && (await r.json()).connected === true)
      } catch {
        setConnected(false)
      }
    }
    void check()
    window.addEventListener('focus', check)
    return () => window.removeEventListener('focus', check)
  }, [])
  const [page, setPage] = useState<Page>(
    lobbyId
      ? 'lobby'
      : location.pathname === '/orders'
        ? 'orders'
        : location.pathname === '/cart' &&
            basket.restaurant &&
            Object.keys(basket.counts).length
          ? 'cart'
          : 'home',
  )
  const [modal, open] = useState<Popup>(null)
  const [selected, select] = useState(shops[0])
  const [pending, replace] = useState('')
  const [query, search] = useState('')
  const [category, filter] = useState('All')
  const [section, chooseSection] = useState('All')
  const [now, tick] = useState(Date.now)
  const serverTime = now + connection.offset
  useEffect(() => {
    if (!feed) return
    const prior = sessionStorage.getItem('poolEpoch')
    sessionStorage.setItem('poolEpoch', feed.epoch)
    if (prior && prior !== feed.epoch) {
      setBaskets({})
      setProfile(initial)
      notify('Demo reset. Campus carts and pools have been cleared.')
      home()
      return
    }
    const invite = new URLSearchParams(location.search).get('visit')
    if (invite) {
      history.replaceState(null, '', '/')
      setProfile(profile)
      if (active) enter(active.id)
      else if (feed.pools.some((p) => p.id === invite)) join(invite)
      else notify('This pool has closed or uses another pickup point.')
    }
    if (!active && completed(baskets[profile.student])) {
      save(empty)
      if (page === 'cart' || page === 'estimate')
        enter(baskets[profile.student].poolId!)
    }
    if (active && member) {
      const next = memberBasket(active, member)
      if (JSON.stringify(baskets[profile.student]) !== JSON.stringify(next))
        save(next)
    }
  }, [feed?.epoch, active?.id, active?.version, profile.student, orders[0]?.id])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => notify(''), 3000)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const campus = campuses[profile.campus],
    gateKey = campus.gates[profile.gate],
    gate = gateLabel(gateKey)
  const cartShop = shops.find((r) => r.id === basket.restaurant)
  const count = (r: Restaurant, d: Dish) =>
    r.id === basket.restaurant ? (basket.counts[dishKey(d)] ?? 0) : 0
  const lines = cartShop?.menu.filter((d) => count(cartShop, d)) ?? []
  const quantity = Object.values(basket.counts).reduce((a, b) => a + b, 0)
  const food = lines.reduce(
    (s, d) => s + d.price * basket.counts[dishKey(d)],
    0,
  )
  const bill = food
    ? quote([{ student: profile.student, food }]).bills[0]
    : null
  const pools = feed?.pools ?? []
  const choices = new Map(
    shops.map((r) => [
      r.id,
      { food: r.id === cartShop?.id && food ? food : r.menu[0].price },
    ]),
  )
  const ranked = matches(
    pools,
    pickup(profile),
    profile.student,
    choices,
    serverTime,
  )
  const menu = page === 'menu'
  const r = menu ? selected : (cartShop ?? selected)
  const match = ranked.find((m) => m.pool.restaurant === r.id)
  const q = query.trim().toLowerCase()
  const visible = shops.filter(
    (s) =>
      (category === 'All' || category === s.cuisine) &&
      [s.name, s.cuisine, ...s.menu.map((d) => d.name)]
        .join(' ')
        .toLowerCase()
        .includes(q),
  )
  const nearby = ranked.filter(
    (m) =>
      visible.some((s) => s.id === m.pool.restaurant) &&
      (page !== 'pools' ||
        (m.bill.savings >= minSaving &&
          (!maxWait || m.pool.closesAt - serverTime <= maxWait))),
  )
  // Keep search ranking intact. Surface the active campus cart on the home rail.
  if (page === 'home' && snapshot)
    nearby.sort(
      (a, b) =>
        Number(b.pool.restaurant === snapshot.id) -
        Number(a.pool.restaurant === snapshot.id),
    )
  const reset = () => {
    search('')
    filter('All')
  }
  function go(p: Page) {
    open(null)
    if (p !== 'lobby') {
      setLobby('')
      history.replaceState(
        null,
        '',
        p === 'cart' || p === 'estimate'
          ? '/cart'
          : p === 'orders'
            ? '/orders'
            : '/',
      )
    }
    connection.clearError()
    setPage(p)
    window.scrollTo(0, 0)
  }
  function enter(id: string, p = profile) {
    notify('')
    setProfile(p)
    setLobby(id)
    history.replaceState(null, '', '/?lobby=' + encodeURIComponent(id))
    go('lobby')
  }
  function create(shop?: Restaurant) {
    if (active) return enter(active.id)
    connection.clearError()
    createFrom(shop ?? cartShop ?? shops[0])
    open('create')
  }
  function join(id: string) {
    if (active) return enter(active.id)
    connection.clearError()
    setJoin(id)
    open('join')
  }
  function home() {
    setSaving(0)
    setWait(0)
    reset()
    go('home')
  }
  function show(s: Restaurant) {
    select(s)
    chooseSection('All')
    go('menu')
  }
  function cart() {
    if (active) return enter(active.id)
    if (food) go('cart')
    else open('empty')
  }
  function change(n: string, delta: number) {
    if (active) return enter(active.id)
    if (food && r.id !== cartShop?.id) {
      replace(n)
      open('replace')
      return
    }
    if (
      delta > 0 &&
      food + (r.menu.find((d) => dishKey(d) === n)?.price ?? 0) > maxFood
    )
      return
    const counts = { ...basket.counts, [n]: (basket.counts[n] ?? 0) + delta }
    if (!counts[n]) delete counts[n]
    if (Object.keys(counts).length)
      save({ restaurant: r.id, counts, snapshot: r.importedAt ? r : undefined })
    else {
      save(empty)
      if (!menu) show(r)
    }
  }
  function controls(d: Dish) {
    if (active)
      return (
        <button className="step add" onClick={() => enter(active.id)}>
          Lobby
        </button>
      )
    const n = count(r, d)
    return n ? (
      <div className="step">
        <button
          aria-label={'Remove ' + d.name}
          onClick={() => change(dishKey(d), -1)}
        >
          <Minus />
        </button>
        {n}
        <button
          disabled={n >= 20 || food + d.price > maxFood}
          aria-label={'Add ' + d.name}
          onClick={() => change(dishKey(d), 1)}
        >
          <Plus />
        </button>
      </div>
    ) : (
      <button
        className="step add"
        disabled={cartShop?.id === r.id && food + d.price > maxFood}
        aria-label={'Add ' + d.name}
        onClick={() => change(dishKey(d), 1)}
      >
        ADD <Plus size={15} />
      </button>
    )
  }
  const back = (label: string, fn: () => void) => (
    <button className="back" onClick={fn}>
      <ArrowLeft />
      {label}
    </button>
  )
  const chips = (names: string[], active: string, set: (v: string) => void) => (
    <div className="chips">
      {['All', ...new Set(names)].map((s) => (
        <button key={s} aria-pressed={active === s} onClick={() => set(s)}>
          {s}
        </button>
      ))}
    </div>
  )
  const heading = page === 'home' && !q && category === 'All'
  const reload = !gateKey.endsWith('South Gate') && (
    <button
      className="text"
      disabled={busy}
      onClick={async () => {
        reset()
        setSaving(0)
        setWait(0)
        if (await send({ type: 'seed' }))
          notify('Demo pools refreshed. Existing pools are unchanged.')
      }}
    >
      Refresh demo pools <ArrowRight />
    </button>
  )
  function closeModal() {
    open(null)
    connection.clearError()
  }
  const activeHere = active?.id === lobbyId ? active : undefined
  const joinTarget = pools.find((p) => p.id === joinId)
  const openPools = () => {
    notify('')
    reset()
    setSaving(0)
    setWait(0)
    go('pools')
  }
  const createButton = (shop?: Restaurant) => (
    <button className="text" disabled={busy} onClick={() => create(shop)}>
      <Plus size={16} />
      Create a pool
    </button>
  )
  const importedPreview =
    snapshot && !active && !match && gateKey !== 'South Gate'
  return (
    <>
      <header>
        <nav className="wrap">
          <button className="brand" onClick={home}>
            <img src="/pin.svg" alt="" />
            Swiggy<span>Pool</span>
          </button>
          <button className="location" onClick={() => open('campus')}>
            <MapPin />
            <span>
              <strong>
                {gate} <ChevronDown size={16} />
              </strong>
              <small>
                {gate === campus.hostels[profile.hostel] + ' Gate'
                  ? campus.label + ', Patiala'
                  : campus.hostels[profile.hostel] + ', ' + campus.label}
              </small>
            </span>
          </button>
          <div className="search">
            <Search />
            <input
              placeholder="Search restaurants or dishes"
              aria-label="Search restaurants or dishes"
              value={query}
              onChange={(e) => {
                search(e.target.value)
                filter('All')
                if (page !== 'pools') go('home')
                else window.scrollTo(0, 0)
              }}
            />
            {query && (
              <button aria-label="Clear search" onClick={reset}>
                <X />
              </button>
            )}
          </div>
          <a
            className="switchFood"
            href={`http://localhost:${location.port}/live`}
          >
            {connected && (
              <i
                className="connectedDot"
                aria-label="Swiggy connected"
                title="Swiggy connected"
              />
            )}
            Live food <ArrowUpRight size={15} />
          </a>
          <button
            className={'orderLink' + (latest ? ' current' : '')}
            aria-label="Savings and orders"
            title="Savings and orders"
            onClick={() => go('orders')}
          >
            <ReceiptText />
            <span>Orders</span>
          </button>
          <button
            className="cart"
            onClick={cart}
            aria-label={'Cart, ' + quantity + ' items'}
          >
            <ShoppingBag />
            <span>Cart</span>
            {quantity > 0 && <b>{quantity}</b>}
          </button>
          <button
            className="profile"
            aria-label={'Switch student, ' + profile.student}
            onClick={() => open('campus')}
          >
            {initials(profile.student)}
          </button>
        </nav>
      </header>
      <main className="wrap" key={page}>
        {(!online || connection.error || notice) && (
          <div role="status" className="syncProblem">
            <span>
              {connection.error ||
                (!online
                  ? connection.status === 'offline'
                    ? 'Reconnecting to pools. Solo checkout is available.'
                    : 'Connecting to campus pools…'
                  : notice)}
            </span>
            {!online ? (
              <button className="text" onClick={connection.retry}>
                Retry
              </button>
            ) : (
              <button
                aria-label="Dismiss"
                onClick={() => {
                  connection.clearError()
                  notify('')
                }}
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}
        {active && page !== 'lobby' && (
          <ActiveBanner
            pool={active}
            now={serverTime}
            onClick={() => enter(active.id)}
          />
        )}
        {page === 'orders' && feed && (
          <OrderHistory
            orders={orders}
            student={profile.student}
            home={home}
            track={(id) => enter(id)}
          />
        )}
        {latest && page === 'home' && (
          <button className="activePool row" onClick={() => enter(latest.id)}>
            <span>
              <b>{latest.restaurant}</b>
              <small>
                {stages[latest.stage]} · {pickupLabels(latest.pickup)[1]}
              </small>
            </span>
            <strong>
              Track order <ArrowRight size={17} />
            </strong>
          </button>
        )}
        {page === 'lobby' &&
          (order ? (
            <Tracking
              order={order}
              now={serverTime}
              connection={connection}
              home={home}
              history={() => go('orders')}
            />
          ) : activeHere ? (
            <Lobby
              key={activeHere.id}
              pool={activeHere}
              student={profile.student}
              now={serverTime}
              connection={connection}
              photo={(dish) => <Photo dish={dish} />}
              back={openPools}
              exit={() => {
                notify('You left the pool. Your individual cart is saved.')
                go(food ? 'cart' : 'home')
              }}
            />
          ) : feed ? (
            <section className="narrow notice">
              <h2>Pool closed</h2>
              <p>
                This pool expired, was cancelled, or you left it. No payment was
                taken.
              </p>
              {food > 0 && (
                <button className="primary full" onClick={cart}>
                  Review individual cart
                </button>
              )}
              <button className="secondary full" onClick={openPools}>
                Find another pool
              </button>
            </section>
          ) : null)}
        {heading && snapshot && !active && (
          <button className="savedMenu row" onClick={cart}>
            <div>
              <strong>{snapshot.name}</strong>
              <small>Saved Swiggy prices · Campus demo</small>
            </div>
            <span className="inline">
              Cart · {money(food)} <ChevronRight size={18} />
            </span>
          </button>
        )}
        {(page === 'menu' || page === 'cart' || page === 'estimate') &&
          r.importedAt && (
            <section className="sourceNote narrow">
              <strong className="inline">
                <BadgeCheck /> Swiggy menu ·{' '}
                {new Date(r.importedAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </strong>
              <p>
                Saved base prices. Campus pickup, students, taxes, fees and the
                group offer are simulated. Your Swiggy cart is unchanged.
              </p>
            </section>
          )}
        {heading && (
          <section className="hero">
            <div className="heroText">
              <div className="eyebrow">
                <GraduationCap size={19} />{' '}
                {profile.campus === 0
                  ? 'THAPAR UNIVERSITY · PATIALA'
                  : 'CAMPUS POOLING'}
              </div>
              <h1>
                Order together.
                <br />
                <span>Save together.</span>
              </h1>
              <p>
                Split delivery fees and unlock offers with students at your
                pickup point.
              </p>
              <button className="primary" onClick={openPools}>
                Explore pools <ArrowRight />
              </button>
              <button className="explain" onClick={() => open('help')}>
                <Info size={16} />
                How it works
              </button>
            </div>
          </section>
        )}
        {(page === 'home' || page === 'pools') && (
          <>
            {!heading && (
              <>
                {back('Home', home)}
                <div className="poolsHead">
                  <h2>
                    {page === 'pools'
                      ? 'All campus pools'
                      : q
                        ? 'Search results'
                        : 'Restaurants near you'}
                  </h2>
                  {page === 'pools' && !active && (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => create()}
                    >
                      <Plus /> Create a pool
                    </button>
                  )}
                </div>
                {page === 'pools' && (
                  <div className="poolFilters">
                    <select
                      aria-label="Minimum savings"
                      value={minSaving}
                      onChange={(e) => setSaving(+e.target.value)}
                    >
                      <option value="0">All savings</option>
                      <option value="2500">Save ₹25+</option>
                      <option value="3000">Save ₹30+</option>
                      <option value="4000">Save ₹40+</option>
                    </select>
                    <select
                      aria-label="Closing time"
                      value={maxWait}
                      onChange={(e) => setWait(+e.target.value)}
                    >
                      <option value="0">Any closing time</option>
                      <option value="60000">Within 1 min</option>
                      <option value="180000">Within 3 min</option>
                      <option value="300000">Within 5 min</option>
                    </select>
                    <button
                      className="text"
                      onClick={() => {
                        reset()
                        setSaving(0)
                        setWait(0)
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                )}
                {chips(
                  shops.map((s) => s.cuisine),
                  category,
                  filter,
                )}
              </>
            )}
            {(heading || page === 'pools' || nearby.length > 0) && (
              <section>
                <div className="row sectionHead">
                  <h2>
                    {heading ? 'Pools near you' : 'Matching pools'}{' '}
                    {online && (
                      <small className="live">
                        <i /> Live
                      </small>
                    )}
                  </h2>
                  {page === 'home' && (
                    <button className="text" onClick={() => go('pools')}>
                      View all <ArrowRight />
                    </button>
                  )}
                </div>
                <div className={'grid ' + (heading ? 'rail' : '')}>
                  {nearby
                    .slice(0, heading ? 3 : undefined)
                    .map(({ pool, bill: b, estimate }) => {
                      const shop = pools.find((p) => p.id === pool.id)!.shop
                      return (
                        <button
                          key={pool.id}
                          className="poolCard"
                          onClick={() => (active ? show(shop) : join(pool.id))}
                        >
                          <div className="cover">
                            <Photo shop={shop} dish={shop.menu[0]} />
                            {shop.importedAt && (
                              <span className="fromFood">Swiggy menu</span>
                            )}
                            <span className="timer">
                              <Timer size={16} />
                              {timer(pool.closesAt - serverTime)}
                            </span>
                            <div className="people">
                              <div className="faces">
                                {pool.carts.map((c) => (
                                  <span key={c.student}>{c.student[0]}</span>
                                ))}
                              </div>
                              {pool.carts.length}{' '}
                              {pool.carts.length === 1 ? 'student' : 'students'}{' '}
                              pooling
                            </div>
                          </div>
                          <div className="details">
                            <div className="row">
                              <h3>{shop.name}</h3>
                              <Rating r={shop} />
                            </div>
                            <p className="meta">
                              <MapPin size={15} />
                              {gate} <em /> {money(estimate.food - b.food)} in
                              cart
                            </p>
                            <div className="cardProgress">
                              <div className="row">
                                <span>
                                  #{pool.id} ·{' '}
                                  {pool.capacity - pool.carts.length}{' '}
                                  {pool.capacity - pool.carts.length === 1
                                    ? 'seat'
                                    : 'seats'}{' '}
                                  left
                                </span>
                                <span>
                                  {money(estimate.food - b.food)} /{' '}
                                  {money(offer.threshold)}
                                </span>
                              </div>
                              <progress
                                aria-label="Group offer progress"
                                value={estimate.food - b.food}
                                max={offer.threshold}
                              />
                            </div>
                            <div className="row deal">
                              <strong className="green">
                                <BadgePercent size={18} /> Save{' '}
                                {money(b.savings)}
                              </strong>
                              <span>
                                {active ? 'View menu' : 'Join pool'}{' '}
                                <ChevronRight size={17} />
                              </span>
                            </div>
                          </div>
                        </button>
                      )
                    })}
                </div>
                {!nearby.length ? (
                  <div className="notice">
                    No open pools match this pickup and search. {reload}
                    {page === 'home' && !active && createButton()}
                    <button className="text" onClick={home}>
                      Browse restaurants
                    </button>
                  </div>
                ) : (
                  <small className="caption">
                    {active
                      ? 'Leave your current pool before joining another.'
                      : 'Savings estimated on your cart or the first dish on each menu. Demo participants are included.'}
                  </small>
                )}
              </section>
            )}
            {page === 'home' && (
              <section>
                {heading && (
                  <>
                    <div className="row sectionHead">
                      <h2>Popular restaurants</h2>
                      <a
                        className="text switchFood"
                        href={`http://localhost:${location.port}/live`}
                      >
                        Browse live <ArrowUpRight size={16} />
                      </a>
                    </div>
                    {chips(
                      shops.map((s) => s.cuisine),
                      category,
                      (s) => {
                        filter(s)
                        if (s !== 'All') window.scrollTo(0, 0)
                      },
                    )}
                  </>
                )}
                <div className="grid restaurants">
                  {visible.map((s) => (
                    <button
                      className="restaurant"
                      key={s.id}
                      onClick={() => show(s)}
                    >
                      <Photo shop={s} dish={s.menu[0]} />
                      {s.importedAt && (
                        <small className="green">Saved Swiggy menu</small>
                      )}
                      <div className="row">
                        <h3>{s.name}</h3>
                        <Rating r={s} />
                      </div>
                      <p className="meta">
                        {s.cuisine}
                        <em />
                        <Clock3 size={15} />
                        {eta(s)}
                      </p>
                    </button>
                  ))}
                </div>
                {!visible.length && (
                  <div className="notice">
                    No restaurants found.{' '}
                    <button className="text" onClick={home}>
                      Clear filters
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        )}
        {menu && (
          <section className="narrow">
            {back('Back to ' + (q ? 'results' : 'restaurants'), () =>
              go('home'),
            )}
            <div className="row">
              <h2>{r.name}</h2>
              <Rating r={r} />
            </div>
            <p className="meta">
              {r.cuisine}
              <em />
              {eta(r)}
              <em />
              {gate}
            </p>
            <div className="notice">
              {match ? (
                <>
                  <strong className="inline">
                    <UsersRound />
                    {match.pool.carts.length} pooling at {gate} ·{' '}
                    {timer(match.pool.closesAt - serverTime)}
                  </strong>
                  <p>
                    Save an estimated {money(match.bill.savings)}{' '}
                    {r.id === cartShop?.id
                      ? 'with your cart'
                      : 'on ' + r.menu[0].name}
                    . Compare at checkout.
                  </p>
                </>
              ) : (
                <>
                  No open pools here. Individual checkout is available.{' '}
                  {r.importedAt && reload}
                  <br />
                </>
              )}
              Demo pool offer · {money(offer.amount)} off a combined{' '}
              {money(offer.threshold)} cart
              {!active && (
                <div className="poolLinks">
                  {match && (
                    <button
                      className="text"
                      onClick={() => join(match.pool.id)}
                      disabled={busy}
                    >
                      Join pool <ChevronRight />
                    </button>
                  )}
                  {createButton(r)}
                </div>
              )}
            </div>
            {chips(
              r.menu.map((d) => d.section),
              section,
              chooseSection,
            )}
            {r.menu
              .filter((d) => section === 'All' || d.section === section)
              .map((d) => (
                <div key={dishKey(d)} className="row dish">
                  <div>
                    {d.veg !== undefined && (
                      <small className={d.veg ? 'green' : 'red'}>
                        {d.veg ? '◉ VEG' : '▲ NON-VEG'}
                      </small>
                    )}
                    <h3>{d.name}</h3>
                    <b>{money(d.price)}</b>
                    <p className="muted">{d.description}</p>
                  </div>
                  <div className="dishImg">
                    <Photo dish={d} />
                    {controls(d)}
                  </div>
                </div>
              ))}
            {food > 0 && (
              <div className="sticky">
                <button className="primary full row" onClick={cart}>
                  <span>
                    {quantity} {quantity === 1 ? 'item' : 'items'} ·{' '}
                    {money(food)}
                    {cartShop?.id !== r.id ? ' at ' + cartShop?.name : ''}
                  </span>
                  <span>
                    View cart <ArrowRight />
                  </span>
                </button>
              </div>
            )}
          </section>
        )}
        {(page === 'cart' || page === 'estimate') && active && (
          <section className="narrow notice">
            Your cart is in a live pool. Make changes in the lobby.
          </section>
        )}
        {(page === 'cart' || page === 'estimate') && !active && bill && (
          <section className="narrow">
            {back(page === 'cart' ? 'Back to menu' : 'Back to cart', () =>
              page === 'cart' ? show(r) : cart(),
            )}
            <h2>{page === 'cart' ? 'Your cart' : 'Compare your bill'}</h2>
            <p className="meta">
              <MapPin size={16} />
              {gate} · {profile.student} · {eta(r)}
            </p>
            {page === 'cart' ? (
              <>
                <div className="row">
                  <h3>{r.name}</h3>
                  <button className="text" onClick={() => show(r)}>
                    Add more
                  </button>
                </div>
                {lines.map((d) => (
                  <div className="row line" key={dishKey(d)}>
                    <span>{d.name}</span>
                    {controls(d)}
                    <b>{money(d.price * count(r, d))}</b>
                  </div>
                ))}
                <h3>Bill details</h3>
              </>
            ) : (
              <h3>{r.name}</h3>
            )}
            <div className="bill">
              {page === 'estimate' && match && (
                <div className="row">
                  <span>Estimate</span>
                  <b>Solo</b>
                  <b>Pooled</b>
                </div>
              )}
              {(
                [
                  'food',
                  'tax',
                  'delivery',
                  'personalFee',
                  'discount',
                  'payable',
                ] as const
              ).map((k, i) => (
                <div key={k} className="row">
                  <span>
                    {
                      [
                        'Food subtotal',
                        'GST (' + demoRates.taxBps / 100 + '%)',
                        'Delivery fee',
                        'Other charges',
                        'Offer discount',
                        'Total payable',
                      ][i]
                    }
                  </span>
                  <span>{money(bill[k])}</span>
                  {page === 'estimate' && match && (
                    <span>
                      {k === 'discount' && match.bill.discount ? '−' : ''}
                      {money(match.bill[k])}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {match ? (
              <div className="notice">
                <h3>
                  {page === 'cart'
                    ? 'Why pay the full delivery fee alone?'
                    : 'Estimated savings · ' + money(match.bill.savings)}
                </h3>
                <p>
                  {match.pool.carts.length} students at {gate} ·{' '}
                  {timer(match.pool.closesAt - serverTime)} left
                </p>
                {page === 'cart' ? (
                  <button
                    className="primary full"
                    onClick={() => go('estimate')}
                  >
                    Find a pool & save {money(match.bill.savings)}{' '}
                    <ArrowRight />
                  </button>
                ) : (
                  <>
                    <b>
                      Combined with your cart · {money(match.estimate.food)}
                    </b>
                    <progress
                      value={match.estimate.food}
                      max={offer.threshold}
                    />
                    {match.estimate.remaining
                      ? money(match.estimate.remaining) +
                        ' more to unlock ' +
                        money(offer.amount) +
                        ' off'
                      : 'Offer unlocked · ' +
                        money(offer.amount) +
                        ' shared proportionally'}
                    <button
                      className="primary full joinAction"
                      disabled={busy}
                      onClick={() => join(match.pool.id)}
                    >
                      Join pool <ArrowRight />
                    </button>
                    <p className="muted">
                      Your share updates when carts or membership change.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="notice">
                {importedPreview
                  ? 'Start a pool with your saved menu. To reproduce the preview, include three demo students.'
                  : 'No matching pool is open.'}{' '}
                {!snapshot && reload}
              </div>
            )}
            <div className="poolLinks">
              {createButton(r)}
              <button
                className="text"
                onClick={() => {
                  openPools()
                  search(r.name)
                }}
              >
                Other pools <ArrowRight />
              </button>
            </div>
            <button
              className="secondary full"
              onClick={() => {
                setSoloRequest(crypto.randomUUID())
                open('solo')
              }}
            >
              Order individually · {money(bill.solo)}
            </button>
          </section>
        )}
      </main>
      <div className="poolTools">
        {page === 'home' && !active && nearby.length > 0 && createButton()}
        <button onClick={openPools}>Explore pools</button>
        <button onClick={() => go('orders')}>Savings & orders</button>
        <button onClick={() => open('campus')}>Switch student</button>
        <a className="judgeLink" href={'/impact?campus=' + profile.campus}>
          Judge dashboard <ArrowUpRight size={14} />
        </a>
        <button disabled={busy} onClick={() => open('reset')}>
          Reset demo
        </button>
      </div>
      <footer>
        Unofficial hackathon prototype · Shared demo pools · No real orders ·{' '}
        <a href={`http://localhost:${location.port}/swiggy`}>
          {connected ? 'Swiggy connected' : 'Connect Swiggy MCP'}
        </a>
      </footer>
      {(modal === 'create' || modal === 'join') && (
        <PoolActions
          profile={profile}
          shops={shops}
          basket={basket}
          initial={
            modal === 'join'
              ? (joinTarget?.shop ?? shops[0])
              : (createShop ?? shops[0])
          }
          joinId={modal === 'join' ? joinId : undefined}
          connection={connection}
          now={serverTime}
          close={closeModal}
          enter={enter}
        />
      )}
      {modal && modal !== 'create' && modal !== 'join' && (
        <Modal
          close={closeModal}
          title={
            {
              reset: 'Reset the campus demo?',
              campus: 'Your campus',
              help: 'How pooling works',
              empty: 'Your cart is empty',
              replace: 'Start a new cart?',
              solo: 'Confirm demo order',
              done: 'Demo order confirmed',
            }[modal]
          }
        >
          {modal === 'reset' && (
            <>
              <p>
                Close shared pools, restore sample history and clear demo orders
                and carts for every student in every connected window. This
                leaves Swiggy accounts and real carts untouched.
              </p>
              {connection.error && <p className="red">{connection.error}</p>}
              <button
                className="primary full"
                disabled={busy}
                onClick={async () => {
                  if (await send({ type: 'reset' })) {
                    setBaskets({})
                    setProfile(initial)
                    home()
                  }
                }}
              >
                Reset for everyone
              </button>
              <button className="secondary full" onClick={closeModal}>
                Keep demo
              </button>
            </>
          )}
          {modal === 'campus' && (
            <Campus
              initialProfile={profile}
              save={(p) => {
                setProfile(p)
                home()
              }}
            />
          )}
          {modal === 'help' && (
            <>
              <p>1. Choose your campus and pickup point.</p>
              <p>2. Pick a restaurant and build your own cart.</p>
              <p>
                3. Compare the cost of splitting delivery and eligible offers
                with nearby students. Everyone keeps their own food and pays
                their own taxes.
              </p>
              <p className="muted">
                Join or create a pool to edit your cart together. Simulated
                students are marked Demo. No payment is taken.
              </p>
              <button className="primary full" onClick={() => open('campus')}>
                Choose campus <ArrowUpRight />
              </button>
            </>
          )}
          {modal === 'empty' && (
            <>
              <p>Add a dish from a campus restaurant to get started.</p>
              <button className="primary full" onClick={home}>
                Explore restaurants
              </button>
            </>
          )}
          {modal === 'replace' && (
            <>
              <p>
                Adding from {r.name} will remove your items from{' '}
                {cartShop?.name}.
              </p>
              <button
                className="primary full"
                onClick={() => {
                  save({
                    restaurant: r.id,
                    counts: { [pending]: 1 },
                    snapshot: r.importedAt ? r : undefined,
                  })
                  open(null)
                }}
              >
                Replace cart
              </button>
              <button className="secondary full" onClick={cart}>
                Keep current cart
              </button>
            </>
          )}
          {modal === 'solo' && bill && (
            <>
              <p>
                {r.name} · {gate}
              </p>
              <p>
                This simulates an individual order. No money will be charged.
              </p>
              {!online && (
                <p>
                  Offline practice only. Tracking and history require a
                  connection.
                </p>
              )}
              {connection.error && (
                <p role="alert" className="red">
                  {connection.error}
                </p>
              )}
              <button
                className="primary full"
                disabled={
                  !!active ||
                  (online && busy) ||
                  connection.status === 'connecting'
                }
                onClick={async () => {
                  if (!online) {
                    save(empty)
                    go('home')
                    reset()
                    open('done')
                    return
                  }
                  const result = await send({
                    type: 'solo',
                    restaurant: r.id,
                    counts: basket.counts,
                    snapshot: basket.snapshot,
                    request: soloRequest,
                    amount: bill.solo,
                  })
                  if (result) {
                    save(empty)
                    reset()
                    enter(result.id)
                  }
                }}
              >
                Confirm · {money(bill.solo)}
              </button>
            </>
          )}
          {modal === 'done' && (
            <>
              <p className="green inline">
                <ReceiptText /> Offline individual order · {gate}
              </p>
              <p>No payment or restaurant order was made.</p>
              <button className="primary full" onClick={home}>
                Back home
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
function App() {
  const [shops, set] = useState<Restaurant[]>([])
  const [error, fail] = useState(false)
  function load() {
    fail(false)
    fetch('/api/catalog', { signal: AbortSignal.timeout(6000) })
      .then((r) => r.json())
      .then((data) => {
        if (!data.restaurants?.length) throw Error()
        set(data.restaurants)
      })
      .catch(() => fail(true))
  }
  useEffect(load, [])
  if (error)
    return (
      <div className="notice">
        Unable to load restaurants.{' '}
        <button className="text" onClick={load}>
          Try again
        </button>
      </div>
    )
  return shops.length ? (
    <Shop shops={shops} />
  ) : (
    <div className="wrap skeleton" aria-label="Loading restaurants" />
  )
}
createRoot(document.getElementById('root')!).render(
  location.pathname === '/impact' ? (
    <ImpactView />
  ) : location.pathname === '/swiggy' ? (
    <Connection />
  ) : location.pathname === '/live' ? (
    <Live />
  ) : (
    <App />
  ),
)
