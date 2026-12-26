import fs from 'node:fs'
import assert from 'node:assert/strict'
import {buildCityRoadGraph,findOsmGpsPath,reachableStreets} from '../src/three/cityStreetsAndRoutes'
const test=buildCityRoadGraph('test',[
 ['residential',[[0,0],[20,0]],{name:'One',direction:'1'}],
 ['residential',[[500,0],[510,0]],{name:'Other'}]
])
assert.deepEqual(reachableStreets(test,0,0).map(s=>s.name),['One'])
assert.deepEqual(reachableStreets(test,20,0),[])
for(const file of fs.readdirSync('public/assets/maps').filter(f=>f.endsWith('.json')&&!f.includes('circuits'))){
 const {roads}=JSON.parse(fs.readFileSync('public/assets/maps/'+file,'utf8'))
 const graph=buildCityRoadGraph(file.split('.')[0],roads)
 const choices=reachableStreets(graph,0,0)
 for(const target of choices)assert(findOsmGpsPath(graph,0,0,target.x,target.z).length,target.name)
 console.log(file,choices.length,graph.streetIndex.length)
}
