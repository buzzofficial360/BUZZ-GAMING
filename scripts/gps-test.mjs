import assert from 'node:assert/strict'
import {streetKey,routeGuide} from '../src/three/gpsGuide.ts'
assert.equal(streetKey("Rue de l’Île"),streetKey("rue de l'ile"))
for(const direction of [1,-1]){
 const points=[[0,0,0],[0,0,-200],[direction*100,0,-200]]
 const g=routeGuide(points,3,-150)
 assert.equal(g.deviation,3)
 assert.equal(g.distance,50)
 assert.equal(g.remaining,150)
 assert.equal(g.turn,direction===1?'Tournez à droite':'Tournez à gauche')
 assert.equal(routeGuide(points,0,-200).turn,'Destination')
 assert.equal(routeGuide(points,0,-260).deviation,60)
}
assert.equal(routeGuide([],0,0),null)
