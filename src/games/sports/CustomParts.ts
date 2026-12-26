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
PARTS.exhaust=[{label:'Échappement sport 180SX',file:'180sx_custom_body_kit.glb',match:'Skirt_Exhaust_'}];
PARTS.intercooler=[{label:'Intercooler frontal 180SX',file:'180sx_custom_body_kit.glb',match:'Intercooler_'}];

// Registre extensible des véritables modèles GLB mécaniques (moteurs, turbos, admission).
export const MECHANICAL_GLB_PARTS = {
  engineBlock: {
    file: 'v6-engine-block(1).glb',
    match: 'V6_Engine_Block',
    label: 'Bloc V6 GLB (10 matériaux PBR)',
  },
  intercooler: {
    file: '180sx_custom_body_kit.glb',
    match: 'Intercooler_',
    label: 'Intercooler frontal aluminium',
  },
  exhaust: {
    file: '180sx_custom_body_kit.glb',
    match: 'Skirt_Exhaust_',
    label: 'Ligne échappement sport',
  },
} as const;

export type EngineLayout = 'front' | 'mid' | 'rear';

// Disposition réelle du compartiment moteur pour les véhicules du garage.
const MID_OR_REAR_ENGINE_MODELS = new Set([
  'toro_veloce', 'eclair_w16', 'apex_proto', 'monaco_spider', 'titan_v10',
  'cobalt_rs', 'glacial_gt', 'formula_open', 'kart_gp', 'kart_turbo',
  'micro_gt_pro', 'pocket_rocket', 'buggy_dune',
]);
const REAR_ENGINE_MODELS = new Set(['coupe_stuttgart', 'cobalt_rs']);

export function getEngineLayout(modelKey: string): EngineLayout {
  if (REAR_ENGINE_MODELS.has(modelKey)) return 'rear';
  if (MID_OR_REAR_ENGINE_MODELS.has(modelKey)) return 'mid';
  return 'front';
}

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
export function load(file:string){let p=cache.get(file);if(!p){p=GLTFLoader?new GLTFLoader().loadAsync(base+encodeURIComponent(file)).then(g=>g.scene):Promise.reject(Error('GLTFLoader missing'));cache.set(file,p);p.catch(()=>cache.delete(file));}return p;}

