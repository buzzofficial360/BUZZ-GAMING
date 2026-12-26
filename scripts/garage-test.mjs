import assert from 'node:assert/strict'
import {switchVehicle} from '../src/three/garageProfiles.ts'
const a={modelKey:'A',credits:480,unlockedCars:['A','B'],carDamage:{A:25},customPaint:879,rimIdx:3,brakeBias:52,engineTier:2}
const b={modelKey:'B',credits:1200,unlockedCars:[],carDamage:{},rimIdx:0,brakeBias:60,engineTier:0}
const first=switchVehicle(a,b)
assert.equal(first.customPaint,undefined)
assert.equal(first.credits,480)
const edited={...first,credits:130,carDamage:{A:25,B:13},rimIdx:4}
const restored=switchVehicle(edited,{...a,rimIdx:0},JSON.parse(JSON.stringify(a)))
assert.deepEqual(restored,{...a,credits:130,carDamage:edited.carDamage})
assert.deepEqual(switchVehicle(restored,b,edited),edited)
assert.equal(switchVehicle(edited,b),edited)
assert.deepEqual(switchVehicle(a,b,a),first)
