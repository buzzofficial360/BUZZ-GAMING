const english=['COFFEE','BAKERY','BOOKS','DINER','MARKET','TAILOR']
const french=['CAFÉ','BOULANGERIE','BISTRO','ÉPICERIE','LIBRAIRIE','MODE']
const dutch=['KOFFIE','BAKKERIJ','BOEKEN','BISTRO','MARKT','MODE']
const names:Record<string,string[]>={
  barcelone:['CAFÈ','TAPAS','FORN','GELATS','RESTAURANT','MODA'],
  londres:['PUB','BAKERY','COFFEE','BOOKS','BISTRO','TAILOR'],
  berlin:['CAFÉ','BÄCKEREI','KÜCHE','BAR','KUNST','MODE'],
  paris:french,marseille:french,bruxelles:['CAFÉ','BAKKERIJ','BISTRO','ÉPICERIE','BOEKEN','MODE'],
  bruges:dutch,rotterdam:dutch,new_york:english,san_francisco:english,
  miami:['CAFÉ','BAKERY','BOOKS','DINER','MERCADO','SURF'],
  lisbonne:['CAFÉ','PADARIA','LIVRARIA','TASCA','MERCADO','MODA'],
  istanbul:['KAHVE','FIRIN','KİTAP','LOKANTA','MARKET','MODA'],
  dubrovnik:['KAVANA','PEKARA','KNJIGE','KONOBA','TRŽNICA','MODA'],
  tokyo:['喫茶店','パン屋','書店','食堂','青果店','洋服店']
}
export function storefronts(city:string){return names[city]??french}

// Bake a recessed room into each atlas tile once, behind the glass highlights.
export function windowRoom(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,seed:number,lit:boolean,shop=false){
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(w/100,h/140)
  ctx.beginPath()
  ctx.rect(0,0,100,140)
  ctx.clip()
  ctx.globalAlpha=shop?.82:.55
  const inset=10+seed%9
  const left=inset+seed%7
  ctx.fillStyle=lit?'#bd804b':'#354151'
  ctx.fillRect(left,18,100-inset-left,96)
  ctx.fillStyle=lit?'#583425':'#101a29'
  ctx.beginPath()
  ctx.moveTo(0,0);ctx.lineTo(left,18);ctx.lineTo(left,114);ctx.lineTo(0,140);ctx.fill()
  ctx.beginPath()
  ctx.moveTo(0,140);ctx.lineTo(left,114);ctx.lineTo(100-inset,114);ctx.lineTo(100,140);ctx.fill()
  const light=ctx.createRadialGradient(50,41,2,50,59,61)
  light.addColorStop(0,lit?'#ffedb7':'#9daeb3')
  light.addColorStop(1,'rgba(40,24,12,0)')
  ctx.fillStyle=light
  ctx.fillRect(0,0,100,120)
  ctx.fillStyle='#231e21'
  ctx.fillRect(49,0,1.8,31)
  ctx.fillStyle=lit?'#fff3c7':'#b69c79'
  ctx.beginPath();ctx.ellipse(50,32,12,5,0,0,Math.PI*2);ctx.fill()
  if(shop || seed%3===0){
    for(let row=0;row<3;row++){
      const base=68+row*18
      ctx.fillStyle='#231e21'
      ctx.fillRect(17,base,66,3)
      for(let j=0;j<8;j++){
        const variation=(seed*13+j*7+row*5)%11
        ctx.fillStyle=['#a77446','#645b50','#58807b','#a84e33','#cbc1a1'][variation%5]
        ctx.fillRect(19+j*8,base-5-variation,6,5+variation)
      }
    }
  }else{
    ctx.fillStyle=['#643e35','#364854','#75634c'][seed%3]
    ctx.fillRect(18,76,64,31)
    ctx.fillRect(12,86,76,17)
    ctx.fillStyle='#211e23'
    ctx.fillRect(22,107,4,8);ctx.fillRect(74,107,4,8)
    ctx.fillRect(0,0,8+seed%14,140)
  }
  ctx.restore()
}

// Red holds contact occlusion and green holds roughness. Three.js can
// sample both from the same texture without allocating another atlas.
export function paneMask(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
  ctx.fillStyle='#ff1818'
  ctx.fillRect(x,y,w,h)
  const shade=ctx.createLinearGradient(x,y,x,y+h)
  shade.addColorStop(0,'#651818')
  shade.addColorStop(.14,'#dc1818')
  shade.addColorStop(.85,'#ff1818')
  shade.addColorStop(1,'#b81818')
  ctx.fillStyle=shade
  ctx.fillRect(x,y,w,h)
}
