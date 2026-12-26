import assert from 'node:assert/strict'
import worker from './r2-worker.mjs'
for(const [path,name] of [['05 - Voitures premium et sportives/test.glb','VEHICLES'],['99 - A identifier/free_soccer_pitch.glb','WORLDS']]){
 const key='assets/models/'+path
 const url='https://test.invalid/'+encodeURI(key)
 const env={ASSETS:{fetch:async()=>Response.json({[key]:{hash:'v1',size:3,count:1}})},
 [name]:{get:async k=>{assert.equal(k,'models/v1.glb');return {size:3,httpEtag:'"v1"',body:'glb'}}}}
 const response=await worker.fetch(new Request(url),env)
 assert.equal(response.headers.get('x-model-source'),'r2')
 assert.equal(await response.text(),'glb')
 assert.equal((await worker.fetch(new Request(url,{headers:{'If-None-Match':'"v1"'}}),env)).status,304)
 assert.equal((await worker.fetch(new Request('https://test.invalid/absent.glb'),env)).status,404)
}
