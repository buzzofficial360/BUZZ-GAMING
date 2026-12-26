// Reproject momentum when the car rotates under power, before tire damping.
export function driftVelocity(forward:number,lateral:number,yaw:number,drive:string,throttle:number){
  const drivenSlip=drive==='RWD'?.92:drive==='AWD'?.73:.58
  const angle=yaw*(.38+throttle*(drivenSlip-.38))*Math.min(1,Math.max(0,forward/12))
  return [forward*Math.cos(angle)+lateral*Math.sin(angle),lateral*Math.cos(angle)-forward*Math.sin(angle)]
}
