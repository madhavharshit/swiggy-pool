import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BadgePercent,
  ChevronRight,
  MapPin,
  Search,
  ShoppingBag,
  Star,
  Utensils,
} from 'lucide-react'
import type { Action, FoodResponse } from './server/food'
import { Review } from './Review'
import {
  fromSwiggy,
  paise,
  maxFood,
  type Basket,
  type Selection,
} from './campusCart'
import './live.css'

type Shops = NonNullable<FoodResponse['restaurants']>
type Items = NonNullable<FoodResponse['items']>
type Location = NonNullable<FoodResponse['locations']>[number]

const price = (value: number | undefined) =>
  value === undefined
    ? 'Price unavailable'
    : '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 })
const modes = {
  locations: 'Checking saved locations',
  restaurants: 'Finding restaurants',
  menu: 'Loading menu',
  dishes: 'Searching dishes',
  coupons: 'Checking offers',
  cart: 'Checking your Swiggy cart',
}

export function FoodImage({ src }: { src: string }) {
  return (
    <div className="liveImage">
      <Utensils />
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
        />
      )}
    </div>
  )
}

export function Live() {
  const [draft, setDraft] = useState<Basket>()
  const [auth, login] = useState<'checking' | 'ready' | 'signedOut'>('checking')
  const [loading, load] = useState<Action>()
  const [error, fail] = useState('')
  const [places, setPlaces] = useState<Location[]>()
  const [place, choose] = useState<Location>()
  const [shops, setShops] = useState<Shops>()
  const [shop, select] = useState<Shops[number]>()
  const [menu, setMenu] = useState<Items>()
  const [offers, setOffers] = useState<FoodResponse['coupons']>()
  const [cart, setCart] = useState<FoodResponse['cart']>()
  const [query, search] = useState('')
  const [dishQuery, find] = useState('')
  const [basket, setBasket] = useState<Selection[]>([])
  const [next, more] = useState<number>()
  const [nextShop, moreShops] = useState<number>()
  const [term, setTerm] = useState('')
  const [dishTerm, setDishTerm] = useState('')
  useEffect(() => {
    fetch('/api/swiggy/status')
      .then((r) => r.json())
      .then((data) => login(data.connected ? 'ready' : 'signedOut'))
      .catch(() => login('signedOut'))
  }, [])
  function clearShop() {
    select(undefined)
    setMenu(undefined)
    setOffers(undefined)
    find('')
    setDishTerm('')
    more(undefined)
    setBasket([])
    fail('')
  }
  async function read(
    action: Action,
    fields: Record<string, string | number> = {},
  ) {
    load(action)
    fail('')
    try {
      const response = await fetch('/api/swiggy/read/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addressId: place?.id,
          restaurantId: shop?.id,
          ...fields,
        }),
        signal: AbortSignal.timeout(38000),
      })
      if (response.status === 401) {
        if (basket.length) {
          load(undefined)
          fail(
            'Swiggy sign-in expired. You can still review your selected dishes.',
          )
        } else login('signedOut')
        return
      }
      if (!response.ok) {
        const { reason } = await response.json()
        if (reason === 'limit')
          fail('Swiggy is busy. Please wait a moment before retrying.')
        else if (action === 'cart') {
          const messages: Record<string, string> = {
            location:
              'Swiggy returned a cart for another location. Check the selected address.',
            provider:
              'Swiggy could not provide your cart. You can still browse or try the practice cart.',
            format:
              'Swiggy returned an unrecognized cart format. No cart changes were made.',
          }
          fail(
            messages[reason] ??
              'Cart lookup unavailable. You can still browse or retry.',
          )
        } else if (action === 'coupons')
          fail(
            'Offers are unavailable right now. Try checking again in a moment.',
          )
        else throw Error()
        return
      }
      return (await response.json()) as FoodResponse
    } catch {
      fail(
        'Could not finish that request. Retry, reconnect Swiggy, or use the demo catalog.',
      )
    } finally {
      load(undefined)
    }
  }
  async function locations() {
    const data = await read('locations')
    if (data) setPlaces(data.locations)
  }
  async function restaurants(q: string, offset = 0) {
    if (!q.trim()) return
    const data = await read('restaurants', { query: q, offset })
    if (data?.restaurants) {
      setShops([...(offset ? (shops ?? []) : []), ...data.restaurants])
      moreShops(data.next)
      setTerm(q)
      search(q)
    }
  }
  async function browse(r: Shops[number], q = '', cursor = 0) {
    const data = q.trim()
      ? await read('dishes', { query: q, restaurantId: r.id, offset: cursor })
      : await read('menu', { restaurantId: r.id, page: cursor || 1 })
    if (data?.items) {
      if (!shop) {
        window.scrollTo(0, 0)
        setCart(undefined)
      }
      select(r)
      setDishTerm(q)
      find(q)
      const all = [...(cursor ? (menu ?? []) : []), ...data.items]
      setMenu(
        all.filter(
          (d, i) => !d.id || all.findIndex((x) => x.id === d.id) === i,
        ),
      )
      more(data.next)
    }
  }
  function adjust(item: Items[number], delta: number) {
    const n = (basket.find((b) => b.item.id === item.id)?.count ?? 0) + delta
    setBasket([
      ...basket.filter((b) => b.item.id !== item.id),
      ...(n ? [{ item, count: n }] : []),
    ])
  }
  const subtotal = basket.reduce((sum, b) => sum + paise(b.item) * b.count, 0)
  function review() {
    if (!shop || !menu) return
    try {
      setDraft(fromSwiggy(shop, menu, basket, Date.now()))
    } catch {
      fail('Check your selections and quantities before continuing.')
    }
  }
  return (
    <div className="real">
      {draft && (
        <Review
          draft={draft}
          lines={basket}
          close={() => setDraft(undefined)}
        />
      )}
      <header>
        <nav className="wrap">
          <a href="/" className="brand">
            <img src="/pin.svg" alt="" />
            Swiggy<span>Pool</span>
          </a>
          <a href="/" className="text">
            <ArrowLeft /> Campus demo
          </a>
          <a className="text" href="/swiggy">
            {auth === 'ready' ? 'Connected' : 'Connection'}{' '}
            <ChevronRight size={16} />
          </a>
        </nav>
      </header>
      <main className="wrap">
        <div className="eyebrow">
          <MapPin size={17} /> SWIGGY FOOD · READ ONLY
        </div>
        <h2>{shop?.name ?? 'Find food near you'}</h2>
        {auth === 'checking' ? (
          <p>Checking connection…</p>
        ) : auth === 'signedOut' ? (
          <div className="notice">
            <h3>Connect your Swiggy account</h3>
            <p>
              Choose a saved location to see live restaurants, menus and offers.
              Your Swiggy cart stays unchanged.
            </p>
            <a className="primary" href="/swiggy">
              Connect Swiggy Food <ArrowRight />
            </a>
            <p>
              <a className="text" href="/">
                Continue with demo restaurants
              </a>
            </p>
          </div>
        ) : (
          <>
            <fieldset disabled={!!loading}>
              {!place ? (
                <section className="notice">
                  <h3>Where should we search?</h3>
                  <p>
                    Only saved labels are shown. Phone numbers and street
                    addresses stay off this page.
                  </p>
                  {!places?.length ? (
                    <>
                      <button className="primary" onClick={locations}>
                        Show saved locations <ArrowRight />
                      </button>
                      {places && (
                        <p>
                          No locations found. Save a location in Swiggy and
                          retry or <a href="/">browse the campus demo</a>.
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="chips">
                      {places.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => {
                            choose(p)
                            fail('')
                          }}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              ) : (
                <>
                  <div className="row liveNav">
                    <button
                      className="text"
                      onClick={() => {
                        choose(undefined)
                        clearShop()
                        setShops(undefined)
                        search('')
                        setCart(undefined)
                        moreShops(undefined)
                      }}
                    >
                      <MapPin />
                      {place.label} · Change
                    </button>
                    <button
                      className="text"
                      onClick={async () => {
                        if (cart) {
                          setCart(undefined)
                          return
                        }
                        setCart((await read('cart'))?.cart)
                      }}
                    >
                      <ShoppingBag />
                      {cart ? 'Hide cart' : 'View Swiggy cart'}
                    </button>
                  </div>
                  {cart && (
                    <div className="notice">
                      <h3>Swiggy cart · {cart.name || 'No restaurant'}</h3>
                      {!cart.items.length && (
                        <p>No items in your Swiggy cart.</p>
                      )}
                      {cart.items.map((i, n) => (
                        <p key={n}>
                          {i.quantity} × {i.name}
                        </p>
                      ))}
                      {cart.coupon && <p>Coupon · {cart.coupon}</p>}
                      {(['food', 'delivery', 'taxes', 'total'] as const).map(
                        (k, i) =>
                          cart[k] != null && (
                            <div className="row" key={k}>
                              <span>
                                {
                                  [
                                    'Food',
                                    'Delivery',
                                    'Taxes & charges',
                                    'Total',
                                  ][i]
                                }
                              </span>
                              <b>{price(cart[k])}</b>
                            </div>
                          ),
                      )}
                    </div>
                  )}
                  {shop && (
                    <div className="row liveNav">
                      <button
                        className="back"
                        onClick={() => {
                          clearShop()
                          window.scrollTo(0, 0)
                        }}
                      >
                        <ArrowLeft />
                        Restaurants
                      </button>
                      <button
                        className="text"
                        onClick={async () =>
                          setOffers(
                            offers
                              ? undefined
                              : (await read('coupons'))?.coupons,
                          )
                        }
                      >
                        <BadgePercent />
                        {offers ? 'Hide offers' : 'Check offers'}
                      </button>
                    </div>
                  )}
                  {offers && (
                    <div className="notice">
                      <h3>Cash on delivery offers</h3>
                      <p>
                        Eligibility depends on your Swiggy cart. No coupon is
                        applied here.
                      </p>
                      {!offers.length && <p>No offers returned.</p>}
                      {offers.map((o, i) => (
                        <p key={i}>
                          <b>{o.title}</b> · {o.details}{' '}
                          {o.applicable
                            ? 'Eligible on current cart'
                            : 'Eligibility unconfirmed'}
                        </p>
                      ))}
                    </div>
                  )}
                  <form
                    className="findFood"
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (shop) void browse(shop, dishQuery.trim())
                      else void restaurants(query)
                    }}
                  >
                    <div className="search">
                      <Search />
                      <input
                        aria-label={
                          shop ? 'Search dishes' : 'Restaurant or cuisine'
                        }
                        maxLength={150}
                        value={shop ? dishQuery : query}
                        onChange={(e) => (shop ? find : search)(e.target.value)}
                        placeholder={
                          shop
                            ? 'Search this menu'
                            : 'Restaurant name or cuisine'
                        }
                      />
                    </div>
                    <button
                      className="primary"
                      disabled={!shop && !query.trim()}
                    >
                      Search
                    </button>
                  </form>
                  {!shop ? (
                    <>
                      <div className="chips">
                        {[
                          'Biryani',
                          'Burgers',
                          'Pizza',
                          'South Indian',
                          'Chinese',
                          'Desserts',
                        ].map((q) => (
                          <button key={q} onClick={() => restaurants(q)}>
                            {q}
                          </button>
                        ))}
                      </div>
                      {shops && (
                        <h3>
                          {shops.length
                            ? 'Open restaurants for “' + term + '”'
                            : 'No open matches on this page'}
                        </h3>
                      )}
                      <div className="grid restaurants">
                        {shops?.map((s, i) => (
                          <button
                            className="restaurant"
                            key={s.id + i}
                            onClick={() => browse(s)}
                          >
                            <FoodImage src={s.image} />
                            <div className="row">
                              <h3>{s.name}</h3>
                              {!!s.rating && (
                                <span className="rating">
                                  <Star size={12} />
                                  {s.rating}
                                </span>
                              )}
                            </div>
                            <p className="meta">
                              {[s.area, s.eta].filter(Boolean).join(' · ')}
                            </p>
                            <small className="muted">{s.cuisine}</small>
                            {s.offer && <p className="green">{s.offer}</p>}
                          </button>
                        ))}
                      </div>
                      {nextShop && (
                        <button
                          className="secondary"
                          onClick={() => restaurants(term, nextShop)}
                        >
                          More restaurants
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      {dishTerm && (
                        <button className="text" onClick={() => browse(shop)}>
                          Clear “{dishTerm}” and browse menu
                        </button>
                      )}
                      <p className="muted">
                        Add dishes to compare solo and campus pool costs using
                        listed base prices. No changes to your Swiggy cart.
                      </p>
                      {!menu?.length && (
                        <p className="notice">
                          No dishes found on this page. Try another search.
                        </p>
                      )}
                      {menu?.map((d, i) => {
                        const n =
                          basket.find((b) => b.item.id === d.id)?.count ?? 0
                        return (
                          <div key={d.id + i} className="row dish">
                            <div>
                              <small>
                                {d.group}
                                {d.veg === undefined
                                  ? ''
                                  : d.veg
                                    ? ' · Veg'
                                    : ' · Non-veg'}
                              </small>
                              <h3>{d.name}</h3>
                              <b>{price(d.price)}</b>
                              <p className="muted">{d.description}</p>
                            </div>
                            <div className="dishImg">
                              <FoodImage src={d.image} />
                              {!d.available ? (
                                <small>Unavailable</small>
                              ) : (
                                paise(d) > 0 && (
                                  <div className="step">
                                    {n > 0 && (
                                      <>
                                        <button
                                          aria-label={'Remove ' + d.name}
                                          onClick={() => adjust(d, -1)}
                                        >
                                          −
                                        </button>
                                        {n}
                                      </>
                                    )}
                                    <button
                                      aria-label={'Add ' + d.name}
                                      disabled={
                                        n >= 20 || subtotal + paise(d) > maxFood
                                      }
                                      onClick={() => adjust(d, 1)}
                                    >
                                      {n ? '+' : 'ADD +'}
                                    </button>
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        )
                      })}
                      {next && (
                        <button
                          className="secondary"
                          onClick={() => browse(shop, dishTerm, next)}
                        >
                          Load more
                        </button>
                      )}
                      {basket.length > 0 && (
                        <div className="sticky practice">
                          <div className="row">
                            <div>
                              <strong>
                                {basket.reduce((n, b) => n + b.count, 0)}{' '}
                                {basket.length === 1 && basket[0].count === 1
                                  ? 'item'
                                  : 'items'}{' '}
                                · {price(subtotal / 100)}
                              </strong>
                              <button
                                className="text"
                                onClick={() => setBasket([])}
                              >
                                Clear
                              </button>
                              <p>Compare costs in a simulated campus pool.</p>
                            </div>
                            <button className="primary" onClick={review}>
                              Review campus cart <ArrowRight />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </fieldset>
            {loading && (
              <div className="notice feedback" role="status">
                {modes[loading]}…
              </div>
            )}
            {error && (
              <div className="notice feedback" role="alert">
                {error} <a href="/swiggy">Reconnect</a> · <a href="/">Demo</a>
              </div>
            )}
          </>
        )}
      </main>
      <footer>
        Unofficial hackathon prototype · Live catalog via Swiggy MCP · Pooling
        is simulated in the campus demo
      </footer>
    </div>
  )
}
