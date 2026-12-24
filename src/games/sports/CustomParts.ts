import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export type CustomParts = Record<string,string>;
const base='/assets/models/refresh/';
export const PARTS: Record<string,{label:string,file:string,match?:string;variant?:number}[]> = {
 spoiler:Array.from({length:19},(_,i)=>({label:`Aileron ${i+1}`,file:'ultimate_car_spoiler_pack__game-ready.glb',match:i===0?'Cube_Material1_0':`Cube.${String(i).padStart(3,'0')}_Material${i<10?1:2}_0`})),
 front:[{label:'Sport GLB',file:'front-bumper(1).glb'},{label:'180SX',file:'180sx_custom_body_kit.glb',match:'Front Bumper_'}],
 rear:[{label:'180SX',file:'180sx_custom_body_kit.glb',match:'Rear bumper_'}],
 hood:[{label:'Carbone 180SX',file:'180sx_custom_body_kit.glb',match:'Hood_'}],
 skirt:[{label:'Bas de caisse 180SX',file:'180sx_custom_body_kit.glb',match:'Skirt_'}],
 lights:[{label:'Phares 180SX',file:'180sx_custom_body_kit.glb',match:'Headlights_'}],
};
PARTS.spoiler.push({label:'180SX carbone',file:'180sx_custom_body_kit.glb',match:'Spoiler_'});
PARTS.fenders=[{label:'Ailes avant',file:'180sx_custom_body_kit.glb',match:'Fender.Front_'},{label:'Ailes arrière',file:'180sx_custom_body_kit.glb',match:'Fender.Rear_'}];
PARTS.mirrors=[{label:'180SX',file:'180sx_custom_body_kit.glb',match:'Mirrors_'}];
PARTS.taillights=[{label:'180SX',file:'180sx_custom_body_kit.glb',match:'Taillights_'}];
// Variantes dimensionnelles des pièces existantes, pas de nouveaux modèles GLB.
for(const kind of ['front','rear','hood','fenders']) {
 const originals=PARTS[kind].slice();
 while(PARTS[kind].length<6){const i=PARTS[kind].length;const source=originals[i%originals.length];PARTS[kind].push({...source,label:source.label+' / ajustement '+(i+1),variant:i});}
}
const normalizePartName=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]/g,'');
const matchesPart=(name:string,match?:string)=>!match||normalizePartName(name).startsWith(normalizePartName(match));
function variantScale(v=0){return new THREE.Vector3(1+v*.025,1+v*.07,1+v*.055);}
export const RIMS: {label:string;file:string;match?:string}[]=[{label:'Alliage sport',file:'alloy-wheel.glb'},{label:'Tuner compétition',file:'tuner_car_wheel_free.glb'},{label:'180SX forgée',file:'180sx_custom_body_kit.glb',match:'Circle.001_Wheel'},{label:"Multibranche",file:"mesh-alloy-wheel.glb"},{label:"Turbine",file:"turbine-alloy-wheel.glb"},{label:"Double branche",file:"twin-spoke-alloy-wheel.glb"},{label:"Rayons",file:"wire-spoke-wheel.glb"},{label:"Sport avec freins",file:"performance-wheel-with-brakes.glb"},{label:"Slick compétition",file:"racing-slick-wheel.glb"},{label:"Rallye tout-terrain",file:"off-road-mud-tire-wheel.glb"},{label:"Flanc blanc",file:"whitewall-wheel.glb"},{label:"Acier",file:"steel-wheel-with-hub-cap.glb"},{label:"Racing",file:"wheel_racing.glb"}];
const cache=new Map<string,Promise<THREE.Group>>();
export function load(file:string){let p=cache.get(file);if(!p){p=new GLTFLoader().loadAsync(base+encodeURIComponent(file)).then(g=>g.scene);cache.set(file,p);p.catch(()=>cache.delete(file));}return p;}
export function applyCustomParts(body:THREE.Group, choices:CustomParts={}, paint=0xffffff){
 body.traverse(n=>{if(n.userData.buzzHiddenOriginal){n.visible=true;delete n.userData.buzzHiddenOriginal;}});
 const old=body.getObjectByName('buzz-custom-parts');if(old){old.traverse(n=>{if(n instanceof THREE.Mesh)for(const m of Array.isArray(n.material)?n.material:[n.material])m.dispose();});body.remove(old);}
 body.userData.buzzPaint=paint;
 body.updateWorldMatrix(true,true); const bounds=new THREE.Box3(); const inv=body.matrixWorld.clone().invert(); body.traverse(n=>{if(n instanceof THREE.Mesh){n.geometry.computeBoundingBox(); if(n.geometry.boundingBox) bounds.union(n.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(n.matrixWorld)));}}); if(bounds.isEmpty())return; const size=bounds.getSize(new THREE.Vector3()); const center=bounds.getCenter(new THREE.Vector3());
 const group=new THREE.Group();group.name='buzz-custom-parts';body.add(group);
 for(const [kind,id] of Object.entries(choices)){const part=PARTS[kind]?.[Number(id)];if(!part||id==='')continue;
 void load(part.file).then(scene=>{if(group.parent!==body)return;scene.updateMatrixWorld(true);const obj=new THREE.Group();scene.traverse(n=>{if(n instanceof THREE.Mesh&&matchesPart(n.name,part.match)){const m=n.clone();m.matrix.copy(n.matrixWorld);m.matrix.decompose(m.position,m.quaternion,m.scale);m.material=Array.isArray(n.material)?n.material.map(x=>x.clone()):n.material.clone();obj.add(m);}});if(!obj.children.length)return;
 const originalPattern=kind==='hood'?/hood|bonnet|capot/i:kind==='front'?/front.?bumper|bumper.?front/i:kind==='rear'?/rear.?bumper|bumper.?rear/i:kind==='skirt'?/side.?skirt|rocker.?panel/i:kind==='spoiler'?/spoiler|rear.?wing/i:null; const originalBounds=new THREE.Box3(); if(originalPattern)body.traverse(n=>{if(n instanceof THREE.Mesh&&originalPattern.test(n.name)&&n.visible&&!group.getObjectById(n.id)){n.geometry.computeBoundingBox();if(n.geometry.boundingBox)originalBounds.union(n.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(n.matrixWorld)));}}); const box=new THREE.Box3().setFromObject(obj),s=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3());obj.position.sub(c);const holder=new THREE.Group();holder.add(obj);const target=kind==='spoiler'?[size.x*.82,size.y*.24,size.z*.13]:kind==='hood'?[size.x*.77,size.y*.08,size.z*.28]:kind==='skirt'?[size.x*.82,size.y*.07,size.z*.50]:kind==='fenders'?[size.x*1.04,size.y*.48,size.z*.42]:[size.x*.91,size.y*.23,size.z*.11];holder.scale.set(target[0]/Math.max(s.x,.001),target[1]/Math.max(s.y,.001),target[2]/Math.max(s.z,.001));holder.scale.multiply(variantScale(part.variant));holder.position.copy(center);holder.position.y+=kind==='spoiler'?size.y*.36:kind==='hood'?size.y*.22:kind==='lights'?0:-size.y*.31;holder.position.z+=kind==='spoiler'||kind==='rear'||kind==='taillights'?-size.z*.43:kind==='front'||kind==='lights'?size.z*.425:kind==='hood'?size.z*.24:0;if(!originalBounds.isEmpty()){const d=originalBounds.getSize(new THREE.Vector3());holder.position.copy(originalBounds.getCenter(new THREE.Vector3()));holder.scale.set(d.x/Math.max(s.x,.001),d.y/Math.max(s.y,.001),d.z/Math.max(s.z,.001));}obj.traverse(n=>{if(n instanceof THREE.Mesh){for(const m of Array.isArray(n.material)?n.material:[n.material]){if(m instanceof THREE.MeshStandardMaterial){m.userData.__sharedMat=false;if(['front','rear','hood','fenders','skirt','mirrors','spoiler'].includes(kind)&&!/glass|rubber|chrome|carbon|light|grille|grill|tire|interior|seat|brake/i.test(m.name)){m.userData.buzzPainted=true;m.color.setHex(body.userData.buzzPaint);m.map=null;m.needsUpdate=true;}} }n.userData.__sharedGeo=true;}});if(originalPattern&&!originalBounds.isEmpty()){
 const pattern=originalPattern;
 body.traverse(n=>{if(n instanceof THREE.Mesh&&n!==body&&pattern.test(n.name)&&!group.getObjectById(n.id)&&!n.userData.buzzHiddenOriginal&&n.visible){n.userData.buzzHiddenOriginal=true;n.visible=false;}});
 }group.add(holder);
 }).catch(e=>console.warn('BUZZ custom part',part.file,e)); }
}

