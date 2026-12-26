import {autoRender} from '../src/three/autoRender.ts'
import assert from 'node:assert/strict'
let scale=0
const step=autoRender({setPixelRatio(value){scale=value}},false,2)
assert.equal(scale,1.25)
for(let i=0;i<80;i++)step(.05)
const low=scale
assert(low<1.25)
for(let i=0;i<120;i++)step(1/60)
assert.equal(scale,low)
for(let i=0;i<240;i++)step(1/60)
assert(scale>low)
