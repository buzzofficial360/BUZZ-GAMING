import {storefronts,windowRoom,paneMask} from './fronts';
import {streetActor,people,dogs,cats,makeLead} from './streetLife';
import { modelFootprint } from './parcel';
import * as THREE from 'three';
import { fetchCityMapJson } from './mapCache';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { CityDefinition, LandmarkStyle } from './raceCities';
import type { TrackObstacle } from './trackBuilder';
import { applyPbrToMaterial, loadModelGltf, type ModelKey } from './assetLoader';
import { isSoftwareGl } from './coreEngine';
import {
  createArchitecturalFacadeMaterials,
  createConcretePbrMaterial,
  createSidewalkPavingMaterial,
} from './buildingMaterials';
import { buildTrafficGlbCar, prepareDetailedCar } from './raceVehicles';
import {
  CITY_GLB_PROFILES,
  assignStreetName,
  buildCityRoadGraph,
  isFeaturedCity,
  type CityRoadGraph,
  type FeaturedCityId,
} from './cityStreetsAndRoutes';

// Local GLB species palettes, shared by procedural and OSM worlds.
const CITY_TREE_SPECIES: Record<string, string[]> = {
  berlin: ['birch-tree','birch-tree_2','apple-tree','pine-tree'],
  londres: ['birch-tree','birch-tree_2','apple-tree'],
  bruxelles: ['birch-tree','birch-tree_2','apple-tree'],
  bruges: ['birch-tree','birch-tree_2','apple-tree'],
  paris: ['birch-tree','birch-tree_2','apple-tree'],
  rotterdam: ['birch-tree','birch-tree_2','apple-tree'],
  tokyo: ['birch-tree','apple-tree','pine-tree'],
  new_york: ['birch-tree','birch-tree_2','apple-tree'],
  barcelone: ['date-palm-tree','palm-tree','pine-tree'],
  marseille: ['olive-tree','stone-pine','cypress-tree','palm_tree_1'],
  lisbonne: ['jacaranda-tree','olive-tree','stone-pine','palm_tree_1'],
  dubrovnik: ['cypress-tree','olive-tree','stone-pine'],
  istanbul: ['cypress-tree','pine-tree','birch-tree'],
  miami: ['coconut-palm-tree','tropical-coconut-palm','palm-tree-cluster','jacaranda-tree'],
  san_francisco: ['cypress-tree','pine-tree','stone-pine','palm_tree_1'],
};
// Preserve original GLB maps and alpha masks; improve filtering and vegetation shading once per asset.
const preparedCityTrees = new WeakSet<THREE.Object3D>();
const preparedTreeMaterials = new WeakSet<THREE.Material>();
function prepareCityTree(scene: THREE.Object3D, aniso: number): THREE.Object3D {
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      for (const tex of [mat.map, mat.normalMap, mat.roughnessMap, mat.alphaMap, mat.aoMap, mat.bumpMap]) {
        if (!tex) continue;
        tex.anisotropy = Math.max(tex.anisotropy, aniso);
        if (!(tex instanceof THREE.CompressedTexture) && THREE.MathUtils.isPowerOfTwo(tex.image?.width || 0) && THREE.MathUtils.isPowerOfTwo(tex.image?.height || 0)) {
          tex.generateMipmaps = true;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
        }
        tex.needsUpdate = true;
      }
      if (!preparedTreeMaterials.has(mat)) {
        preparedTreeMaterials.add(mat);
        const name = (node.name + ' ' + mat.name).toLowerCase();
        if (/leaf|leaves|foliage|needle|frond|feuille|aiguille/.test(name)) {
          mat.side = THREE.DoubleSide;
          if (mat.alphaMap || mat.transparent) { mat.alphaTest = Math.max(mat.alphaTest, 0.35); mat.transparent = false; }
          if (mat.normalMap) mat.normalScale.set(0.85, 0.85);
          if (mat.aoMap) mat.aoMapIntensity = 1.15;
          mat.roughness = Math.max(mat.roughness, 0.8);
          mat.metalness = 0;
          if (mat.color.g > mat.color.r && mat.color.g > mat.color.b) mat.color.multiplyScalar(0.86);
        } else if (/bark|trunk|wood|tronc|ecorce/.test(name)) {
          mat.roughness = Math.max(mat.roughness, 0.9);
          if (mat.normalMap) mat.normalScale.set(1.55, 1.55);
          if (mat.aoMap) mat.aoMapIntensity = 1.2;
          if (mat.bumpMap) mat.bumpScale = 0.045;
          mat.metalness = 0;
        }
        mat.needsUpdate = true;
      }
    }
  });
  preparedCityTrees.add(scene);
  return scene;
}
function cityTreeScenes(id: string, aniso = 8): Promise<(THREE.Object3D | null)[]> {
  const species = CITY_TREE_SPECIES[id] || CITY_TREE_SPECIES.berlin;
  return Promise.all(species.map(name => (name === 'palm_tree_1'
    ? loadModelGltf('palm_tree_1').then(g => g.scene).catch(() => null)
    : name === 'pine_tree_3' ? loadModelGltf('pine_tree_3').then(g => g.scene).catch(() => null)
    : loadRefreshGlb('BUZZ-GLB-FINAL/12 - Vegetation/' + name, aniso, 10000))
    .then(async scene => {
      if (!scene && /^(date-palm-tree|palm-tree|coconut-palm-tree|tropical-coconut-palm|palm-tree-cluster)$/.test(name)) {
        scene = await loadModelGltf('palm_tree_1').then(g => g.scene).catch(() => null);
      }
      return scene ? prepareCityTree(scene, aniso) : null;
    })));
}

const BLOCK_SIZE = 96; // Distance between avenue centerlines
const ROAD_WIDTH = 18; // Wide 2-way avenue with generous drift space
const STREAM_RADIUS = 2; // 5x5 rolling chunks around the car (~480m × 480m active)

export interface BuildingBox {
  footprint?: number[][];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Exact footprint contact for OSM buildings; legacy boxes retain their bounds.
export function buildingContact(b: BuildingBox, x: number, z: number, radius: number): boolean {
  if (x+radius<=b.minX || x-radius>=b.maxX || z+radius<=b.minZ || z-radius>=b.maxZ) return false;
  const p=b.footprint; if (!p) return true;
  let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++) {
    const [ax,az]=p[j], [bx,bz]=p[i];
    if ((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
    const dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz;
    const t=l?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)):0;
    if(Math.hypot(x-ax-t*dx,z-az-t*dz)<radius) return true;
  }
  return inside;
}

export interface CityCollider {
  x: number;
  z: number;
  r: number;
  kind: 'vehicle' | 'furniture' | 'cyclist' | 'pedestrian';
}

export interface OpenCityWorld {
  group: THREE.Group;
  ready?: boolean;
  loadingProgress?: number;
  loadingLabel?: string;
  osmSpawn?: {x:number;z:number;heading:number};
  obstacles: TrackObstacle[];
  buildingBoxes: BuildingBox[];
  queryNearbyBuildings?: (x: number, z: number, radius: number) => BuildingBox[];
  queryNearbyColliders?: (x: number, z: number, radius: number) => CityCollider[];
  nearestRoadPoint?: (x: number, z: number) => { x: number; z: number; dist: number; heading?:number } | null;
  landmarkPos: THREE.Vector3;
  heightAt: (x: number, z: number) => number;
  isOnRoad: (x: number, z: number) => boolean;
  roadGraph?: CityRoadGraph;
  currentStreet?: string;
  update: (dt: number, elapsed: number, playerPos: THREE.Vector3, playerSpeed: number, hornActive?: boolean) => void;
  dispose: () => void;
}

interface TrafficCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  laneCoord: number;
  posAlong: number;
  dir: 1 | -1;
  speed: number;
  baseSpeed: number;
  isGlb: boolean;
}

type PedAnimState = 'idle' | 'walk' | 'run';

interface CityPed {
  x: number;
  z: number;
  dir: 1 | -1;
  axis: 'x' | 'z';
  walkSpd: number;
  phase: number;
  idleTimer: number;
  shirtHex: number;
  pantsHex: number;
  // Physics when car approaches or hits pedestrian (never blocks car!)
  y: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  yaw: number;
  launched: boolean;
  cooldown: number;
  // Real skeletal GLB human rig (athlete.glb)
  root: THREE.Group | null;
  mixer: THREE.AnimationMixer | null;
  actions: Partial<Record<PedAnimState, THREE.AnimationAction>>;
  animState: PedAnimState;
}

interface PropSlot {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  kind: 'tree' | 'bush' | 'lamp' | 'cone';
}

interface BuildingGlbSlot {
  x: number;
  z: number;
  targetHeight: number;
  rotY: number;
  variant: number;
  width: number;
  depth: number;
  fallback: THREE.Object3D[];
}

interface ChunkEntry {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  propGroup: THREE.Group;
  obstacles: TrackObstacle[];
  boxes: BuildingBox[];
  propSlots: PropSlot[];
  buildingSlots: BuildingGlbSlot[];
  propsPopulated: boolean;
  buildingsPopulated: boolean;
  signalLights: Array<{
    red: THREE.MeshBasicMaterial;
    amber: THREE.MeshBasicMaterial;
    green: THREE.MeshBasicMaterial;
    phaseOffset: number;
  }>;
}

function hash2D(cx: number, cz: number): number {
  let n = Math.imul(cx, 374761393) + Math.imul(cz, 668265263);
  n = (n ^ (n >> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return n / 4294967296;
}

function createFacadeTexture(baseHex: number, dark: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  g.fillStyle = `#${col.getHexString()}`;
  g.fillRect(0, 0, 256, 512);

  for (let y = 0; y < 512; y += 44) {
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(0, y, 256, 4);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(0, y + 4, 256, 2);
  }

  for (let y = 14; y < 448; y += 44) {
    for (let x = 14; x < 240; x += 36) {
      const lit = Math.random() < (dark ? 0.52 : 0.18);
      g.fillStyle = lit ? '#fef08a' : '#1e293b';
      g.fillRect(x, y, 22, 26);
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 2;
      g.strokeRect(x, y, 22, 26);
      if (!lit) {
        g.fillStyle = 'rgba(148, 197, 255, 0.25)';
        g.fillRect(x + 2, y + 2, 7, 20);
      }
    }
  }

  g.fillStyle = 'rgba(15, 23, 42, 0.72)';
  g.fillRect(0, 452, 256, 60);
  for (let x = 18; x < 238; x += 74) {
    g.fillStyle = '#334155';
    g.fillRect(x, 464, 48, 48);
    g.fillStyle = '#fde68a';
    g.fillRect(x + 4, 468, 40, 26);
    g.fillStyle = '#991b1b';
    g.fillRect(x - 4, 456, 56, 8);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildLandmark(style: LandmarkStyle, accentHex: string): THREE.Group {
  const grp = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, metalness: 0.12, roughness: 0.78 });
  const accent = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    metalness: 0.4,
    roughness: 0.32,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.35,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 1.2, 24), stone);
  base.position.y = 0.2;
  grp.add(base);

  if (style === 'eiffel' || style === 'tokyotower') {
    const legGeo = new THREE.BoxGeometry(1.8, 22, 1.8);
    for (const [lx, lz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
      const leg = new THREE.Mesh(legGeo, style === 'tokyotower' ? accent : metal);
      leg.position.set(lx * 0.72, 10, lz * 0.72);
      leg.rotation.z = lx > 0 ? 0.2 : -0.2;
      leg.rotation.x = lz > 0 ? -0.2 : 0.2;
      grp.add(leg);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(12, 1.4, 12), metal);
    deck.position.y = 20;
    grp.add(deck);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.4, 46, 4), style === 'tokyotower' ? accent : metal);
    spire.position.y = 43;
    spire.rotation.y = Math.PI / 4;
    grp.add(spire);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffe066, toneMapped: false }));
    beacon.position.y = 66.5;
    grp.add(beacon);
  } else if (style === 'atomium') {
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.14 });
    const pts: Array<[number, number, number]> = [
      [0, 22, 0], [10, 32, 0], [-10, 32, 0], [0, 32, 10], [0, 32, -10],
      [10, 12, 0], [-10, 12, 0], [0, 42, 0],
    ];
    for (const [x, y, z] of pts) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(4.2, 18, 14), chrome);
      s.position.set(x, y, z);
      grp.add(s);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 42, 12), chrome);
    mast.position.y = 21;
    grp.add(mast);
  } else if (style === 'bigben' || style === 'belfry' || style === 'galata') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(9, 44, 9), stone);
    body.position.y = 22;
    grp.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 16, 4), metal);
    roof.position.y = 52;
    roof.rotation.y = Math.PI / 4;
    grp.add(roof);
    const clockMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false });
    for (let i = 0; i < 4; i++) {
      const clk = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), clockMat);
      clk.rotation.y = (i * Math.PI) / 2;
      clk.position.set(Math.sin((i * Math.PI) / 2) * 4.58, 36, Math.cos((i * Math.PI) / 2) * 4.58);
      grp.add(clk);
    }
  } else if (style === 'goldengate' || style === 'erasmus') {
    const pylonMat = style === 'goldengate'
      ? new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.55, roughness: 0.38 })
      : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.25 });
    for (const sx of [-7, 7]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.4, 38, 2.4), pylonMat);
      pylon.position.set(sx, 19, 0);
      grp.add(pylon);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(16, 2.2, 2.2), pylonMat);
    cross.position.y = 32;
    grp.add(cross);
  } else if (style === 'brandenburg' || style === 'ramparts') {
    for (let x = -9; x <= 9; x += 4.5) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 16, 12), stone);
      col.position.set(x, 8, 0);
      grp.add(col);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(24, 4.2, 6.2), stone);
    lintel.position.y = 18;
    grp.add(lintel);
  } else {
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(13, 28, 13), stone);
    t1.position.y = 14;
    grp.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(9, 18, 9), stone);
    t2.position.y = 36;
    grp.add(t2);
    const t3 = new THREE.Mesh(new THREE.ConeGeometry(4.5, 14, 8), accent);
    t3.position.y = 52;
    grp.add(t3);
  }

  return grp;
}

/** Normalize a loaded GLB scene cleanly to requested height/size with bottom flush at y=0. */
function cloneNormalized(scene: THREE.Object3D, targetHeight: number, groundY = 0, castShadow = true): THREE.Group {
  const inner = scene.clone(true);
  inner.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.userData.__sharedGeo = true;
      m.castShadow = castShadow;
      m.receiveShadow = true;
    }
  });
  const wrap = new THREE.Group();
  wrap.add(inner);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  box.getSize(size);
  const s = size.y > 0.0001 ? targetHeight / size.y : 1;
  inner.scale.multiplyScalar(s);
  inner.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(inner);
  const ctr = new THREE.Vector3();
  sb.getCenter(ctr);
  inner.position.x -= ctr.x;
  inner.position.z -= ctr.z;
  inner.position.y += groundY - sb.min.y;
  return wrap;
}