const thumbs=new Map<string,Promise<string>>();
let thumbQueue:Promise<unknown>=Promise.resolve();
let thumbRenderer:THREE.WebGLRenderer|undefined;
export function partThumbnail(part:{file:string;match?:string;variant?:number}):Promise<string>{
 const key=part.file+'#'+(part.match||'')+'#'+(part.variant||0); const existing=thumbs.get(key);if(existing)return existing;
 const job=thumbQueue.then(async()=>{await new Promise<void>(resolve=>setTimeout(resolve,32));const source=await load(part.file);source.updateMatrixWorld(true);const obj=new THREE.Group();source.traverse(n=>{if(n instanceof THREE.Mesh&&matchesPart(n.name,part.match)){const m=n.clone();n.matrixWorld.decompose(m.position,m.quaternion,m.scale);obj.add(m);}});if(!obj.children.length)throw Error('Pièce absente');const b=new THREE.Box3().setFromObject(obj);const c=b.getCenter(new THREE.Vector3());const d=Math.max(.001,b.getSize(new THREE.Vector3()).length());obj.position.sub(c);const variant=new THREE.Group();variant.add(obj);variant.scale.copy(variantScale(part.variant));const scene=new THREE.Scene();scene.background=null;scene.add(variant,new THREE.HemisphereLight(0xffffff,0x65768a,2.4));const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(3,5,4);scene.add(light);const cam=new THREE.PerspectiveCamera(35,1.6,.001,d*10);cam.position.set(d*.95,d*.65,d*1.25);cam.lookAt(0,0,0);if(!thumbRenderer){thumbRenderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});thumbRenderer.setSize(160,100);}thumbRenderer.render(scene,cam);return thumbRenderer.domElement.toDataURL('image/png');});thumbQueue=job.catch(()=>{});thumbs.set(key,job);void job.catch(()=>{if(thumbs.get(key)===job)thumbs.delete(key);});return job;
}

