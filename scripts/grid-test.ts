import assert from 'node:assert/strict'
import fs from 'node:fs'
import {CatmullRomCurve3,Vector3} from 'three'
import {gridSlot} from '../src/three/raceGrid'
import {CAR_TRACK_ORDER,raceTrackSpec,TOTAL_CAR_CIRCUITS} from '../src/three/trackBuilder'
import {deriveCityRoutes,cityRouteCache,cityModeRoutes,featuredRoadGraphCache} from '../src/three/urbanRoutes'
import {buildCityRoadGraph,isFeaturedCity} from '../src/three/cityStreetsAndRoutes'
let total=0
function check(id:string,points:number[][],width:number,race=true){
 const curve=new CatmullRomCurve3(points.map(([x,y,z])=>new Vector3(x,y,z)),true,race?'centripetal':'catmullrom',.45)
 if(race)curve.arcLengthDivisions=2400
 const track={length:curve.getLength(),roadHalfWidth:width/2,surfaceHeight:(y:number)=>y,
 getFrameAtU(u:number){
  const pos=curve.getPointAt(u),tangent=curve.getTangentAt(u)
  return {pos,tangent,right:tangent.clone().cross(new Vector3(0,1,0)).normalize()}
 }}
 const occupied:NonNullable<ReturnType<typeof gridSlot>>[]=[]
 for(let i=0;i<7;i++){
  const slot=gridSlot(track,i,occupied,()=>true)
  assert(slot,id)
  assert(Math.abs(slot.lane)+1.2<=width/2,id)
  assert(occupied.every(other=>other.p.distanceTo(slot.p)>=2.79),id)
  occupied.push(slot)
 }
 const reset=gridSlot(track,0,occupied,()=>true,occupied[0].u)
 assert(reset && reset.p.distanceTo(occupied[0].p)>2.79,id)
 if(!total)assert.equal(gridSlot(track,0,[],()=>false),null)
 total++
}
for(let i=1;i<=TOTAL_CAR_CIRCUITS;i++){
 const spec=raceTrackSpec(CAR_TRACK_ORDER[(i-1)%CAR_TRACK_ORDER.length],i,'car')
 check(String(i),spec.points,spec.roadWidth,!!spec.raceMode)
}
console.log(total,'auto')
for(const file of fs.readdirSync('public/assets/maps').filter(f=>f.endsWith('.json')&&!f.includes('.circuits.'))){
 const id=file.split('.')[0]
 const {roads}=JSON.parse(fs.readFileSync('public/assets/maps/'+file,'utf8'))
 if(isFeaturedCity(id))featuredRoadGraphCache[id]=buildCityRoadGraph(id,roads)
 else cityRouteCache[id]=deriveCityRoutes(roads)
 for(const mode of ['cities','drift','rally','drag','country','elimination']){
  const routes=cityModeRoutes(id,mode)
  routes.forEach((points,i)=>check(id+' '+mode+' '+i,points,9))
  console.log(id,mode,routes.length)
 }
}
console.log(total,'grilles')
