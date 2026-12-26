import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'

export function stagePublic(root,dist) {
  const copies=new Map(), large={}, ignored=[]
  const limit=25*1024*1024, chunk=16*1024*1024
  const parts=path.join(dist,'model-parts')
  fs.mkdirSync(parts,{recursive:true})
  for(const name of fs.readdirSync(root,{recursive:true})){
    const source=path.join(root,name), output=path.join(dist,name)
    const stat=fs.statSync(source)
    if(!stat.isFile())continue
    const key=name.split(path.sep).join('/')
    fs.mkdirSync(path.dirname(output),{recursive:true})
    if(!/\.glb$/i.test(key)){
      if(stat.size>limit)throw Error('Asset >25 MiB: '+key)
      fs.copyFileSync(source,output)
      continue
    }
    const data=fs.readFileSync(source)
    const hash=createHash('sha256').update(data).digest('hex')
    // Link duplicate build outputs only. No link ever points into the source tree.
    if(copies.has(hash)){
      try{fs.linkSync(copies.get(hash),output)}catch{fs.copyFileSync(source,output)}
    }else{
      fs.writeFileSync(output,data)
      copies.set(hash,output)
    }
    if(data.length<=limit)continue
    ignored.push('/'+key)
    const count=Math.ceil(data.length/chunk)
    large[key]={hash,count,size:data.length}
    for(let i=0;i<count;i++)fs.writeFileSync(path.join(parts,hash+'-'+i+'.bin'),data.subarray(i*chunk,(i+1)*chunk))
  }
  fs.writeFileSync(path.join(parts,'index.json'),JSON.stringify(large))
  fs.writeFileSync(path.join(dist,'.assetsignore'),ignored.join('\n')+'\n')
}
