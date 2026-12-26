export function modelFootprint(x:number,z:number,width:number,depth:number,yaw:number) {
  const c=Math.cos(yaw), s=Math.sin(yaw)
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[
    x+(i*width*c+j*depth*s)/2,z+(j*depth*c-i*width*s)/2
  ])
}
