import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { CityDefinition, LandmarkStyle } from './raceCities';
import type { TrackObstacle } from './trackBuilder';
import { applyPbrToMaterial, loadModelGltf, type ModelKey } from './assetLoader';
import {
  createArchitecturalFacadeMaterials,
  createConcretePbrMaterial,
  createSidewalkPavingMaterial,
} from './buildingMaterials';
import { buildTrafficGlbCar, prepareDetailedCar } from './raceVehicles';

const BLOCK_SIZE = 96; // Distance between avenue centerlines
const ROAD_WIDTH = 18; // Wide 2-way avenue with generous drift space
const STREAM_RADIUS = 2; // 5x5 rolling chunks around the car (~480m × 480m active)

export interface BuildingBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface OpenCityWorld {
  group: THREE.Group;
  osmSpawn?: {x:number;z:number;heading:number};
  obstacles: TrackObstacle[];
  buildingBoxes: BuildingBox[];
  landmarkPos: THREE.Vector3;
  heightAt: (x: number, z: number) => number;
  isOnRoad: (x: number, z: number) => boolean;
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
  void applyPbrToMaterial(roadMat, 'asphalt', { repeatX: 6, repeatY: 2, tint: 0xffffff, roughness: 0.92, anisotropy: 8, isAlive: () => !disposed });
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
  const planterGeo = new THREE.BoxGeometry(2.3, 0.32, 2.3);
  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.82, 8);

  // Determine city vegetation species (real GLB models!)
  const isPalmCity = ['barcelona', 'miami', 'lisbon', 'marseille', 'dubrovnik'].includes(city.id);
  const treeKeys: ModelKey[] = isPalmCity
    ? ['palm_tree_1', 'birch_tree_1']
    : ['birch_tree_1', 'pine_tree_1', 'pine_tree_3'];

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
        const inst = cloneNormalized(src, (isPalmCity ? 8.2 : 7.0) * slot.scale, 0.28, false);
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
  const districtNames: Record<string, string> = { paris: 'paris-montmartre-hill', san_francisco: 'san-francisco-hill-district', dubrovnik: 'dubrovnik-walled-town' };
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
        const tx = bx + sx * edge;
        const tz = bz + sz * edge;
        const seed = hash2D(cx * 7 + sx, cz * 11 + sz);

        // Stone planter box on sidewalk (real GLB tree & bush drop right inside!)
        const planter = new THREE.Mesh(planterGeo, foundMat);
        planter.position.set(tx, 0.17, tz);
        cGrp.add(planter);

        propSlots.push({
          x: tx,
          y: 0.28,
          z: tz,
          rotY: seed * Math.PI * 2,
          scale: 0.92 + seed * 0.24,
          kind: 'tree',
        });
        propSlots.push({
          x: tx + sx * 1.15,
          y: 0.24,
          z: tz - sz * 1.15,
          rotY: seed * Math.PI,
          scale: 0.85 + seed * 0.3,
          kind: 'bush',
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

  function ensureChunksAround(px: number, pz: number) {
    const pcx = Math.round(px / BLOCK_SIZE);
    const pcz = Math.round(pz / BLOCK_SIZE);
    let changed = false;

    for (const [key, entry] of chunks.entries()) {
      if (Math.abs(entry.cx - pcx) > STREAM_RADIUS || Math.abs(entry.cz - pcz) > STREAM_RADIUS) {
        group.remove(entry.group);
        chunks.delete(key);
        changed = true;
      }
    }
    for (let cx = pcx - STREAM_RADIUS; cx <= pcx + STREAM_RADIUS; cx++) {
      for (let cz = pcz - STREAM_RADIUS; cz <= pcz + STREAM_RADIUS; cz++) {
        const key = `${cx},${cz}`;
        if (!chunks.has(key)) {
          chunks.set(key, buildChunk(cx, cz));
          changed = true;
        }
      }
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
  const shirtCols = [0xef4444, 0x2563eb, 0x10b981, 0xf59e0b, 0x7c3aed, 0xf1f5f9, 0xec4899, 0x0d9488];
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
      const box = new THREE.Box3().setFromObject(cloned);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const height = 1.72 + (i % 5) * 0.04;
      const scale = sz.y > 0.2 ? height / sz.y : 0.96;
      cloned.scale.multiplyScalar(scale);
      cloned.position.y += 0.14; // Stand cleanly on sidewalk curb

      const bodyMat = new THREE.MeshStandardMaterial({ color: pd.shirtHex, roughness: 0.62, metalness: 0.08 });
      const jointMat = new THREE.MeshStandardMaterial({ color: pd.pantsHex, roughness: 0.68, metalness: 0.12 });
      disposables.push(bodyMat, jointMat);

      let meshIdx = 0;
      cloned.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.userData.__sharedGeo = true;
          m.material = meshIdx === 0 ? bodyMat : jointMat;
          m.castShadow = false;
          m.receiveShadow = true;
          meshIdx++;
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

  // Stream ALL real GLB assets asynchronously (buildings, trees, bush, lamp, cone, athlete, traffic cars)
  const urbanLoader = new GLTFLoader();
  const commonBuildings = ['apartment-block-01', 'apartment-block-02', 'corner-block', 'tower-block'];
  const localBuildings = city.id === 'paris' ? ['paris-house-a', 'paris-house-b'] : city.id === 'dubrovnik' ? ['dubrovnik-house-a', 'dubrovnik-house-b'] : [];
  const urbanNames = [...localBuildings, ...commonBuildings];
  void Promise.allSettled(urbanNames.map(name => urbanLoader.loadAsync(`/assets/models/refresh/${name}.glb`))).then(results => {
    if (disposed) return;
    glbCache.buildings = results.flatMap(result => result.status === 'fulfilled' ? [result.value.scene] : []);
    for (const chunk of chunks.values()) populateChunkBuildings(chunk);
  });
  void Promise.allSettled([
    ...treeKeys.map((k) =>
      loadModelGltf(k).then((g) => {
        glbCache.trees.push(g.scene);
      }).catch((err) => {
        console.error(`[BUZZ City] Impossible de charger l'arbre /assets/models/${k}.glb :`, err);
      }),
    ),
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

// OSM stage 1: real road network, with procedural fallback on download failure.
export function buildOsmCityWorld(city: CityDefinition, isNight: boolean): OpenCityWorld {
  const world = buildProceduralCityWorld(city, isNight);
  const root = new THREE.Group(); root.add(world.group);
  const real = new THREE.Group();
  let ready = false, disposed = false;
  let osmSpawn: OpenCityWorld["osmSpawn"];
  type Segment = { ax:number; az:number; bx:number; bz:number; w:number };
  const segments: Segment[] = [];
  const realBoxes: BuildingBox[] = [];
  const realObstacles: TrackObstacle[] = [];
  const facade = new THREE.MeshStandardMaterial({color:0xb5aea0,roughness:.88});
  const roof = new THREE.MeshStandardMaterial({color:0x66615d,roughness:.95});
  const cells = new Map<string, Segment[]>();
  const mat = new THREE.MeshStandardMaterial({color:city.palette.road, roughness:0.92, side:THREE.DoubleSide});
  const groundMat = new THREE.MeshStandardMaterial({color:0x77766b, roughness:1});
  const walkMat = new THREE.MeshStandardMaterial({color:0xaaa79e,roughness:.95,side:THREE.DoubleSide});
  const lineMat = new THREE.MeshStandardMaterial({color:0xe8e5d7,roughness:.8,side:THREE.DoubleSide});
  const props=new THREE.Group();
  const controller = new AbortController();
  const key = city.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_');
  const aliases: Record<string,string> = {barcelona:'barcelone',brussels:'bruxelles',brugge:'bruges',lisbon:'lisbonne',london:'londres'};
  const nearest = (x:number,z:number) => {
    let best = Infinity; const cx=Math.floor(x/32), cz=Math.floor(z/32);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(const s of cells.get(`${cx+i},${cz+j}`) || []) {
      const dx=s.bx-s.ax,dz=s.bz-s.az; const t=Math.max(0,Math.min(1,((x-s.ax)*dx+(z-s.az)*dz)/(dx*dx+dz*dz)));
      best=Math.min(best,Math.hypot(x-s.ax-t*dx,z-s.az-t*dz)-s.w/2);
    } return best;
  };
  void fetch(`/assets/maps/${city.id || aliases[key] || key}.json`,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error(`OSM ${r.status}`);return r.json();}).then(data=>{
    if(disposed)return;
    const vertices:number[]=[];
    const walks:number[]=[], markings:number[]=[];
    const streetSlots: {x:number;z:number;tree:boolean}[]=[];
    const strip=(out:number[],ax:number,az:number,bx:number,bz:number,lo:number,hi:number,y:number)=>{
      const l=Math.hypot(bx-ax,bz-az);if(l<.01)return;
      const nx=-(bz-az)/l,nz=(bx-ax)/l;
      out.push(ax+nx*lo,y,az+nz*lo,ax+nx*hi,y,az+nz*hi,bx+nx*lo,y,bz+nz*lo,bx+nx*lo,y,bz+nz*lo,ax+nx*hi,y,az+nz*hi,bx+nx*hi,y,bz+nz*hi);
    };
    const widths:Record<string,number>={motorway:14,trunk:12,primary:10,secondary:9,tertiary:8,residential:6,service:4,unclassified:6,living_street:5};
    for(const [kind,points] of data.roads as [string,number[][]][]) {
      const w=widths[kind] || 5;
      for(let i=1;i<points.length;i++) {
        const [ax,az]=points[i-1], [bx,bz]=points[i]; const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz); if(len<0.01)continue;
        const nx=-dz/len*w/2,nz=dx/len*w/2;
        vertices.push(ax+nx,.035,az+nz,ax-nx,.035,az-nz,bx+nx,.035,bz+nz,bx+nx,.035,bz+nz,ax-nx,.035,az-nz,bx-nx,.035,bz-nz);
        if(!['motorway','trunk','service'].includes(kind)){
          strip(walks,ax,az,bx,bz,w/2,w/2+1.6,.12);
          strip(walks,ax,az,bx,bz,-w/2-1.6,-w/2,.12);
          if(w>=6)for(let d=2;d+3<len;d+=9)strip(markings,ax+dx*d/len,az+dz*d/len,ax+dx*(d+3)/len,az+dz*(d+3)/len,-.065,.065,.05);
          if(len>18 && streetSlots.length<180)streetSlots.push({x:(ax+bx)/2-dz/len*(w/2+1.15),z:(az+bz)/2+dx/len*(w/2+1.15),tree:streetSlots.length%3!==0});
        }
        const s={ax,az,bx,bz,w};segments.push(s);
        for(let x=Math.floor((Math.min(ax,bx)-w)/32);x<=Math.floor((Math.max(ax,bx)+w)/32);x++)for(let z=Math.floor((Math.min(az,bz)-w)/32);z<=Math.floor((Math.max(az,bz)+w)/32);z++){const k=`${x},${z}`;const a=cells.get(k)||[];a.push(s);cells.set(k,a);}
      }
    }
    if(!segments.length)throw Error('OSM empty');
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();real.add(new THREE.Mesh(geo,mat));
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),groundMat);ground.rotation.x=-Math.PI/2;real.add(ground);
    // Extrude actual OSM footprints. Heights are estimates, not OSM measurements.
    const walls:number[] = [], roofs:number[] = [];
    for (const raw of data.buildings as number[][][]) {
      const pts = raw.filter(p=>p.length>=2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if(pts.length>3 && pts[0][0]===pts[pts.length-1][0] && pts[0][1]===pts[pts.length-1][1])pts.pop();
      if(pts.length<3)continue;
      const minX=Math.min(...pts.map(p=>p[0])),maxX=Math.max(...pts.map(p=>p[0]));
      const minZ=Math.min(...pts.map(p=>p[1])),maxZ=Math.max(...pts.map(p=>p[1]));
      if(maxX-minX<1 || maxZ-minZ<1)continue;
      const h=6+Math.abs(Math.sin(minX*12.9898+minZ*78.233))*12;
      const contour=pts.map(p=>new THREE.Vector2(p[0],p[1]));
      const triangles=THREE.ShapeUtils.triangulateShape(contour,[]);
      if(!triangles.length)continue;
      for(const tri of triangles)for(const i of tri){const p=pts[i];roofs.push(p[0],h,p[1]);}
      for(let i=0;i<pts.length;i++){
        const [a,b]=pts[i], [c,d]=pts[(i+1)%pts.length];
        walls.push(a,0,b,c,0,d,a,h,b,a,h,b,c,0,d,c,h,d);
      }
      // Conservative collision approximation, not exact polygon collision.
      realBoxes.push({minX,maxX,minZ,maxZ});
    }
    facade.side=roof.side=THREE.DoubleSide;
    for(const [positions,material] of [[walls,facade],[roofs,roof]] as [number[],THREE.Material][]){
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();real.add(new THREE.Mesh(g,material));
    }
    for(const [positions,material] of [[walks,walkMat],[markings,lineMat]] as [number[],THREE.Material][]){
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();real.add(new THREE.Mesh(g,material));
    }
    real.add(props);
    for(const [tree,key] of [[true,'birch_tree_1'],[false,'streetlight']] as [boolean,ModelKey][]){
      void loadModelGltf(key).then(g=>{if(disposed)return;
        const bounds=new THREE.Box3().setFromObject(g.scene);const size=bounds.getSize(new THREE.Vector3());const scale=(tree?6:5)/Math.max(size.y,.01);
        for(const slot of streetSlots){if(slot.tree!==tree || nearest(slot.x,slot.z)<.65 || realBoxes.some(b=>slot.x>b.minX&&slot.x<b.maxX&&slot.z>b.minZ&&slot.z<b.maxZ))continue;
          const obj=g.scene.clone(true);obj.scale.multiplyScalar(scale);obj.position.set(slot.x,.12-bounds.min.y*scale,slot.z);props.add(obj);
        }
      }).catch(e=>console.warn('OSM street asset',e));
    }
    // Pick a clear straight road with room for both car and chase camera.
    let best=Infinity;
    for(const seg of segments){
      const dx=seg.bx-seg.ax,dz=seg.bz-seg.az,len=Math.hypot(dx,dz);
      if(len<18||seg.w<6)continue;
      const x=(seg.ax+seg.bx)/2,z=(seg.az+seg.bz)/2;
      const score=Math.hypot(x,z);if(score>=best)continue;
      const clear=[-8,-4,0,4].every(d=>!realBoxes.some(b=>x+dx/len*d>b.minX-2&&x+dx/len*d<b.maxX+2&&z+dz/len*d>b.minZ-2&&z+dz/len*d<b.maxZ+2));
      if(clear){best=score;osmSpawn={x,z,heading:Math.atan2(dx,dz)};}
    }
    if(!osmSpawn)throw Error('No safe OSM spawn');
    root.remove(world.group);world.dispose();root.add(real);ready=true;
  }).catch(e=>{if(!disposed)console.warn('OSM fallback',e);});
  return {group:root, get osmSpawn(){return ready?osmSpawn:undefined;}, get obstacles(){return ready?realObstacles:world.obstacles;},get buildingBoxes(){return ready?realBoxes:world.buildingBoxes;},landmarkPos:world.landmarkPos,
    heightAt:(x,z)=>ready?.04:world.heightAt(x,z),isOnRoad:(x,z)=>ready?nearest(x,z)<=.5:world.isOnRoad(x,z),
    update(dt,t,p,s,h){if(!ready)world.update(dt,t,p,s,h);},dispose(){disposed=true;controller.abort();if(!ready)world.dispose();real.remove(props);props.clear();real.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});walkMat.dispose();lineMat.dispose();mat.dispose();groundMat.dispose();facade.dispose();roof.dispose();root.clear();}};
}
export function buildOpenCityWorld(city: CityDefinition, isNight: boolean): OpenCityWorld {
  const supported = new Set(['barcelone','berlin','bruges','bruxelles','dubrovnik','istanbul','lisbonne','londres','marseille','miami','new_york','paris','rotterdam','san_francisco','tokyo']);
  return supported.has(city.id) ? buildOsmCityWorld(city,isNight) : buildProceduralCityWorld(city,isNight);
}