export const VINYLS = ['1-1','1-2','1-3','2-1','2-2','2-3','2-4','3-1','3-2','3-3'];
export const vinylUrl = (id:string) => base+'buzz-vinyle-'+id+'.png';
const vinylTextures = new Map<string,THREE.Texture>();
export function applyVinyl(body:THREE.Group,id?:string){
 const old=body.getObjectByName('buzz-vinyl'); if(old){body.remove(old);old.traverse(n=>{if(n instanceof THREE.Mesh){n.geometry.dispose();(n.material as THREE.Material).dispose();}});}
 if(!id||!VINYLS.includes(id))return;
 body.updateWorldMatrix(true,true);
 const inv=body.matrixWorld.clone().invert(); const bounds=new THREE.Box3(); const meshes:THREE.Mesh[]=[];
 body.traverse(n=>{if(!(n instanceof THREE.Mesh)||!n.geometry||/wheel|tire|tyre|rim|glass|window|light|interior|seat|brake|spoiler/i.test(n.name))return; if(n.parent?.name==='buzz-custom-parts')return; n.geometry.computeBoundingBox();if(n.geometry.boundingBox){bounds.union(n.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(n.matrixWorld)));meshes.push(n);}});
 if(bounds.isEmpty())return; const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
 let tex=vinylTextures.get(id);if(!tex){tex=new THREE.TextureLoader().load(vinylUrl(id));tex.colorSpace=THREE.SRGBColorSpace;vinylTextures.set(id,tex);}
 const group=new THREE.Group();group.name='buzz-vinyl';
 for(const side of [-1,1]){const pos=center.clone();pos.x+=side*size.x*.44;pos.y-=size.y*.12;const rot=new THREE.Euler(0,side*Math.PI/2,0);for(const mesh of meshes){const proxy=new THREE.Mesh(mesh.geometry);proxy.matrixWorld.copy(inv.clone().multiply(mesh.matrixWorld));const geo=new DecalGeometry(proxy,pos,rot,new THREE.Vector3(size.z*.68,size.y*.32,size.x*.28));if(!geo.getAttribute('position').count){geo.dispose();continue;}const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.08,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});mat.userData.__sharedMat=true;const decal=new THREE.Mesh(geo,mat);decal.renderOrder=4;group.add(decal);}}
 body.add(group);
}