function buildProceduralCityWorld(city: CityDefinition, isNight: boolean): OpenCityWorld {
  const group = new THREE.Group();
  const obstacles: TrackObstacle[] = [];
  const buildingBoxes: BuildingBox[] = [];
  const chunks = new Map<string, ChunkEntry>();
  const disposables: Array<{ dispose: () => void }> = [];
  let disposed = false;

  // Shared PBR materials & textures (using real local Poly Haven 1K PBR sets + paving photo with bump relief!)
  const roadMat = new THREE.MeshStandardMaterial({ color: city.palette.road, roughness: 0.85, metalness: 0.06 });
  void applyPbrToMaterial(roadMat, 'asphalt', { repeatX: 6, repeatY: 2, tint: 0xffffff, roughness: 0.92, anisotropy: 8, isAlive: () => !disposed }).catch(() => {});
  const walkMat = createSidewalkPavingMaterial(32, 32, disposables, 8);
  const curbMat = createConcretePbrMaterial(10, 1, 0xcbd5e1, () => !disposed);

  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.38 });
  const roofMat = createConcretePbrMaterial(4, 4, city.palette.roof, () => !disposed);
  const foundMat = createConcretePbrMaterial(3, 2, 0x6b7280, () => !disposed);
  const corniceMat = createConcretePbrMaterial(6, 1, 0xb8b2a6, () => !disposed);
  const hvacMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.42 });

  const facadeMats = createArchitecturalFacadeMaterials(isNight, disposables, () => !disposed);

  // Shared geometries for road/sidewalk/curb/planters (zero cube pedestrians or lollipop trees!)
  const roadSlabGeo = new THREE.PlaneGeometry(BLOCK_SIZE, ROAD_WIDTH);
  const crossWalkGeo = new THREE.PlaneGeometry(1.1, 3.0);
  const crossWalkHGeo = new THREE.PlaneGeometry(3.0, 1.1);
  const walkGeo = new THREE.BoxGeometry(BLOCK_SIZE - ROAD_WIDTH, 0.28, BLOCK_SIZE - ROAD_WIDTH);
  const dashGeo = new THREE.PlaneGeometry(4.5, 0.32);
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8);
  const signalBoxGeo = new THREE.BoxGeometry(0.55, 1.5, 0.45);
  const lightDotGeo = new THREE.CircleGeometry(0.16, 12);
  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.82, 8);

  // Determine city vegetation species (real GLB models!)
  const isPalmCity = ['barcelone', 'miami', 'lisbonne', 'marseille'].includes(city.id);

  // Cached real GLB scenes loaded once per city world
  const glbCache: {
    trees: THREE.Object3D[];
    bush: THREE.Object3D | null;
    lamp: THREE.Object3D | null;
    cone: THREE.Object3D | null;
    buildings: THREE.Object3D[];
    athleteScene: THREE.Object3D | null;
    athleteClips: THREE.AnimationClip[];
  } = {
    trees: [],
    bush: null,
    lamp: null,
    cone: null,
    buildings: [],
    athleteScene: null,
    athleteClips: [],
  };

  function populateChunkProps(entry: ChunkEntry) {
    if (entry.propsPopulated || disposed) return;
    if (!glbCache.trees.length && !glbCache.lamp && !glbCache.bush && !glbCache.cone) return;
    entry.propsPopulated = true;

    entry.propSlots.forEach((slot, idx) => {
      if (slot.kind === 'tree' && glbCache.trees.length > 0) {
        const src = glbCache.trees[(Math.abs(entry.cx + entry.cz) + idx) % glbCache.trees.length];
        const inst = cloneNormalized(src, (isPalmCity ? 8.2 : 7.0) * slot.scale, 0.38, false);
        inst.position.set(slot.x, 0, slot.z);
        inst.rotation.y = slot.rotY;
        entry.propGroup.add(inst);
      } else if (slot.kind === 'bush' && glbCache.bush) {
        const inst = cloneNormalized(glbCache.bush, 1.35 * slot.scale, 0.24, false);
        inst.position.set(slot.x, 0, slot.z);
        inst.rotation.y = slot.rotY;
        entry.propGroup.add(inst);
      } else if (slot.kind === 'lamp' && glbCache.lamp) {
        const inst = cloneNormalized(glbCache.lamp, 6.2, 0.14, false);
        inst.position.set(slot.x, 0, slot.z);
        inst.rotation.y = slot.rotY;
        entry.propGroup.add(inst);
      } else if (slot.kind === 'cone' && glbCache.cone) {
        const inst = cloneNormalized(glbCache.cone, 0.78, 0.04, false);
        inst.position.set(slot.x, 0, slot.z);
        entry.propGroup.add(inst);
      }
    });
  }

  function populateChunkBuildings(entry: ChunkEntry) {
    if (entry.buildingsPopulated || disposed || glbCache.buildings.length === 0) return;
    entry.buildingsPopulated = true;
    for (const slot of entry.buildingSlots) {
      const src = glbCache.buildings[slot.variant % glbCache.buildings.length];
      if (!src) continue;
      const bld = cloneNormalized(src, slot.targetHeight, 0.0, false);
      bld.updateMatrixWorld(true);
      const size = new THREE.Box3().setFromObject(bld).getSize(new THREE.Vector3());
      const limit = Math.min(1, slot.width / Math.max(size.x, size.z, 0.01), slot.depth / Math.max(size.x, size.z, 0.01));
      bld.scale.setScalar(limit);
      bld.position.set(slot.x, 0, slot.z);
      bld.rotation.y = slot.rotY;
      entry.propGroup.add(bld);
      slot.fallback.forEach(mesh => { mesh.visible = false; });
    }
  }

  // Landmark centerpiece right in Plaza (0, 0)
  const landmarkPos = new THREE.Vector3(BLOCK_SIZE * 0.5, 0, BLOCK_SIZE * 0.5);
  const landmark = buildLandmark(city.landmarkStyle, city.palette.accent);
  landmark.position.copy(landmarkPos);
  group.add(landmark);
  // Preserve the existing road grid and collision footprint. The original district
  // is a decorative landmark, not a replacement for the navigable street network.
  const districtNames: Record<string, string> = { paris: 'paris-montmartre-hill', san_francisco: 'san-francisco-hill-district', dubrovnik: 'dubrovnik-walled-town', barcelone: 'barcelona-gothic-quarter', berlin: 'berlin-gate-boulevard', londres: 'london-westminster-riverside' };
  const districtName = districtNames[city.id];
  if (districtName) {
    void new GLTFLoader().loadAsync(`/assets/models/refresh/${districtName}.glb`).then(gltf => {
      if (disposed) return;
      const district = cloneNormalized(gltf.scene, 30, 0, false);
      district.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(district).getSize(new THREE.Vector3());
      if (!Number.isFinite(bounds.x + bounds.y + bounds.z) || bounds.x <= 0 || bounds.z <= 0) return;
      district.scale.setScalar(Math.min(1, 23 / Math.max(bounds.x, bounds.z)));
      district.position.copy(landmarkPos);
      district.position.y = 0.17;
      group.add(district);
      landmark.visible = false;
    }).catch(error => console.warn('[BUZZ City] District unavailable', districtName, error));
  }


  // Continuous base ground underneath road grid
  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600),
    new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.95 }),
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.y = -0.18;
  group.add(baseGround);

  // Iconic avenue tunnel arch on x = 0, z = -BLOCK_SIZE
  const tunnelArch = new THREE.Group();
  const archWallL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 9.5, 34), foundMat);
  archWallL.position.set(-ROAD_WIDTH * 0.5 - 1.2, 4.75, -BLOCK_SIZE);
  const archWallR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 9.5, 34), foundMat);
  archWallR.position.set(ROAD_WIDTH * 0.5 + 1.2, 4.75, -BLOCK_SIZE);
  const archRoof = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4.8, 2.2, 34), foundMat);
  archRoof.position.set(0, 9.8, -BLOCK_SIZE);
  const archStrip = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_WIDTH + 0.5, 0.25, 33),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false }),
  );
  archStrip.position.set(0, 8.6, -BLOCK_SIZE);
  tunnelArch.add(archWallL, archWallR, archRoof, archStrip);
  group.add(tunnelArch);

  function buildChunk(cx: number, cz: number): ChunkEntry {
    const key = `${cx},${cz}`;
    const cGrp = new THREE.Group();
    const propGroup = new THREE.Group();
    const cObs: TrackObstacle[] = [];
    const cBoxes: BuildingBox[] = [];
    const propSlots: PropSlot[] = [];
    const buildingSlots: BuildingGlbSlot[] = [];
    const signalLights: ChunkEntry['signalLights'] = [];

    const ox = cx * BLOCK_SIZE;
    const oz = cz * BLOCK_SIZE;

    // 1. Intersecting horizontal & vertical avenues
    const roadX = new THREE.Mesh(roadSlabGeo, roadMat);
    roadX.rotation.x = -Math.PI / 2;
    roadX.position.set(ox, 0.02, oz);
    cGrp.add(roadX);

    const roadZ = new THREE.Mesh(roadSlabGeo, roadMat);
    roadZ.rotation.x = -Math.PI / 2;
    roadZ.rotation.z = Math.PI / 2;
    roadZ.position.set(ox, 0.025, oz);
    cGrp.add(roadZ);

    // Center dashed lane markings
    for (let d = -BLOCK_SIZE * 0.44; d <= BLOCK_SIZE * 0.44; d += 12) {
      if (Math.abs(d) < ROAD_WIDTH * 0.6) continue;
      const dx = new THREE.Mesh(dashGeo, stripeMat);
      dx.rotation.x = -Math.PI / 2;
      dx.position.set(ox + d, 0.04, oz);
      cGrp.add(dx);

      const dz = new THREE.Mesh(dashGeo, yellowMat);
      dz.rotation.x = -Math.PI / 2;
      dz.rotation.z = Math.PI / 2;
      dz.position.set(ox, 0.04, oz + d);
      cGrp.add(dz);
    }

    // Crosswalk zebra stripes on all 4 sides
    const cwOff = ROAD_WIDTH * 0.5 + 2.0;
    for (const side of [-1, 1]) {
      for (let s = -7; s <= 7; s += 2.2) {
        const bar = new THREE.Mesh(crossWalkGeo, stripeMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(ox + s, 0.042, oz + side * cwOff);
        cGrp.add(bar);
      }
      for (let s = -7; s <= 7; s += 2.2) {
        const bar = new THREE.Mesh(crossWalkHGeo, stripeMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(ox + side * cwOff, 0.042, oz + s);
        cGrp.add(bar);
      }
    }

    // Working traffic lights on intersection corners
    const sigOff = ROAD_WIDTH * 0.5 + 1.4;
    const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444, toneMapped: false });
    const ambMat = new THREE.MeshBasicMaterial({ color: 0x262626 });
    const grnMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, toneMapped: false });
    for (const [sx, sz] of [[-1, -1], [1, 1]]) {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(ox + sx * sigOff, 2.7, oz + sz * sigOff);
      cGrp.add(pole);
      const box = new THREE.Mesh(signalBoxGeo, poleMat);
      box.position.set(ox + sx * sigOff, 5.2, oz + sz * sigOff);
      cGrp.add(box);
      const dR = new THREE.Mesh(lightDotGeo, redMat);
      dR.position.set(ox + sx * sigOff, 5.65, oz + sz * (sigOff - 0.24));
      if (sz < 0) dR.rotation.y = Math.PI;
      const dA = new THREE.Mesh(lightDotGeo, ambMat);
      dA.position.set(ox + sx * sigOff, 5.2, oz + sz * (sigOff - 0.24));
      if (sz < 0) dA.rotation.y = Math.PI;
      const dG = new THREE.Mesh(lightDotGeo, grnMat);
      dG.position.set(ox + sx * sigOff, 4.75, oz + sz * (sigOff - 0.24));
      if (sz < 0) dG.rotation.y = Math.PI;
      cGrp.add(dR, dA, dG);
    }
    signalLights.push({ red: redMat, amber: ambMat, green: grnMat, phaseOffset: Math.abs(cx + cz) * 3.1 });

    // 2. City block plaza (PBR paving sidewalk + grounded stone curb)
    const bx = ox + BLOCK_SIZE * 0.5;
    const bz = oz + BLOCK_SIZE * 0.5;
    const walk = new THREE.Mesh(walkGeo, walkMat);
    walk.position.set(bx, 0.02, bz);
    cGrp.add(walk);

    // Subtle elevated curb framing
    const curbLen = BLOCK_SIZE - ROAD_WIDTH + 0.4;
    const curbH = 0.28;
    const curbT = 0.45;
    const cN = new THREE.Mesh(new THREE.BoxGeometry(curbLen, curbH, curbT), curbMat);
    cN.position.set(bx, 0.03, bz - (BLOCK_SIZE - ROAD_WIDTH) * 0.5);
    const cS = cN.clone();
    cS.position.z = bz + (BLOCK_SIZE - ROAD_WIDTH) * 0.5;
    const cW = new THREE.Mesh(new THREE.BoxGeometry(curbT, curbH, curbLen), curbMat);
    cW.position.set(bx - (BLOCK_SIZE - ROAD_WIDTH) * 0.5, 0.03, bz);
    const cE = cW.clone();
    cE.position.x = bx + (BLOCK_SIZE - ROAD_WIDTH) * 0.5;
    cGrp.add(cN, cS, cW, cE);

    const isLandmarkPlaza = cx === 0 && cz === 0;
    if (!isLandmarkPlaza) {
      const slots: Array<[number, number]> = [
        [-19, -19], [19, -19], [-19, 19], [19, 19],
      ];
      slots.forEach(([dx, dz], idx) => {
        const hSeed = hash2D(cx * 3 + idx, cz * 5 - idx);
        const bw = 20 + hSeed * 6;
        const bd = 20 + ((hSeed * 17) % 1) * 6;
        const bh = 16 + ((hSeed * 43) % 1) * (city.id === 'new_york' || city.id === 'tokyo' ? 46 : 22);

        // High-res Poly Haven PBR architectural facades (marble, brick, concrete + glossy HDRI windows + 3D details!)
        // Replaces untextured flat-color Quaternius building_2/3/4.glb cartoon blocks.
        const mat = facadeMats[(Math.abs(cx * 3 + cz) + idx) % facadeMats.length];
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.7, 3.0, bd + 0.7), foundMat);
        skirt.position.set(bx + dx, 0.15, bz + dz);
        const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
        body.position.set(bx + dx, bh * 0.5 + 0.15, bz + dz);
        const midCornice = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.55, 0.45, bd + 0.55), corniceMat);
        midCornice.position.set(bx + dx, Math.min(3.5, bh * 0.18), bz + dz);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.9, 1.0, bd + 0.9), roofMat);
        roof.position.set(bx + dx, bh + 0.55, bz + dz);
        const parapet = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.05, 0.35, bd + 1.05), corniceMat);
        parapet.position.set(bx + dx, bh + 1.12, bz + dz);
        const pent = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.38, 2.8, bd * 0.34), foundMat);
        pent.position.set(bx + dx + (idx % 2 === 0 ? -1.8 : 1.8), bh + 2.3, bz + dz);
        const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.8), hvacMat);
        hvac.position.set(bx + dx + (idx % 2 === 0 ? 3.2 : -3.2), bh + 1.55, bz + dz + 2.2);
        cGrp.add(skirt, body, midCornice, roof, parapet, pent, hvac);
        buildingSlots.push({ x: bx + dx, z: bz + dz, targetHeight: bh, rotY: idx * Math.PI / 2, variant: Math.floor(hSeed * 997), width: bw * 0.96, depth: bd * 0.96, fallback: [skirt, body, midCornice, roof, parapet, pent, hvac] });

        // Exact solid AABB collision box (NEVER drive through buildings!)
        cBoxes.push({
          minX: bx + dx - bw * 0.48,
          maxX: bx + dx + bw * 0.48,
          minZ: bz + dz - bd * 0.48,
          maxZ: bz + dz + bd * 0.48,
        });
        cObs.push({
          x: bx + dx,
          z: bz + dz,
          y: 0,
          radius: Math.max(bw, bd) * 0.52,
          kind: 'building',
          halfX: bw * 0.48,
          halfZ: bd * 0.48,
          height: bh,
        });
      });
    } else {
      cBoxes.push({ minX: bx - 12, maxX: bx + 12, minZ: bz - 12, maxZ: bz + 12 });
      cObs.push({ x: bx, z: bz, y: 0, radius: 13.5, kind: 'building', halfX: 12, halfZ: 12, height: 42 });
    }

    // Sidewalk stone planters + REAL GLB trees, bushes, streetlights & cones!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const edge = BLOCK_SIZE * 0.5 - ROAD_WIDTH * 0.5 - 3.0;
        const tx = bx + sx * (edge - 6);
        const tz = bz + sz * (edge - 6);
        const seed = hash2D(cx * 7 + sx, cz * 11 + sz);

        cObs.push({ x: tx, z: tz, y: 0, radius: 0.48, height: 3.5, kind: 'tree' });
        // Trees at ground level, away from the sidewalk.
        propSlots.push({
          x: tx,
          y: 0.02,
          z: tz,
          rotY: seed * Math.PI * 2,
          scale: 0.92 + seed * 0.24,
          kind: 'tree',
        });
        propSlots.push({
          x: bx + sx * (edge - 5.5),
          y: 0.14,
          z: bz + sz * edge,
          rotY: sx > 0 ? Math.PI / 2 : -Math.PI / 2,
          scale: 1,
          kind: 'lamp',
        });

        // Subtle safety cone at alternating corners
        if ((Math.abs(cx + cz) + sx + sz) % 3 === 0) {
          propSlots.push({
            x: tx + sx * 2.4,
            y: 0.04,
            z: tz + sz * 2.1,
            rotY: 0,
            scale: 1,
            kind: 'cone',
          });
        }

        // Protective curb bollards
        const bol = new THREE.Mesh(bollardGeo, poleMat);
        bol.position.set(tx + sx * 2.0, 0.42, tz - sz * 1.4);
        cGrp.add(bol);
      }
    }

    cGrp.add(propGroup);
    group.add(cGrp);
    const entry: ChunkEntry = {
      key, cx, cz, group: cGrp, propGroup, obstacles: cObs, boxes: cBoxes,
      propSlots, buildingSlots, propsPopulated: false, buildingsPopulated: false, signalLights,
    };
    populateChunkProps(entry);
    populateChunkBuildings(entry);
    return entry;
  }

  function rebuildObstaclesList() {
    obstacles.length = 0;
    buildingBoxes.length = 0;
    for (const entry of chunks.values()) {
      for (const o of entry.obstacles) obstacles.push(o);
      for (const b of entry.boxes) buildingBoxes.push(b);
    }
  }

  const evictedChunkCache = new Map<string, { entry: ChunkEntry; evictedAt: number }>();
  const MAX_EVICTED_CHUNKS = 8;
  const CHUNK_CACHE_TTL_MS = 45000;

  function disposeChunkEntry(entry: ChunkEntry) {
    entry.group.traverse((o) => {
      if (o instanceof THREE.Mesh && !o.userData?.__sharedGeo) {
        o.geometry.dispose();
      }
    });
  }

  function ensureChunksAround(px: number, pz: number) {
    const pcx = Math.round(px / BLOCK_SIZE);
    const pcz = Math.round(pz / BLOCK_SIZE);
    const now = performance.now();
    let changed = false;

    for (const [key, entry] of chunks.entries()) {
      if (Math.abs(entry.cx - pcx) > STREAM_RADIUS || Math.abs(entry.cz - pcz) > STREAM_RADIUS) {
        group.remove(entry.group);
        chunks.delete(key);
        evictedChunkCache.set(key, { entry, evictedAt: now });
        changed = true;
      }
    }
    for (let cx = pcx - STREAM_RADIUS; cx <= pcx + STREAM_RADIUS; cx++) {
      for (let cz = pcz - STREAM_RADIUS; cz <= pcz + STREAM_RADIUS; cz++) {
        const key = `${cx},${cz}`;
        if (!chunks.has(key)) {
          const cached = evictedChunkCache.get(key);
          if (cached) {
            evictedChunkCache.delete(key);
            group.add(cached.entry.group);
            chunks.set(key, cached.entry);
          } else {
            chunks.set(key, buildChunk(cx, cz));
          }
          changed = true;
        }
      }
    }
    // Prune expired or overflow LRU evicted chunks and free GPU buffers
    for (const [key, rec] of evictedChunkCache.entries()) {
      if (now - rec.evictedAt > CHUNK_CACHE_TTL_MS) {
        disposeChunkEntry(rec.entry);
        evictedChunkCache.delete(key);
      }
    }
    while (evictedChunkCache.size > MAX_EVICTED_CHUNKS) {
      const oldestKey = evictedChunkCache.keys().next().value;
      if (oldestKey === undefined) break;
      const rec = evictedChunkCache.get(oldestKey);
      if (rec) disposeChunkEntry(rec.entry);
      evictedChunkCache.delete(oldestKey);
    }
    if (changed) rebuildObstaclesList();
  }

  ensureChunksAround(0, 0);

  // Autonomous urban traffic cars (real GPU-shared concept_car.glb — zero blocky toy cars!)
  const trafficCars: TrafficCar[] = [];
  const tColors = [0xe2e8f0, 0x334155, 0xdc2626, 0x2563eb, 0xf59e0b, 0x059669];
  for (let i = 0; i < 8; i++) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    const laneIdx = (i % 3) - 1;
    const laneCoord = laneIdx * BLOCK_SIZE + dir * 4.4;
    const grp = new THREE.Group();
    group.add(grp);
    trafficCars.push({
      mesh: grp,
      axis,
      laneCoord,
      posAlong: ((i * 53) % 340) - 170,
      dir,
      baseSpeed: 10 + (i % 5) * 2.5,
      speed: 10 + (i % 5) * 2.5,
      isGlb: false,
    });
  }

  function hydrateTrafficCars() {
    if (disposed) return;
    trafficCars.forEach((tc, i) => {
      if (tc.isGlb) return;
      const glbCar = buildTrafficGlbCar(i, tColors[i % tColors.length]);
      if (glbCar) {
        tc.mesh.add(glbCar);
        tc.isGlb = true;
      }
    });
  }

  // Real skeletal animated human pedestrians (athlete.glb — ZERO cubic BoxGeometry!)
  const pedCount = 18;
  const peds: CityPed[] = [];
  const shirtCols = [0xef4444, 0x2563eb, 0x10b981, 0xd97706, 0x7c3aed, 0xe2e8f0, 0x334155, 0x0d9488];
  const pantsCols = [0x1e293b, 0x334155, 0x3f3f46, 0x1e3a5f, 0x292524];

  for (let i = 0; i < pedCount; i++) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
    const side = i % 4 < 2 ? 1 : -1;
    const baseCoord = ((i % 3) - 1) * BLOCK_SIZE + side * (ROAD_WIDTH * 0.5 + 2.6);
    const along = ((i * 34) % 240) - 120;
    const x = axis === 'z' ? baseCoord : along;
    const z = axis === 'z' ? along : baseCoord;
    peds.push({
      x, z, dir: i % 3 === 0 ? -1 : 1, axis,
      walkSpd: 1.35 + (i % 4) * 0.22, phase: i * 1.3, idleTimer: 0,
      shirtHex: shirtCols[i % shirtCols.length],
      pantsHex: pantsCols[i % pantsCols.length],
      y: 0, vx: 0, vy: 0, vz: 0, rotX: 0, rotZ: 0,
      yaw: axis === 'z' ? (i % 3 === 0 ? Math.PI : 0) : (i % 3 === 0 ? -Math.PI / 2 : Math.PI / 2),
      launched: false, cooldown: 0,
      root: null, mixer: null, actions: {}, animState: 'walk',
    });
  }

  function setPedAnim(pd: CityPed, next: PedAnimState) {
    if (!pd.mixer || pd.animState === next) return;
    const nextAction = pd.actions[next];
    if (!nextAction) return;
    const prevAction = pd.actions[pd.animState];
    nextAction.reset().fadeIn(0.18).play();
    if (prevAction) prevAction.fadeOut(0.18);
    pd.animState = next;
  }

  function hydratePedestrians() {
    if (disposed || !glbCache.athleteScene) return;
    const clips = glbCache.athleteClips;
    const idleClip = THREE.AnimationClip.findByName(clips, 'idle');
    const walkClip = THREE.AnimationClip.findByName(clips, 'walk');
    const runClip = THREE.AnimationClip.findByName(clips, 'run');

    peds.forEach((pd, i) => {
      if (pd.root) return;
      const cloned = SkeletonUtils.clone(glbCache.athleteScene!) as THREE.Group;
      const root = new THREE.Group();
      root.add(cloned);
      root.updateMatrixWorld(true);
      const height = 1.72 + (i % 5) * 0.04;
      cloned.scale.setScalar(height / 1.8093);
      cloned.position.y += 0.14; // Stand cleanly on sidewalk curb

      const bodyMat = new THREE.MeshStandardMaterial({ color: pd.shirtHex, roughness: 0.62, metalness: 0.08 });
      const jointMat = new THREE.MeshStandardMaterial({ color: pd.pantsHex, roughness: 0.68, metalness: 0.12 });
      disposables.push(bodyMat, jointMat);

      cloned.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.userData.__sharedGeo = true;
          m.material = /joint/i.test(m.name) || m.name === 'Mesh' ? jointMat : bodyMat;
          m.castShadow = false;
          m.receiveShadow = true;
        }
      });

      const mixer = new THREE.AnimationMixer(root);
      const actions: Partial<Record<PedAnimState, THREE.AnimationAction>> = {};
      if (idleClip) actions.idle = mixer.clipAction(idleClip);
      if (walkClip) actions.walk = mixer.clipAction(walkClip);
      if (runClip) actions.run = mixer.clipAction(runClip);
      if (actions.walk) {
        actions.walk.play();
        actions.walk.time = (i * 0.27) % Math.max(0.2, walkClip?.duration ?? 1);
      } else if (actions.idle) {
        actions.idle.play();
      }

      pd.root = root;
      pd.mixer = mixer;
      pd.actions = actions;
      pd.animState = 'walk';
      root.position.set(pd.x, pd.y, pd.z);
      root.rotation.y = pd.yaw;
      group.add(root);
    });
  }

  // Stream ALL real lightweight GLB assets asynchronously (buildings, trees, bush, lamp, cone, athlete, traffic cars)
  const urbanLoader = new GLTFLoader();
  const commonBuildings = ['brick-terrace-houses', 'mansard-house', 'turret-corner-house', 'portland-stone-row', 'apartment-block-01', 'bakery'];
  const localBuildings = city.id === 'paris' ? ['paris-house-a', 'paris-house-b'] : city.id === 'dubrovnik' ? ['dubrovnik-house-a', 'dubrovnik-house-b'] : [];
  const urbanNames = [...localBuildings, ...commonBuildings];
  void Promise.allSettled(urbanNames.map(name => urbanLoader.loadAsync(`/assets/models/refresh/${name}.glb`))).then(results => {
    if (disposed) return;
    glbCache.buildings = results.flatMap(result => result.status === 'fulfilled' ? [result.value.scene] : []);
    for (const chunk of chunks.values()) populateChunkBuildings(chunk);
  });
  void Promise.allSettled([
    cityTreeScenes(city.id).then(scenes => {
      if (!disposed) glbCache.trees = scenes.filter((t): t is THREE.Object3D => Boolean(t));
    }),
    loadModelGltf('bush_1').then((g) => {
      glbCache.bush = g.scene;
    }).catch((err) => console.error('[BUZZ City] bush_1.glb :', err)),
    loadModelGltf('streetlight').then((g) => {
      glbCache.lamp = g.scene;
    }).catch((err) => console.error('[BUZZ City] streetlight.glb :', err)),
    loadModelGltf('cone').then((g) => {
      glbCache.cone = g.scene;
    }).catch((err) => console.error('[BUZZ City] cone.glb :', err)),
    loadModelGltf('athlete').then((g) => {
      glbCache.athleteScene = g.scene;
      glbCache.athleteClips = g.animations;
      hydratePedestrians();
    }).catch((err) => console.error('[BUZZ City] athlete.glb (piétons animés) :', err)),
    prepareDetailedCar().then(() => {
      hydrateTrafficCars();
    }),
  ]).then(() => {
    if (disposed) return;
    for (const ch of chunks.values()) {
      populateChunkProps(ch);
      populateChunkBuildings(ch);
    }
    hydratePedestrians();
    hydrateTrafficCars();
  });

  return {
    group,
    obstacles,
    buildingBoxes,
    landmarkPos,
    heightAt(x, z) {
      const mx = Math.abs(((x % BLOCK_SIZE) + BLOCK_SIZE * 1.5) % BLOCK_SIZE - BLOCK_SIZE * 0.5);
      const mz = Math.abs(((z % BLOCK_SIZE) + BLOCK_SIZE * 1.5) % BLOCK_SIZE - BLOCK_SIZE * 0.5);
      return mx < ROAD_WIDTH * 0.5 || mz < ROAD_WIDTH * 0.5 ? 0.04 : 0.16;
    },
    isOnRoad(x, z) {
      const mx = Math.abs(((x % BLOCK_SIZE) + BLOCK_SIZE * 1.5) % BLOCK_SIZE - BLOCK_SIZE * 0.5);
      const mz = Math.abs(((z % BLOCK_SIZE) + BLOCK_SIZE * 1.5) % BLOCK_SIZE - BLOCK_SIZE * 0.5);
      return mx < ROAD_WIDTH * 0.5 + 0.5 || mz < ROAD_WIDTH * 0.5 + 0.5;
    },
    update(dt, elapsed, playerPos, playerSpeed, hornActive = false) {
      ensureChunksAround(playerPos.x, playerPos.z);

      // Animate traffic lights (12s realistic cycle)
      for (const ch of chunks.values()) {
        for (const sig of ch.signalLights) {
          const ph = (elapsed + sig.phaseOffset) % 12;
          sig.green.color.setHex(ph < 5.5 ? 0x22c55e : 0x16291e);
          sig.amber.color.setHex(ph >= 5.5 && ph < 7.0 ? 0xf59e0b : 0x292316);
          sig.red.color.setHex(ph >= 7.0 ? 0xef4444 : 0x2e1717);
        }
      }

      // Move autonomous real GLB traffic cars
      for (const tc of trafficCars) {
        tc.speed += (tc.baseSpeed - tc.speed) * Math.min(1, dt * 2.5);
        if (hornActive) {
          const dx = (tc.axis === 'x' ? tc.posAlong : tc.laneCoord) - playerPos.x;
          const dz = (tc.axis === 'z' ? tc.posAlong : tc.laneCoord) - playerPos.z;
          if (dx * dx + dz * dz < 900) tc.speed = Math.min(tc.baseSpeed * 1.65, tc.speed + 8 * dt);
        }
        tc.posAlong += tc.dir * tc.speed * dt;
        const pAlong = tc.axis === 'z' ? playerPos.z : playerPos.x;
        if (tc.posAlong - pAlong > 210) tc.posAlong = pAlong - 205;
        if (tc.posAlong - pAlong < -210) tc.posAlong = pAlong + 205;

        const wx = tc.axis === 'x' ? tc.posAlong : tc.laneCoord;
        const wz = tc.axis === 'z' ? tc.posAlong : tc.laneCoord;
        tc.mesh.position.set(wx, 0.04, wz);
        tc.mesh.rotation.y = tc.axis === 'z' ? (tc.dir > 0 ? 0 : Math.PI) : tc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }

      // Update real skeletal animated pedestrians (idle / walk / run panic flee + hood-vault launch)
      for (let i = 0; i < peds.length; i++) {
        const pd = peds[i];
        pd.cooldown = Math.max(0, pd.cooldown - dt);

        if (pd.launched) {
          pd.vy -= 18 * dt;
          pd.x += pd.vx * dt;
          pd.y += pd.vy * dt;
          pd.z += pd.vz * dt;
          pd.rotX += dt * 7.2;
          pd.rotZ += dt * 4.8;
          setPedAnim(pd, 'run');
          if (pd.y <= 0 && pd.vy < 0) {
            pd.y = 0;
            pd.launched = false;
            pd.rotX = 0;
            pd.rotZ = 0;
            pd.cooldown = 3.0;
          }
        } else {
          const dx = pd.x - playerPos.x;
          const dz = pd.z - playerPos.z;
          const dSq = dx * dx + dz * dz;
          const fleeing = dSq < 280 && (Math.abs(playerSpeed) > 1.5 || hornActive);

          if (pd.cooldown <= 0 && dSq < 13 && Math.abs(playerSpeed) > 3.5) {
            const len = Math.max(0.2, Math.sqrt(dSq));
            const boost = Math.min(20, Math.max(8.5, Math.abs(playerSpeed) * 0.52));
            pd.launched = true;
            pd.vx = (dx / len) * (boost * 0.68);
            pd.vz = (dz / len) * (boost * 0.68);
            pd.vy = 8.2 + Math.min(6.0, Math.abs(playerSpeed) * 0.16);
          } else if (fleeing) {
            const len = Math.max(0.3, Math.sqrt(dSq));
            const runSpd = 5.4 + (hornActive ? 2.0 : 0);
            pd.x += (dx / len) * runSpd * dt;
            pd.z += (dz / len) * runSpd * dt;
            pd.yaw = Math.atan2(dx, dz);
            setPedAnim(pd, 'run');
          } else {
            // Natural sidewalk stroll with occasional brief stop (idle clip!)
            if (pd.idleTimer > 0) {
              pd.idleTimer = Math.max(0, pd.idleTimer - dt);
              setPedAnim(pd, 'idle');
            } else {
              if (((Math.sin(elapsed * 0.25 + pd.phase) + 1) * 0.5) > 0.992) {
                pd.idleTimer = 1.6 + (i % 3) * 0.8;
              }
              setPedAnim(pd, 'walk');
              if (pd.axis === 'z') {
                pd.z += pd.dir * pd.walkSpd * dt;
                pd.yaw = pd.dir > 0 ? 0 : Math.PI;
                if (pd.z - playerPos.z > 135) pd.z = playerPos.z - 130;
                if (pd.z - playerPos.z < -135) pd.z = playerPos.z + 130;
              } else {
                pd.x += pd.dir * pd.walkSpd * dt;
                pd.yaw = pd.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
                if (pd.x - playerPos.x > 135) pd.x = playerPos.x - 130;
                if (pd.x - playerPos.x < -135) pd.x = playerPos.x + 130;
              }
            }
          }
        }

        if (pd.root) {
          pd.root.position.set(pd.x, pd.y, pd.z);
          pd.root.rotation.set(pd.rotX, pd.yaw, pd.rotZ);
        }
        if (pd.mixer) {
          pd.mixer.update(dt * (pd.animState === 'run' ? 1.25 : 1.0));
        }
      }
    },
    dispose() {
      disposed = true;
      for (const pd of peds) {
        pd.mixer?.stopAllAction();
      }
      disposables.forEach((d) => d.dispose());
    },
  };
}

