import assert from 'node:assert/strict'
import {modelFootprint} from '../src/three/parcel'
import {sweptObstacle} from '../src/three/raceGameplay'
import {Vector3} from 'three'
const p=modelFootprint(10,20,4,8,Math.PI/2)
assert.deepEqual(p[0],[6,22])
for(const speed of [300,356,500]){
 const gate={x:0,z:0,y:0,angle:0,halfX:4,halfZ:.2,height:.875,radius:4.01,kind:'rock' as const}
 const sweep=(x:number)=>sweptObstacle(new Vector3(x,0,-4),new Vector3(x,0,-4+speed/3.6/10),0,gate,1.05,1.75)
 assert(sweep(0))
 assert(!sweep(6))
}
