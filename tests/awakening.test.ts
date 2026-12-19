import {test} from "node:test"
import assert from "node:assert/strict"
import {Sim} from "../src/sim"
import {intervene} from "../src/powers"
import {dispatch,transit} from "../src/industry"
import {advanceReal,catchUp,seconds} from "../src/clock"
import {save,load} from "../src/save"
test("river cuts a road, crew builds, crosses, allows cargo and rebuilds",()=>{
 const s=new Sim(),[a,b]=s.towns
 const original=s.nav.corridor(a.p,b.p),p=original[Math.floor(original.length/2)]
 assert.ok(original.length>3)
 for(const t of s.towns){t.stock.fill(100);t.budget=100}
 intervene(s,"River",p,0)
 assert.equal(s.nav.corridor(a.p,b.p).length,0)
 assert.equal(s.nav.step(p+1,p),p+1)
 const visits=s.traffic[p]
 for(let i=0;i<95;i++)s.step()
 assert.equal(s.land.tiles[p],16)
 assert.ok(s.traffic[p]>visits)
 assert.ok(s.nav.corridor(a.p,b.p).includes(p))
 a.counts[14]=1;a.stock[11]=5;a.stock[7]=50
 dispatch(s,a,b,6,1)
 assert.ok(s.trips.some(t=>t.item===6&&t.path.includes(p)&&t.mode===5))
 const old=b.stock[6]
 for(let i=0;i<300;i++){s.tick++;transit(s,1)}
 assert.ok(b.stock[6]>=old+1)
 intervene(s,"River",p,0)
 for(let i=0;i<130;i++)s.step()
 assert.equal(s.land.tiles[p],16)
})
test("one real day across clock rollover, offline cap and saved fraction",()=>{
const s=new Sim();s.clock.real=true;advanceReal(s,120005)
assert.equal(seconds(s),120)
const b=load(save(s));advanceReal(b,86400000-120005,true)
assert.equal(seconds(b),86400);assert.equal(b.tick,10)
assert.equal(catchUp(s,999,33),0);assert.equal(catchUp(s,0,864000000),604800000)
})
