import test from 'node:test'
import assert from 'node:assert/strict'
import { quote } from '../src/pricing.ts'
import { matches, type Pool } from '../src/matching.ts'

const a = {student:'A',food:12000}
const b = {student:'B',food:28000}
const offer = {poolEligible:true,threshold:39900,amount:10000}
test('solo and four-person checkout preserve GST and personal charges', () => {
  const solo = quote([a]).bills[0]
  assert.deepEqual([solo.tax,solo.personalFee,solo.solo,solo.payable],[600,1000,17600,17600])
  const group = quote([a,...['B','C','D'].map(student => ({student,food:8000}))],offer)
  assert.equal(group.remaining,3900)
  assert.equal(group.bills[0].payable,14600)
  assert.equal(group.savings,12000)
})
test('one proportional offer, revoked when a member leaves or eligibility changes', () => {
  const group = quote([b,a],offer)
  assert.deepEqual(group.bills.map(c => c.discount),[3000,7000])
  assert.equal(group.bills[0].tax,600)
  assert.equal(quote([b],offer).discount,0)
  assert.equal(quote([a,b],{...offer,poolEligible:false}).discount,0)
  assert.equal(quote([a,{...b,eligibleFood:25000}],offer).discount,0)
})
test('odd paise reconcile for every supported group size', () => {
  for (let n=2;n<=6;n++) {
    const carts = Array.from({length:n},(_,i) => ({student:String(i),food:20001+i}))
    const q = quote(carts,{...offer,amount:9999})
    assert.deepEqual(q,quote(carts.reverse(),{...offer,amount:9999}))
    assert.equal(q.bills.reduce((s,b) => s+b.delivery,0),4000)
    assert.equal(q.bills.reduce((s,b) => s+b.discount,0),9999)
    assert.equal(q.payable,q.food+2000*n+4000-9999)
  }
})
test('reject duplicate, empty and invalid carts and cap discounts', () => {
  for (const carts of [[],[a,a],[{...a,food:0}],[{...a,food:-1}]])
    assert.throws(() => quote(carts))
  assert.equal(quote([a,b],{...offer,amount:99999}).payable,8000)
})
const pool: Pool = {id:'1',pickup:'campus/gate',restaurant:'burger',carts:[b],
  capacity:4,closesAt:5000,state:'OPEN',offer}
const search = (pools:Pool[]) => matches(pools,pool.pickup,'A',new Map([['burger',{food:a.food}]]),1000)
test('filter incompatible, full, closed, expired and duplicate matches', () => {
  for (const change of [{pickup:'other/gate'},{restaurant:'pizza'},{capacity:2,carts:[b,{...a,student:'C'}]},
    {state:'LOCKED'},{closesAt:1000},{carts:[a]}])
    assert.equal(search([{...pool,...change}]).length,0)
})
test('rank savings and time, calculate offer after joining', () => {
  const results = search([{...pool,id:'2',offer:undefined},{...pool,id:'3',closesAt:30000},pool])
  assert.deepEqual(results.map(r => r.pool.id),['1','3','2'])
  assert.equal(results[0].bill.savings,5000)
})
