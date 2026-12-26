type GarageState = {
  modelKey:string
  credits:number
  unlockedCars:string[]
  carDamage:Record<string,number>
}

// Keep currency, unlocks and current damage ledger across vehicle changes.
export function switchVehicle<T extends GarageState>(current:T, defaults:T, saved?:T):T {
  if(current.modelKey===defaults.modelKey)return current
  const config=saved?.modelKey===defaults.modelKey?saved:defaults
  return {...config,credits:current.credits,unlockedCars:current.unlockedCars,carDamage:current.carDamage}
}