// Shared session-wide cache for /assets/models/refresh/*.glb so re-entering a city is instant
const refreshGlbCache = new Map<string, Promise<THREE.Object3D | null>>();
const sharedRefreshLoader = new GLTFLoader();
const loadQueue: Array<()=>void> = [];
let loadingModels=0;
function pumpModels() {
  const capacity=isSoftwareGl || /Android|iPhone|Mobile/i.test(navigator.userAgent) ? 2 : 4;
  while (loadingModels<capacity && loadQueue.length) {
    loadingModels++;
    loadQueue.shift()!();
  }
}

function loadRefreshGlb(name: string, maxAnisotropy = 4, timeoutMs = 14000): Promise<THREE.Object3D | null> {
  const existing = refreshGlbCache.get(name);
  if (existing) return existing;
  const load = () => new Promise<THREE.Object3D | null>((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) { settled = true; resolve(null); }
    }, timeoutMs);
    sharedRefreshLoader.load(
      '/assets/models/' + (name.startsWith('BUZZ-GLB-FINAL/') ? name : 'refresh/'+name) + '.glb',
      (gltf) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const src = gltf.scene;
        src.animations = gltf.animations;
        src.traverse((n) => {
          if (n instanceof THREE.Mesh) {
            n.userData.__sharedGeo = true;
            const mats = Array.isArray(n.material) ? n.material : [n.material];
            for (const m of mats) {
              if (m instanceof THREE.MeshStandardMaterial) {
                for (const tex of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.bumpMap, m.emissiveMap]) {
                  if (tex && !(tex instanceof THREE.CompressedTexture)) {
                    tex.userData.__sharedTex = true;
                    tex.generateMipmaps = true;
                    tex.minFilter = THREE.LinearMipmapLinearFilter;
                    tex.anisotropy = maxAnisotropy;
                    tex.needsUpdate = true;
                  }
                }
                if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
                if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
                if (m.roughness < 0.08 && !m.roughnessMap) m.roughness = 0.25;
              }
            }
          }
        });
        src.updateMatrixWorld(true);
        resolve(src);
      },
      undefined,
      () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      },
    );
  });
  const p = new Promise<THREE.Object3D|null>(resolve=>{
    loadQueue.push(()=>{
      load().catch(()=>null).then(result=>{
        if(!result && refreshGlbCache.get(name)===p) refreshGlbCache.delete(name);
        resolve(result);
      }).finally(()=>{loadingModels--;pumpModels();});
    });
  });
  if (refreshGlbCache.size >= 48) refreshGlbCache.delete(refreshGlbCache.keys().next().value!);
  refreshGlbCache.set(name, p);
  pumpModels();
  return p;
}

// Helper: measure a normalized GLB model respecting natural aspect ratio (never warps height)
function fitGlbToSlot(
  src: THREE.Object3D,
  targetH: number,
  maxW: number,
  maxD: number,
  baseRotY: number,
  extraRotY: number,
  groundY = 0,
  castShadow = true,
): THREE.Group {
  const obj = cloneNormalized(src, targetH, groundY, castShadow);
  obj.rotation.y = baseRotY + extraRotY;
  const rawSize = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3());
  const swap = Math.abs(Math.sin(extraRotY)) > 0.5;
  const bw = swap ? rawSize.z : rawSize.x;
  const bd = swap ? rawSize.x : rawSize.z;
  const baseScale = targetH / Math.max(0.001, rawSize.y);
  const wFit = maxW / Math.max(0.001, bw * baseScale);
  const dFit = maxD / Math.max(0.001, bd * baseScale);
  const fitRatio = Math.min(wFit, dFit, 1.0);
  obj.scale.multiplyScalar(fitRatio);
  obj.userData.parcel = [bw*baseScale*fitRatio,bd*baseScale*fitRatio,baseRotY];
  return obj;
}