export function applyCustomParts(body:THREE.Group, choices:CustomParts={}, paint=0xffffff){
 body.traverse(n=>{if(n.userData.buzzHiddenOriginal){n.visible=true;delete n.userData.buzzHiddenOriginal;}});
 const old=body.getObjectByName('buzz-custom-parts');if(old){old.traverse(n=>{if(n instanceof THREE.Mesh)for(const m of Array.isArray(n.material)?n.material:[n.material])m.dispose();});body.remove(old);}
 body.userData.buzzPaint=paint;
 body.updateWorldMatrix(true,true); const bounds=new THREE.Box3(); const inv=body.matrixWorld.clone().invert(); body.traverse(n=>{if(n instanceof THREE.Mesh){n.geometry.computeBoundingBox(); if(n.geometry.boundingBox) bounds.union(n.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(n.matrixWorld)));}}); if(bounds.isEmpty())return; const size=bounds.getSize(new THREE.Vector3()); const center=bounds.getCenter(new THREE.Vector3());
 const group=new THREE.Group();group.name='buzz-custom-parts';body.add(group);
 for(const [kind,id] of Object.entries(choices)){const part=PARTS[kind]?.[Number(id)];if(!part||id==='')continue;
 void load(part.file).then(scene=>{if(group.parent!==body)return;scene.updateMatrixWorld(true);const obj=new THREE.Group();scene.traverse(n=>{if(n instanceof THREE.Mesh&&matchesPart(n.name,part.match)){const m=n.clone();m.matrix.copy(n.matrixWorld);m.matrix.decompose(m.position,m.quaternion,m.scale);m.material=Array.isArray(n.material)?n.material.map(x=>x.clone()):n.material.clone();obj.add(m);}});if(!obj.children.length)return;
 const originalPattern=kind==='hood'?/hood|bonnet|capot/i:kind==='front'?/front.?bumper|bumper.?front/i:kind==='rear'?/rear.?bumper|bumper.?rear/i:kind==='skirt'?/side.?skirt|rocker.?panel/i:kind==='spoiler'?/spoiler|rear.?wing/i:kind==='exhaust'?/exhaust|muffler|tailpipe/i:null; const originalBounds=new THREE.Box3(); if(originalPattern)body.traverse(n=>{if(n instanceof THREE.Mesh&&originalPattern.test(n.name)&&n.visible&&!group.getObjectById(n.id)){n.geometry.computeBoundingBox();if(n.geometry.boundingBox)originalBounds.union(n.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(n.matrixWorld)));}}); const box=new THREE.Box3().setFromObject(obj),s=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3());obj.position.sub(c);const holder=new THREE.Group();holder.add(obj);
 const target =
   kind==='spoiler'?[size.x*.82,size.y*.24,size.z*.13]:
   kind==='hood'?[size.x*.77,size.y*.08,size.z*.28]:
   kind==='skirt'?[size.x*.82,size.y*.07,size.z*.50]:
   kind==='fenders'?[size.x*1.04,size.y*.48,size.z*.42]:
   kind==='exhaust'?[size.x*.46,size.y*.10,size.z*.18]:
   kind==='intercooler'?[size.x*.48,size.y*.16,size.z*.08]:
   kind==='mirrors'?[size.x*.98,size.y*.11,size.z*.08]:
   [size.x*.91,size.y*.23,size.z*.11];
 holder.scale.set(target[0]/Math.max(s.x,.001),target[1]/Math.max(s.y,.001),target[2]/Math.max(s.z,.001));
 holder.scale.multiply(variantScale(part.variant));
 holder.position.copy(center);
 holder.position.y +=
   kind==='spoiler'?size.y*.36:
   kind==='hood'?size.y*.22:
   kind==='mirrors'?size.y*.14:
   kind==='exhaust'?-size.y*.36:
   kind==='intercooler'?-size.y*.24:
   kind==='lights'?0:
   -size.y*.31;
 holder.position.z +=
   kind==='spoiler'||kind==='rear'||kind==='taillights'||kind==='exhaust'?-size.z*.43:
   kind==='front'||kind==='lights'?size.z*.425:
   kind==='intercooler'?size.z*.40:
   kind==='mirrors'?size.z*.14:
   kind==='hood'?size.z*.24:
   0;
 if(!originalBounds.isEmpty()){const d=originalBounds.getSize(new THREE.Vector3());holder.position.copy(originalBounds.getCenter(new THREE.Vector3()));holder.scale.set(d.x/Math.max(s.x,.001),d.y/Math.max(s.y,.001),d.z/Math.max(s.z,.001));}
 obj.traverse(n=>{if(n instanceof THREE.Mesh){for(const m of Array.isArray(n.material)?n.material:[n.material]){if(m instanceof THREE.MeshStandardMaterial){m.userData.__sharedMat=false;if(['front','rear','hood','fenders','skirt','mirrors','spoiler'].includes(kind)&&!/glass|rubber|chrome|carbon|light|grille|grill|tire|interior|seat|brake|exhaust|metal|alu|steel|iron/i.test(m.name)){m.userData.buzzPainted=true;m.color.setHex(body.userData.buzzPaint);m.map=null;m.needsUpdate=true;}} }n.userData.__sharedGeo=true;}});
 if(originalPattern&&!originalBounds.isEmpty()){
 const pattern=originalPattern;
 body.traverse(n=>{if(n instanceof THREE.Mesh&&pattern.test(n.name)&&!group.getObjectById(n.id)&&!n.userData.buzzHiddenOriginal&&n.visible){n.userData.buzzHiddenOriginal=true;n.visible=false;}});
 }group.add(holder);
 }).catch(e=>console.warn('BUZZ custom part',part.file,e)); }
}

