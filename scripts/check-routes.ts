import {CAR_TRACK_ORDER,getCircuitMeta,raceTrackSpec,TOTAL_CAR_CIRCUITS} from '../src/three/trackBuilder'
import {buildMinimapSvgPath} from '../src/three/raceCities'
import assert from 'node:assert/strict'
const paths=new Set<string>()
for(let i=1;i<=TOTAL_CAR_CIRCUITS;i++){
 const c=getCircuitMeta(i)
 const spec=raceTrackSpec(CAR_TRACK_ORDER[(i-1)%CAR_TRACK_ORDER.length],i,'car')
 const points=spec.points.map(([x,,z]):[number,number]=>[x,z])
 assert(points.length>=4 && points.flat().every(Number.isFinite))
 const lengths=points.map(([x,z],j)=>{const [a,b]=points[(j+1)%points.length];return Math.hypot(a-x,b-z)})
 const {path}=buildMinimapSvgPath(points,true)
 assert(path && !/NaN|Infinity/.test(path))
 paths.add(path)
 console.log(i,c.style,points.length,Math.min(...lengths).toFixed(1),Math.max(...lengths).toFixed(1),lengths.at(-1)?.toFixed(1))
}
console.error(TOTAL_CAR_CIRCUITS,'parcours',paths.size,'tracés SVG distincts')