// Replace complete wheel assemblies using their existing steering/spin pivots.
export function applyCustomWheels(wheels:{pivot:THREE.Group;radius:number;steerPivot:THREE.Group}[],id?:string){
 const token=Symbol();for(const w of wheels){w.pivot.userData.buzzWheelToken=token;for(const child of [...w.pivot.children]){if(child.name==='buzz-wheel-replacement')w.pivot.remove(child);else child.visible=true;}} if(id===undefined||id==='')return; const part=RIMS[Number(id)];if(!part)return;
 void load(part.file).then(source=>{source.updateMatrixWorld(true);const template=new THREE.Group();source.traverse(n=>{if(n instanceof THREE.Mesh&&(!part.match||n.name.startsWith(part.match))){const m=n.clone();n.matrixWorld.decompose(m.position,m.quaternion,m.scale);m.userData.__sharedGeo=true;m.userData.__sharedMat=true;template.add(m);}});if(!template.children.length)return;
 const b=new THREE.Box3().setFromObject(template),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());template.position.sub(center);
 for(const w of wheels){if(!w.pivot.parent||w.pivot.userData.buzzWheelToken!==token)continue;const holder=new THREE.Group();holder.name='buzz-wheel-replacement';const model=template.clone(true);holder.add(model);if(size.z<size.x&&size.z<size.y)holder.rotation.y=Math.PI/2;const box=new THREE.Box3().setFromObject(holder),d=box.getSize(new THREE.Vector3());const scale=2*w.radius/Math.max(d.y,d.z,.001);holder.scale.setScalar(scale);if(w.steerPivot.position.x<0)holder.rotation.y+=Math.PI;for(const child of [...w.pivot.children])child.visible=false;w.pivot.add(holder);}
 }).catch(e=>console.warn('BUZZ jantes',e));
}

export function updateCustomPaint(body:THREE.Group,paint:number){body.userData.buzzPaint=paint;body.getObjectByName('buzz-custom-parts')?.traverse(n=>{if(n instanceof THREE.Mesh)for(const m of Array.isArray(n.material)?n.material:[n.material])if(m instanceof THREE.MeshStandardMaterial&&m.userData.buzzPainted)m.color.setHex(paint);});}
let glowTexture:THREE.CanvasTexture|undefined;
export function updateUnderGlow(root:THREE.Group,color:number){
 let group=root.getObjectByName('buzz-under-glow') as THREE.Group|undefined;
 if(group){group.visible=!!color;group.traverse(n=>{if(n instanceof THREE.Mesh&&n.material instanceof THREE.MeshBasicMaterial)n.material.color.setHex(color);});return;}
 if(!color)return;
 root.updateWorldMatrix(true,true);const inv=root.matrixWorld.clone().invert();const box=new THREE.Box3();root.traverse(n=>{if(n instanceof THREE.Mesh){n.geometry.computeBoundingBox();if(n.geometry.boundingBox)box.union(n.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(n.matrixWorld)));}});if(box.isEmpty())return;
 const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 if(!glowTexture){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d')!;const g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,0.95)');g.addColorStop(.55,'rgba(255,255,255,0.65)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);glowTexture=new THREE.CanvasTexture(c);}
 group=new THREE.Group();group.name='buzz-under-glow';const mat=new THREE.MeshBasicMaterial({color,map:glowTexture,transparent:true,opacity:.48,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2});const glow=new THREE.Mesh(new THREE.PlaneGeometry(size.x*1.12,size.z*.92),mat);glow.rotation.x=-Math.PI/2;glow.position.set(center.x,Math.max(.075,box.min.y+.075),center.z);glow.renderOrder=5;group.add(glow);root.add(group);
}