// Échange en place du véritable bloc moteur GLB (v6-engine-block(1).glb), turbo et filtre à air sans reconstruire la voiture.
export function applyMechanicalParts(
  bay: THREE.Group | null | undefined,
  engineBlock: string,
  turbo: string,
  airFilter: string,
  layout: EngineLayout,
) {
  if (!bay) return;
  const old = bay.getObjectByName('buzz-mechanical-glb');
  if (old) {
    old.traverse(n => {
      if (n instanceof THREE.Mesh) {
        if (!n.userData.__sharedGeo) n.geometry.dispose();
        for (const m of Array.isArray(n.material) ? n.material : [n.material]) {
          if (!m.userData?.__sharedMat) m.dispose();
        }
      }
    });
    bay.remove(old);
  }
  const holder = new THREE.Group();
  holder.name = 'buzz-mechanical-glb';
  bay.add(holder);
  const token = Symbol();
  bay.userData.buzzMechToken = token;

  // Compute safe target dimensions inside the open bay
  const bayBox = new THREE.Box3();
  bay.traverse(n => {
    if (n instanceof THREE.Mesh && n.parent !== holder && n.geometry) {
      n.geometry.computeBoundingBox();
      if (n.geometry.boundingBox) bayBox.union(n.geometry.boundingBox.clone().applyMatrix4(n.matrix));
    }
  });
  const targetSize = bayBox.isEmpty() ? new THREE.Vector3(0.85, 0.42, 0.82) : bayBox.getSize(new THREE.Vector3());
  const targetCenter = bayBox.isEmpty() ? new THREE.Vector3(0, 0.16, 0) : bayBox.getCenter(new THREE.Vector3());
  const engScaleMult = engineBlock === 'v12_na' ? 1.12 : engineBlock === 'v8_super' ? 1.06 : engineBlock === 'v6_twin' ? 0.98 : 0.88;

  // Load real V6 GLB engine block (10 PBR materials preserved intact!)
  void load(MECHANICAL_GLB_PARTS.engineBlock.file).then(scene => {
    if (bay.userData.buzzMechToken !== token || holder.parent !== bay) return;
    const eng = scene.clone(true);
    eng.updateMatrixWorld(true);
    const eb = new THREE.Box3().setFromObject(eng);
    const es = eb.getSize(new THREE.Vector3());
    const ec = eb.getCenter(new THREE.Vector3());
    eng.position.sub(ec);
    const wrap = new THREE.Group();
    wrap.add(eng);
    const fit = Math.min(
      (targetSize.x * 0.78 * engScaleMult) / Math.max(0.001, es.x),
      (targetSize.y * 0.95 * engScaleMult) / Math.max(0.001, es.y),
      (targetSize.z * 0.78 * engScaleMult) / Math.max(0.001, es.z),
    );
    wrap.scale.setScalar(Math.min(1.4, Math.max(0.15, fit)));
    wrap.position.set(targetCenter.x, targetCenter.y + 0.04, targetCenter.z);
    if (layout !== 'front') wrap.rotation.y = Math.PI;
    eng.traverse(n => {
      if (n instanceof THREE.Mesh) {
        n.userData.__sharedGeo = true;
        n.castShadow = true;
        for (const m of Array.isArray(n.material) ? n.material : [n.material]) {
          m.userData.__sharedMat = true;
        }
      }
    });
    holder.add(wrap);
  }).catch(() => {});

  // Real metallic twin-turbo / single turbo / blower overlay inside the open bay
  if (turbo && turbo !== 'none') {
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 });
    const accent = new THREE.MeshStandardMaterial({ color: turbo === 'blower' ? 0xdc2626 : 0x38bdf8, metalness: 0.65, roughness: 0.28 });
    const tGrp = new THREE.Group();
    if (turbo === 'blower') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.36), chrome);
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.18), accent);
      scoop.position.set(0, 0.13, 0.08);
      tGrp.add(box, scoop);
      tGrp.position.set(targetCenter.x, targetCenter.y + targetSize.y * 0.42, targetCenter.z);
    } else {
      const sides = turbo === 'twin' ? [-0.26, 0.26] : [0.26];
      const snailGeo = new THREE.TorusGeometry(0.085, 0.036, 10, 18);
      const pipeGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.28, 10);
      for (const sx of sides) {
        const s = new THREE.Mesh(snailGeo, chrome);
        s.position.set(sx, targetCenter.y + 0.18, targetCenter.z + (layout === 'front' ? 0.18 : -0.18));
        const p = new THREE.Mesh(pipeGeo, accent);
        p.rotation.z = Math.PI / 2;
        p.position.set(sx * 0.6, targetCenter.y + 0.22, targetCenter.z);
        tGrp.add(s, p);
      }
    }
    holder.add(tGrp);
  }

  // Visible performance air filter assembly inside the open bay
  if (airFilter && airFilter !== 'stock') {
    const fColor = airFilter === 'cone_red' ? 0xef4444 : airFilter === 'dual_blue' ? 0x3b82f6 : 0x18181b;
    const fMat = new THREE.MeshStandardMaterial({ color: fColor, roughness: airFilter === 'carbon_ram' ? 0.22 : 0.62, metalness: airFilter === 'carbon_ram' ? 0.45 : 0.15 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 });
    const fGrp = new THREE.Group();
    const posZ = targetCenter.z + (layout === 'front' ? 0.28 : -0.28);
    const cones = airFilter === 'dual_blue' ? [-0.14, 0.14] : [airFilter === 'carbon_ram' ? 0 : -0.22];
    for (const cx of cones) {
      const mesh = airFilter === 'carbon_ram'
        ? new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), fMat)
        : new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 12), fMat);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(cx, targetCenter.y + 0.17, posZ);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.06, 10), collarMat);
      col.rotation.x = Math.PI / 2;
      col.position.set(cx, targetCenter.y + 0.17, posZ + (layout === 'front' ? -0.1 : 0.1));
      fGrp.add(mesh, col);
    }
    holder.add(fGrp);
  }
}


