import { matches } from './matching.ts'
const pickup = 'Thapar University, Patiala / Hostel A Gate'
const pool = {
  id: 'P01', pickup, restaurant: 'Campus Burgers', state: 'OPEN',
  capacity: 5, closesAt: Date.now()+300000,
  carts: [{student:'B',food:8000},{student:'C',food:9000},{student:'D',food:7000}],
  offer: {poolEligible:true,threshold:39900,amount:10000}
}
const choices = new Map([[pool.restaurant,{food:12000}]])
console.log('Unofficial Swiggy Pool demo • estimates in ₹ •', pickup)
for (const carts of [pool.carts, [...pool.carts,{student:'E',food:6000}]]) {
  const [{bill, estimate}] = matches([{...pool,carts}], pickup, 'A', choices)
  console.log(estimate.bills.length,'students • combined ₹'+estimate.food/100,
    estimate.remaining ? '• ₹'+estimate.remaining/100+' to unlock offer' : '• ₹100 offer unlocked')
  const {student:_student,...prices} = bill
  console.table([Object.fromEntries(Object.entries(prices).map(([k,v]) => [k,v/100]))])
}
