import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {load,save} from '../src/save'
import {Sim} from '../src/sim'
test('authentic V2 envelope migrates, replays and records actual utility scores',()=>{
 const s=load(gunzipSync(readFileSync('tests/fixtures/genesis-1.json.gz')).toString())
 assert.equal(s.tick,64)
 const t=load(save(s))
 for(let i=0;i<150;i++){s.step();t.step()}
 assert.equal(JSON.parse(save(s)).checksum,JSON.parse(save(t)).checksum)
 const a=s.citizens[0]
 assert.equal(a.mind.scores[a.task],Math.max(...Object.values(a.mind.scores)))
 assert.ok(s.citizens.some(a=>a.mind.words))
})
import {manufacture,dispatch,transit} from '../src/industry'
test('mass balance through refining, assembly and delayed delivery',()=>{
 const s=new Sim(),[a,b]=s.towns
 a.city.known[5]=true;a.counts[5]=a.counts[10]=1
 a.stock[4]=2;a.stock[5]=1;a.stock[8]=a.stock[9]=1
 manufacture(a)
 assert.deepEqual([4,5,8,9,10,11].map(i=>a.stock[i]),[0,0,0,0,0,1])
 const cash=a.budget+b.budget
 dispatch(s,a,b,11,1)
 assert.equal(a.stock[11]+b.stock[11],0)
 assert.equal(s.trips[0].qty,1)
 for(let i=0;i<200;i++){s.tick++;transit(s,1)}
 assert.equal(b.stock[11],1);assert.equal(a.budget+b.budget,cash)
})
import {defaults} from '../src/world'
test('large populations balance across cohorts and saves',()=>{
 for(const population of [100000,1000000]){
 const s=new Sim({...defaults,population,limit:population,era:7})
 const time=performance.now()
 for(let i=0;i<40;i++)s.step(30)
 console.log(population,'1 mixed year ms',Math.round(performance.now()-time),'population',s.total())
 assert.ok(s.total()<=population)
 for(const t of s.towns){const g=t.city.bands;assert.equal(t.extra,g.children+g.workers+g.elders)}
 assert.equal(load(save(s)).total(),s.total())
 }
})
test('autonomous industry can staff another planet and return ore',()=>{
 const s=new Sim({...defaults,era:8,stock:6})
 for(let j=0;j<240;j++)s.step(30)
 assert.ok(s.towns.some(t=>t.agency.stage===6))
 assert.ok(s.events.some(e=>e.includes('received')&&e.includes('iron')))
 assert.equal(s.planets.reduce((n,p)=>n+p.crew,0),s.citizens.filter(a=>a.post>=0).length)
})
