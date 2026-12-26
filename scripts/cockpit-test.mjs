import assert from 'node:assert/strict'
import {cockpitEye} from '../src/three/cockpitEye.ts'
for(const length of [2.4,3.8,4.2,5.1]){
  for(const height of [.65,1.05,1.28,1.8]){
    const wheel=height*.55
    const base=wheel+(height<.7?.28:.24)
    const eye=cockpitEye(wheel,height,length)
    assert(eye.setback>=.44 && eye.setback<=.52)
    assert(eye.y>=base && eye.y<=base+.055)
    if(base+.12>=height)assert.equal(eye.y,base)
    else assert(eye.y>base && eye.y<height-.12)
  }
}
