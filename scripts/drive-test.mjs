import assert from 'node:assert/strict'
import {UPLOADED_CAR_CATALOG as cars, computeCarStats, driveAcceleration,gearLimits} from '../src/three/raceSettings.ts'
const times = new Map()
for(const car of cars){
 const stats=computeCarStats(car,0,0,0,0,0)
 const top=stats.topSpeedKmh/3.6
 for(const fps of [30,60,120]){
  let v=0,t=0
  for(let i=1;i<=180*fps;i++){
   v=Math.min(top,v+driveAcceleration(car,stats.powerHp,v,top)/fps)
   if(!t && v>=100/3.6)t=i/fps
  }
  assert(Math.abs(t-stats.zeroToHundred)<.1)
  assert(v>top*.99,car.label)
  assert.equal(gearLimits(stats.topSpeedKmh)[6],stats.topSpeedKmh)
  if(fps===60){times.set(car.id,t);console.log(car.label,t.toFixed(2),(v*3.6).toFixed(1))}
 }
}
assert(times.get('stealth_proto')<times.get('citadine_gt'))
