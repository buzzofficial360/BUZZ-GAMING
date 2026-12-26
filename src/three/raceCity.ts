import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadModelGltf } from './assetLoader';
import {
  createArchitecturalFacadeMaterials,
  createConcretePbrMaterial,
  createSidewalkPavingMaterial,
} from './buildingMaterials';
import type { BuiltSplineTrack, TrackObstacle } from './trackBuilder';

type Frame = BuiltSplineTrack['samples'][number];
type Site = { p: THREE.Vector3; angle: number; w: number; d: number; h: number; kind: number; side: number };
type Batch = { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[] };

export interface RaceCityController {
  update: (dt: number, elapsed: number, playerPos?: THREE.Vector3, playerSpeed?: number) => void;
  dispose: () => void;
}

type PedActor = {
  baseX: number;
  baseY: number;
  baseZ: number;
  yaw: number;
  hScale: number;
  phase: number;
  cheering: boolean;
  skinIdx: number;
  shirtIdx: number;
  hairIdx: number;
  hasCap: boolean;
  // Dynamic launch/jump state (never blocks or slows cars!)
  airborne: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  vrx: number;
  vrz: number;
  cooldown: number;
};

let sharedPavingTex: THREE.Texture | null = null;
function getCityPavingTexture(): THREE.Texture | null {
  if (typeof window === 'undefined') return null;
  if (sharedPavingTex) return sharedPavingTex;
  try {
    const loader = new THREE.TextureLoader();
    const tex = loader.load('/assets/aistudio/paving-buzz_224a6af2.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    sharedPavingTex = tex;
    return tex;
  } catch {
    return null;
  }
}

export function buildRaceCity(
  group: THREE.Group,
  samples: Frame[],
  length: number,
  halfWidth: number,
  variant: number,
  night: boolean,
  terrainY: number,
  surface: (y: number, l: number, x?: number, z?: number) => number,
  obstacles: TrackObstacle[],
  isAlive: () => boolean,
  low: boolean,
): RaceCityController {
  const wide = typeof window !== 'undefined' && window.innerWidth >= 1050;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const sphere = new THREE.SphereGeometry(1, 12, 8);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const mat = (color: number, roughness = 0.8, metalness = 0, emit = 0) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive: emit,
      emissiveIntensity: night ? 0.65 : 0,
    });
  const cityDisposables: Array<{ dispose: () => void }> = [];
  const facadeMats = createArchitecturalFacadeMaterials(night, cityDisposables, isAlive);
  const concretePlinthMat = createConcretePbrMaterial(3, 2, 0x8f8a82, isAlive);
  const plaster = facadeMats;
  const roofM = [
    createConcretePbrMaterial(2, 2, 0x6b3a2e, isAlive),
    createConcretePbrMaterial(2, 2, 0x44484e, isAlive),
    createConcretePbrMaterial(2, 2, 0x6e5140, isAlive),
  ];
  const windowM = mat(night ? 0xfde68a : 0x52768d, 0.12, 0.72, night ? 0xd98a36 : 0);
  const frameM = mat(0x283038, 0.45, 0.55);
  const stone = concretePlinthMat;
  const door = mat(0x4a3b2d, 0.78, 0.08);
  const walk = createSidewalkPavingMaterial(1, 1, cityDisposables, 8);
  const black = mat(0x262a30, 0.55, 0.35);
  const green = mat(0x465b41, 0.88, 0.02);
  const wood = mat(0x6c4f3b, 0.86, 0.04);
  const dummy = new THREE.Object3D();
  const batches = new Map<string, Batch>();

  function part(
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    p: THREE.Vector3,
    scale: THREE.Vector3,
    a = 0,
    rx = 0,
    rz = 0,
  ) {
    const key = geo.uuid + m.uuid;
    let b = batches.get(key);
    if (!b) {
      b = { geo, mat: m, matrices: [] };
      batches.set(key, b);
    }
    dummy.position.copy(p);
    dummy.scale.copy(scale);
    dummy.rotation.set(rx, a, rz, 'YXZ');
    dummy.updateMatrix();
    b.matrices.push(dummy.matrix.clone());
  }

  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  function local(site: Site, x: number, y: number, z: number) {
    return v(x, y, z).applyAxisAngle(v(0, 1, 0), site.angle).add(site.p);
  }

  const sites: Site[] = [];
  const sh = new THREE.Shape();
  sh.moveTo(-0.5, 0);
  sh.lineTo(0.5, 0);
  sh.lineTo(0, 1);
  sh.closePath();
  const gable = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false });
  gable.translate(0, 0, -0.5);

  function free(p: THREE.Vector3, w: number, d: number, a: number, margin: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let i = 0; i < samples.length; i += 2) {
      const q = samples[i].pos;
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      if (Math.hypot(Math.max(0, Math.abs(c * dx - s * dz) - w / 2), Math.max(0, Math.abs(s * dx + c * dz) - d / 2)) < halfWidth + margin) {
        return false;
      }
    }
    return !sites.some((t) => Math.hypot(t.p.x - p.x, t.p.z - p.z) < Math.min(Math.hypot(t.w, t.d) + Math.hypot(w, d), 38) * 0.43);
  }

  const n = Math.max(12, Math.floor(length / (low ? 34 : 24)));
  const towerSites: Site[][] = [[], [], []];
  const shopCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let signM = mat(0x32564a);
  const signLabels = ['CAFÉ • MARKET', 'GARAGE GT', 'BISTRO • BAR', 'HÔTEL ROYAL'];
  const signColors = ['#1f3d38', '#1e293b', '#4a1d24', '#1d2d50'];
  const signMats: THREE.Material[] = [];
  if (shopCanvas) {
    for (let sIdx = 0; sIdx < signLabels.length; sIdx++) {
      const sc = document.createElement('canvas');
      sc.width = 512;
      sc.height = 128;
      const c = sc.getContext('2d')!;
      c.fillStyle = signColors[sIdx];
      c.fillRect(0, 0, 512, 128);
      c.strokeStyle = '#f5d08a';
      c.lineWidth = 6;
      c.strokeRect(6, 6, 500, 116);
      c.fillStyle = '#fff5e1';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold 50px Arial';
      c.fillText(signLabels[sIdx], 256, 65);
      const tex = new THREE.CanvasTexture(sc);
      tex.colorSpace = THREE.SRGBColorSpace;
      signMats.push(
        new THREE.MeshStandardMaterial({
          map: tex,
          color: 0xffffff,
          roughness: 0.55,
          emissive: night ? 0x6b5d3f : 0,
          emissiveIntensity: night ? 0.55 : 0,
        }),
      );
    }
  } else {
    signMats.push(signM);
  }

  function house(t: Site, index: number) {
    const w = t.w;
    const d = t.d;
    const h = t.h;
    const m = plaster[index % plaster.length];
    const roof = roofM[index % roofM.length];
    const add = (
      g: THREE.BufferGeometry,
      ma: THREE.Material,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      rz = 0,
    ) => part(g, ma, local(t, x, y, z), v(sx, sy, sz), t.angle, 0, rz);
    // Deep foundation plinth grounded solidly into terrain so houses never float on slopes
    add(box, stone, 0, -1.65, 0, w + 0.35, 3.8, d + 0.35);
    add(box, m, 0, h / 2, 0, w, h, d);
    add(box, stone, 0, 0.24, 0, w + 0.12, 0.48, d + 0.12);
    const rise = Math.min(3.1, w * 0.26);
    const slant = Math.hypot(w / 2 + 0.4, rise);
    const tilt = Math.atan2(rise, w / 2 + 0.4);
    add(gable, m, 0, h, 0, w, rise, d);
    for (const s of [-1, 1]) add(box, roof, s * (w / 4 + 0.2), h + rise / 2, 0, slant, 0.19, d + 0.65, -s * tilt);
    add(box, roof, 0, h + rise + 0.08, 0, 0.18, 0.20, d + 0.72);
    add(box, m, w * 0.29, h + rise * 0.72, -d * 0.24, 0.62, 1.58, 0.69);
    add(box, stone, w * 0.29, h + rise * 0.72 + 0.82, -d * 0.24, 0.82, 0.16, 0.9);
    const face = d / 2 + 0.075;
    add(box, door, 0, 1.20, face, 1.12, 2.38, 0.12);
    add(box, frameM, 0, 2.43, face, 1.34, 0.16, 0.24);
    add(box, stone, 0, 0.14, face + 0.38, 1.65, 0.25, 0.78);
    const floors = Math.max(1, Math.floor((h - 0.7) / 2.7));
    for (let f = 0; f < floors; f++) {
      for (const sx of [-1, 1]) {
        const x = sx * w * 0.28;
        const y = 1.6 + f * 2.7;
        add(box, frameM, x, y, face, 1.34, 1.54, 0.12);
        add(box, windowM, x, y, face + 0.08, 1.12, 1.28, 0.07);
        add(box, frameM, x, y, face + 0.14, 0.06, 1.3, 0.04);
        add(box, stone, x, y - 0.82, face + 0.18, 1.55, 0.12, 0.34);
      }
    }
    if (index % 3 === 0) {
      add(box, green, 0, 2.75, face + 0.48, 2.2, 0.18, 1.1);
      for (const sx of [-1, 1]) add(box, wood, sx * 0.99, 1.47, face + 0.92, 0.09, 2.6, 0.09);
    }
  }

  const awningColors = [mat(0x9b2c2c, 0.85), mat(0x1e4e5f, 0.85), mat(0x2f5d42, 0.85), mat(0x7c4a1d, 0.85)];
  const metalTrim = mat(0x525b66, 0.38, 0.65);

  function addTowerDetails(t: Site, idx: number) {
    const { w, d, h } = t;
    // Solid deep concrete foundation plinth grounded safely into terrain slopes (zero floating!)
    part(box, stone, local(t, 0, -1.8, 0), v(w + 0.8, 4.4, d + 0.8), t.angle);
    // Projecting mid-building cornice bands & top parapet cornice
    const bands = Math.max(1, Math.min(4, Math.floor(h / 11)));
    for (let b = 1; b <= bands; b++) {
      const by = (h / (bands + 1)) * b;
      part(box, stone, local(t, 0, by, 0), v(w + 0.55, 0.42, d + 0.55), t.angle);
    }
    part(box, stone, local(t, 0, h + 0.35, 0), v(w + 0.9, 0.85, d + 0.9), t.angle);
    part(box, frameM, local(t, 0, h + 0.82, 0), v(w + 0.45, 0.28, d + 0.45), t.angle);

    // Street-facing balconies with thin metallic railings
    const face = d / 2;
    const balcFloors = Math.min(4, Math.floor((h - 6) / 6.5));
    for (let f = 0; f < balcFloors; f++) {
      const by = 6.2 + f * 6.4;
      for (const sx of [-1, 1]) {
        const bx = sx * w * 0.27;
        part(box, stone, local(t, bx, by, face + 0.55), v(w * 0.28, 0.22, 1.15), t.angle);
        part(box, metalTrim, local(t, bx, by + 0.52, face + 1.05), v(w * 0.28, 0.08, 0.08), t.angle);
        for (const px of [-0.42, 0, 0.42]) {
          part(box, metalTrim, local(t, bx + px * w * 0.28, by + 0.28, face + 1.05), v(0.06, 0.46, 0.06), t.angle);
        }
      }
    }

    // Rooftop penthouse mechanical room, AC/HVAC units & radio spire antenna
    const phW = w * 0.36;
    const phD = d * 0.36;
    part(box, stone, local(t, -w * 0.16, h + 2.0, -d * 0.12), v(phW, 2.4, phD), t.angle);
    part(box, metalTrim, local(t, w * 0.24, h + 1.35, d * 0.16), v(2.2, 1.15, 1.6), t.angle);
    part(cyl, black, local(t, w * 0.24, h + 1.98, d * 0.16), v(0.55, 0.18, 0.55), t.angle);
    if (idx % 2 === 0) {
      part(cyl, metalTrim, local(t, -w * 0.18, h + 6.2, -d * 0.12), v(0.11, 6.2, 0.11), t.angle);
      part(sphere, mat(0xef4444, 0.3, 0.1, 0xef4444), local(t, -w * 0.18, h + 9.4, -d * 0.12), v(0.24, 0.24, 0.24), t.angle);
    }
  }

  function shop(t: Site, index: number) {
    const f = t.d / 2 + 0.12;
    part(box, black, local(t, 0, 1.75, f), v(t.w * 0.88, 3.35, 0.28), t.angle);
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * t.w * 0.29;
      part(box, windowM, local(t, x, 1.62, f + 0.16), v(t.w * 0.25, 2.6, 0.14), t.angle);
      part(box, frameM, local(t, x, 1.62, f + 0.24), v(0.10, 2.62, 0.08), t.angle);
    }
    const signMaterial = signMats[index % signMats.length];
    part(box, signMaterial, local(t, 0, 3.62, f + 0.22), v(t.w * 0.88, 0.78, 0.16), t.angle);
    part(box, awningColors[index % awningColors.length], local(t, 0, 3.04, f + 0.85), v(t.w * 0.92, 0.14, 1.65), t.angle, 0.24);
    for (const sx of [-0.42, 0.42]) {
      part(cyl, metalTrim, local(t, sx * t.w, 1.48, f + 1.45), v(0.06, 2.85, 0.06), t.angle);
    }
  }

  for (let i = 0; i < n; i++) {
    for (const side of [-1, 1]) {
      const f = samples[Math.floor(((i + 0.14) / n) * samples.length)];
      if (f.pos.y > 6) continue;
      const residential = (Math.floor(i / 7) + variant) % 4 === 2 || i % 8 === 5;
      const w = residential ? 9.4 + (i % 3) * 1.5 : 15 + ((i * 7) % 8);
      const d = residential ? 7.4 + (i % 3) : 12 + ((i * 11) % 6);
      const a = Math.atan2(-f.right.x * side, -f.right.z * side);
      const offset = halfWidth + 4.8 + d / 2;
      const p = f.pos.clone().addScaledVector(f.right, side * offset);
      p.y = surface(f.pos.y, offset, p.x, p.z);
      if (!free(p, w, d, a, 1.9)) continue;
      const kind = residential ? -1 : (i + variant + (side > 0 ? 1 : 0)) % 3;
      const h = residential ? 5.4 + (i % 2) * 2.4 : 17 + ((i * 13) % 27);
      const t: Site = { p, angle: a, w, d, h, kind, side };
      sites.push(t);
      obstacles.push({ x: p.x, z: p.z, y: p.y, radius: Math.hypot(w, d) / 2, halfX: w / 2 + 0.18, halfZ: d / 2 + 0.18, angle: a, height: h + 4, kind: 'building' });
      if (residential) house(t, i + variant);
      else {
        towerSites[kind].push(t);
        addTowerDetails(t, i + variant);
        if (i % 3 !== 1) shop(t, i);
      }
    }
  }

  if (wide && !low) {
    for (let i = 0; i < n; i += 2) {
      const f = samples[Math.floor(((i + 0.35) / n) * samples.length)];
      if (f.pos.y > 6) continue;
      for (const side of [-1, 1]) {
        const w = 19 + (i % 4) * 4;
        const d = 18;
        const h = 35 + ((i * 17) % 58);
        const a = Math.atan2(-f.right.x * side, -f.right.z * side);
        const offset = halfWidth + 37 + d / 2;
        const p = f.pos.clone().addScaledVector(f.right, side * offset);
        p.y = surface(f.pos.y, offset, p.x, p.z);
        if (!free(p, w, d, a, 6)) continue;
        const kind = (i + variant + (side > 0 ? 1 : 0)) % 3;
        const t: Site = { p, w, d, h, angle: a, kind, side };
        sites.push(t);
        towerSites[kind].push(t);
        obstacles.push({ x: p.x, z: p.z, y: p.y, radius: Math.hypot(w, d) / 2, halfX: w / 2, halfZ: d / 2, angle: a, height: h, kind: 'building' });
      }
    }
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let runLen = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const segLen = a.pos.distanceTo(b.pos);
    const v0 = runLen * 0.28;
    const v1 = (runLen + segLen) * 0.28;
    runLen += segLen;
    if (Math.max(a.pos.y, b.pos.y) > 20) continue;
    for (const side of [-1, 1]) {
      const k = positions.length / 3;
      for (let fi = 0; fi < 2; fi++) {
        const f = fi === 0 ? a : b;
        const vv = fi === 0 ? v0 : v1;
        for (let oi = 0; oi < 2; oi++) {
          const offset = oi === 0 ? halfWidth + 0.45 : halfWidth + 4.1;
          const p = f.pos.clone().addScaledVector(f.right, side * offset);
          p.y = surface(f.pos.y, offset, p.x, p.z) + 0.02;
          positions.push(...p.toArray());
          uvs.push(oi * 1.15, vv);
        }
      }
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const walkGeo = new THREE.BufferGeometry();
  walkGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  walkGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  walkGeo.setIndex(indices);
  walkGeo.computeVertexNormals();
  walk.side = THREE.DoubleSide;
  const walkMesh = new THREE.Mesh(walkGeo, walk);
  walkMesh.receiveShadow = true;
  group.add(walkMesh);
  void getCityPavingTexture;

  // Interactive non-blocking pedestrians: NEVER added to obstacles; jump & flip cleanly in the air when car approaches!
  const skinM = [mat(0xd7a078, 0.62), mat(0x9a6248, 0.65), mat(0xf0c7aa, 0.6), mat(0x6e4230, 0.68)];
  const shirtM = [mat(0x2563eb, 0.72), mat(0xdc2626, 0.75), mat(0x16a34a, 0.78), mat(0xf59e0b, 0.72), mat(0xe2e8f0, 0.75), mat(0x7c3aed, 0.74)];
  const hairM = [mat(0x1c1917, 0.85), mat(0x5b3a29, 0.82), mat(0xb48a54, 0.78)];
  const pants = mat(0x2c3645, 0.84);
  const capMat = mat(0xe11d48, 0.7);
  const pedActors: PedActor[] = [];
  const people = Math.floor(length / (low ? 48 : 26));
  for (let i = 0; i < people; i++) {
    const f = samples[Math.floor(((i + 0.25) / people) * samples.length)];
    if (f.pos.y > 14) continue;
    const side = i % 2 ? 1 : -1;
    const offset = halfWidth + 2.25 + (i % 3) * 0.48;
    const p = f.pos.clone().addScaledVector(f.right, side * offset);
    let safe = true;
    for (let j = 0; j < samples.length; j += 5) {
      const q = samples[j];
      if (Math.hypot(p.x - q.pos.x, p.z - q.pos.z) < halfWidth + 0.9) {
        safe = false;
        break;
      }
    }
    if (!safe) continue;
    p.y = surface(f.pos.y, offset, p.x, p.z) + 0.02;
    const a = Math.atan2(-f.right.x * side, -f.right.z * side) + ((i % 5) - 2) * 0.16;
    const hScale = 0.92 + ((i * 19) % 10) * 0.018;
    pedActors.push({
      baseX: p.x,
      baseY: p.y,
      baseZ: p.z,
      yaw: a,
      hScale,
      phase: i * 1.47,
      cheering: i % 3 === 0,
      skinIdx: i % skinM.length,
      shirtIdx: i % shirtM.length,
      hairIdx: i % hairM.length,
      hasCap: i % 4 === 1,
      airborne: false,
      px: p.x,
      py: p.y,
      pz: p.z,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      vrx: 0,
      vrz: 0,
      cooldown: 0,
    });
  }

  // Real skeletal animated human spectators (athlete.glb — ZERO cubic BoxGeometry people!)
  const shirtHexes = [0x2563eb, 0xdc2626, 0x16a34a, 0xd97706, 0x334155, 0x7c3aed, 0x0f766e, 0xe2e8f0];
  const pantsHexes = [0x1e293b, 0x334155, 0x27272a, 0x1e3a5f];
  const pedRigs: Array<{
    root: THREE.Group;
    mixer: THREE.AnimationMixer;
    idle?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
    running: boolean;
  } | null> = [];
  const activePeds = pedActors.slice(0, low ? 8 : 18);
  pedActors.length = 0;
  for (const act of activePeds) pedActors.push(act);

  void loadModelGltf('athlete')
    .then((gltf) => {
      if (!isAlive()) return;
      const idleClip = THREE.AnimationClip.findByName(gltf.animations, 'idle');
      const runClip = THREE.AnimationClip.findByName(gltf.animations, 'run') ?? THREE.AnimationClip.findByName(gltf.animations, 'walk');
      pedActors.forEach((act, i) => {
        const cloned = SkeletonUtils.clone(gltf.scene) as THREE.Group;
        const root = new THREE.Group();
        root.add(cloned);
        root.updateMatrixWorld(true);
        const targetH = 1.72 * act.hScale;
        cloned.scale.setScalar(targetH / 1.8093);

        const shirtM = new THREE.MeshStandardMaterial({ color: shirtHexes[act.shirtIdx % shirtHexes.length], roughness: 0.62, metalness: 0.08 });
        const pantM = new THREE.MeshStandardMaterial({ color: pantsHexes[i % pantsHexes.length], roughness: 0.72, metalness: 0.1 });
        cityDisposables.push(shirtM, pantM);

        cloned.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.userData.__sharedGeo = true;
            m.material = /joint/i.test(m.name) || m.name === 'Mesh' ? pantM : shirtM;
            m.castShadow = false;
            m.receiveShadow = true;
          }
        });

        const mixer = new THREE.AnimationMixer(root);
        const idle = idleClip ? mixer.clipAction(idleClip) : undefined;
        const run = runClip ? mixer.clipAction(runClip) : undefined;
        if (idle) {
          idle.play();
          idle.time = (i * 0.31) % Math.max(0.2, idleClip?.duration ?? 1);
        } else if (run) {
          run.play();
        }
        root.position.set(act.px, act.py, act.pz);
        root.rotation.set(0, act.yaw, 0);
        group.add(root);
        pedRigs[i] = { root, mixer, idle, run, running: false };
      });
    })
    .catch((err) => {
      console.error('[BUZZ RaceCity] athlete.glb non chargé :', err);
    });
  void pants;
  void capMat;
  void hairM;
  void skinM;
  void shirtM;

  for (let i = 0; i < n; i++) {
    const f = samples[Math.floor(((i + 0.55) / n) * samples.length)];
    if (f.pos.y > 12) continue;
    const side = i % 2 ? 1 : -1;
    const o = halfWidth + 3.55;
    const p = f.pos.clone().addScaledVector(f.right, side * o);
    p.y = surface(f.pos.y, o, p.x, p.z) + 0.06;
    part(cyl, frameM, p.clone().add(v(0, 3.1, 0)), v(0.075, 6.2, 0.075));
    const a = Math.atan2(f.tangent.x, f.tangent.z);
    const lamp = p.clone().addScaledVector(f.right, -side * 0.6).add(v(0, 6.15, 0));
    part(box, frameM, lamp, v(1.4, 0.09, 0.16), a);
    part(box, windowM, lamp.clone().add(v(0, -0.07, 0)), v(0.43, 0.11, 0.21), a);
    obstacles.push({ x: p.x, z: p.z, y: p.y, radius: 0.15, kind: 'lamp' });
    if (i % 3 === 0) {
      part(box, stone, p.clone().addScaledVector(f.tangent, 3).add(v(0, 0.35, 0)), v(0.85, 0.70, 0.85), a);
      part(sphere, green, p.clone().addScaledVector(f.tangent, 3).add(v(0, 0.85, 0)), v(0.55, 0.53, 0.55));
    }
  }

  for (const b of batches.values()) {
    const obj = new THREE.InstancedMesh(b.geo, b.mat, b.matrices.length);
    b.matrices.forEach((m, i) => obj.setMatrixAt(i, m));
    obj.instanceMatrix.needsUpdate = true;
    obj.computeBoundingSphere();
    obj.receiveShadow = true;
    obj.castShadow = !low && b.matrices.length < 100;
    group.add(obj);
  }

  // Render city tower sites with fallback PBR facades, then swap in real lightweight architectural GLB buildings!
  const towerMeshes: Array<{ mesh: THREE.InstancedMesh; list: Site[] }> = [];
  towerSites.forEach((list, k) => {
    if (!list.length) return;
    const matFacade = facadeMats[k % facadeMats.length];
    const towers = new THREE.InstancedMesh(box, matFacade, list.length);
    list.forEach((t, i) => {
      dummy.position.copy(t.p).add(v(0, t.h * 0.5, 0));
      dummy.scale.set(t.w, t.h, t.d);
      dummy.rotation.set(0, t.angle, 0);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
    });
    towers.instanceMatrix.needsUpdate = true;
    towers.computeBoundingSphere();
    towers.receiveShadow = true;
    towers.castShadow = !low && list.length < 40;
    group.add(towers);
    towerMeshes.push({ mesh: towers, list });
  });

  const circuitBuildingFiles = [
    'brick-terrace-houses',
    'mansard-house',
    'portland-stone-row',
    'turret-corner-house',
    'stepped-gable-house',
    'apartment-block-01',
  ];
  const bldLoader = new GLTFLoader();
  void Promise.allSettled(
    circuitBuildingFiles.map((name) => bldLoader.loadAsync(`/assets/models/refresh/${name}.glb`)),
  ).then((results) => {
    if (!isAlive()) return;
    const loaded = results.flatMap((r) => {
      if (r.status !== 'fulfilled') return [];
      const src = r.value.scene;
      src.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(src);
      const sz = b.getSize(new THREE.Vector3());
      if (Math.min(sz.x, sz.y, sz.z) <= 0.01) return [];
      const ctr = b.getCenter(new THREE.Vector3());
      return [{ src, sz, minY: b.min.y, cx: ctr.x, cz: ctr.z }];
    });
    if (!loaded.length) return;
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    const glbGroup = new THREE.Group();
    let placed = 0;
    const cap = low ? 48 : 96;
    for (const { mesh, list } of towerMeshes) {
      let modified = false;
      list.forEach((t, i) => {
        if (placed >= cap) return;
        const pick = loaded[(placed + i) % loaded.length];
        const inst = pick.src.clone(true);
        const hScale = Math.min(28, Math.max(10, t.h)) / Math.max(0.01, pick.sz.y);
        const wScale = (t.w * 0.96) / Math.max(0.01, pick.sz.x);
        const dScale = (t.d * 0.96) / Math.max(0.01, pick.sz.z);
        const s = Math.max(0.25, Math.min(hScale, wScale, dScale));
        inst.scale.setScalar(s);
        inst.position.set(t.p.x - pick.cx * s, t.p.y - pick.minY * s, t.p.z - pick.cz * s);
        inst.rotation.y = t.angle;
        inst.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.userData.__sharedGeo = true;
            o.receiveShadow = true;
            o.castShadow = !low && placed < 24;
          }
        });
        glbGroup.add(inst);
        mesh.setMatrixAt(i, zeroMat);
        modified = true;
        placed++;
      });
      if (modified) mesh.instanceMatrix.needsUpdate = true;
    }
    group.add(glbGroup);
  });

  return {
    update(dt: number, elapsed: number, playerPos?: THREE.Vector3, playerSpeed = 0) {
      if (!pedActors.length) return;
      for (let i = 0; i < pedActors.length; i++) {
        const a = pedActors[i];
        const rig = pedRigs[i];
        if (a.cooldown > 0) a.cooldown = Math.max(0, a.cooldown - dt);

        if (a.airborne) {
          a.vy -= 18.5 * dt;
          a.px += a.vx * dt;
          a.py += a.vy * dt;
          a.pz += a.vz * dt;
          a.rotX += a.vrx * dt;
          a.rotZ += a.vrz * dt;
          if (a.py <= a.baseY && a.vy < 0) {
            a.py = a.baseY;
            a.airborne = false;
            a.rotX = 0;
            a.rotZ = 0;
            a.px = a.baseX;
            a.pz = a.baseZ;
            a.cooldown = 1.6;
            if (rig && rig.running && rig.idle && rig.run) {
              rig.run.fadeOut(0.18);
              rig.idle.reset().fadeIn(0.18).play();
              rig.running = false;
            }
          }
        } else if (playerPos && a.cooldown <= 0) {
          const dx = a.px - playerPos.x;
          const dz = a.pz - playerPos.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < 25) {
            const d = Math.max(0.4, Math.sqrt(dSq));
            const speedBoost = Math.min(1.6, Math.max(0.6, Math.abs(playerSpeed) / 18));
            a.airborne = true;
            a.vx = (dx / d) * (5.5 + (i % 3) * 1.4) * speedBoost;
            a.vz = (dz / d) * (5.5 + (i % 3) * 1.4) * speedBoost;
            a.vy = (9.5 + (i % 4) * 1.3) * speedBoost;
            a.vrx = (i % 2 === 0 ? 1 : -1) * 7.5;
            a.vrz = (i % 3 === 0 ? 1 : -1) * 5.2;
            if (rig && !rig.running && rig.run && rig.idle) {
              rig.idle.fadeOut(0.12);
              rig.run.reset().fadeIn(0.12).play();
              rig.running = true;
            }
          }
        }

        if (rig) {
          rig.root.position.set(a.px, a.py, a.pz);
          rig.root.rotation.set(a.rotX, a.yaw, a.rotZ, 'YXZ');
          rig.mixer.update(dt * (rig.running ? 1.3 : 1.0));
        }
      }
      void elapsed;
    },
    dispose() {
      pedRigs.forEach((rig) => rig?.mixer.stopAllAction());
      cityDisposables.forEach((d) => d.dispose());
    },
  };
}
