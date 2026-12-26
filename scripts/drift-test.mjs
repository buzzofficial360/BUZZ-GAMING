import {driftVelocity} from '../src/three/drift.ts'
import assert from 'node:assert/strict'
for(const drive of ['FWD','RWD','AWD']){
 const [x,y]=driftVelocity(30,0,.1,drive,1)
 assert(y<0 && Math.abs(Math.hypot(x,y)-30)<1e-8)
 assert.equal(driftVelocity(30,0,-.1,drive,1)[1],-y)
 assert(Math.abs(driftVelocity(x,y,-.1,drive,1)[1])<1e-8)
}
