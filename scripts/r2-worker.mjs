export function binding(key) {
  return /\/(04|05|06|09|10) - |\/(?:[^/]*-car|racing-kart|super-suv|super-saloon|v12-grand-[^/]+)\.glb$/i.test('/'+key) ? 'VEHICLES' : 'WORLDS'
}

export default {
  async fetch(request,env) {
    let key
    try { key=decodeURIComponent(new URL(request.url).pathname.slice(1)) }
    catch { return new Response(null,{status:400}) }
    if(!/\.glb$/i.test(key))return env.ASSETS.fetch(request)
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405})
    if(key.split('/').some(s=>!s || s==='.' || s==='..'))return new Response(null,{status:400})
    const bucket=env[binding(key)]
    const object=await (request.method==='HEAD'?bucket.head(key):bucket.get(key))
    if(!object)return new Response(null,{status:404})
    const headers=new Headers({'Content-Type':'model/gltf-binary','Cache-Control':'public, max-age=3600','ETag':object.httpEtag})
    if(request.headers.get('If-None-Match')===object.httpEtag)return new Response(null,{status:304,headers})
    headers.set('Content-Length',String(object.size))
    return new Response(object.body??null,{headers})
  }
}
