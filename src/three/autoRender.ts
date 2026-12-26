// Keep desktop rendering at native CSS resolution or better.
export function autoRender(renderer:{setPixelRatio:(value:number)=>void}, software:boolean, dpr=window.devicePixelRatio || 1) {
  const mobile=typeof window.matchMedia==="function" && window.matchMedia("(pointer: coarse) and (hover: none)").matches
  const min=mobile?.75:1
  const max=Math.max(min,software?(mobile?.85:1):Math.min(2,dpr))
  let ratio=Math.min(mobile?1:Math.max(1,dpr),max), seconds=0, frames=0, fast=0
  renderer.setPixelRatio(ratio)
  return (dt:number)=>{
    if(dt<=0 || dt>.15)return
    seconds+=dt
    frames++
    if(seconds<1.5)return
    const fps=frames/seconds
    fast=fps>54?fast+1:0
    const next=fps<32?Math.max(min,ratio-.1):fast>=3?Math.min(max,ratio+.05):ratio
    if(next!==ratio){renderer.setPixelRatio(next);ratio=next;fast=0}
    seconds=frames=0
  }
}
