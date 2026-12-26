import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cityRouteCache,cityModeRoutes,deriveCityRoutes,featuredRoadGraphCache} from '../src/three/urbanRoutes.ts';
import {buildCityRoadGraph,isFeaturedCity,findOsmGpsPath} from '../src/three/cityStreetsAndRoutes.ts';

const files=fs.readdirSync('public/assets/maps').filter(f=>f.endsWith('.json')&&!f.includes('.circuits.'));
assert.equal(files.length,15);
for(const file of files){
  const id=file.split('.')[0];
  const {roads,buildingInfo,controls,osmSource}=JSON.parse(fs.readFileSync('public/assets/maps/'+file,'utf8'));
  const graph=buildCityRoadGraph(id,roads);
  assert(graph.streetIndex.length>0 && osmSource.timestamp && controls && buildingInfo);
  const links=new Set();
  for(const [,pts] of roads)for(let i=1;i<pts.length;i++){
    const [x,z]=pts[i-1], [u,v]=pts[i];
    links.add([[x,0,z].join(','),[u,0,v].join(',')].sort().join(':'));
  }
  if(isFeaturedCity(id)) featuredRoadGraphCache[id]=graph;
  else cityRouteCache[id]=deriveCityRoutes(roads);
  const routes=cityModeRoutes(id,'cities');
  let max=0;
  const keys=new Set(routes.map(points=>{
    assert(points.length>=4 && points.every(p=>p.every(Number.isFinite)));
    let length=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      assert(links.has([a.join(','),b.join(',')].sort().join(':')),id+' missing road');
      length+=Math.hypot(a[0]-b[0],a[2]-b[2]);
    }
    max=Math.max(max,length);
    return points.map((p,i)=>[p.join(','),points[(i+1)%points.length].join(',')].sort().join(':')).sort().join('|');
  }));
  console.log(id,keys.size,Math.round(max),graph.streetIndex.length);
  assert.equal(keys.size,routes.length);
  assert(keys.size>=50,id);
}

// Civilian navigation respects signed one-way roads in both directions.
for(const direction of [1,-1]){
  const graph=buildCityRoadGraph('test',[['residential',[[0,0],[20,0]],{direction,name:'Test'}]]);
  assert.equal(findOsmGpsPath(graph,0,0,20,0).length,direction===1?2:0);
  assert.equal(findOsmGpsPath(graph,20,0,0,0).length,direction===-1?2:0);
}
