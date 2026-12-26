import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {binding} from './r2-worker.mjs'
const config=JSON.parse(fs.readFileSync('wrangler.jsonc','utf8'))
const buckets=Object.fromEntries(config.r2_buckets.map(b=>[b.binding,b.bucket_name]))
const manifest=JSON.parse(fs.readFileSync('dist/model-parts/index.json','utf8'))
const jobs=new Map()
for(const [key,{hash,size}] of Object.entries(manifest)){
 const file='dist/'+key
 if(size<=25*1024**2 || fs.statSync(file).size!==size)throw Error('Rebuild required: '+key)
 const object=buckets[binding(key)]+'/models/'+hash+'.glb'
 jobs.set(object,{key,file,object,size})
}
fs.writeFileSync('r2-plan.json',JSON.stringify([...jobs.values()],null,2))
for(const {object,size} of jobs.values())console.log(object,size)
if(process.argv.includes('--upload') || process.argv.includes('--local')){
 if(execFileSync('git',['branch','--show-current'],{encoding:'utf8'}).trim()!=='grok-recovery')throw Error('Branche incorrecte')
 const target=process.argv.includes('--local')?'--local':'--remote'
 for(const {object,file} of jobs.values())execFileSync('wrangler',['r2','object','put',object,'--file',file,'--content-type','model/gltf-binary',target],{stdio:'inherit'})
}
