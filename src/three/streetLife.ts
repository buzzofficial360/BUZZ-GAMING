import * as THREE from 'three'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'

export const people=['business-woman','man-in-hoodie','woman-in-tracksuit','older-man-in-cardigan','man-with-backpack','woman-in-denim-jacket','man-in-polo-shirt','man-in-shorts-and-cap','woman-in-dungarees','woman-in-puffer-jacket','woman-in-summer-dress','business-man (1)','man-in-flannel-shirt (1)','woman-in-oversized-sweater (1)']
export const dogs=[['beagle',.49],['dachshund',.34],['dalmatian',.75],['golden-retriever',.72]] as const
export const cats=[['calico',.32],['black-cat',.31],['orange-tabby',.36]] as const

export function streetActor(source:THREE.Object3D,height:number,phase:number){
  const root=clone(source)
  root.updateMatrixWorld(true)
  const bounds=new THREE.Box3().setFromObject(root,true)
  const factor=height/Math.max(.01,bounds.max.y-bounds.min.y)
  root.scale.multiplyScalar(factor)
  root.position.y=root.position.y*factor-bounds.min.y*factor
  const mixer=new THREE.AnimationMixer(root)
  const clips=source.animations
  const actions=['idle','walk','run'].map(name=>{
    const clip=clips.find(c=>c.name.toLowerCase()===name)
    if(!clip)return
    const action=mixer.clipAction(clip)
    action.time=phase%clip.duration
    return action
  })
  let current:THREE.AnimationAction|undefined
  function move(dt:number,speed:number){
    const action=actions[speed<.08?0:speed>2.05?2:1]??actions[1]
    if(!action)return
    if(current!==action){
      current?.fadeOut(.22)
      action.enabled=true
      action.setEffectiveWeight(1).fadeIn(.22).play()
      current=action
    }
    action.timeScale=speed<.08?1:THREE.MathUtils.clamp(speed/(speed>2.05?3:1.4),.6,1.55)
    mixer.update(dt)
  }
  return {root,move,mixer}
}

// Anchor the lead to the animated bones, using the walker's local coordinates.
export function makeLead(holder:THREE.Group,human:THREE.Object3D,animal:THREE.Object3D){
  const hand=human.getObjectByName('Hand_R')??human.getObjectByName('Hand_L')
  const neck=animal.getObjectByName('Neck1')
  if(!hand||!neck)return
  const geometry=new THREE.BufferGeometry()
  const positions=new THREE.BufferAttribute(new Float32Array(9),3)
  geometry.setAttribute('position',positions)
  const material=new THREE.LineBasicMaterial({color:0xe67839})
  const line=new THREE.Line(geometry,material)
  line.frustumCulled=false
  holder.add(line)
  const a=new THREE.Vector3(), b=new THREE.Vector3()
  return {
    update(){
      holder.worldToLocal(hand.getWorldPosition(a))
      holder.worldToLocal(neck.getWorldPosition(b))
      positions.setXYZ(0,a.x,a.y,a.z)
      positions.setXYZ(1,(a.x+b.x)/2,Math.max(.12,(a.y+b.y)/2-.17),(a.z+b.z)/2)
      positions.setXYZ(2,b.x,b.y,b.z)
      positions.needsUpdate=true
    },
    dispose(){geometry.dispose();material.dispose()}
  }
}
