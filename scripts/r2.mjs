import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {binding} from './r2-worker.mjs'
const config=JSON.parse(fs.readFileSync('wrangler.r2.jsonc','utf8'))
const buckets=Object.fromEntries(config.r2_buckets.map(b=>[b.binding,b.bucket_name]))
const files=fs.readdirSync('dist',{recursive:true}).map(p=>p.replaceAll('\\','/')).filter(p=>fs.statSync('dist/'+p).isFile())
const jobs=[]
for(const key of files){
 const file='dist/'+key
 if(/\.glb$/i.test(key))jobs.push({key,file,bucket:buckets[binding(key)]})
 else if(fs.statSync(file).size>25*1024**2)throw Error(key)
}
if(!jobs.length)throw Error('Build absent')
fs.writeFileSync('dist/.assetsignore','**/*.[gG][lL][bB]\n**/*.glb\n')
fs.writeFileSync('r2-plan.json',JSON.stringify(jobs,null,2))
for(const b of Object.values(buckets))console.log(b,jobs.filter(j=>j.bucket===b).length)
if(process.argv.includes('--upload')){
 if(execFileSync('git',['branch','--show-current'],{encoding:'utf8'}).trim()!=='grok-recovery')throw Error('Branche incorrecte')
 for(const {bucket,key,file} of jobs)execFileSync('wrangler',['r2','object','put',bucket+'/'+key,'--file',file,'--content-type','model/gltf-binary','--remote'],{stdio:'inherit'})
}
