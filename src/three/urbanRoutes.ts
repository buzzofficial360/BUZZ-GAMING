import {isFeaturedCity, getFeaturedCityModeRoutes, type FeaturedCityId, type CityRoadGraph} from './cityStreetsAndRoutes';

// V59: derive distinct closed circuits from the installed city road network.
export type RoadPoint = [number,number,number];
export const cityRouteCache: Record<string,RoadPoint[][]> = {};
function countRouteTurns(pts: RoadPoint[]): number {
  let turns = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const dx1 = pts[i][0] - pts[i - 1][0], dz1 = pts[i][2] - pts[i - 1][2];
    const dx2 = pts[i + 1][0] - pts[i][0], dz2 = pts[i + 1][2] - pts[i][2];
    const l1 = Math.hypot(dx1, dz1), l2 = Math.hypot(dx2, dz2);
    if (l1 < 5 || l2 < 5) continue;
    const dot = Math.max(-1, Math.min(1, (dx1 * dx2 + dz1 * dz2) / (l1 * l2)));
    if (Math.acos(dot) >= 0.42) turns++;
  }
  return turns;
}
export function deriveCityRoutes(roads: [string,number[][]][]): RoadPoint[][] {
  const nodes: RoadPoint[] = [], edges: Set<number>[] = [], ids = new Map<string,number>();
  const node = (p:number[]) => {const key=`${Math.round(p[0]*10)},${Math.round(p[1]*10)}`;let i=ids.get(key);if(i===undefined){i=nodes.length;ids.set(key,i);nodes.push([p[0],0,p[1]]);edges.push(new Set());}return i;};
  for(const [kind,pts] of roads){if(!['primary','secondary','tertiary','residential','unclassified','living_street','trunk','motorway'].includes(kind))continue;let prev=-1;for(const p of pts){if(!Number.isFinite(p[0])||!Number.isFinite(p[1])){prev=-1;continue;}const i=node(p);if(prev>=0&&prev!==i){edges[prev].add(i);edges[i].add(prev);}prev=i;}}
  // Each non-tree edge closes a simple circuit through the common ancestor.
  // Vary the root to find larger loops than a shortest detour around one edge.
  const seeds = nodes.map((_,i)=>i).filter(i=>edges[i].size>=3);
  const routes:RoadPoint[][]=[];
  const seen=new Set<string>();
  const parent=new Int32Array(nodes.length);
  const depth=new Int32Array(nodes.length);
  for(let k=0;k<Math.min(96,seeds.length) && routes.length<300;k++){
    const root=seeds[Math.floor(k*seeds.length/Math.min(96,seeds.length))];
    parent.fill(-1);
    parent[root]=root;
    depth[root]=0;
    const queue=[root];
    for(let i=0;i<queue.length && routes.length<300;i++){
      const u=queue[i];
      for(const v of edges[u]){
        if(parent[v]===-1){
          parent[v]=u;
          depth[v]=depth[u]+1;
          queue.push(v);
          continue;
        }
        if(u>=v || parent[u]===v || parent[v]===u) continue;
        const left:number[]=[],right:number[]=[];
        let a=u,b=v;
        while(a!==b){
          if(depth[a]>=depth[b]) {left.push(a); a=parent[a];}
          else {right.push(b); b=parent[b];}
        }
        const loop=[...left,a,...right.reverse()];
        if(loop.length<6) continue;
        const pts=loop.map(n=>nodes[n]);
        const length=pts.reduce((sum,p,j)=>{
          const q=pts[(j+1)%pts.length];
          return sum+Math.hypot(p[0]-q[0],p[2]-q[2]);
        },0);
        if(length<450 || length>2500 || countRouteTurns(pts)<4) continue;
        const key=loop.map((n,j)=>{
          const m=loop[(j+1)%loop.length];
          return Math.min(n,m)*nodes.length+Math.max(n,m);
        }).sort((a,b)=>a-b).join(',');
        if(!seen.has(key)){seen.add(key);routes.push(pts);}
      }
    }
  }
  // Sparse tiles may need longer detours. Stay on connected edges and
  // cap the search so small maps cannot stall the menu.
  if(routes.length<50){
    let budget=80000;
    const visited=new Set<number>();
    const path:number[]=[];
    const visit=(u:number,length:number)=>{
      if(--budget<0 || length>2500 || routes.length>=50 || path.length>180) return;
      visited.add(u);
      path.push(u);
      for(const v of edges[u]){
        const d=length+Math.hypot(nodes[v][0]-nodes[u][0],nodes[v][2]-nodes[u][2]);
        if(v===path[0] && path.length>=6 && d>=450 && d<=2500){
          const pts=path.map(n=>nodes[n]);
          if(countRouteTurns(pts)<4) continue;
          const key=path.map((n,j)=>{
            const m=path[(j+1)%path.length];
            return Math.min(n,m)*nodes.length+Math.max(n,m);
          }).sort((a,b)=>a-b).join(',');
          if(!seen.has(key)){seen.add(key);routes.push(pts);}
        } else if(!visited.has(v)) visit(v,d);
        if(budget<=0 || routes.length>=50) break;
      }
      path.pop();
      visited.delete(u);
    };
    for(const start of seeds){
      visit(start,0);
      if(budget<=0 || routes.length>=50) break;
    }
  }
  return routes;
}
export const featuredRoadGraphCache: Record<string, CityRoadGraph> = {};
export function cityModeRoutes(city:string,mode:string):RoadPoint[][] {
  if (isFeaturedCity(city) && featuredRoadGraphCache[city]) {
    return getFeaturedCityModeRoutes(city as FeaturedCityId, featuredRoadGraphCache[city], mode).map(r => r.points);
  }
  const routes=cityRouteCache[city]??[];
  const groups=['cities','drift','rally','drag','country','elimination'];
  const slot=Math.max(0,groups.indexOf(mode));
  const ordered=routes.slice(slot*50).concat(routes.slice(0,slot*50));
  return ordered.filter(points=>{const length=points.reduce((sum,p,j)=>{const q=points[(j+1)%points.length];return sum+Math.hypot(p[0]-q[0],p[2]-q[2]);},0);return mode==='elimination'?length>=450&&length<=980:length>=450&&length<=2500;}).slice(0,50);
}
export function variedCityRoute(city:string,index:number,mode='cities'):RoadPoint[]{return cityModeRoutes(city,mode)[index]?.map(p=>[...p] as RoadPoint)??[];}
