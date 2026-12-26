import type { Vector3 } from 'three'
import type { BuiltSplineTrack } from './trackBuilder'

type Road = Pick<BuiltSplineTrack,'length'|'roadHalfWidth'|'getFrameAtU'|'surfaceHeight'>
type Slot = {u:number, p:Vector3, heading:number, lane:number}
type Clearance = (p:Vector3,heading:number)=>boolean

// Two rows of wheels must stay inside the usable asphalt, including a shoulder margin.
export function gridSlot(track:Road,index:number,occupied:Slot[],clear:Clearance,resetU?:number):Slot|null {
  const offset=Math.min(2.5,track.roadHalfWidth-1.4)
  const paired=offset>=1.55
  const side=index%2===0?-1:1
  const lane=paired?side*offset:0
  const row=paired?Math.floor(index/2):index
  const start=resetU ?? 1-(8+row*8)/track.length
  const limit=Math.min(track.length*.25,100)
  for(let back=0;back<=limit;back+=2){
    const u=((start-back/track.length)%1+1)%1
    const f=track.getFrameAtU(u)
    const heading=Math.atan2(f.tangent.x,f.tangent.z)
    for(const lateral of !paired?[0]:resetU===undefined?[lane,-lane,0]:[0,lane,-lane]){
      const p=f.pos.clone().addScaledVector(f.right,lateral)
      p.y=track.surfaceHeight(f.pos.y,lateral,p.x,p.z)+.04
      if(!Number.isFinite(p.x+p.y+p.z+heading) || f.tangent.lengthSq()<.5)continue
      const overlaps=occupied.some(other=>{
        const dx=other.p.x-p.x,dz=other.p.z-p.z
        const aligned=Math.cos(other.heading-heading)>.99
        if(!aligned)return Math.hypot(dx,dz)<6
        return Math.abs(dx*f.tangent.x+dz*f.tangent.z)<5.9 &&
          Math.abs(dx*f.right.x+dz*f.right.z)<2.8
      })
      if(!overlaps && clear(p,heading))return {u,p,heading,lane:lateral}
    }
  }
  return null
}
