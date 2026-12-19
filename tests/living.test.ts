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
