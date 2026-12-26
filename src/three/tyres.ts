export type Tyres=[number,number,number,number]
export function readTyres(stored?:Tyres):Tyres{
  const valid=(n:number)=>Math.max(0,Math.min(1,Number(n)||0))
  return [valid(stored?.[0]??0),valid(stored?.[1]??0),valid(stored?.[2]??0),valid(stored?.[3]??0)]
}

// FL, FR, RL, RR. The normal points from the obstacle towards the car.
export function impactTyres(before:Tyres,speed:number,weight:number,heading:number,nx:number,nz:number):Tyres{
  const side=Math.cos(heading)*nx-Math.sin(heading)*nz
  const front=-(Math.sin(heading)*nx+Math.cos(heading)*nz)
  const energy=Math.min(1.6,(Math.max(0,speed-3)/43)**2*.52*(weight/1400)**.45)
  const next=readTyres(before)
  for(let i=0;i<4;i++){
    const exposure=Math.max(0,(i<2?front:-front)+(i%2===0?side:-side))
    next[i]=Math.min(1,next[i]+energy*(.07+.72*exposure))
  }
  return next
}

export function tyreResponse(wear:Tyres){
  const [fl,fr,rl,rr]=wear
  const flat=wear.some(v=>v>=1)
  const grip=1-(fl+fr+rl+rr)*.095-(flat?.18:0)
  return {flat,grip,pull:(fr-fl)*.065+(rr-rl)*.025,limit:flat?.54:1}
}

export function serviceZone(along:number,lateral:number,halfWidth:number,speed:number){
  return along>=-48 && along<=-30 && lateral>=halfWidth-3.5 && lateral<=halfWidth+8 && Math.abs(speed)<=60/3.6
}
