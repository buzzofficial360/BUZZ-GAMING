export function binding(key) {
  return /\/(04|05|06|09|10) - |\/(?:[^/]*-car|racing-kart|super-suv|super-saloon|v12-grand-[^/]+)\.glb$/i.test('/'+key) ? 'VEHICLES' : 'WORLDS'
}

function reply(request,body,size,etag,source){
  const headers=new Headers({'Content-Type':'model/gltf-binary','Cache-Control':'public, max-age=3600',
    'ETag':etag,'X-Model-Source':source})
  if(request.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers})
  headers.set('Content-Length',String(size))
  return new Response(request.method==='HEAD'?null:body,{headers})
}

export default {
  async fetch(request,env) {
    const url=new URL(request.url)
    let key
    try { key=decodeURIComponent(url.pathname.slice(1)) }
    catch { return new Response(null,{status:400}) }
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405})
    if(!/\.glb$/i.test(key)){
      if(!request.headers.get('Accept')?.includes('text/html'))return new Response(null,{status:404})
      return env.ASSETS.fetch(new URL('/',url))
    }
    if(key.split('/').some(s=>!s || s==='.' || s==='..'))return new Response(null,{status:400})
    const manifest=await env.ASSETS.fetch(new URL('/model-parts/index.json',url))
    if(!manifest.ok)return new Response('Model manifest unavailable',{status:503})
    const entry=(await manifest.json())[key]
    if(!entry)return new Response(null,{status:404})
    const bucket=env[binding(key)]
    if(bucket){
      try{
        const objectKey='models/'+entry.hash+'.glb'
        const object=await (request.method==='HEAD'?bucket.head(objectKey):bucket.get(objectKey))
        if(object && object.size===entry.size)
          return reply(request,object.body,object.size,object.httpEtag,'r2')
      }catch(error){console.error('R2 read failed',key,String(error))}
    }
    // Serve one chunk at a time to stay below the Worker memory limit.
    let index=0, reader
    const body=new ReadableStream({
      async pull(controller){
        if(!reader){
          if(index===entry.count)return controller.close()
          const part=await env.ASSETS.fetch(new URL('/model-parts/'+entry.hash+'-'+(index++)+'.bin',url))
          if(!part.ok)throw Error('Missing model part')
          reader=part.body.getReader()
        }
        const {done,value}=await reader.read()
        if(done)reader=null
        else controller.enqueue(value)
      },
      cancel(){return reader?.cancel()}
    })
    return reply(request,body,entry.size,'"'+entry.hash+'"','parts')
  }
}
