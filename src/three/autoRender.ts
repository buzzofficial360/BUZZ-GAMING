// Adapt only the framebuffer, independently of simulation time and collision data.
export function autoRender(renderer:{setPixelRatio:(value:number)=>void}, software:boolean, dpr=window.devicePixelRatio || 1) {
  const max=software?.65:Math.min(2,dpr)
  let ratio=Math.min(software?.5:1.25,max), seconds=0, frames=0, fast=0
  renderer.setPixelRatio(ratio)
  return (dt:number)=>{
    if(dt<=0 || dt>.15)return
    seconds+=dt
    frames++
    if(seconds<1.5)return
    const fps=frames/seconds
    fast=fps>54?fast+1:0
    const next=fps<32?Math.max(.5,ratio-.1):fast>=3?Math.min(max,ratio+.05):ratio
    if(next!==ratio){renderer.setPixelRatio(next);ratio=next;fast=0}
    seconds=frames=0
  }
}