// Real OpenStreetMap city world with PBR asphalt/paving/facades, real GLB monuments & architecture,
// staged preloading before race start, progressive LOD streaming, spatial collision grid, and dense street life.
export function buildOsmCityWorld(city: CityDefinition, isNight: boolean, onMapError?: () => void): OpenCityWorld {
  const isMobileDevice = isSoftwareGl || typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const maxAniso = isMobileDevice ? 4 : 8;
  const root = new THREE.Group();
  const real = new THREE.Group();
  const props = new THREE.Group();
  let fallbackWorld: OpenCityWorld | null = null;
  let ready = false;
  let disposed = false;
  let loadingProgress = 5;
  let loadingLabel = `Chargement de la carte de ${city.name}…`;
  let osmSpawn: OpenCityWorld['osmSpawn'];

  const featuredId: FeaturedCityId | null = isFeaturedCity(city.id) ? (city.id as FeaturedCityId) : null;
  const featuredProfile = featuredId ? CITY_GLB_PROFILES[featuredId] : null;
  let roadGraph: CityRoadGraph | undefined;
  let currentStreetName = '';
  const landmarkPos = new THREE.Vector3(0, 0, 0);

  const detailed: Array<{
    slot: { x: number; z: number; fallback: THREE.Group };
    obj?: THREE.Object3D;
    create: () => THREE.Object3D;
    active: boolean;
    tier?: 0 | 1 | 2 | 3;
    shadow?: boolean;
  }> = [];
  const lodCache = new Map<number, { obj: THREE.Object3D; lastUsed: number }>();
  const MAX_LOD_CACHE = isMobileDevice ? 18 : 36;
  let avgDt = 1 / 60;
  let lodTick = 0;
  const lastPos = new THREE.Vector3();
  let hasLast = false;
  const _lodDelta = new THREE.Vector3();

  const streetProps:THREE.Object3D[]=[];
  const liveCleanups: Array<() => void> = [];
  const liveUpdaters: Array<(dt: number, t: number, p: THREE.Vector3, speed: number) => void> = [];
  const liveDisposables: Array<{ dispose: () => void }> = [];
  const liveMixers: THREE.AnimationMixer[] = [];
  const nearbyScratch: BuildingBox[] = [];
  const staticColliders: CityCollider[] = [];
  const staticColliderCells = new Map<string, CityCollider[]>();
  const dynamicColliders: CityCollider[] = [];
  const colliderScratch: CityCollider[] = [];

  const addStaticCollider = (x: number, z: number, r: number, kind: CityCollider['kind']) => {
    const c: CityCollider = { x, z, r, kind };
    staticColliders.push(c);
    const k = `${Math.floor(x / 24)},${Math.floor(z / 24)}`;
    let arr = staticColliderCells.get(k);
    if (!arr) { arr = []; staticColliderCells.set(k, arr); }
    arr.push(c);
  };

  const queryNearbyColliders = (x: number, z: number, radius: number): CityCollider[] => {
    colliderScratch.length = 0;
    const cx = Math.floor(x / 24);
    const cz = Math.floor(z / 24);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const arr = staticColliderCells.get(`${cx + i},${cz + j}`);
        if (!arr) continue;
        for (const c of arr) {
          if (Math.hypot(c.x - x, c.z - z) <= radius + c.r) colliderScratch.push(c);
        }
      }
    }
    for (const c of dynamicColliders) {
      if (Math.hypot(c.x - x, c.z - z) <= radius + c.r) colliderScratch.push(c);
    }
    return colliderScratch;
  };

  type Segment = { ax: number; az: number; bx: number; bz: number; w: number; name?: string; kind?: string; direction?: 1|-1; limit?:number };
  const segments: Segment[] = [];
  const cells = new Map<string, Segment[]>();
  function showModel(fallback: THREE.Group, model: THREE.Object3D) {
    const [w,d,yaw] = model.userData.parcel
    fallback.userData.outline = modelFootprint(model.position.x,model.position.z,w,d,yaw)
    fallback.visible = false
  }
  const realBoxes: BuildingBox[] = [];
  const boxCells = new Map<string, BuildingBox[]>();
  const realObstacles: TrackObstacle[] = [];

  const registerBox = (b: BuildingBox) => {
    realBoxes.push(b);
    const x0 = Math.floor((b.minX - 2) / 32);
    const x1 = Math.floor((b.maxX + 2) / 32);
    const z0 = Math.floor((b.minZ - 2) / 32);
    const z1 = Math.floor((b.maxZ + 2) / 32);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = `${cx},${cz}`;
        let arr = boxCells.get(k);
        if (!arr) { arr = []; boxCells.set(k, arr); }
        arr.push(b);
      }
    }
  };

  const queryNearbyBuildings = (x: number, z: number, radius: number): BuildingBox[] => {
    nearbyScratch.length = 0;
    const seen = new Set<BuildingBox>();
    const x0 = Math.floor((x - radius) / 32);
    const x1 = Math.floor((x + radius) / 32);
    const z0 = Math.floor((z - radius) / 32);
    const z1 = Math.floor((z + radius) / 32);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const arr = boxCells.get(`${cx},${cz}`);
        if (!arr) continue;
        for (const b of arr) {
          if (!seen.has(b) && b.maxX >= x - radius && b.minX <= x + radius && b.maxZ >= z - radius && b.minZ <= z + radius) {
            seen.add(b);
            nearbyScratch.push(b);
          }
        }
      }
    }
    return nearbyScratch;
  };

  const nearest = (x: number, z: number) => {
    let best = Infinity;
    const cx = Math.floor(x / 32);
    const cz = Math.floor(z / 32);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const arr = cells.get(`${cx + i},${cz + j}`);
        if (!arr) continue;
        for (const s of arr) {
          const dx = s.bx - s.ax, dz = s.bz - s.az;
          const l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2));
          best = Math.min(best, Math.hypot(x - s.ax - t * dx, z - s.az - t * dz) - s.w / 2);
        }
      }
    }
    return best;
  };

  // Distance to nearest OTHER road edge (used to prevent sidewalks/curbs from ever crossing intersections!)
  const nearestOther = (x: number, z: number, skip: Segment) => {
    let best = Infinity;
    const cx = Math.floor(x / 32);
    const cz = Math.floor(z / 32);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const arr = cells.get(`${cx + i},${cz + j}`);
        if (!arr) continue;
        for (const s of arr) {
          if (s === skip) continue;
          const dx = s.bx - s.ax, dz = s.bz - s.az;
          const l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2));
          best = Math.min(best, Math.hypot(x - s.ax - t * dx, z - s.az - t * dz) - s.w / 2);
        }
      }
    }
    return best;
  };

  const nearestRoadPoint = (x: number, z: number): { x: number; z: number; dist: number; heading?:number } | null => {
    let best = Infinity;
    let bx = x, bz = z, heading=0;
    const cx = Math.floor(x / 32);
    const cz = Math.floor(z / 32);
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        const arr = cells.get(`${cx + i},${cz + j}`);
        if (!arr) continue;
        for (const s of arr) {
          const dx = s.bx - s.ax, dz = s.bz - s.az;
          const l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2));
          const px = s.ax + t * dx, pz = s.az + t * dz;
          const d = Math.hypot(x - px, z - pz);
          if (d < best) { best = d; bx = px; bz = pz; heading=Math.atan2(dx,dz); }
        }
      }
    }
    return Number.isFinite(best) ? { x: bx, z: bz, dist: best, heading } : null;
  };

  const hitsAnyBuilding = (x: number, z: number, pad: number): boolean => {
    const boxes = queryNearbyBuildings(x, z, pad + 2);
    for (const b of boxes) {
      if (buildingContact(b, x, z, pad)) return true;
    }
    return false;
  };

  // --- HIGH-RESOLUTION REALISTIC FACADE + STOREFRONT PBR ATLASES (512x512 per tile) ---
  const palettes: Record<string, string[]> = {
    barcelone: ['#d7a676', '#e3c8a4', '#c17d5b', '#e8d7bd', '#cc9872', '#d4b898'],
    londres: ['#8f4d3b', '#cfc3ad', '#6b5349', '#b8a992', '#9d624d', '#dfd5c3'],
    berlin: ['#cab99e', '#d9ceb8', '#9b604e', '#a9a296', '#bf9b77', '#d1c7b2'],
    paris: ['#d6c7ad', '#e3d6be', '#bfb097', '#d9ccb5'],
    bruxelles: ['#a36b50', '#c2ad92', '#8f5140', '#d3c4aa'],
    bruges: ['#914b39', '#b36c4c', '#d4b69a', '#a45a43'],
    new_york: ['#8e6655', '#b49c83', '#8d9297', '#c0b9ab'],
    tokyo: ['#c6c6bf', '#969da2', '#b6a99b', '#d6d3ca'],
    miami: ['#e4d8c6', '#b9d8d5', '#e2bdb2', '#d7d9c4'],
    dubrovnik: ['#d4c4a4', '#c9b797', '#e0d1b4', '#b9a98c'],
    lisbonne: ['#d8c8a9', '#b6c8cb', '#e2d2b4', '#cba18e'],
    marseille: ['#d2bba1', '#e0c9a9', '#bfa88f', '#d8c5ac'],
    istanbul: ['#c4a28a', '#d2c4ae', '#b98b78', '#b8b2a1'],
    rotterdam: ['#9e6450', '#b3a79a', '#939da3', '#c3b8a9'],
    san_francisco: ['#d5c9b5', '#b9c9c4', '#d6b7a4', '#b6b9c8'],
  };
  const belgian = city.id === 'bruxelles' || city.id === 'brussels';
  const tileW = featuredId && !isMobileDevice ? 512 : 256;
  const tileH = tileW;
  const colors = palettes[city.id] || (belgian ? palettes.bruxelles : palettes.paris);
  const tileCount = belgian ? 12 : Math.max(6,colors.length);

  const atlas = document.createElement('canvas');
  atlas.width = tileCount * tileW;
  atlas.height = tileH;
  const ctx = atlas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = atlas.width;
  roughCanvas.height = tileH;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#ffe0e0';
  rctx.fillRect(0, 0, roughCanvas.width, tileH);

  const emitCanvas = document.createElement('canvas');
  emitCanvas.width = atlas.width;
  emitCanvas.height = tileH;
  const ectx = emitCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, emitCanvas.width, tileH);

  const drawFacadeAtlas = (images?: Array<HTMLImageElement | null>) => {
    const s = tileW / 256;
    const isBcn = city.id === 'barcelone';
    const isLon = city.id === 'londres';
    const isBer = city.id === 'berlin';
    const shutterCols = isBcn ? ['#2d5a43', '#3b5249', '#6e4c36', '#3e4c59'] : isBer ? ['#3f474e', '#4f463c'] : ['#1f2937', '#2e3b4e'];

    for (let k = 0; k < tileCount; k++) {
      const ox = k * tileW;
      ctx.save();
      ctx.translate(ox, 0);
      ctx.fillStyle = colors[k % colors.length];
      ctx.fillRect(0, 0, tileW, tileH);

      // Blend real Poly Haven 1K brick / marble / concrete texture underneath windows
      const photo = images?.[k % (images?.length || 1)];
      if (photo) {
        ctx.save();
        ctx.globalAlpha = isLon && k % 2 === 0 ? 0.62 : 0.44;
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(photo, 0, 0, tileW, tileH);
        ctx.restore();
      }

      // Fine masonry mortar lines & subtle weathering grain
      ctx.fillStyle = 'rgba(28, 20, 14, 0.14)';
      const rowStep = Math.round(11 * s);
      for (let y = 0; y < tileH; y += rowStep) {
        ctx.fillRect(0, y, tileW, Math.max(1, s * 0.7));
        if (isLon || isBer || k % 3 === 1) {
          const brickStep = Math.round(28 * s);
          for (let j = (y % (rowStep * 2) ? brickStep / 2 : 0); j < tileW; j += brickStep) {
            ctx.fillRect(j, y, 1, rowStep);
          }
        }
      }
      // Subtle top/bottom ambient occlusion
      const ao = ctx.createLinearGradient(0, 0, 0, tileH);
      ao.addColorStop(0, 'rgba(0,0,0,0.22)');
      ao.addColorStop(0.14, 'rgba(0,0,0,0.0)');
      ao.addColorStop(0.84, 'rgba(0,0,0,0.04)');
      ao.addColorStop(1, 'rgba(0,0,0,0.34)');
      ctx.fillStyle = ao;
      ctx.fillRect(0, 0, tileW, tileH);

      // Carved stone cornice bands
      ctx.fillStyle = 'rgba(250, 244, 232, 0.55)';
      ctx.fillRect(0, 0, tileW, 10 * s);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(0, 10 * s, tileW, 4 * s);
      ctx.fillStyle = 'rgba(245, 238, 224, 0.42)';
      ctx.fillRect(0, tileH - 16 * s, tileW, 7 * s);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.fillRect(0, tileH - 9 * s, tileW, 9 * s);

      // Ornate architectural windows (3 wide bays per tile)
      const bays = isLon && k % 3 === 1 ? 4 : 3;
      const bayW = tileW / bays;
      for (let j = 0; j < bays; j++) {
        const w = bayW * (isLon ? 0.54 : 0.52);
        const h = 158 * s;
        const wx = j * bayW + (bayW - w) * 0.5;
        const wy = 40 * s;
        const lit = isNight && (((k * 7 + j * 13) % 5) < 2);

        // Louvered Mediterranean shutters (Barcelona / Paris / Lisbon)
        if (isBcn || city.id === 'paris' || city.id === 'lisbonne') {
          const shW = 11 * s;
          ctx.fillStyle = shutterCols[(k + j) % shutterCols.length];
          ctx.fillRect(wx - shW - 1, wy, shW, h);
          ctx.fillRect(wx + w + 1, wy, shW, h);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          for (let ly = wy + 4 * s; ly < wy + h - 4 * s; ly += 6 * s) {
            ctx.fillRect(wx - shW, ly, shW - 2, 1.5 * s);
            ctx.fillRect(wx + w + 2, ly, shW - 2, 1.5 * s);
          }
        }

        // Recessed shadow surround & stone architrave
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.fillRect(wx - 4 * s, wy - 4 * s, w + 8 * s, h + 6 * s);
        ctx.fillStyle = isLon ? '#e7e0d2' : isBcn ? '#e8dcc8' : '#d6cab6';
        ctx.fillRect(wx - 2 * s, wy - 2 * s, w + 4 * s, h + 4 * s);

        // Window glass gradient with realistic sky reflection
        const gx = wx + 3 * s, gy = wy + 3 * s, gw = w - 6 * s, gh = h - 6 * s;
        const grad = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh);
        if (lit) {
          grad.addColorStop(0, '#fef08a');
          grad.addColorStop(0.55, '#d98a36');
          grad.addColorStop(1, '#7c4514');
        } else {
          grad.addColorStop(0, isBcn ? '#9ec0d4' : '#7b99ab');
          grad.addColorStop(0.45, '#304657');
          grad.addColorStop(1, '#121c26');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(gx, gy, gw, gh);

        windowRoom(ctx,gx,gy,gw,gh,k*7+j,lit)

        // Crisp diagonal sky reflection sheen
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + gw * 0.62, gy);
        ctx.lineTo(gx, gy + gh * 0.56);
        ctx.closePath();
        ctx.fill();

        // Mullion frame crossbars (white sash in London)
        ctx.fillStyle = isLon ? '#f1ede4' : isBcn ? '#5c4b3c' : '#3a3733';
        ctx.fillRect(gx + gw * 0.5 - 1.5 * s, gy, 3 * s, gh);
        ctx.fillRect(gx, gy + gh * 0.48 - 1.5 * s, gw, 3 * s);
        if (isLon) ctx.fillRect(gx, gy + gh * 0.24 - s, gw, 2 * s);

        // Glossy glass roughness mask (dark = smooth mirror reflection)
        paneMask(rctx,ox+gx,gy,gw,gh)

        // Warm lit interior emissive mask at night
        if (lit) {
          const eg = ectx.createLinearGradient(ox + gx, gy, ox + gx, gy + gh);
          eg.addColorStop(0, '#fde68a');
          eg.addColorStop(1, '#92400e');
          ectx.fillStyle = eg;
          ectx.fillRect(ox + gx, gy, gw, gh);
        }

        // Stone window sill
        ctx.fillStyle = '#c4b8a4';
        ctx.fillRect(wx - 5 * s, wy + h + 1 * s, w + 10 * s, 6 * s);

        // Wrought-iron Juliette / Barcelona / Haussmann balcony
        if (isBcn || city.id === 'paris' || city.id === 'lisbonne' || (isBer && k % 2 === 0)) {
          const balY = wy + h - 34 * s;
          ctx.fillStyle = '#1f2328';
          ctx.fillRect(wx - 8 * s, wy + h + 5 * s, w + 16 * s, 4 * s);
          ctx.fillRect(wx - 8 * s, balY, w + 16 * s, 3 * s);
          for (let bx = wx - 6 * s; bx <= wx + w + 6 * s; bx += 7 * s) {
            ctx.fillRect(bx, balY, 2 * s, 39 * s);
          }
        }
      }
      ctx.restore();
    }
  };
  drawFacadeAtlas();

  // Ground-floor European storefront / café / restaurant atlas
  const shops = document.createElement('canvas');
  shops.width = atlas.width;
  shops.height = tileH;
  const sc = shops.getContext('2d')!;
  const shopLabels=storefronts(city.id)
  const awningCols = city.id === 'barcelone'
    ? ['#b91c1c', '#15803d', '#c2410c', '#1e40af']
    : city.id === 'londres'
      ? ['#7f1d1d', '#14532d', '#1e3a8a', '#3f3f46']
      : ['#1e3a5f', '#7c2d12', '#1f2937', '#365314'];
  const drawShopsAtlas = () => {
    const s = tileW / 256;
    for (let k = 0; k < tileCount; k++) {
      const ox = k * tileW;
      sc.fillStyle = '#262220';
      sc.fillRect(ox, 0, tileW, tileH);
      // Fascia sign board
      sc.fillStyle = awningCols[k % awningCols.length];
      sc.fillRect(ox + 6 * s, 14 * s, tileW - 12 * s, 44 * s);
      sc.fillStyle = '#fff7e6';
      sc.font = `700 ${Math.round(22 * s)}px system-ui, sans-serif`;
      sc.textAlign = 'center';
      sc.fillText(shopLabels[k % shopLabels.length], ox + tileW * 0.5, 44 * s, tileW - 36 * s);
      // Striped café awning
      for (let ax = 0; ax < tileW; ax += 18 * s) {
        sc.fillStyle = Math.floor(ax / (18 * s)) % 2 === 0 ? awningCols[k % awningCols.length] : '#f8f4ec';
        sc.fillRect(ox + ax, 58 * s, 18 * s, 18 * s);
      }
      // Illuminated shop display windows
      for (let j = 0; j < 3; j++) {
        const ax = ox + 12 * s + j * 80 * s;
        const g = sc.createLinearGradient(ax, 84 * s, ax, 240 * s);
        if (isNight) {
          g.addColorStop(0, '#fef08a');
          g.addColorStop(0.6, '#d97706');
          g.addColorStop(1, '#78350f');
        } else {
          g.addColorStop(0, '#bdd3df');
          g.addColorStop(0.45, '#465d6b');
          g.addColorStop(1, '#1d2830');
        }
        sc.fillStyle = g;
        sc.fillRect(ax, 84 * s, 70 * s, 154 * s);
        windowRoom(sc,ax,84*s,70*s,154*s,k*3+j,isNight,true)
        sc.strokeStyle = '#d6cbb6';
        sc.lineWidth = 4 * s;
        sc.strokeRect(ax, 84 * s, 70 * s, 154 * s);
        sc.fillStyle = 'rgba(255,255,255,0.22)';
        sc.fillRect(ax + 8 * s, 92 * s, 9 * s, 134 * s);
      }
    }
  };
  drawShopsAtlas();

  const facadeTex = new THREE.CanvasTexture(atlas);
  facadeTex.colorSpace = THREE.SRGBColorSpace;
  facadeTex.anisotropy = maxAniso;
  const facadeRoughTex = new THREE.CanvasTexture(roughCanvas);
  facadeRoughTex.colorSpace = THREE.NoColorSpace;
  const facadeEmitTex = new THREE.CanvasTexture(emitCanvas);
  facadeEmitTex.colorSpace = THREE.SRGBColorSpace;
  const shopTex = new THREE.CanvasTexture(shops);
  shopTex.colorSpace = THREE.SRGBColorSpace;
  shopTex.anisotropy = maxAniso;

  const facade = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughnessMap: facadeRoughTex,
    aoMap: facadeRoughTex,
    aoMapIntensity: .8,
    bumpMap: facadeTex,
    bumpScale: 0.16,
    roughness: 0.96,
    metalness: 0.08,
    emissive: isNight ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
    emissiveMap: isNight ? facadeEmitTex : null,
    emissiveIntensity: isNight ? 0.95 : 0,
    side: THREE.DoubleSide,
  });
  const shopMat = new THREE.MeshStandardMaterial({
    map: shopTex,
    roughness: 0.42,
    metalness: 0.16,
    emissive: isNight ? new THREE.Color(0xfde68a) : new THREE.Color(0x000000),
    emissiveMap: isNight ? shopTex : null,
    emissiveIntensity: isNight ? 0.48 : 0,
    side: THREE.DoubleSide,
  });
  const roof = new THREE.MeshStandardMaterial({ color: 0x6f675f, roughness: 0.94, side: THREE.DoubleSide });
  // Lush grass PBR ground (no more flat grey empty wasteland!)
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x667c52, roughness: 0.98, metalness: 0.0 });
  // Warm park gravel plaza material
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0xcabfa6, roughness: 0.96, metalness: 0.0, side: THREE.DoubleSide });

  // REAL 1K Poly Haven PBR asphalt / dark macadam material
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x2d3238,
    roughness: 0.92,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  // REAL photographic stone paving sidewalk material
  const walkMat = new THREE.MeshStandardMaterial({
    color: 0xd0cbc0,
    roughness: 0.88,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xbcb7aa, roughness: 0.9, metalness: 0.04 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, side: THREE.DoubleSide });
  const texLoader = new THREE.TextureLoader();

  const loadTexSafe = (url: string, isSRGB: boolean) =>
    new Promise<THREE.Texture | null>((resolve) => {
      texLoader.load(
        url,
        (t) => {
          t.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = maxAniso;
          t.needsUpdate = true;
          resolve(t);
        },
        undefined,
        () => resolve(null),
      );
    });

  // Preload all real PBR maps (asphalt, paving, grass, gravel/sand, concrete, brick, marble) in parallel
  const pbrReadyPromise = Promise.all([
    loadTexSafe('/assets/textures/asphalt/diff.jpg', true),
    loadTexSafe('/assets/textures/asphalt/nor.jpg', false),
    loadTexSafe('/assets/textures/asphalt/rough.jpg', false),
    loadTexSafe('/assets/aistudio/paving-buzz_224a6af2.jpg', true),
    loadTexSafe('/assets/textures/grass/diff.jpg', true),
    loadTexSafe('/assets/textures/grass/nor.jpg', false),
    loadTexSafe('/assets/textures/sand/diff.jpg', true),
    loadTexSafe('/assets/textures/sand/nor.jpg', false),
    loadTexSafe('/assets/textures/concrete/diff.jpg', true),
    loadTexSafe('/assets/textures/concrete/nor.jpg', false),
    loadTexSafe('/assets/textures/brick/diff.jpg', true),
    loadTexSafe('/assets/textures/marble/diff.jpg', true),
  ]).then(([aspDiff, aspNor, aspRough, pavDiff, grassDiff, grassNor, sandDiff, sandNor, concDiff, concNor, brickDiff, marbleDiff]) => {
    if (disposed) return;
    if (aspDiff) {
      roadMat.map = aspDiff;
      roadMat.color.setHex(0x6d747d);
      if (aspNor) {
        roadMat.normalMap = aspNor;
        roadMat.normalScale = new THREE.Vector2(1.45, 1.45);
      }
      if (aspRough) {
        roadMat.roughnessMap = aspRough;
        roadMat.roughness = 0.96;
      }
      roadMat.needsUpdate = true;
      liveDisposables.push(aspDiff);
      if (aspNor) liveDisposables.push(aspNor);
      if (aspRough) liveDisposables.push(aspRough);
    }
    if (pavDiff) {
      const pavBump = pavDiff.clone();
      pavBump.colorSpace = THREE.NoColorSpace;
      pavBump.needsUpdate = true;
      walkMat.map = pavDiff;
      walkMat.bumpMap = pavBump;
      walkMat.bumpScale = 0.085;
      walkMat.color.setHex(0xe3ded3);
      walkMat.needsUpdate = true;
      liveDisposables.push(pavDiff, pavBump);
    }
    if (grassDiff) {
      grassDiff.repeat.set(160, 160);
      groundMat.map = grassDiff;
      groundMat.color.setHex(0xa8be91);
      if (grassNor) {
        grassNor.repeat.set(160, 160);
        groundMat.normalMap = grassNor;
        groundMat.normalScale = new THREE.Vector2(1.0, 1.0);
        liveDisposables.push(grassNor);
      }
      groundMat.needsUpdate = true;
      liveDisposables.push(grassDiff);
    }
    if (sandDiff) {
      sandDiff.repeat.set(6, 6);
      gravelMat.map = sandDiff;
      gravelMat.color.setHex(0xd8cfb8);
      if (sandNor) {
        sandNor.repeat.set(6, 6);
        gravelMat.normalMap = sandNor;
        gravelMat.normalScale = new THREE.Vector2(1.1, 1.1);
        liveDisposables.push(sandNor);
      }
      gravelMat.needsUpdate = true;
      liveDisposables.push(sandDiff);
    }
    if (concDiff) {
      curbMat.map = concDiff;
      if (concNor) {
        curbMat.normalMap = concNor;
        curbMat.normalScale = new THREE.Vector2(0.85, 0.85);
      }
      curbMat.needsUpdate = true;
      roof.map = concDiff;
      roof.color.setHex(0x887f76);
      roof.needsUpdate = true;
      liveDisposables.push(concDiff);
      if (concNor) liveDisposables.push(concNor);
    }
    // Re-draw building facade atlas WITH real Poly Haven brick / marble / concrete images baked in!
    const imgs = [brickDiff, marbleDiff, concDiff].map((t) => (t?.image as HTMLImageElement) || null);
    drawFacadeAtlas(imgs);
    facadeTex.needsUpdate = true;
    facadeRoughTex.needsUpdate = true;
    facadeEmitTex.needsUpdate = true;
    if (brickDiff) liveDisposables.push(brickDiff);
    if (marbleDiff) liveDisposables.push(marbleDiff);
  });

  const controller = new AbortController();
  const key = city.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const aliases: Record<string, string> = { barcelona: 'barcelone', brussels: 'bruxelles', brugge: 'bruges', lisbon: 'lisbonne', london: 'londres' };

  const enableCityShadows = (object: THREE.Object3D, cast = true) =>
    object.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.receiveShadow = true;
        o.castShadow = cast && o.material !== roadMat && o.material !== walkMat && o.material !== groundMat && o.material !== lineMat;
      }
    });

  // Main staged preload pipeline (ensures ALL starting buildings, monuments, textures, trees & life are ready BEFORE start!)
  void (async () => {
    try {
      loadingProgress = 10;
      loadingLabel = `Téléchargement de la carte de ${city.name}…`;
      const data = await fetchCityMapJson(city.id || aliases[key] || key);
      if (disposed) return;

      loadingProgress = 26;
      loadingLabel = 'Construction des routes, trottoirs et textures PBR…';

      const vertices: number[] = [];
      const roadUVs: number[] = [];
      const walks: number[] = [];
      const curbs: number[] = [];
      const markings: number[] = [];
      const streetSlots: Array<{ x: number; z: number; tree: boolean; nx: number; nz: number }> = [];
      const slotCells = new Set<string>();

      const strip = (out: number[], ax: number, az: number, bx: number, bz: number, lo: number, hi: number, y: number) => {
        const l = Math.hypot(bx - ax, bz - az);
        if (l < 0.01) return;
        const nx = -(bz - az) / l, nz = (bx - ax) / l;
        out.push(
          ax + nx * lo, y, az + nz * lo,
          ax + nx * hi, y, az + nz * hi,
          bx + nx * lo, y, bz + nz * lo,
          bx + nx * lo, y, bz + nz * lo,
          ax + nx * hi, y, az + nz * hi,
          bx + nx * hi, y, bz + nz * hi,
        );
      };
      const curbWall = (out: number[], ax: number, az: number, bx: number, bz: number, off: number, y0: number, y1: number) => {
        const l = Math.hypot(bx - ax, bz - az);
        if (l < 0.01) return;
        const nx = -(bz - az) / l, nz = (bx - ax) / l;
        out.push(
          ax + nx * off, y0, az + nz * off,
          bx + nx * off, y0, bz + nz * off,
          ax + nx * off, y1, az + nz * off,
          ax + nx * off, y1, az + nz * off,
          bx + nx * off, y0, bz + nz * off,
          bx + nx * off, y1, bz + nz * off,
        );
      };

      const caps=new Set<string>();
      const widths: Record<string, number> = {
        motorway: 14, trunk: 12, primary: 11, secondary: 9.5, tertiary: 8.5,
        residential: 6.5, service: 4.5, unclassified: 6.5, living_street: 5.5,
      };
      for (const [kind, points, metadata] of data.roads as Array<[string, number[][], (string | Record<string, string>)?]>) {
        const rawName = typeof metadata === 'string' ? metadata : metadata?.name || metadata?.['name:fr'] || metadata?.ref;
        const tags=typeof metadata==='object'?metadata:{};
        const direction=Number(tags.direction);
        const speed=/^(\d+)(?: (mph|km\/h))?$/.exec(tags.maxspeed||'');
        const limit=speed? Number(speed[1])*(speed[2]==='mph'?0.44704:1/3.6):undefined;
        const w = widths[kind] || 5.5;
        for (let i = 1; i < points.length; i++) {
          const [ax, az] = points[i - 1];
          const [bx, bz] = points[i];
          const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
          if (len < 0.05) continue;
          const name = rawName || (featuredId ? assignStreetName(featuredId, segments.length, kind, (ax + bx) * 0.5, (az + bz) * 0.5, metadata) : undefined);
          const nx = -dz / len, nz = dx / len;
          // Smooth rounded intersection caps
          for (const [x, z] of [[ax, az], [bx, bz]]) {
            const key=[x,z,w].join(',');
            if(caps.has(key)) continue;
            caps.add(key);
            for (let k = 0; k < 10; k++) {
              const a = (k * Math.PI) / 5, b = ((k + 1) * Math.PI) / 5;
              vertices.push(x, 0.04, z, x + Math.cos(a) * w * 0.5, 0.04, z + Math.sin(a) * w * 0.5, x + Math.cos(b) * w * 0.5, 0.04, z + Math.sin(b) * w * 0.5);
            }
          }
          vertices.push(
            ax + nx * w * 0.5, 0.04, az + nz * w * 0.5,
            ax - nx * w * 0.5, 0.04, az - nz * w * 0.5,
            bx + nx * w * 0.5, 0.04, bz + nz * w * 0.5,
            bx + nx * w * 0.5, 0.04, bz + nz * w * 0.5,
            ax - nx * w * 0.5, 0.04, az - nz * w * 0.5,
            bx - nx * w * 0.5, 0.04, bz - nz * w * 0.5,
          );
          if (!['motorway', 'trunk'].includes(kind)) {
            // Crisp dashed center lane markings + subtle edge lines
            if (w >= 6 && !direction) {
              for (let d = 2; d + 3 < len; d += 8.5) {
                strip(markings, ax + (dx * d) / len, az + (dz * d) / len, ax + (dx * (d + 3.2)) / len, az + (dz * (d + 3.2)) / len, -0.08, 0.08, 0.058);
              }
            }
            if (w >= 8 && len > 8) {
              strip(markings, ax, az, bx, bz, w * 0.5 - 0.25, w * 0.5 - 0.12, 0.055);
              strip(markings, ax, az, bx, bz, -w * 0.5 + 0.12, -w * 0.5 + 0.25, 0.055);
            }
          }
          const s: Segment = { ax, az, bx, bz, w, name, kind, limit, direction:direction===1||direction===-1?direction:undefined };
          segments.push(s);
          for (let cx = Math.floor((Math.min(ax, bx) - w) / 32); cx <= Math.floor((Math.max(ax, bx) + w) / 32); cx++) {
            for (let cz = Math.floor((Math.min(az, bz) - w) / 32); cz <= Math.floor((Math.max(az, bz) + w) / 32); cz++) {
              const k = `${cx},${cz}`;
              let a = cells.get(k);
              if (!a) { a = []; cells.set(k, a); }
              a.push(s);
            }
          }
        }
      }
      if (!segments.length) throw Error('OSM empty');

      // SECOND PASS: Build sidewalks, curbs & prop slots CLIPPED around intersections so ZERO pavers ever cross a road!
      for (const s of segments) {
        if (!s.kind || ['motorway', 'trunk'].includes(s.kind)) continue;
        const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz);
        if (len < 1.2) continue;
        const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
        const walkW = s.kind === 'service' ? 1.2 : 2.3;
        const stepLen = 2.6;
        const pieces = Math.max(1, Math.ceil(len / stepLen));
        const ds = len / pieces;
        for (const side of [-1, 1]) {
          const inner = s.w * 0.5 * side;
          const outer = (s.w * 0.5 + walkW) * side;
          const midOff = (inner + outer) * 0.5;
          const lo = Math.min(inner, outer);
          const hi = Math.max(inner, outer);
          for (let p = 0; p < pieces; p++) {
            const d0 = p * ds, d1 = (p + 1) * ds;
            const dm = (d0 + d1) * 0.5;
            const ax = s.ax + ux * d0, az = s.az + uz * d0;
            const bx = s.ax + ux * d1, bz = s.az + uz * d1;
            const mx = s.ax + ux * dm, mz = s.az + uz * dm;
            // Skip ANY chunk whose edge or middle enters another road (keeps intersections pure dark macadam!)
            if (nearestOther(mx + nx * inner, mz + nz * inner, s) < 0.35) continue;
            if (nearestOther(mx + nx * midOff, mz + nz * midOff, s) < 0.15) continue;
            if (nearestOther(ax + nx * midOff, az + nz * midOff, s) < 0.1) continue;
            if (nearestOther(bx + nx * midOff, bz + nz * midOff, s) < 0.1) continue;
            strip(walks, ax, az, bx, bz, lo, hi, 0.14);
            curbWall(curbs, ax, az, bx, bz, inner, 0.03, 0.14);
          }
        }
        // Generate generous sidewalk prop slots along both sides outside intersections
        if (len > 9) {
          const steps = Math.max(1, Math.floor(len / 12));
          for (let st = 0; st < steps; st++) {
            const t = (st + 0.5) / steps;
            for (const side of [-1, 1]) {
              const off = s.w * 0.5 + (s.kind === 'service' ? 0.85 : 1.35);
              const sx = s.ax + dx * t + nx * off * side;
              const sz = s.az + dz * t + nz * off * side;
              if (nearestOther(sx, sz, s) < 0.55) continue;
              const sk = `${Math.floor(sx / 9)},${Math.floor(sz / 9)}`;
              if (!slotCells.has(sk)) {
                slotCells.add(sk);
                streetSlots.push({ x: sx, z: sz, tree: streetSlots.length % 2 === 0, nx: nx * side, nz: nz * side });
              }
            }
          }
        }
      }

      if (featuredId) {
        roadGraph = buildCityRoadGraph(featuredId, data.roads as Array<[string, number[][], (string | Record<string, string>)?]>);
      }

      // Compute clean road mesh with world-space asphalt UVs (~7m per tile)
      for (let i = 0; i < vertices.length; i += 3) roadUVs.push(vertices[i] / 7, vertices[i + 2] / 7);
      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUVs, 2));
      roadGeo.computeVertexNormals();
      const roadMesh = new THREE.Mesh(roadGeo, roadMat);
      roadMesh.receiveShadow = true;
      real.add(roadMesh);

      const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.02;
      ground.receiveShadow = true;
      real.add(ground);

      // Build extruded real OSM building parcels + store spatial hash grid for fast collision
      const walls: number[] = [];
      const roofs: number[] = [];
      const wallUV: number[] = [];
      const shopPositions: number[] = [];
      const shopUV: number[] = [];
      const relief = new THREE.Group();
      relief.name = 'osm-relief';
      real.add(relief);
      const detailSlots: Array<{ x: number; z: number; y: number; angle: number; w: number; depth: number; height: number; type: number }> = [];
      const modelSlots: Array<{ x: number; z: number; w: number; d: number; h: number; angle?: number; fallback: THREE.Group }> = [];

      const inside = (x: number, z: number, pts: number[][]) => {
        let hit = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const a = pts[i], b = pts[j];
          if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
        }
        return hit;
      };

      const hash = (x: number, z: number) => {
        const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };

      for (const [buildingIndex,raw] of (data.buildings as number[][][]).entries()) {
        const pts = raw.filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
        if (pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
        if (pts.length < 3) continue;
        const minX = Math.min(...pts.map((p) => p[0]));
        const maxX = Math.max(...pts.map((p) => p[0]));
        const minZ = Math.min(...pts.map((p) => p[1]));
        const maxZ = Math.max(...pts.map((p) => p[1]));
        if (maxX - minX < 1.2 || maxZ - minZ < 1.2) continue;

        const info=data.buildingInfo?.[buildingIndex];
        const measured=Number(String(info?.height??'').replace(/\s*m$/,'').replace(',','.'));
        const levels=Number(info?.['building:levels']);
        const baseH=measured>0 && measured<1000 ? measured : levels>0 && levels<=180 ? levels*3.2 :
          featuredId === 'barcelone' ? 11 + hash(minX, minZ) * 14 : 9 + hash(minX, minZ) * 16;
        const contour = pts.map((p) => new THREE.Vector2(p[0], p[1]));
        const triangles = THREE.ShapeUtils.triangulateShape(contour, []);
        if (!triangles.length) continue;

        const ws = walls.length, rs = roofs.length, us = wallUV.length;
        const detailStart = detailSlots.length;
        for (const tri of triangles) {
          for (const i of tri) {
            const p = pts[i];
            roofs.push(p[0], baseH, p[1]);
          }
        }
        const variant = Math.abs(Math.floor(minX * 13 + minZ * 17)) % tileCount;
        const u0 = (variant * tileW + 2) / atlas.width;
        const u1 = ((variant + 1) * tileW - 2) / atlas.width;
        const floors = Math.max(2, Math.round(baseH / 3.4));
        for (let i = 0; i < pts.length; i++) {
          const [a, b] = pts[i];
          const [c, d] = pts[(i + 1) % pts.length];
          const segLen = Math.hypot(c - a, d - b);
          const n = Math.max(1, Math.round(segLen / 8.5));
          for (let j = 0; j < n; j++) {
            for (let f = 0; f < floors; f++) {
              const x0 = a + ((c - a) * j) / n, z0 = b + ((d - b) * j) / n;
              const x1 = a + ((c - a) * (j + 1)) / n, z1 = b + ((d - b) * (j + 1)) / n;
              const y0 = (baseH * f) / floors, y1 = (baseH * (f + 1)) / floors;
              walls.push(x0, y0, z0, x1, y0, z1, x0, y1, z0, x0, y1, z0, x1, y0, z1, x1, y1, z1);
              wallUV.push(u0, 0, u1, 0, u0, 1, u0, 1, u1, 0, u1, 1);

              const length = Math.hypot(x1 - x0, z1 - z0);
              const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
              if (length > 2.4 && Math.hypot(mx, mz) < 520 && nearest(mx, mz) > 0.35) {
                let nx = -(z1 - z0) / length, nz = (x1 - x0) / length;
                if (inside(mx + nx * 0.15, mz + nz * 0.15, pts)) { nx = -nx; nz = -nz; }
                const angle = Math.atan2(-(z1 - z0), x1 - x0);
                // Vary storefronts naturally: only ~34% of street-facing ground floors host shops/cafés!
                const bldHash = hash(minX * 1.37, minZ * 2.13);
                if (f === 0 && nearest(mx, mz) < 15 && bldHash < 0.34) {
                  const ax = x0 + nx * 0.04, az = z0 + nz * 0.04;
                  const bx = x1 + nx * 0.04, bz = z1 + nz * 0.04;
                  shopPositions.push(ax, y0, az, bx, y0, bz, ax, y1, az, ax, y1, az, bx, y0, bz, bx, y1, bz);
                  shopUV.push(u0, 0, u1, 0, u0, 1, u0, 1, u1, 0, u1, 1);
                }
                if (detailSlots.length < (isMobileDevice ? 4500 : 11000)) {
                  detailSlots.push({ x: mx + nx * 0.1, z: mz + nz * 0.1, y: y1 - 0.1, angle, w: length, depth: 0.2, height: 0.18, type: 0 });
                  if (f > 0 && bldHash > 0.28 && ['barcelone', 'paris', 'bruxelles', 'lisbonne', 'londres', 'berlin'].includes(city.id) && nearest(mx, mz) > 1.0) {
                    detailSlots.push({ x: mx + nx * 0.26, z: mz + nz * 0.26, y: y0 + 0.38, angle, w: length * 0.42, depth: 0.46, height: 0.13, type: 0 });
                    detailSlots.push({ x: mx + nx * 0.46, z: mz + nz * 0.46, y: y0 + 0.85, angle, w: length * 0.42, depth: 0.06, height: 0.08, type: 1 });
                  }
                }
              }
            }
          }
        }

        // Fit real GLB architectural buildings onto generous parcel footprints (safe inside roadbed!)
        const cx = (minX + maxX) * 0.5, cz = (minZ + maxZ) * 0.5;
        const w = (maxX - minX) * 0.9, d = (maxZ - minZ) * 0.9;
        let canFit = false;
        let fitX = cx, fitZ = cz, fitW = w, fitD = d, rotAngle = 0;

        const strictFit = w >= 4.5 && d >= 4.5 && w / d > 0.24 && w / d < 4.2 &&
          [-0.4, 0, 0.4].every((a) => [-0.4, 0, 0.4].every((b) => inside(cx + a * w, cz + b * d, pts) && nearest(cx + a * w, cz + b * d) > 0.25));
        if (strictFit) {
          canFit = true;
        } else if (w >= 5 && d >= 5 && pts.length >= 4) {
          let sx = 0, sz = 0;
          for (const p of pts) { sx += p[0]; sz += p[1]; }
          const pcx = sx / pts.length, pcz = sz / pts.length;
          let longest = 0, ex = 1, ez = 0;
          for (let i = 0; i < pts.length; i++) {
            const [a, b] = pts[i], [c, e] = pts[(i + 1) % pts.length];
            const l = Math.hypot(c - a, e - b);
            if (l > longest) { longest = l; ex = (c - a) / l; ez = (e - b) / l; }
          }
          if (inside(pcx, pcz, pts) && nearest(pcx, pcz) > 1.6) {
            let loU = Infinity, hiU = -Infinity, loV = Infinity, hiV = -Infinity;
            for (const p of pts) {
              const u = (p[0] - pcx) * ex + (p[1] - pcz) * ez;
              const v = -(p[0] - pcx) * ez + (p[1] - pcz) * ex;
              if (u < loU) loU = u; if (u > hiU) hiU = u;
              if (v < loV) loV = v; if (v > hiV) hiV = v;
            }
            const spanU = Math.min(34, (hiU - loU) * 0.72);
            const spanV = Math.min(26, (hiV - loV) * 0.72);
            const cornersClear =
              spanU >= 5.5 &&
              spanV >= 5 &&
              [-0.45, 0.45].every((su) =>
                [-0.45, 0.45].every((sv) => {
                  const qx = pcx + ex * spanU * su - ez * spanV * sv;
                  const qz = pcz + ez * spanU * su + ex * spanV * sv;
                  return inside(qx, qz, pts) && nearest(qx, qz) > 0.65;
                }),
              );
            if (cornersClear) {
              canFit = true;
              fitX = pcx; fitZ = pcz; fitW = spanU; fitD = spanV;
              rotAngle = Math.atan2(-ez, ex);
            }
          }
        }

        // Preserve named historic footprints until a matching landmark GLB is verified.
        const heritageInfo = (info ?? {}) as Record<string, unknown>;
        const heritageName = String(heritageInfo.name ?? heritageInfo['name:ca'] ?? heritageInfo['name:en'] ?? '');
        const protectedHistoric = Boolean(heritageInfo.historic || heritageInfo.heritage || heritageInfo.wikidata) ||
          ['church','cathedral','chapel','mosque','temple','synagogue','castle'].includes(String(heritageInfo.building ?? '')) ||
          /cathedral|cathédrale|kathedrale|basilica|basilique|palace|palais|castle|château|schloss|museum|musée|monument|town hall|city hall|rathaus|mosque|mosquée/i.test(heritageName) ||
          /sagrada fam[ií]lia|casa batll[oó]|casa mil[aà]|la pedrera|catedral|palau de la m[uú]sica|santa maria del mar/i.test(heritageName);
        let proxy: THREE.Group | undefined;
        if (canFit && !protectedHistoric) {
          detailSlots.splice(detailStart);
          const fallback = new THREE.Group();
          for (const [positions, material, uvs] of [[walls.splice(ws), facade, wallUV.splice(us)], [roofs.splice(rs), roof, []]] as Array<[number[], THREE.Material, number[]]>) {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            if (uvs.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
            g.computeVertexNormals();
            fallback.add(new THREE.Mesh(g, material));
          }
          proxy = fallback;
          real.add(fallback);
          modelSlots.push({ x: fitX, z: fitZ, w: fitW, d: fitD, h: baseH, angle: rotAngle, fallback });
        }

        // Register real polygon box in spatial grid
        registerBox({ minX, maxX, minZ, maxZ, get footprint() {
          return proxy && !proxy.visible ? (proxy.userData.outline ?? pts) : pts
        } });
      }

      if (shopPositions.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(shopPositions, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(shopUV, 2));
        g.computeVertexNormals();
        real.add(new THREE.Mesh(g, shopMat));
      }
      const detailGeo = new THREE.BoxGeometry(1, 1, 1);
      const detailMaterials = [
        new THREE.MeshStandardMaterial({ color: 0xc2b59f, roughness: 0.86 }),
        new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.55, metalness: 0.45 }),
      ];
      const dummy = new THREE.Object3D();
      detailMaterials.forEach((material, type) => {
        const items = detailSlots.filter((s) => s.type === type);
        if (!items.length) { material.dispose(); return; }
        const mesh = new THREE.InstancedMesh(detailGeo, material, items.length);
        items.forEach((s, i) => {
          dummy.position.set(s.x, s.y, s.z);
          dummy.rotation.set(0, s.angle, 0);
          dummy.scale.set(s.w, s.height, s.depth);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        relief.add(mesh);
      });

      for (const [positions, material] of [[walls, facade], [roofs, roof]] as Array<[number[], THREE.Material]>) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        if (material === facade) g.setAttribute('uv', new THREE.Float32BufferAttribute(wallUV, 2));
        g.computeVertexNormals();
        real.add(new THREE.Mesh(g, material));
      }
      if (walks.length) {
        const wg = new THREE.BufferGeometry();
        wg.setAttribute('position', new THREE.Float32BufferAttribute(walks, 3));
        const wuv: number[] = [];
        for (let i = 0; i < walks.length; i += 3) wuv.push(walks[i] / 2.2, walks[i + 2] / 2.2);
        wg.setAttribute('uv', new THREE.Float32BufferAttribute(wuv, 2));
        wg.computeVertexNormals();
        real.add(new THREE.Mesh(wg, walkMat));
      }
      if (curbs.length) {
        const cg = new THREE.BufferGeometry();
        cg.setAttribute('position', new THREE.Float32BufferAttribute(curbs, 3));
        const cuv: number[] = [];
        for (let i = 0; i < curbs.length; i += 3) cuv.push((curbs[i] + curbs[i + 2]) / 4, curbs[i + 1] * 2);
        cg.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2));
        cg.computeVertexNormals();
        real.add(new THREE.Mesh(cg, curbMat));
      }
      if (markings.length) {
        const mg = new THREE.BufferGeometry();
        mg.setAttribute('position', new THREE.Float32BufferAttribute(markings, 3));
        mg.computeVertexNormals();
        real.add(new THREE.Mesh(mg, lineMat));
      }
      real.add(props);

      // Pick the widest, clearest boulevard near the center for spawn!
      let bestScore = Infinity;
      for (const seg of segments) {
        const dx = seg.bx - seg.ax, dz = seg.bz - seg.az, len = Math.hypot(dx, dz);
        if (len < 22 || seg.w < 8) continue;
        const x = (seg.ax + seg.bx) * 0.5, z = (seg.az + seg.bz) * 0.5;
        const centerDistance = Math.hypot(x,z);
        if (centerDistance - seg.w*8 - 160 >= bestScore) continue;
        let nearby = 0;
        for (const slot of modelSlots) {
          const ox=slot.x-x, oz=slot.z-z;
          const forward=(ox*dx+oz*dz)/len;
          const lateral=Math.abs(ox*dz-oz*dx)/len;
          if (forward>5 && forward<82 && lateral<36 && ++nearby===5) break;
        }
        const distScore = centerDistance - seg.w*8 - nearby*32;
        if (distScore >= bestScore) continue;
        const clear = [-10, -5, 0, 5, 10].every((d) => !hitsAnyBuilding(x + (dx / len) * d, z + (dz / len) * d, 1.5));
        if (clear) { bestScore = distScore; const dir=seg.direction??1; osmSpawn = { x, z, heading: Math.atan2(dx*dir,dz*dir) }; }
      }
      if (!osmSpawn) {
        for (const seg of segments) {
          const dx = seg.bx - seg.ax, dz = seg.bz - seg.az, len = Math.hypot(dx, dz);
          if (len < 14 || seg.w < 6) continue;
          const x = (seg.ax + seg.bx) * 0.5, z = (seg.az + seg.bz) * 0.5;
          if (!hitsAnyBuilding(x, z, 1.2)) { const dir=seg.direction??1; osmSpawn = { x, z, heading: Math.atan2(dx*dir,dz*dir) }; break; }
        }
      }
      if (!osmSpawn) throw Error('No safe OSM spawn');
      landmarkPos.set(osmSpawn.x, 0, osmSpawn.z);

      // Sort BOTH building modelSlots and sidewalk streetSlots by distance from spawn
      // so the starting neighborhood is 100% dense and rich BEFORE the race begins!
      modelSlots.sort((a, b) => Math.hypot(a.x - osmSpawn!.x, a.z - osmSpawn!.z) - Math.hypot(b.x - osmSpawn!.x, b.z - osmSpawn!.z));
      streetSlots.sort((a, b) => Math.hypot(a.x - osmSpawn!.x, a.z - osmSpawn!.z) - Math.hypot(b.x - osmSpawn!.x, b.z - osmSpawn!.z));

      loadingProgress = 42;
      loadingLabel = 'Chargement des bâtiments et monuments historiques…';

      // Wait for PBR textures so roads/sidewalks/facades look crisp from frame 1
      // Allow model fetches to overlap texture decoding.
      if (disposed) return;

      // Load REAL lightweight GLB buildings (330KB–1.4MB) for ALL 15 OSM cities — zero heavy 5–8MB core stalls!
      const localNames: Record<string, string[]> = {
        paris: ['paris-house-a', 'paris-house-b', 'mansard-house', 'turret-corner-house', 'bakery', 'arcaded-palace', 'hill-town-houses'],
        bruxelles: ['mansard-house', 'bell-gable-house', 'stepped-gable-house', 'turret-corner-house', 'bakery', 'grand-ring-facades'],
        bruges: ['stepped-gable-house', 'bell-gable-house', 'half-timbered-townhouse', 'brick-terrace-houses', 'bakery'],
        dubrovnik: ['dubrovnik-house-a', 'dubrovnik-house-b', 'greek-town-houses', 'arcaded-palace', 'hill-town-houses'],
        marseille: ['hill-town-houses', 'greek-town-houses', 'arcaded-square-range', 'arcade-house', 'pastel-burgher-houses', 'bakery'],
        lisbonne: ['hill-town-houses', 'pastel-burgher-houses', 'arcade-house', 'archway-house', 'bakery', 'red-wooden-houses'],
        istanbul: ['red-wooden-houses', 'arcaded-palace', 'greek-town-houses', 'hill-town-houses', 'archway-house', 'bakery'],
        rotterdam: ['stepped-gable-house', 'brick-warehouse-row', 'brick-terrace-houses', 'pastel-burgher-houses', 'portland-stone-row'],
        miami: ['pastel-burgher-houses', 'arcade-house', 'portland-stone-row', 'apartment-block-01', 'painted-pub-fronts'],
        san_francisco: ['pastel-burgher-houses', 'brick-terrace-houses', 'mansard-house', 'painted-pub-fronts', 'apartment-block-01'],
        new_york: ['brick-terrace-houses', 'brick-warehouse-row', 'portland-stone-row', 'apartment-block-01', 'apartment-block-02'],
        tokyo: ['apartment-block-01', 'apartment-block-02', 'tower-block', 'corner-block'],
      };
      const allBuildingNames = featuredProfile
        ? featuredProfile.buildings
        : localNames[city.id] || ['brick-terrace-houses', 'mansard-house', 'portland-stone-row', 'turret-corner-house', 'apartment-block-01', 'bakery'];
      // Resolve the local selection before assigning any parcels.
      const regionalBuildings: Record<string,string[]> = {
        barcelone:['arcade-house','archway-house','hill-town-houses','turret-corner-house','boulevard-block-row','pastel-burgher-houses','arcaded-square-range','bakery','high-street-shops','office-building'],
        berlin:['grand-ring-facades','half-timbered-townhouse','office-building','tower-block'],
        londres:['brick-terrace-houses','portland-stone-row','brick-warehouse-row','mansard-house'],
        bruxelles:['stepped-gable-house','bell-gable-house','mansard-house','turret-corner-house'],
        bruges:['stepped-gable-house','gabled-canal-houses','bell-gable-house','pastel-burgher-houses'],
        paris:['mansard-house','boulevard-block-row','turret-corner-house','grand-ring-facades'],
        rotterdam:['gabled-canal-houses','brick-warehouse-row','office-building','tower-block'],
        lisbonne:['hill-town-houses','arcade-house','pastel-burgher-houses'],
        marseille:['hill-town-houses','arcade-house','mansard-house'],
        dubrovnik:['archway-house','arcade-house','hill-town-houses'],
        istanbul:['arcade-house','hill-town-houses','archway-house'],
        tokyo:['office-building','tower-block','glass-shopping-arcade'],
        new_york:['brick-warehouse-row','office-building','tower-block'],
        miami:['office-building','tower-block','glass-shopping-arcade'],
        san_francisco:['turret-corner-house','pastel-burgher-houses','office-building']
      };
      const coreBuildingNames = [...new Set([...(regionalBuildings[city.id]??[]),...allBuildingNames])].slice(0, isMobileDevice ? 6 : 14);

      // Use the same geographically appropriate GLB palette in OSM mode.

      const local = (folder:string, file:string) =>
        loadRefreshGlb('BUZZ-GLB-FINAL/' + folder + '/' + file, maxAniso);
      const [coreBuildingScenes, treeScenesA, streetLightGltf, athleteGltf] = await Promise.all([
        Promise.all(coreBuildingNames.map(async(n) => {
          const knownFolders: Record<string,string> = {
            'arcade-house':'13 - Batiments a localiser','archway-house':'13 - Batiments a localiser',
            'hill-town-houses':'13 - Batiments a localiser','turret-corner-house':'13 - Batiments a localiser',
            'boulevard-block-row':'13 - Batiments a localiser','pastel-burgher-houses':'13 - Batiments a localiser',
            'arcaded-square-range':'99 - A identifier','bakery':'99 - A identifier',
            'high-street-shops':'12 - Vegetation','office-building':'13 - Batiments a localiser',
            'grand-ring-facades':'13 - Batiments a localiser','half-timbered-townhouse':'13 - Batiments a localiser',
            'tower-block':'13 - Batiments a localiser','brick-terrace-houses':'11 - Terrasses et mobilier',
            'portland-stone-row':'99 - A identifier','brick-warehouse-row':'13 - Batiments a localiser',
            'mansard-house':'13 - Batiments a localiser','stepped-gable-house':'13 - Batiments a localiser',
            'bell-gable-house':'13 - Batiments a localiser','gabled-canal-houses':'13 - Batiments a localiser',
            'glass-shopping-arcade':'13 - Batiments a localiser'
          };
          if (knownFolders[n]) {
            const direct = await local(knownFolders[n],n).catch(()=>null);
            if(direct)return direct;
          }
          const folders = ['13 - Batiments a localiser','11 - Terrasses et mobilier','99 - A identifier','12 - Vegetation','98 - Doublons identiques a verifier'];
          const existing = await loadRefreshGlb(n,maxAniso,10000).catch(()=>null);
          if(existing)return existing;
          for(const folder of folders){
            const src=await local(folder,n).catch(()=>null);
            if(src)return src;
          }
          return null;
        })),
        cityTreeScenes(city.id, maxAniso),
        loadModelGltf('streetlight').catch(() => null),
        loadModelGltf('athlete').catch(() => null),

      ]);
      if (disposed) return;

      await pbrReadyPromise;
      if (disposed) return;
      loadingProgress = 72;
      loadingLabel = 'Placement des bâtiments, parcs, terrasses et circulation…';

      // Build usable GLB building model list
      type LoadedModel = { src: THREE.Object3D; size: THREE.Vector3; name: string };
      const models: LoadedModel[] = [];
      for (const [modelIndex,src] of coreBuildingScenes.entries()) {
        if (!src) continue;
        const size = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3());
        if (Math.min(size.x, size.y, size.z) > 0.001) models.push({ src, size, name: coreBuildingNames[modelIndex] });
      }
      if (!models.length) console.warn('Aucun bâtiment GLB disponible', city.id);

      // Reserve slots for Hero District Monument + Secondary Monuments + Grand Market Hall, then attach non-blocking!
      const usedLandmarkSlots = new Set<number>();
      // Historic landmarks require a verified OSM footprint and geographic anchor.
      // Do not replace arbitrary buildings near the race spawn with monuments.

      // --- 3) WIRE REAL GLB BUILDING REPLACEMENTS & PRE-INSTANTIATE ALL NEARBY BUILDINGS ---
      if (models.length) {
        const capSlots = isMobileDevice ? 320 : 640;
        const assigned: {x:number; z:number; model:LoadedModel}[] = [];
        for (let i = 0; i < Math.min(modelSlots.length, capSlots); i++) {
          if (usedLandmarkSlots.has(i)) continue;
          const slot = modelSlots[i];
          const candidates = models
            .flatMap((m) =>
              [0, Math.PI / 2].map((angle) => {
                const swap = angle !== 0;
                const sx = slot.w / (swap ? m.size.z : m.size.x);
                const sz = slot.d / (swap ? m.size.x : m.size.z);
                const sy = slot.h / m.size.y;
                let score = Math.max(sx, sy, sz) / Math.max(0.01, Math.min(sx, sy, sz));
                {
                  const compact = Math.min(slot.w,slot.d)<12;
                  const historic = /arcade-house|archway-house|hill-town-houses|pastel-burgher|gable-house|half-timbered|terrace-houses/.test(m.name);
                  const broad = /boulevard-block|office-building|arcaded-square|grand-ring|warehouse-row|tower-block|shopping-arcade/.test(m.name);
                  if(compact && broad)score*=1.65;
                  if(!compact && slot.h>16 && historic)score*=1.35;
                }
                return { m, angle, score };
              }),
            )
            .sort((a, b) => a.score - b.score);
          const neighbors = new Set(assigned.filter(p => Math.hypot(p.x-slot.x,p.z-slot.z)<32).map(p=>p.model));
          const eligible = candidates.filter(c=>c.score <= candidates[0].score*1.6 && !neighbors.has(c.m));
          const ranked = candidates.filter(c=>c.score <= candidates[0].score*1.35);
          const pool = eligible.length ? eligible : ranked;
          const pick = pool.reduce((best,c)=>{
            const cost=(v:typeof c)=>v.score + assigned.filter(p=>p.model===v.m && Math.hypot(p.x-slot.x,p.z-slot.z)<65).length*0.65 + hash(slot.x+models.indexOf(v.m)*17,slot.z)*0.22;
            return cost(c)<cost(best)?c:best;
          },pool[0]);
          assigned.push({x:slot.x,z:slot.z,model:pick.m});
          const create = () => {
            const obj = fitGlbToSlot(pick.m.src, slot.h, slot.w * 0.96, slot.d * 0.96, slot.angle ?? 0, pick.angle, 0, false);
            obj.name = "regional-building";
            {
              const tint = hash(slot.x*1.37,slot.z*0.81);
              obj.traverse(node=>{
                if(!(node instanceof THREE.Mesh))return;
                const vary=(material:THREE.Material)=>{
                  if(!(material instanceof THREE.MeshStandardMaterial))return material;
                  if(!/wall|facade|façade|plaster|stucco|brick|stone|masonry/i.test(material.name))return material;
                  if(material.transparent || /glass|window|metal/i.test(material.name))return material;
                  const copy=material.clone();
                  liveDisposables.push(copy);
                  copy.color.multiplyScalar(0.94+tint*0.09);
                  const warm = ['barcelone','lisbonne','marseille','dubrovnik','miami'].includes(city.id);
                  copy.color.r*=warm ? 1.01+tint*0.025 : 1;
                  copy.color.b*=warm ? 0.97+tint*0.025 : 1;
                  // Preserve authored UVs and maps; improve sampling on large masonry facades.
                  if(city.id==='barcelone' && slot.h>=16){
                    for(const tex of [copy.map,copy.normalMap,copy.roughnessMap,copy.aoMap,copy.bumpMap]){
                      if(!tex)continue;
                      tex.anisotropy=Math.max(tex.anisotropy,Math.min(maxAniso,isMobileDevice?4:16));
                      if(tex.generateMipmaps)tex.minFilter=THREE.LinearMipmapLinearFilter;
                      tex.needsUpdate=true;
                    }
                    copy.metalness=0;
                    copy.roughness=copy.roughnessMap?1:0.83;
                    if(copy.normalMap)copy.normalScale.multiplyScalar(1.2);
                    if(copy.aoMap)copy.aoMapIntensity=1.1;
                    if(copy.bumpMap)copy.bumpScale=Math.max(copy.bumpScale,0.025);
                  }
                  return copy;
                };
                node.material=Array.isArray(node.material)?node.material.map(vary):vary(node.material);
              });
            }
            obj.position.set(slot.x, 0, slot.z);
            enableCityShadows(obj, false);
            return obj;
          };
          detailed.push({ slot, create, active: false });
        }
        // Fast boot: synchronously build ONLY the immediate starting block (distant buildings stream in via 4-tier LOD!)
        const preloadRadius = isMobileDevice ? 85 : 115;
        for (const entry of detailed) {
          const d = Math.hypot(entry.slot.x - osmSpawn.x, entry.slot.z - osmSpawn.z);
          if (d <= preloadRadius) {
            entry.active = true;
            entry.tier = d < 60 ? 0 : 1;
            entry.obj = entry.create();
            enableCityShadows(entry.obj, entry.tier === 0 && !isSoftwareGl);
            showModel(entry.slot.fallback,entry.obj);
            props.add(entry.obj);
          } else {
            entry.tier = d < 350 ? 2 : 3;
            entry.slot.fallback.visible = d < 650;
          }
        }
      }

      // --- 4) DENSE TREES, GREENERY & STREETLIGHTS (guaranteed visible right from the start line!) ---
      const trees: THREE.Object3D[] = [
        ...treeScenesA.filter((t): t is THREE.Object3D => Boolean(t)),
      ];
      const usableSlots = streetSlots.filter((s) => nearest(s.x, s.z) > 0.35 && !hitsAnyBuilding(s.x, s.z, 0.22));
      if (trees.length) {
        const treeCap = isMobileDevice ? 95 : 185;
        const planted: {x:number; z:number}[] = [];
        for (const slot of usableSlots.filter(s => s.tree)) {
          if (planted.length >= treeCap) break;
          // Move beyond the sidewalk, toward the interior of the grass verge.
          const point = [4, 3, 5, 2.5].map(d => ({
            x: slot.x + slot.nx * d, z: slot.z + slot.nz * d
          })).find(p => nearest(p.x,p.z) > 3.5 &&
            !hitsAnyBuilding(p.x,p.z,2.0) &&
            planted.every(q => Math.hypot(p.x-q.x,p.z-q.z) > 5));
          if (!point) continue;
          const h = hash(point.x, point.z);
          const obj = cloneNormalized(trees[planted.length % trees.length], 4.8 + h * 3.4, 0.02, false);
          obj.position.set(point.x, 0, point.z);
          obj.rotation.y = h * Math.PI * 2;
          planted.push(point);
          addStaticCollider(point.x, point.z, 0.65, 'furniture');
          realObstacles.push({ x: point.x, z: point.z, y: 0, radius: 0.48, height: 3.5, kind: 'tree' });
          streetProps.push(obj); props.add(obj);
        }
      }
      if (streetLightGltf) {
        const lampCap = isMobileDevice ? 55 : 105;
        usableSlots.filter((s,i)=>!s.tree && i%5>1)
          .slice(0, lampCap)
          .forEach((slot) => {
            const obj = cloneNormalized(streetLightGltf.scene, 5.2, 0.14, false);
            obj.position.set(slot.x, 0, slot.z);
            obj.rotation.y = Math.atan2(slot.nx, slot.nz);
            streetProps.push(obj); props.add(obj);
          });
      }

      // Load extra vegetation (ferns, grass tufts) & iconic furniture (fountains, red phone box, columns)
      if (featuredProfile) {
        void Promise.all(featuredProfile.vegetationProps.map((v) => loadRefreshGlb(v.file, maxAniso, 10000).then((s) => ({ v, s })))).then((list) => {
          if (disposed) return;
          for (const { v, s } of list) {
            if (!s) continue;
            usableSlots
              .filter((sl) => sl.tree && hash(sl.x * 0.73 + v.height, sl.z * 1.17) > 0.65)
              .slice(0, isMobileDevice ? 20 : 40)
              .forEach((sl, i) => {
                const ox = (hash(sl.x + i, sl.z) - 0.5) * 3.2;
                const oz = (hash(sl.z, sl.x + i) - 0.5) * 3.2;
                const obj = cloneNormalized(s, v.height * (0.85 + hash(i, sl.x) * 0.35), 0.02, false);
                const depth = 4.5 + hash(sl.x + v.height, sl.z) * 2.5;
                const gx = sl.x + sl.nx * depth + ox;
                const gz = sl.z + sl.nz * depth + oz;
                if (nearest(gx, gz) <= 3.5 || hitsAnyBuilding(gx, gz, 0.8) || queryNearbyColliders(gx,gz,1.0).length) return;
                obj.position.set(gx, 0, gz);
                obj.rotation.y = i * 1.7;
                streetProps.push(obj); props.add(obj);
              });
          }
        }).catch(() => {});
        void Promise.all(featuredProfile.furniture.map((it) => loadRefreshGlb(it.file, maxAniso, 10000).then((s) => ({ it, s })))).then((list) => {
          if (disposed) return;
          const furnSpots = usableSlots.filter((sl,i) => !sl.tree && i%5===1);
          list.forEach(({ it, s }, li) => {
            if (!s) return;
            for (let i = 0; i < it.count; i++) {
              const sl = furnSpots[(li * 5 + i * 7) % Math.max(1, furnSpots.length)];
              if (!sl) break;
              const obj = cloneNormalized(s, it.height, 0.14, false);
              obj.position.set(sl.x, 0, sl.z);
              obj.rotation.y = Math.atan2(sl.nx, sl.nz);
              streetProps.push(obj); props.add(obj);
            }
          });
        }).catch(() => {});
      }

      loadingProgress = 86;
      loadingLabel = 'Animation des piétons, terrasses et circulation…';

      // --- 5) LIVING EUROPEAN CITY LAYER (crosswalks, traffic lights, benches, bins, café terraces, cars, buses, cyclists, humans, pets) ---
      const driveSide = (featuredProfile?.driveLeft || city.id==="tokyo") ? -1 : 1; // Londres = LEFT (-1), Barcelone/Berlin = RIGHT (+1)

      // 5a) Zebra crosswalks & working traffic lights
      type Junction = { x: number; z: number; segs: Segment[] };
      const jMap = new Map<string, Junction>();
      for (const seg of segments) {
        for (const [x, z] of [[seg.ax, seg.az], [seg.bx, seg.bz]] as const) {
          const jk = `${Math.round(x / 6)},${Math.round(z / 6)}`;
          let j = jMap.get(jk);
          if (!j) { j = { x, z, segs: [] }; jMap.set(jk, j); }
          j.segs.push(seg);
        }
      }
      const junctions = Array.from(jMap.values())
        .filter((j) => j.segs.length >= 3)
        .sort((a, b) => Math.hypot(a.x - osmSpawn!.x, a.z - osmSpawn!.z) - Math.hypot(b.x - osmSpawn!.x, b.z - osmSpawn!.z));

      const controls = (data.controls??[]) as [number,number,string,number][];
      const signals=controls.filter(c=>c[2]==='traffic_signals');
      const crossings=controls.filter(c=>c[2]==='crossing');
      const zebraPos: number[] = [];
      for (const j of junctions.slice(0, isMobileDevice ? 45 : 90)) {
        for (const seg of j.segs.slice(0, 2)) {
          const dx = seg.bx - seg.ax, dz = seg.bz - seg.az, l = Math.hypot(dx, dz);
          if (l < 8) continue;
          const dir = Math.hypot(seg.ax - j.x, seg.az - j.z) < 6 ? 1 : -1;
          const ux = (dx / l) * dir, uz = (dz / l) * dir;
          const nx = -uz, nz = ux;
          const cx0 = j.x + ux * (seg.w * 0.55 + 1.6), cz0 = j.z + uz * (seg.w * 0.55 + 1.6);
          if(data.osmSource && !crossings.some(c=>Math.hypot(c[0]-cx0,c[1]-cz0)<5)) continue;
          const stripes = Math.max(3, Math.floor(seg.w / 1.1));
          for (let s = 0; s < stripes; s++) {
            const off = -seg.w * 0.42 + (s / Math.max(1, stripes - 1)) * seg.w * 0.84;
            const px = cx0 + nx * off, pz = cz0 + nz * off;
            zebraPos.push(
              px - ux * 1.1 - nx * 0.22, 0.062, pz - uz * 1.1 - nz * 0.22,
              px + ux * 1.1 - nx * 0.22, 0.062, pz + uz * 1.1 - nz * 0.22,
              px - ux * 1.1 + nx * 0.22, 0.062, pz - uz * 1.1 + nz * 0.22,
              px - ux * 1.1 + nx * 0.22, 0.062, pz - uz * 1.1 + nz * 0.22,
              px + ux * 1.1 - nx * 0.22, 0.062, pz + uz * 1.1 - nz * 0.22,
              px + ux * 1.1 + nx * 0.22, 0.062, pz + uz * 1.1 + nz * 0.22,
            );
          }
        }
      }
      if (zebraPos.length) {
        const zg = new THREE.BufferGeometry();
        zg.setAttribute('position', new THREE.Float32BufferAttribute(zebraPos, 3));
        zg.computeVertexNormals();
        const zMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
        liveDisposables.push(zg, zMat);
        props.add(new THREE.Mesh(zg, zMat));
      }

      const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.55, metalness: 0.65 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
      const tlRedMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
      const tlAmberMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
      const tlGreenMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
      const tlOffMat = new THREE.MeshBasicMaterial({ color: 0x262626 });
      const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.4, 6);
      const boxGeo = new THREE.BoxGeometry(0.32, 0.85, 0.28);
      const bulbGeo = new THREE.SphereGeometry(0.09, 6, 6);
      liveDisposables.push(poleMat, headMat, tlRedMat, tlAmberMat, tlGreenMat, tlOffMat, poleGeo, boxGeo, bulbGeo);

      const trafficLights: Array<{ x: number; z: number; phase: number; red: THREE.Mesh; amber: THREE.Mesh; green: THREE.Mesh; grp: THREE.Group }> = [];
      const controlled = data.osmSource ? junctions.filter(j=>signals.some(c=>Math.hypot(c[0]-j.x,c[1]-j.z)<13)) : junctions;
      for (const [ji, j] of controlled.slice(0, isMobileDevice ? 16 : 28).entries()) {
        const s0 = j.segs[0];
        const dx = s0.bx - s0.ax, dz = s0.bz - s0.az, l = Math.hypot(dx, dz) || 1;
        // A junction endpoint can lie on the perpendicular carriageway.
        // Search upstream of the zebra crossing and reject occupied corners.
        const dir = Math.hypot(j.x-s0.ax,j.z-s0.az)<6 ? 1 : -1;
        const ux=dir*dx/l, uz=dir*dz/l;
        const offset=(s0.w/2+1.05)*driveSide;
        const corner = [4,6,8].map(extra=>{
          const along = s0.w*0.55 + extra;
          return {x:j.x+ux*along+uz*offset,z:j.z+uz*along-ux*offset,along};
        }).find(c=>c.along<l && nearest(c.x,c.z)>0.7 && !hitsAnyBuilding(c.x,c.z,0.5)
            && !usableSlots.some(v=>Math.hypot(v.x-c.x,v.z-c.z)<1.4));
        if(!corner) continue;
        const {x:px,z:pz}=corner;
        const g = new THREE.Group();
        g.position.set(px, 0.14, pz);
        g.rotation.y = Math.atan2(ux, uz);
        g.name = "traffic-signal";
        const pole = new THREE.Mesh(poleGeo, poleMat); pole.position.y = 2.2;
        const head = new THREE.Mesh(boxGeo, headMat); head.position.set(0, 4.0, 0.14);
        const red = new THREE.Mesh(bulbGeo, tlRedMat); red.position.set(0, 4.24, 0.29);
        const amber = new THREE.Mesh(bulbGeo, tlAmberMat); amber.position.set(0, 4.0, 0.29);
        const green = new THREE.Mesh(bulbGeo, tlGreenMat); green.position.set(0, 3.76, 0.29);
        g.add(pole, head, red, amber, green);
        props.add(g);
        trafficLights.push({ x: px, z: pz, phase: (ji * 3.1) % 12, red, amber, green, grp: g });
      }
      liveUpdaters.push((_dt, t, p) => {
        for (const tl of trafficLights) {
          const d = Math.hypot(tl.x - p.x, tl.z - p.z);
          tl.grp.visible = d < 240;
          if (!tl.grp.visible) continue;
          const c = (t + tl.phase) % 12;
          tl.red.material = c < 5 ? tlRedMat : tlOffMat;
          tl.green.material = c >= 5 && c < 10.2 ? tlGreenMat : tlOffMat;
          tl.amber.material = c >= 10.2 ? tlAmberMat : tlOffMat;
        }
      });

      // Reserve separate sidewalk positions for larger GLB props.
      const amenities = [
        ['11 - Terrasses et mobilier','cafe-terrace-set',2.5],
        ['09 - Motos et velos','city-bicycles',1.25],
        ['11 - Terrasses et mobilier','terrace-fountain',1.4],
        ['11 - Terrasses et mobilier','city-park-fountain-jets',2.4],
        ['11 - Terrasses et mobilier','wedding-venue-fountain-float',1.15],
      ] as const;
      const vacant = usableSlots.filter((_,i)=>i%5===0);
      // A terrace must be associated with an identified food-service building.
      const cafeFootprints = (data.buildings as number[][][]).filter((_,i)=>{
        const info = (data.buildingInfo?.[i] ?? {}) as Record<string,unknown>;
        return /^(cafe|restaurant|pub|bar|fast_food)$/i.test(String(info.amenity??'')) ||
          /\b(caf[eé]|restaurant|brasserie|bistro|bistrot|pizzeria|pub)\b/i.test(String(info.name??''));
      });
      const cafeDistance = (x:number,z:number) => {
        let best=Infinity;
        for(const polygon of cafeFootprints) for(let i=0;i<polygon.length;i++){
          const a=polygon[i],b=polygon[(i+1)%polygon.length];
          const dx=b[0]-a[0],dz=b[1]-a[1];
          const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
          best=Math.min(best,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));
        }
        return best;
      };
      let placedFountains = 0;
      void (async () => {
        for (const [folder,name,height] of amenities) {
          if (disposed) return;
          const fountain = name.includes('fountain');
          if (fountain && placedFountains >= (isMobileDevice ? 1 : 2)) continue;
          const source = await local(folder,name);
          if (disposed) return;
          if (!source) continue;
          const terrace = name==='cafe-terrace-set';
          const model = cloneNormalized(source,height,fountain ? 0.02 : terrace ? 0.02 : 0.14,false);
          if (fountain && city.id === 'barcelone') {
            model.traverse(node=>{
              if (!(node instanceof THREE.Mesh)) return;
              const adapt = (mat:THREE.Material) => {
                if (!(mat instanceof THREE.MeshStandardMaterial) || mat.transparent || /water|agua|eau|glass|metal|jet/i.test(node.name+' '+mat.name)) return mat;
                if (!/stone|marble|granite|concrete|basin|pedestal|rock|cement|pierre|marmol/i.test(node.name+' '+mat.name)) return mat;
                const copy=mat.clone();
                copy.color.set(0xece9e2);
                copy.roughness=0.48;
                copy.metalness=0;
                if(copy.normalMap)copy.normalScale.set(1.25,1.25);
                if(copy.aoMap)copy.aoMapIntensity=1.1;
                liveDisposables.push(copy);
                return copy;
              };
              node.material=Array.isArray(node.material)?node.material.map(adapt):adapt(node.material);
            });
          }
          const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
          const baseRadius = Math.hypot(size.x,size.z)/2;
          let count = 0;
          for (const slot of vacant) {
            const scale = fountain ? (city.id==='barcelone'?1.15:0.85) + hash(slot.x,slot.z)*0.45 : 1;
            const radius = baseRadius * scale;
            const x = slot.x + slot.nx * radius, z = slot.z + slot.nz * radius;
            if (nearest(x,z)<radius || hitsAnyBuilding(x,z,radius) || queryNearbyColliders(x,z,radius+1).length) continue;
            if (terrace && (nearest(x,z)<radius+1.5 || cafeDistance(x,z)>radius+2 || cafeDistance(x,z)<radius)) continue;
            if (fountain && (nearest(x,z)<radius+4 || hitsAnyBuilding(x,z,radius+4) || queryNearbyColliders(x,z,radius+3).length)) continue;
            const obj=model.clone();
            obj.position.set(x,0,z);
            if (fountain) obj.scale.multiplyScalar(scale);
            if (fountain && source.animations.length) {
              const mixer = new THREE.AnimationMixer(obj);
              for (const clip of source.animations) mixer.clipAction(clip).play();
              liveMixers.push(mixer);
              liveUpdaters.push((dt)=>mixer.update(dt));
            } else if (fountain) {
              const n = isMobileDevice ? 32 : 72;
              const positions = new Float32Array(n * 3);
              const geo = new THREE.BufferGeometry();
              geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
              const mat = new THREE.PointsMaterial({color:0xbce9ff,size:0.045,transparent:true,opacity:0.75,depthWrite:false});
              const spray = new THREE.Points(geo,mat);
              spray.frustumCulled=false;
              obj.add(spray);
              liveDisposables.push(geo,mat);
              liveUpdaters.push((_dt,t)=>{
                for(let j=0;j<n;j++){
                  const u=(t*0.85+j/n)%1;
                  const a=j*2.399963;
                  positions[j*3]=Math.cos(a)*u*Math.min(radius*0.48,0.65);
                  positions[j*3+1]=height*0.65+Math.sin(u*Math.PI)*0.55-u*0.4;
                  positions[j*3+2]=Math.sin(a)*u*Math.min(radius*0.48,0.65);
                }
                geo.attributes.position.needsUpdate=true;
              });
            }
            obj.rotation.y=Math.atan2(slot.nx,slot.nz);
            props.add(obj);
            addStaticCollider(x,z,radius,'furniture');
            if(name==='cafe-terrace-set' && count<(isMobileDevice?1:3)){
              const outfits=['barcelone','miami','lisbonne','marseille','dubrovnik'].includes(city.id)?['woman-in-summer-dress','man-in-polo-shirt','man-in-shorts-and-cap']:['woman-in-denim-jacket','man-in-hoodie','man-in-polo-shirt'];
              void Promise.all(outfits.map(n=>local('07 - Personnages',n).catch(()=>null))).then(actors=>{
                if(disposed)return;
                actors.forEach((source,j)=>{
                  if(!source)return;
                  const angle=j*2.094+hash(x,z);
                  const px=x+Math.cos(angle)*(radius+1.15),pz=z+Math.sin(angle)*(radius+1.15);
                  if(nearest(px,pz)<1.5||hitsAnyBuilding(px,pz,0.5)||queryNearbyColliders(px,pz,0.55).length)return;
                  const actor=cloneNormalized(source,1.65+j*0.055,0.02,false);
                  actor.position.set(px,0,pz);
                  actor.rotation.y=Math.atan2(x-px,z-pz);
                  props.add(actor);
                });
              }).catch(()=>{});
            }
            if (fountain) placedFountains++;
            if (++count >= (fountain ? 1 : (isMobileDevice ? 2 : 5))) break;
          }
        }
      })();

      // Only populate playgrounds explicitly present in the OSM export.
      const playgrounds = (Array.isArray(data.playgrounds) ? data.playgrounds : []) as Array<{x:number;z:number;polygon?:number[][]}>;
      if (playgrounds.length) {
        void (async () => {
          const sources = await Promise.all(['child','woman-in-denim-jacket','man-in-polo-shirt'].map(n=>local('07 - Personnages',n).catch(()=>null)));
          if (disposed || !sources[0]) return;
          const sites = playgrounds.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z))
            .sort((a,b)=>Math.hypot(a.x-osmSpawn!.x,a.z-osmSpawn!.z)-Math.hypot(b.x-osmSpawn!.x,b.z-osmSpawn!.z))
            .slice(0,isMobileDevice?2:6);
          for (const site of sites) {
            for(let j=0;j<4;j++){
              const source=sources[j<2?0:j-1];
              if(!source)continue;
              const angle=j*Math.PI/2+hash(site.x,site.z);
              const x=site.x+Math.cos(angle)*1.6,z=site.z+Math.sin(angle)*1.6;
              if(site.polygon && !inside(x,z,site.polygon))continue;
              if(nearest(x,z)<3 || hitsAnyBuilding(x,z,0.6)||queryNearbyColliders(x,z,0.6).length)continue;
              const actor=cloneNormalized(source,j<2?1.12+j*0.15:1.72,0.02,false);
              actor.position.x=x;actor.position.z=z;
              actor.rotation.y=Math.atan2(site.x-x,site.z-z);
              props.add(actor);
            }
          }
        })().catch(()=>{});
      }

      // Sort driveable segments by distance from spawn so vehicles surround the player immediately!
      const driveableSegs = segments
        .filter((s) => Math.hypot(s.bx - s.ax, s.bz - s.az) > 18 && s.w >= 6.5)
        .sort((a, b) => {
          const da = Math.hypot((a.ax + a.bx) * 0.5 - osmSpawn!.x, (a.az + a.bz) * 0.5 - osmSpawn!.z);
          const db = Math.hypot((b.ax + b.bx) * 0.5 - osmSpawn!.x, (b.az + b.bz) * 0.5 - osmSpawn!.z);
          return da - db;
        });

      const pickSegNearPlayer = (px: number, pz: number, minD: number, maxD: number, fallbackIdx = 0): Segment => {
        const pool = driveableSegs.filter((s) => {
          const d = Math.hypot((s.ax + s.bx) * 0.5 - px, (s.az + s.bz) * 0.5 - pz);
          return d >= minD && d <= maxD;
        });
        if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
        return driveableSegs[fallbackIdx % Math.max(1, driveableSegs.length)];
      };


      // Autonomous moving traffic (cars + police + fire trucks + motorcycles + buses/cabs/trams!)
      type TrafficAgent = {
        obj: THREE.Object3D;
        seg: Segment;
        dir: 1 | -1;
        t: number;
        speed: number;
        maxSpeed: number;
        curYaw: number;
        radius: number;
        isEmergency?: boolean;
        col: CityCollider;
      };
      const trafficAgents: TrafficAgent[] = [];
      const trafficCount = isSoftwareGl ? 5 : isMobileDevice ? 8 : 20;

      const pickNextSeg = (x: number, z: number, exclude: Segment): { seg: Segment; dir: 1 | -1 } | null => {
        const cx = Math.floor(x / 32), cz = Math.floor(z / 32);
        const candidates: Array<{ seg: Segment; dir: 1 | -1 }> = [];
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            for (const s of cells.get(`${cx + i},${cz + j}`) || []) {
              if (s === exclude || s.w < 6) continue;
              if (s.direction!==-1 && Math.hypot(s.ax - x, s.az - z) < 0.3) candidates.push({ seg: s, dir: 1 });
              else if (s.direction!==1 && Math.hypot(s.bx - x, s.bz - z) < 0.3) candidates.push({ seg: s, dir: -1 });
            }
          }
        }
        return candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : null;
      };

      const addTrafficAgent = (obj: THREE.Object3D, seg: Segment, idx: number, maxSpeed: number, radius = 1.42, isEmergency = false) => {
        const dir: 1 | -1 = seg.direction??(idx % 2 === 0 ? 1 : -1);
        const t = 0.2 + ((idx * 0.23) % 0.6);
        const yaw = Math.atan2((seg.bx - seg.ax) * dir, (seg.bz - seg.az) * dir);
        obj.rotation.y = yaw;
        const x=seg.ax+(seg.bx-seg.ax)*t, z=seg.az+(seg.bz-seg.az)*t;
        if(queryNearbyColliders(x,z,radius+2).length || Math.hypot(x-osmSpawn!.x,z-osmSpawn!.z)<10) return;
        obj.position.set(x,0.04,z);
        props.add(obj);
        const col: CityCollider = { x,z, r: radius, kind: 'vehicle' };
        dynamicColliders.push(col);
        trafficAgents.push({ obj, seg, dir, t, speed: maxSpeed, maxSpeed, curYaw: yaw, radius, isEmergency, col });
      };

      // Stream one traffic template at a time after the first frame.
      const spin = new WeakMap<THREE.Object3D, (meters:number) => void>();
      const fleet = [
        ['cars','hot-hatchback'], ['06 - Secours','ambulance'], ['cars','executive-sedan'],
        ['cars','police-car'], ['06 - Secours','fire-engine'], ['cars','city-taxi'],
        ['09 - Motos et velos','street-motorcycle'], ['09 - Motos et velos','city-scooter'],
        ['cars','luxury-suv'], ['cars','desert-performance-pickup'], ['cars','vip-luxury-van'],
        ['cars','grand-tourer'], ['cars','mid-engine-supercar'],
      ];
      void (async () => {
        if (!driveableSegs.length) return;
        for (const [index,[folder,name]] of fleet.entries()) {
          if (trafficAgents.length>=trafficCount) break;
          await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
          if (disposed) return;
          const src = folder==='cars' ? await loadRefreshGlb('cars/'+name,maxAniso) : await local(folder,name);
          if (disposed) return;
          if (!src) continue;
          const template = src.clone();
          const excluded: THREE.Object3D[]=[];
          template.traverse(n=>{if (/^COL_|_LOD[1-9]/i.test(n.name)) excluded.push(n);});
          excluded.forEach(n=>n.removeFromParent());
          const bounds=new THREE.Box3().setFromObject(template);
          const center=bounds.getCenter(new THREE.Vector3());
          template.position.sub(new THREE.Vector3(center.x,bounds.min.y,center.z));
          const radius = Math.min(2.4,bounds.getSize(new THREE.Vector3()).z*0.34);
          const emergency = folder==='06 - Secours' || name==='police-car';
          const copies = !emergency && folder==='cars' && !isMobileDevice ? 2 : 1;
          for(let j=0;j<copies;j++){
            const i=index*2+j;
            if(trafficAgents.length>=trafficCount) return;
            const seg=driveableSegs[(i*3+1)%driveableSegs.length];
            const obj=new THREE.Group();
            obj.name=name;
            obj.add(template.clone());
            const wheels:{node:THREE.Object3D;radius:number}[]=[];
            obj.traverse(n=>{
              if(n instanceof THREE.Mesh) { n.castShadow=!isMobileDevice && !isSoftwareGl; n.receiveShadow=true; }
              if(/^Wheel_(F|R|[0-9])/i.test(n.name)) {
                const r=new THREE.Box3().setFromObject(n).getSize(new THREE.Vector3()).y/2;
                if(r>0.1) wheels.push({node:n,radius:r});
              }
            });
            spin.set(obj,(meters:number)=>{for(const w of wheels) w.node.rotateX(meters/w.radius);});
            addTrafficAgent(obj,seg,i,emergency?10:7.2+i%4,radius,emergency);
          }
        }
      })();


      // London double-decker buses, black cabs & European trams loaded smoothly in background!
      if (featuredProfile?.trafficVehicles.length && driveableSegs.length) {
        void Promise.all(
          featuredProfile.trafficVehicles.map((tv) => loadRefreshGlb(tv.file, maxAniso, 14000).then((s) => ({ tv, s }))),
        ).then((tvLoaded) => {
          if (disposed) return;
          for (const { tv, s } of tvLoaded) {
            if (!s) continue;
            const n = Math.min(isMobileDevice ? 2 : 4, Math.max(2, Math.round(tv.weight * 8)));
            for (let i = 0; i < n; i++) {
              const seg = driveableSegs[(i * 3 + 2) % driveableSegs.length];
              const isBig = tv.file.includes('bus') || tv.file.includes('tram');
              const obj = cloneNormalized(s, isBig ? 4.25 : 1.72, 0.04, false);
              const b = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
              if (b.x > b.z * 1.2) obj.rotation.y = Math.PI / 2;
              const holder = new THREE.Group();
              holder.add(obj);
              addTrafficAgent(holder, seg, i + 5, isBig ? 6.2 : 8.8, isBig ? 2.25 : 1.45);
            }
          }
        }).catch(() => {});
      }

      // Update traffic + emergency beacons + red-light braking + car-following!
      liveUpdaters.push((dt, t, playerPos) => {

        for (const ag of trafficAgents) {
          const sx = ag.seg.ax, sz = ag.seg.az, ex = ag.seg.bx, ez = ag.seg.bz;
          const segLen = Math.max(1, Math.hypot(ex - sx, ez - sz));
          const ux = ((ex - sx) / segLen) * ag.dir;
          const uz = ((ez - sz) / segLen) * ag.dir;
          const laneOff = Math.max(1.2, Math.min(2.6, ag.seg.w * 0.25)) * driveSide;
          const lx = -uz * laneOff, lz = ux * laneOff;
          const px = sx + (ex - sx) * ag.t + lx;
          const pz = sz + (ez - sz) * ag.t + lz;
          const distP = Math.hypot(px - playerPos.x, pz - playerPos.z);

          // Recycle distant traffic back near the player so streets stay busy!
          if (distP > 195 && driveableSegs.length) {
            ag.seg = pickSegNearPlayer(playerPos.x, playerPos.z, 52, 132);
            ag.dir=ag.seg.direction??ag.dir;
            ag.t = ag.dir === 1 ? 0.08 : 0.92;
            ag.col.x = (ag.seg.ax + ag.seg.bx) * 0.5;
            ag.col.z = (ag.seg.az + ag.seg.bz) * 0.5;
            continue;
          }

          let targetSpd = Math.min(ag.maxSpeed,ag.seg.limit??Infinity);
          // 1) Brake gently for player ahead
          const toPx = playerPos.x - px, toPz = playerPos.z - pz;
          const aheadDot = distP > 0.01 ? (toPx * ux + toPz * uz) / distP : 0;
          if (distP < 10.5 && aheadDot > 0.45) targetSpd = 0;
          else if (distP < 20 && aheadDot > 0.4) targetSpd = ag.maxSpeed * 0.35;

          // 2) Brake for other vehicles ahead in the same direction (prevents ghosting!)
          if (targetSpd > 0) {
            for (const other of trafficAgents) {
              if (other === ag) continue;
              const ox = other.col.x - px, oz = other.col.z - pz;
              const od = Math.hypot(ox, oz);
              if (od < 11.5 && od > 0.1 && (ox * ux + oz * uz) / od > 0.72) {
                targetSpd = od < 6.5 ? 0 : Math.min(targetSpd, other.speed * 0.85);
              }
            }
          }

          // 3) Stop at RED traffic lights (emergency vehicles may pass cautiously!)
          if (targetSpd > 0 && !ag.isEmergency && (ag.t > 0.78 || ag.t < 0.22)) {
            for (const tl of trafficLights) {
              if (!tl.grp.visible) continue;
              const c = (t + tl.phase) % 12;
              if (c < 5 && Math.hypot(tl.x - px, tl.z - pz) < 12) {
                const tdx = tl.x - px, tdz = tl.z - pz;
                if ((tdx * ux + tdz * uz) > 1.5) { targetSpd = 0; break; }
              }
            }
          }

          ag.speed += (targetSpd - ag.speed) * Math.min(1, dt * 4.8);
          spin.get(ag.obj)?.(ag.speed*dt);
          ag.t += ((ag.speed * dt) / segLen) * ag.dir;
          if (ag.t > 0.96 || ag.t < 0.04) {
            const jx = ag.t > 0.96 ? ex : sx, jz = ag.t > 0.96 ? ez : sz;
            const next = pickNextSeg(jx, jz, ag.seg);
            if (next) { ag.seg = next.seg; ag.dir = next.dir; ag.t = next.dir === 1 ? 0.05 : 0.95; }
            else if(ag.seg.direction) {
              ag.speed=0;
              ag.t=ag.dir===1?0.96:0.04;
            }
            else { ag.dir = ag.dir === 1 ? -1 : 1; ag.t = Math.max(0.05, Math.min(0.95, ag.t)); }
          }
          const nx = ag.seg.ax + (ag.seg.bx - ag.seg.ax) * ag.t + lx;
          const nz = ag.seg.az + (ag.seg.bz - ag.seg.az) * ag.t + lz;
          if(hitsAnyBuilding(nx,nz,Math.min(1,ag.radius))){
            ag.speed=0;
            ag.t=THREE.MathUtils.clamp(ag.t-ag.dir*0.02,0.04,0.96);
            continue;
          }
          ag.obj.position.set(nx, 0.04, nz);
          ag.col.x = nx;
          ag.col.z = nz;
          const targetYaw = Math.atan2(ux, uz);
          let dy = targetYaw - ag.curYaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          ag.curYaw += dy * Math.min(1, dt * 6);
          ag.obj.rotation.y = ag.curYaw;
        }
      });


      // Stream a small shared wardrobe after the road network is ready.
      type Walker = {
        obj: THREE.Object3D;
        seg: Segment;
        dir: 1 | -1;
        t: number;
        speed: number;
        side: 1 | -1;
        phase: number;
        avoidOffset: number;
        isCrossing?: boolean;
        crossPhase?: number;
        move?:(dt:number,speed:number)=>void;
        companion?:ReturnType<typeof streetActor>;
        lead?:ReturnType<typeof makeLead>;
        speedNow?:number;
        col?: CityCollider;
      };
      const walkers: Walker[] = [];
      const walkSegs = segments
        .filter((s) => Math.hypot(s.bx - s.ax, s.bz - s.az) > 12 && s.kind !== 'motorway' && s.kind !== 'trunk')
        .sort((a, b) => {
          const da = Math.hypot((a.ax + a.bx) * 0.5 - osmSpawn!.x, (a.az + a.bz) * 0.5 - osmSpawn!.z);
          const db = Math.hypot((b.ax + b.bx) * 0.5 - osmSpawn!.x, (b.az + b.bz) * 0.5 - osmSpawn!.z);
          return da - db;
        });

      const humanCount=isMobileDevice?6:people.length
      const dogCount=isMobileDevice?2:dogs.length
      const catCount=isMobileDevice?2:cats.length
      const hydrateWalkers=async()=>{
        if(!walkSegs.length)return
        const count=Math.min(walkSegs.length,isMobileDevice?14:39)
        const densityGrid = new Map<string,number>();
        const cell = 80;
        for (const b of modelSlots) {
          const key = `${Math.floor(b.x/cell)},${Math.floor(b.z/cell)}`;
          densityGrid.set(key,(densityGrid.get(key)??0)+1);
        }
        const ranked = walkSegs.map(seg=>{
          const x=(seg.ax+seg.bx)*0.5,z=(seg.az+seg.bz)*0.5;
          const cx=Math.floor(x/cell),cz=Math.floor(z/cell);
          let density=0;
          for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)density+=densityGrid.get(`${cx+dx},${cz+dz}`)??0;
          const centrality=1/(1+Math.hypot(x-osmSpawn!.x,z-osmSpawn!.z)/450);
          return {seg,score:Math.log1p(density)*2+centrality+hash(x,z)*1.5};
        }).sort((a,b)=>b.score-a.score);
        const selected: Segment[]=[];
        const used=new Set<Segment>();
        const occupiedCells=new Map<string,number>();
        for(const entry of ranked){
          const seg=entry.seg;
          const key=`${Math.floor((seg.ax+seg.bx)*0.5/cell)},${Math.floor((seg.az+seg.bz)*0.5/cell)}`;
          if((occupiedCells.get(key)??0)>=3)continue;
          selected.push(seg);used.add(seg);occupiedCells.set(key,(occupiedCells.get(key)??0)+1);
          if(selected.length>=Math.ceil(count*0.65))break;
        }
        const remaining=walkSegs.filter(seg=>!used.has(seg));
        const extra=count-selected.length;
        for(let j=0;j<extra&&j<remaining.length;j++)selected.push(remaining[Math.floor(j*remaining.length/extra)]);
        for(let i=0;i<selected.length;i++){
          if(disposed)return
          const seg=selected[i]
          const isJogger=i%4!==0 && i%5===2;
          const joggers=['woman-in-tracksuit','man-in-shorts-and-cap','man-in-polo-shirt','man-in-hoodie'];
          const summer=['man-in-polo-shirt','woman-in-summer-dress','man-in-shorts-and-cap','woman-in-dungarees'];
          const warmCities = ['barcelone','miami','lisbonne','marseille','dubrovnik'];
          const coolCities = ['berlin','londres','bruxelles','bruges','rotterdam','san_francisco'];
          const cool = ['man-in-hoodie','woman-in-denim-jacket','older-man-in-cardigan','woman-in-puffer-jacket','woman-in-oversized-sweater (1)','man-in-flannel-shirt (1)'];
          const urban = ['business-woman','business-man (1)','man-with-backpack','woman-in-dungarees','man-in-polo-shirt','woman-in-denim-jacket'];
          const localWardrobe = warmCities.includes(city.id) ? summer : coolCities.includes(city.id) ? cool : urban;
          const person=isJogger ? joggers[Math.floor(i/5)%joggers.length] : i%3!==1 ? localWardrobe[(i+Math.floor(i/3))%localWardrobe.length] : people[i%humanCount];
          const source=await local('07 - Personnages',person)
          if(disposed)return
          const fallback=athleteGltf?.scene
          if(!source && !fallback)continue
          if(!source && fallback && athleteGltf)fallback.animations=athleteGltf.animations
          const actor=streetActor(source??fallback!,1.62+(i%5)*.045,i*.31)
          liveMixers.push(actor.mixer)
          const holder=new THREE.Group()
          holder.add(actor.root)
          const isCrossing = i % 4 === 1;
          const col: CityCollider = { x: (seg.ax + seg.bx) * 0.5, z: (seg.az + seg.bz) * 0.5, r: 0.42, kind: 'pedestrian' };
          dynamicColliders.push(col);
          props.add(holder);
          const walker:Walker={
            move:actor.move,
            obj: holder,
            seg,
            dir: i % 2 === 0 ? 1 : -1,
            t: isCrossing ? 0.14 : 0.15 + ((i * 0.19) % 0.7),
            speed: isJogger ? 2.6 : 1.15 + (i % 4) * 0.18,
            side: i % 2 === 0 ? 1 : -1,
            phase: i,
            avoidOffset: 0,
            isCrossing,
            crossPhase: i * 1.7,
            col,
          }
          holder.visible=false
          walkers.push(walker)
          if(i%4===0 && dogCount>0){
            const [file,height]=dogs[(i/4)%dogCount]
            const pet=await local('08 - Animaux',file)
            if(disposed)return
            if(!pet)continue
            const dog=streetActor(pet,height,i*.24)
            liveMixers.push(dog.mixer)
            const mount=new THREE.Group()
            mount.add(dog.root)
            mount.position.set(.56,0,.38)
            holder.add(mount)
            walker.companion=dog
            walker.lead=makeLead(holder,actor.root,dog.root)
            if(walker.lead)liveDisposables.push(walker.lead)
          }
        }
        for(let i=0;i<(isMobileDevice?4:8);i++){
          if(disposed)return
          const [file,height]=cats[i%catCount]
          const pet=await local('08 - Animaux',file)
          if(disposed)return
          if(!pet)continue
          const cat=streetActor(pet,height,i*.31)
          liveMixers.push(cat.mixer)
          const holder=new THREE.Group()
          holder.add(cat.root)
          holder.visible=false
          props.add(holder)
          walkers.push({obj:holder,move:cat.move,seg:walkSegs[i%walkSegs.length],
            dir:i%2===0?1:-1,t:.25+(i%3)*.2,speed:.58,side:i%2===0?-1:1,phase:i*2.1,avoidOffset:0})
        }
      }
      void hydrateWalkers().catch(error=>console.warn('City pedestrians',error))

      liveUpdaters.push((dt,t,playerPos,playerSpeed)=>{
        const advance=(wk:Walker,speed:number,yaw:number)=>{
          const delta=yaw-wk.obj.rotation.y
          wk.obj.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-11*dt))
          if(!wk.obj.visible)return
          wk.move?.(dt,speed)
          wk.companion?.move(dt,speed)
          wk.lead?.update()
        }
        const occupied: THREE.Vector3[] = [];
        const place = (wk:Walker,x:number,y:number,z:number) => {
          const valid = !hitsAnyBuilding(x,z,0.32) && !occupied.some(p=>Math.hypot(p.x-x,p.z-z)<1.1);
          wk.obj.visible=valid;
          if(valid) {
            wk.obj.position.set(x,y,z);
            occupied.push(wk.obj.position);
          }
          if(wk.col){wk.col.x=valid?x:Infinity;wk.col.z=z;}
        };
        for (const wk of walkers) {
          const sx = wk.seg.ax, sz = wk.seg.az, ex = wk.seg.bx, ez = wk.seg.bz;
          const len = Math.max(1, Math.hypot(ex - sx, ez - sz));
          const ux = (ex - sx) / len, uz = (ez - sz) / len;
          const nx = -uz, nz = ux;
          const danger=Math.min(24,7+Math.abs(playerSpeed)*.48)
          if (wk.isCrossing) {
            const dPCheck = Math.hypot((sx + ex) * 0.5 - playerPos.x, (sz + ez) * 0.5 - playerPos.z);
            if (dPCheck > 165 && walkSegs.length) {
              const near = walkSegs.filter((s) => {
                const sd = Math.hypot((s.ax + s.bx) * 0.5 - playerPos.x, (s.az + s.bz) * 0.5 - playerPos.z);
                return sd >= 28 && sd <= 110;
              });
              if (near.length) wk.seg = near[Math.floor(Math.random() * near.length)];
              continue;
            }
            // Wait naturally on the sidewalk if player car is close, otherwise cross zebra smoothly
            const curCycle = Math.sin((wk.crossPhase ?? 0));
            const curLat = curCycle * (wk.seg.w * 0.52 + 1.0);
            const px = sx + (ex - sx) * wk.t + nx * curLat;
            const pz = sz + (ez - sz) * wk.t + nz * curLat;
            const dP = Math.hypot(px - playerPos.x, pz - playerPos.z);
            const onRoad = Math.abs(curLat) < wk.seg.w * 0.5;
            const shouldPause = dP < Math.max(10.5,danger) && !onRoad;
            const prevCycle = curCycle;
            if (!shouldPause) {
              wk.crossPhase = (wk.crossPhase ?? 0) + dt * (dP < danger ? 0.68 : 0.34);
            }
            const nextLat = Math.sin(wk.crossPhase ?? 0) * (wk.seg.w * 0.52 + 1.0);
            const nxPos = sx + (ex - sx) * wk.t + nx * nextLat;
            const nzPos = sz + (ez - sz) * wk.t + nz * nextLat;
            place(wk,nxPos, Math.abs(nextLat) < wk.seg.w * 0.5 ? 0.05 : 0.14, nzPos);
            const crossDir = Math.sin(wk.crossPhase ?? 0) >= prevCycle ? 1 : -1;
            advance(wk,Math.abs(nextLat-curLat)/Math.max(.001,dt),shouldPause?wk.obj.rotation.y:Math.atan2(nx*crossDir,nz*crossDir));

            continue;
          }
          const dirUx = ux * wk.dir, dirUz = uz * wk.dir;
          const sideDist = wk.seg.w * 0.5 + 0.85 + wk.avoidOffset;
          const px = sx + (ex - sx) * wk.t - uz * sideDist * wk.side;
          const pz = sz + (ez - sz) * wk.t + ux * sideDist * wk.side;
          const dP = Math.hypot(px - playerPos.x, pz - playerPos.z);
          if (dP > 165 && walkSegs.length) {
            const near = walkSegs.filter((s) => {
              const sd = Math.hypot((s.ax + s.bx) * 0.5 - playerPos.x, (s.az + s.bz) * 0.5 - playerPos.z);
              return sd >= 32 && sd <= 115;
            });
            if (near.length) { wk.seg = near[Math.floor(Math.random() * near.length)]; wk.t = 0.2; }
            continue;
          }
          // Smooth step-aside away from approaching vehicle, pause if right beside, resume once passed
          const targetAvoid = dP < danger ? .78 : 0;
          wk.avoidOffset += (targetAvoid - wk.avoidOffset) * Math.min(1, dt * 5.2);
          const pause=!wk.col && Math.sin(t*.65+wk.phase)>.84
          const goal=dP<danger && Math.abs(playerSpeed)>6 ? 2.85 : dP<4 || pause ? 0 : wk.speed
          const spd=wk.speedNow=(wk.speedNow??wk.speed)+(goal-(wk.speedNow??wk.speed))*(1-Math.exp(-6*dt))
          wk.t += ((spd * dt) / len) * wk.dir;
          if(wk.t>.94){wk.dir=-1;wk.t=.94}else if(wk.t<.06){wk.dir=1;wk.t=.06}
          place(wk,px,0.14,pz);
          advance(wk,spd,Math.atan2(dirUx,dirUz));

        }
      });

      // Attach finished city scene cleanly ONCE (zero flicker, zero procedural trash!)
      root.add(real);
      loadingProgress = 100;
      loadingLabel = `${city.name} prête !`;
      ready = true;
    } catch (err) {
      if (disposed) return;
      console.warn('[BUZZ City] OSM map unavailable:', err);
      if (onMapError) {
        onMapError();
      } else {
        fallbackWorld = buildProceduralCityWorld(city, isNight);
        root.add(fallbackWorld.group);
        loadingProgress = 100;
        ready = true;
      }
    }
  })();

  // Compute the street independently of the React overlay.
  let streetTick = 0;
  const updateStreet = (dt: number, x: number, z: number) => {
    streetTick += dt;
    if (streetTick < 0.2 && currentStreetName) return;
    streetTick = 0;
    let best = Infinity, name = '';
    const cx = Math.floor(x / 32), cz = Math.floor(z / 32);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const seg of cells.get(`${cx + i},${cz + j}`) || []) {
          const dx = seg.bx - seg.ax, dz = seg.bz - seg.az;
          const l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - seg.ax) * dx + (z - seg.az) * dz) / l2));
          const d = Math.hypot(x - seg.ax - t * dx, z - seg.az - t * dz);
          if (d < best) { best = d; name = seg.name || ''; }
        }
      }
    }
    currentStreetName = best < 24 ? name : '';
  };

  return {
    group: root,
    get ready() { return ready; },
    get loadingProgress() { return loadingProgress; },
    get loadingLabel() { return loadingLabel; },
    get osmSpawn() { return ready ? osmSpawn : undefined; },
    get obstacles() { return fallbackWorld ? fallbackWorld.obstacles : realObstacles; },
    get buildingBoxes() { return fallbackWorld ? fallbackWorld.buildingBoxes : realBoxes; },
    queryNearbyBuildings: (x, z, r) => (fallbackWorld ? fallbackWorld.buildingBoxes : queryNearbyBuildings(x, z, r)),
    queryNearbyColliders: (x, z, r) => (fallbackWorld ? [] : queryNearbyColliders(x, z, r)),
    nearestRoadPoint: (x, z) => (fallbackWorld ? null : nearestRoadPoint(x, z)),
    get roadGraph() { return ready ? roadGraph : undefined; },
    get currentStreet() { return currentStreetName; },
    landmarkPos,
    heightAt: (x, z) => (fallbackWorld ? fallbackWorld.heightAt(x, z) : 0.04),
    isOnRoad: (x, z) => (fallbackWorld ? fallbackWorld.isOnRoad(x, z) : nearest(x, z) <= 0.65),
    update(dt, t, p, s, h) {
      if (fallbackWorld) { fallbackWorld.update(dt, t, p, s, h); return; }
      if (!ready) return;
      updateStreet(dt, p.x, p.z);
      for (const fn of liveUpdaters) fn(dt, t, p, s);
      // True 4-tier adaptive LOD streaming with speed lookahead, FPS scaling & LRU object cache
      avgDt = avgDt * 0.92 + Math.min(0.1, dt) * 0.08;
      lodTick += dt;
      if (lodTick > 0.14) {
        lodTick = 0;
        if (hasLast) _lodDelta.copy(p).sub(lastPos);
        else _lodDelta.set(0, 0, 0);
        if (_lodDelta.lengthSq() > 0.01) _lodDelta.normalize().multiplyScalar(Math.min(140, Math.abs(s) * 2.8));
        lastPos.copy(p);
        hasLast = true;
        const fpsPerf = THREE.MathUtils.clamp((1 / Math.max(0.008, avgDt)) / 50, 0.65, 1.25);
        const perfScale = (isMobileDevice ? 0.85 : 1.0) * fpsPerf;
        const lod0Dist = 60 * perfScale;
        const lod1Dist = 150 * perfScale;
        const lod2Dist = 350 * perfScale;
        const maxHorizon = 650 * perfScale;
        // Static sidewalk objects share geometry. Skip whole subtrees outside
        // the local district, with separate entry/exit thresholds.
        for (const object of streetProps) {
          const d2=(object.position.x-p.x)**2+(object.position.z-p.z)**2;
          const range=(isMobileDevice ? 105 : 200)+(object.visible ? 28 : 0);
          object.visible=d2<range*range;
        }
        const maxSwaps = isMobileDevice ? 4 : 6;
        const now = performance.now();
        let changes = 0;
        for (let idx = 0; idx < detailed.length; idx++) {
          const entry = detailed[idx];
          const { slot } = entry;
          const d = Math.min(Math.hypot(slot.x - p.x, slot.z - p.z), Math.hypot(slot.x - p.x - _lodDelta.x, slot.z - p.z - _lodDelta.z));
          const threshold = (tier:number, distance:number) => distance + ((entry.tier ?? 3)<=tier ? 10 : -10);
          const targetTier = d < threshold(0,lod0Dist) ? 0 : d < threshold(1,lod1Dist) ? 1 : d < threshold(2,lod2Dist) ? 2 : 3;
          if (!entry.active) slot.fallback.visible = d < maxHorizon;
          if (targetTier !== entry.tier && changes < maxSwaps) {
            changes++;
            entry.tier = targetTier;
            if (targetTier === 0 || targetTier === 1) {
              if (!entry.obj) {
                const cached = lodCache.get(idx);
                if (cached) {
                  lodCache.delete(idx);
                  entry.obj = cached.obj;
                } else {
                  entry.obj = entry.create();
                }
                props.add(entry.obj);
              }
              enableCityShadows(entry.obj, targetTier === 0 && !isSoftwareGl);
              entry.active = true;
              showModel(slot.fallback,entry.obj);
            } else {
              if (entry.obj) {
                props.remove(entry.obj);
                lodCache.set(idx, { obj: entry.obj, lastUsed: now });
                entry.obj = undefined;
                while (lodCache.size > MAX_LOD_CACHE) {
                  const oldestIdx = lodCache.keys().next().value;
                  if (oldestIdx === undefined) break;
                  const old = lodCache.get(oldestIdx);
                  if (old) {
                    old.obj.traverse((o) => {
                      if (o instanceof THREE.Mesh && !o.userData?.__sharedGeo) o.geometry.dispose();
                    });
                  }
                  lodCache.delete(oldestIdx);
                }
              }
              entry.active = false;
              slot.fallback.visible = d < maxHorizon;
            }
          }
        }
      }
    },
    dispose() {
      disposed = true;
      controller.abort();
      for (const rec of lodCache.values()) {
        rec.obj.traverse((o) => {
          if (o instanceof THREE.Mesh && !o.userData?.__sharedGeo) o.geometry.dispose();
        });
      }
      lodCache.clear();
      for (const mx of liveMixers) mx.stopAllAction();
      for (const fn of liveCleanups) fn();
      liveDisposables.forEach((d) => d.dispose());
      fallbackWorld?.dispose();
      real.remove(props);
      streetProps.length=0;
      props.clear();
      real.traverse((o) => {
        if (o instanceof THREE.Mesh && !o.userData?.__sharedGeo) {
          o.geometry.dispose();
        }
      });
      roadMat.dispose();
      walkMat.dispose();
      curbMat.dispose();
      lineMat.dispose();
      groundMat.dispose();
      gravelMat.dispose();
      shopTex.dispose();
      shopMat.dispose();
      facadeTex.dispose();
      facadeRoughTex.dispose();
      facadeEmitTex.dispose();
      facade.dispose();
      roof.dispose();
      root.clear();
    },
  };
}

export function buildOpenCityWorld(city: CityDefinition, isNight: boolean, onMapError?: () => void): OpenCityWorld {
  const supported = new Set(['barcelone', 'berlin', 'bruges', 'bruxelles', 'dubrovnik', 'istanbul', 'lisbonne', 'londres', 'marseille', 'miami', 'new_york', 'paris', 'rotterdam', 'san_francisco', 'tokyo']);
  if (onMapError || supported.has(city.id)) return buildOsmCityWorld(city, isNight, onMapError);
  return buildProceduralCityWorld(city, isNight);
}
