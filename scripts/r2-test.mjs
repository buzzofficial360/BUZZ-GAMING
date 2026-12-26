import assert from 'node:assert/strict'
import worker from './r2-worker.mjs'
const bucket={get:async k=>k.endsWith('absent.glb')?null:{size:3,httpEtag:'"v1"',body:'glb'}}
for(const [path,name] of [['05 - Voitures premium et sportives/test.glb','VEHICLES'],['99 - A identifier/free_soccer_pitch.glb','WORLDS']]){
 const url='https://test.invalid/assets/models/'+encodeURI(path)
 const env={[name]:bucket}
 assert.equal(await (await worker.fetch(new Request(url),env)).text(),'glb')
 assert.equal((await worker.fetch(new Request(url,{headers:{'If-None-Match':'"v1"'}}),env)).status,304)
}
assert.equal((await worker.fetch(new Request('https://test.invalid/absent.glb'),{WORLDS:bucket})).status,404)
