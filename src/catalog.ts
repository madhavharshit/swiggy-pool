export type Dish = {
  name: string
  price: number
  description: string
  id?: string
  image?: string
  photo?: number
  veg?: boolean
  section: string
}
export type Restaurant = {
  id: string
  name: string
  cuisine: string
  rating: string
  eta: string
  image?: string
  importedAt?: number
  menu: Dish[]
}
export const students = ['Aarav Mehta', 'Diya Singh', 'Kabir Rao', 'Isha Nair']
const thaparHostels = ['A', 'B', 'C', 'D', 'E', 'H', 'J', 'K', 'L', 'M'].map(
  (letter) => 'Hostel ' + letter,
)
const thaparPoints = [
  ...thaparHostels.map((hostel) => hostel + ' Gate'),
  'COS',
  'Jaggi',
  'Nirvana Park',
  'Library Garden',
]
// Preserve the original database keys so saved pools, receipts and metrics
// still belong to the same demo campus when the example labels change.
const originalPoints = ['North Gate', 'Library Plaza', 'South Gate']
export const campuses = [
  {
    name: 'Riverdale University',
    label: 'Thapar University',
    hostels: thaparHostels,
    gates: thaparPoints.map((label, i) => originalPoints[i] ?? label),
  },
  {
    name: 'Hillcrest College',
    label: 'Hillcrest College',
    hostels: ['Pine Hostel', 'Oak Hostel'],
    gates: ['Main Gate', 'Sports Complex'],
  },
]
export function gateLabel(key: string) {
  return thaparPoints[originalPoints.indexOf(key)] ?? key
}
export function pickupLabels(point: string) {
  const [campus, gate] = point.split('/')
  return [
    campuses.find((c) => c.name === campus)?.label ?? campus,
    gateLabel(gate),
  ] as const
}
export type Profile = {
  student: string
  campus: number
  hostel: number
  gate: number
}
export const initial: Profile = {
  student: students[0],
  campus: 0,
  hostel: 0,
  gate: 0,
}
export const pickup = ({ campus, gate }: Profile) =>
  campuses[campus].name + '/' + campuses[campus].gates[gate]
