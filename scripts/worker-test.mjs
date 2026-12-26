import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const base=process.argv[2]||'http://localhost:8791'
const manifest=JSON.parse(fs.readFileSync('dist/model-parts/index.json','utf8'))
for(const [key,entry] of Object.entries(manifest)){
 const url=new URL(key.split('/').map(encodeURIComponent).join('/'),base)
 const res=await fetch(url)
 assert.equal(res.status,200)
 assert.equal(res.headers.get('content-type'),'model/gltf-binary')
 const original=fs.readFileSync('public/'+key)
 let offset=0
 for await(const part of res.body){
   assert(original.subarray(offset,offset+part.length).equals(part))
   offset+=part.length
 }
 assert.equal(offset,original.length)
 assert.equal(createHash('sha256').update(original).digest('hex'),entry.hash)
 assert.equal((await fetch(url,{headers:{'If-None-Match':res.headers.get('etag')}})).status,304)
 const head=await fetch(url,{method:'HEAD'})
 assert.equal(+head.headers.get('content-length'),offset)
 console.log(key,offset,res.headers.get('x-model-source'))
}
assert.equal((await fetch(base+'/absent.glb')).status,404)
assert.equal((await fetch(base+'/',{headers:{Accept:'text/html'}})).status,200)
