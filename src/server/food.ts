// Allow only the read operations used by the storefront. Never forward arbitrary tool names or arguments.
const tools = {
  locations: 'get_addresses',
  restaurants: 'search_restaurants',
  menu: 'get_restaurant_menu',
  dishes: 'search_menu',
  coupons: 'fetch_food_coupons',
  cart: 'get_food_cart',
} as const
export type Action = keyof typeof tools
type Params = {
  addressId?: string
  restaurantId?: string
  query?: string
  page?: number
  offset?: number
}
export function requestFor(action: Action, input: Params) {
  if (!Object.hasOwn(tools, action)) throw Error()
  const args: Record<string, string | number> = {}
  function field(name: 'addressId' | 'restaurantId' | 'query') {
    const v = input[name]
    if (typeof v !== 'string' || !v.trim() || v.length > 150) throw Error()
    return v.trim()
  }
  if (action !== 'locations') args.addressId = field('addressId')
  if (action === 'restaurants' || action === 'dishes') {
    args.query = field('query')
    if (
      input.offset !== undefined &&
      Number.isSafeInteger(input.offset) &&
      input.offset > 0
    )
      args.offset = input.offset
  }
  if (action === 'menu' || action === 'coupons')
    args.restaurantId = field('restaurantId')
  if (
    action === 'menu' &&
    input.page &&
    Number.isSafeInteger(input.page) &&
    input.page > 0
  )
    args.page = input.page
  if (action === 'dishes') args.restaurantIdOfAddedItem = field('restaurantId')
  return { name: tools[action], arguments: args }
}
type Row = Record<string, unknown>
function row(x: unknown): Row {
  return x && typeof x === 'object' && !Array.isArray(x) ? (x as Row) : {}
}
function rows(x: unknown) {
  if (!Array.isArray(x)) throw Error('Unexpected Food schema')
  return x.map(row)
}
const text = (x: unknown) => (typeof x === 'string' ? x : '')
const number = (x: unknown) =>
  typeof x === 'number' && Number.isFinite(x) ? x : undefined
function photo(x: unknown) {
  const url = text(x)
  return /^https:\/\/(?:[\w-]+\.)*(?:swiggy\.com|cloudinary\.com)\//i.test(url)
    ? url
    : ''
}
function dish(d: Row, group: string) {
  return {
    id: text(d.id) || text(d.menu_item_id),
    name: text(d.name),
    price: number(d.price),
    veg: typeof d.isVeg === 'boolean' ? d.isVeg : undefined,
    image: photo(d.imageUrl),
    description: text(d.description),
    available: d.inStock !== 0 && d.inStock !== false,
    group,
  }
}
function category(c: Row): ReturnType<typeof dish>[] {
  return [
    ...rows(c.items ?? []).map((d) => dish(d, text(c.title))),
    ...rows(c.subcategories ?? []).flatMap(category),
  ]
}
function next(d: Row) {
  const n = Number(d.nextOffset)
  return d.hasMore && Number.isSafeInteger(n) && n > 0 ? n : undefined
}
export function normalize(action: Action, payload: unknown, input: Params) {
  const d = row(payload)
  switch (action) {
    case 'locations':
      return {
        locations: rows(d.addresses)
          .filter((a) => text(a.id))
          .map((a, i) => ({
            id: text(a.id),
            label:
              (text(a.addressTag) ||
                text(a.addressCategory) ||
                'Saved address') +
              ' · ' +
              (i + 1),
          })),
      }
    case 'restaurants':
      return {
        restaurants: rows(d.restaurants)
          .filter(
            (r) =>
              r.availabilityStatus === 'OPEN' && text(r.id) && text(r.name),
          )
          .map((r) => ({
            id: text(r.id),
            name: text(r.name),
            area: text(r.areaName),
            image: photo(r.imageUrl),
            rating: number(r.avgRating),
            cuisine: Array.isArray(r.cuisines)
              ? r.cuisines.map(text).join(', ')
              : '',
            eta:
              text(r.deliveryTimeRange) ||
              (number(r.deliveryTimeMinutes)
                ? r.deliveryTimeMinutes + ' min'
                : ''),
            offer: text(r.offer),
          })),
        next: next(d),
      }
    case 'menu': {
      const restaurant = row(d.restaurant)
      if (restaurant.isOpen === false || restaurant.id !== input.restaurantId)
        throw Error('Unavailable')
      return {
        items: rows(d.categories).flatMap(category),
        next: d.hasMore ? (input.page ?? 1) + 1 : undefined,
      }
    }
    case 'dishes':
      return {
        items: rows(d.items)
          .filter(
            (x) => !x.restaurant_id || x.restaurant_id === input.restaurantId,
          )
          .map((x) => dish(x, 'Search results')),
        next: next(d),
      }
    case 'coupons':
      return {
        coupons: rows(d.coupon_sections).flatMap((s) =>
          rows(s.coupons).map((c) => ({
            title: text(c.title) || text(c.id),
            details: text(c.subtitle) || text(c.description),
            applicable: c.applicable === true,
          })),
        ),
      }
    case 'cart': {
      if (d.addressId != null && String(d.addressId) !== input.addressId)
        throw new FoodReadError('location')
      const cart = row(d.data ?? d)
      if (cart.addressId != null && String(cart.addressId) !== input.addressId)
        throw new FoodReadError('location')
      if (!Array.isArray(cart.items) && cart.item_count !== 0)
        throw new FoodReadError('format')
      const p = row(cart.pricing)
      const offers = row(cart.offers)
      return {
        cart: {
          name: text(row(cart.restaurant).name),
          items: rows(cart.items ?? []).map((i) => ({
            name: text(i.name),
            quantity: number(i.quantity),
          })),
          food: number(p.item_total),
          delivery: number(p.delivery_charge),
          taxes: number(p.taxes_and_charges),
          total: number(p.to_pay),
          coupon:
            (number(offers.coupon_discount) ?? 0) > 0
              ? text(offers.coupon_applied)
              : '',
        },
      }
    }
  }
}
export type FoodResponse = ReturnType<typeof normalize>

export class FoodReadError extends Error {
  readonly reason: string
  constructor(reason: 'location' | 'format' | 'provider') {
    super(reason)
    this.reason = reason
  }
}

// Some responses wrap the payload in {success, data}. A cart may itself contain
// {addressId, data, paymentOptions}. Keep the address check on that outer object.
export function parseFoodResult(
  action: Action,
  result: unknown,
  input: Params,
) {
  const r = row(result)
  const summary = Array.isArray(r.content) ? text(row(r.content[0]).text) : ''
  let body = row(r.structuredContent)
  if (!Object.keys(body).length && summary.trimStart().startsWith('{')) {
    try {
      body = row(JSON.parse(summary))
    } catch {
      throw new FoodReadError('format')
    }
  }
  const message = text(row(body.error).message) || text(body.message) || summary
  // The empty-cart response can contain a placeholder address and instructions
  // after the first sentence. Never use its text to override an actual cart.
  if (
    action === 'cart' &&
    /^(?:your |the |food )?cart (?:is )?(?:currently )?empty(?:[.!](?:\s|$)|$)/i.test(
      message.trim(),
    ) &&
    body.data == null &&
    body.items == null &&
    body.pricing == null &&
    (body.item_count == null || body.item_count === 0)
  ) {
    return normalize('cart', { items: [] }, input)
  }
  if (r.isError || body.success === false) throw new FoodReadError('provider')
  if (!Object.keys(body).length) throw new FoodReadError('format')
  const payload =
    action === 'cart' && 'addressId' in body ? body : (body.data ?? body)
  return normalize(action, payload, input)
}
