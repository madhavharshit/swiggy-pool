import type { Dish, Restaurant } from '../catalog.ts'

const items: [string, number, string][] = [
  [
    'Classic Veg Burger',
    120,
    'Crispy vegetable patty, cheddar, tomato and house sauce in a sesame bun.',
  ],
  [
    'Chicken Dum Biryani',
    199,
    'Slow-cooked chicken, saffron basmati, mint and golden onions.',
  ],
  [
    'Margherita Pizza',
    159,
    'Fresh mozzarella, tomato sauce and basil on a hand-stretched crust.',
  ],
  [
    'Steamed Veg Momos',
    95,
    'Six delicate cabbage and carrot dumplings with chilli chutney.',
  ],
  [
    'Masala Dosa',
    110,
    'Golden rice crêpe with spiced potatoes, coconut chutney and sambar.',
  ],
  [
    'Paneer Tikka Roll',
    139,
    'Smoky paneer, peppers and mint chutney rolled in a flaky paratha.',
  ],
  [
    'Veg Hakka Noodles',
    129,
    'Wok-tossed noodles with peppers, cabbage, spring onion and soy.',
  ],
  [
    'Brownie Sundae',
    119,
    'Warm eggless chocolate brownie, vanilla ice cream and hot fudge.',
  ],
  ['Classic Fries', 80, 'Golden potato fries tossed with sea salt.'],
  [
    'Paneer Biryani',
    169,
    'Marinated paneer, aromatic basmati and crispy onions.',
  ],
  [
    'Corn & Capsicum Pizza',
    189,
    'Sweet corn, bell peppers, mozzarella and oregano.',
  ],
  [
    'Pan-fried Momos',
    125,
    'Six vegetable momos with crisp bases and spicy dipping sauce.',
  ],
  ['Idli Sambar', 80, 'Three steamed rice cakes with homestyle lentil sambar.'],
  [
    'Chicken Kathi Roll',
    159,
    'Grilled chicken, crunchy onions and coriander chutney.',
  ],
  [
    'Gobi Manchurian',
    149,
    'Crispy cauliflower in a tangy chilli and garlic glaze.',
  ],
  [
    'Chocolate Shake',
    99,
    'Chilled cocoa shake topped with whipped cream and chocolate curls.',
  ],
]
function dish(photo: number, section = 'Bestsellers'): Dish {
  const [name, price, description] = items[photo]
  return {
    name,
    price: price * 100,
    description,
    photo,
    veg: ![1, 13].includes(photo),
    section,
  }
}
const shops = [
  ['Campus Burgers', 'Burgers', '4.6', '20–25'],
  ['Biryani House', 'Biryani', '4.5', '25–30'],
  ['Pizza Piazza', 'Pizza', '4.7', '25–30'],
  ['Momo Street', 'Momos', '4.4', '15–20'],
  ['Dosa Darbar', 'South Indian', '4.6', '20–25'],
  ['Roll Republic', 'Rolls', '4.3', '15–20'],
  ['Wok & Bowl', 'Chinese', '4.5', '30–35'],
  ['Cocoa Corner', 'Desserts', '4.8', '15–20'],
]
export type CatalogProvider = { load: () => Promise<Restaurant[]> }
const demo: CatalogProvider = {
  load: async () =>
    shops.map(([name, cuisine, rating, eta], i) => ({
      id: 'shop-' + i,
      name,
      cuisine,
      rating,
      eta,
      menu: [
        dish(i),
        dish(i + 8, i === 0 ? 'Sides' : 'Bestsellers'),
        ...[8, 7, 15]
          .filter((n) => i % 8 !== n % 8)
          .map((n) => dish(n, n === 8 ? 'Sides' : 'Sweet treats')),
      ],
    })),
}
// Inject an authenticated, normalized read-only provider here when available.
export async function catalog(provider?: CatalogProvider) {
  if (provider) {
    try {
      const restaurants = await provider.load()
      if (restaurants.length && restaurants.every((r) => r.menu.length))
        return { source: 'connected', restaurants }
    } catch {
      /* Never forward provider errors or credentials to browsers. */
    }
  }
  return { source: 'demo', restaurants: await demo.load() }
}