const thumbs=new Map<string,Promise<string>>();
let thumbQueue:Promise<unknown>=Promise.resolve();
let thumbRenderer:THREE.WebGLRenderer|undefined;
export function partThumbnail(part:{file:string;match?:string;variant?:number}):Promise<string>{
 const key='v2#'+part.file+'#'+(part.match||'')+'#'+(part.variant||0); const existing=thumbs.get(key);if(existing)return existing;
 const job=thumbQueue.then(async()=>{await new Promise<void>(resolve=>setTimeout(resolve,18));const source=await load(part.file);source.updateMatrixWorld(true);const obj=new THREE.Group();source.traverse(n=>{if(n instanceof THREE.Mesh&&matchesPart(n.name,part.match)){const m=n.clone();n.matrixWorld.decompose(m.position,m.quaternion,m.scale);obj.add(m);}});if(!obj.children.length)throw Error('Pièce absente');const b=new THREE.Box3().setFromObject(obj);const c=b.getCenter(new THREE.Vector3());const d=Math.max(.001,b.getSize(new THREE.Vector3()).length());obj.position.sub(c);const variant=new THREE.Group();variant.add(obj);variant.scale.copy(variantScale(part.variant));const scene=new THREE.Scene();scene.background=null;scene.add(variant,new THREE.HemisphereLight(0xf8fafc,0x475569,2.8));const keyLight=new THREE.DirectionalLight(0xffffff,3.2);keyLight.position.set(3,5,4);const rimLight=new THREE.DirectionalLight(0x93c5fd,1.4);rimLight.position.set(-4,2,-3);scene.add(keyLight,rimLight);const cam=new THREE.PerspectiveCamera(32,1.6,.001,d*10);cam.position.set(d*.9,d*.58,d*1.18);cam.lookAt(0,0,0);if(!thumbRenderer){thumbRenderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:false});thumbRenderer.setSize(160,100);thumbRenderer.setClearColor(0x000000,0);}thumbRenderer.setClearColor(0x000000,0);thumbRenderer.clear(true,true,true);thumbRenderer.render(scene,cam);return thumbRenderer.domElement.toDataURL('image/png');});thumbQueue=job.catch(()=>{});thumbs.set(key,job);void job.catch(()=>{if(thumbs.get(key)===job)thumbs.delete(key);});return job;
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
 if(group){
  group.visible=!!color;
  if(color){
   group.traverse(n=>{
    if(n instanceof THREE.Mesh && n.material instanceof THREE.MeshBasicMaterial){
     n.material.color.setHex(color);
     n.material.needsUpdate=true;
    } else if(n instanceof THREE.PointLight){
     n.color.setHex(color);
     n.intensity=5.2;
    }
   });
  }
  return;
 }
 if(!color)return;
 root.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert();
 const box=new THREE.Box3();
 root.traverse(n=>{if(n instanceof THREE.Mesh && n.geometry && !n.userData?.__isNeonGlow){n.geometry.computeBoundingBox();if(n.geometry.boundingBox)box.union(n.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(n.matrixWorld)));}});
 if(box.isEmpty())return;
 const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 if(!glowTexture){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d')!;
  const g=ctx.createRadialGradient(128,128,16,128,128,128);
  g.addColorStop(0,'rgba(255,255,255,1.0)');
  g.addColorStop(0.45,'rgba(255,255,255,0.88)');
  g.addColorStop(0.72,'rgba(255,255,255,0.38)');
  g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
  glowTexture=new THREE.CanvasTexture(c);
 }
 group=new THREE.Group();
 group.name='buzz-under-glow';
 const poolY=Math.max(0.055,box.min.y+0.055);
 // Primary bright wide ground pool
 const matPool=new THREE.MeshBasicMaterial({color,map:glowTexture,transparent:true,opacity:0.86,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3});
 const glow=new THREE.Mesh(new THREE.PlaneGeometry(size.x*1.58,size.z*1.32),matPool);
 glow.rotation.x=-Math.PI/2;
 glow.position.set(center.x,poolY,center.z);
 glow.renderOrder=5;
 glow.userData.__isNeonGlow=true;
 // Secondary intense inner core under chassis
 const matCore=new THREE.MeshBasicMaterial({color,map:glowTexture,transparent:true,opacity:0.95,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4});
 const core=new THREE.Mesh(new THREE.PlaneGeometry(size.x*1.08,size.z*0.92),matCore);
 core.rotation.x=-Math.PI/2;
 core.position.set(center.x,poolY+0.008,center.z);
 core.renderOrder=6;
 core.userData.__isNeonGlow=true;
 // Crisp glowing LED sill strips (left, right, front, rear)
 const stripMat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.95,blending:THREE.AdditiveBlending,toneMapped:false,depthWrite:false});
 const sideGeo=new THREE.BoxGeometry(0.055,0.032,size.z*0.64);
 const endGeo=new THREE.BoxGeometry(size.x*0.72,0.032,0.055);
 for(const sx of [-1,1]){
  const strip=new THREE.Mesh(sideGeo,stripMat);
  strip.position.set(center.x+sx*(size.x*0.44),Math.max(0.11,box.min.y+0.12),center.z);
  strip.userData.__isNeonGlow=true;
  group.add(strip);
 }
 for(const sz of [-1,1]){
  const strip=new THREE.Mesh(endGeo,stripMat);
  strip.position.set(center.x,Math.max(0.11,box.min.y+0.12),center.z+sz*(size.z*0.42));
  strip.userData.__isNeonGlow=true;
  group.add(strip);
 }
 // Subtle real PointLight under the car so tarmac & sills glow realistically in garage & night city
 const pLight=new THREE.PointLight(color,5.2,6.2,1.6);
 pLight.position.set(center.x,Math.max(0.18,box.min.y+0.18),center.z);
 group.add(glow,core,pLight);
 root.add(group);
}

