// Measurements in the vehicle root frame, after scaling and grounding the GLB.
export function cockpitEye(wheelY:number, height:number, length:number) {
  const base = wheelY + (height < .7 ? .28 : .24)
  const clearance = Math.max(0, height - base - .12)
  const lift = Math.min(.055, clearance * .20)
  const setback = Math.min(.52, Math.max(.44, length * .115))
  return { y:base + lift, setback }
}
