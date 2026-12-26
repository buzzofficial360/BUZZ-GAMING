type Point=readonly [number,number,number]
export function streetKey(text:string){
  return text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[’' -]+/g,' ')
}

// Project onto segments, so a long straight does not trigger a route recalculation.
export function routeGuide(points:readonly Point[],x:number,z:number){
  if(points.length<2)return null
  let deviation=Infinity, next=1, distance=0
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2]
    const len2=dx*dx+dz*dz
    if(!len2)continue
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/len2))
    const d=Math.hypot(x-a[0]-t*dx,z-a[2]-t*dz)
    if(d<deviation){
      deviation=d
      next=i
      distance=(1-t)*Math.sqrt(len2)
    }
  }
  if(!Number.isFinite(deviation))return null
  let remaining=distance, turn='Destination', target=points.length-1
  for(let i=next;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1]
    const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-b[0],ez=c[2]-b[2]
    const angle=Math.atan2(dx*ez-dz*ex,dx*ex+dz*ez)
    if(target===points.length-1 && remaining>2 && Math.abs(angle)>.55){
      target=i
      turn=angle>0?'Tournez à droite':'Tournez à gauche'
      distance=remaining
    }
    remaining+=Math.hypot(ex,ez)
  }
  if(target===points.length-1)distance=remaining
  return {deviation,remaining,distance,turn,point:points[target]}
}
