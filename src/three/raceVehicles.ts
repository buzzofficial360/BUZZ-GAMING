import { cockpitEye } from './cockpitEye'
/**
 * BUZZ360 V7/V8 — Detailed 3D vehicle meshes (10 distinct silhouettes).
 * Fixes transmission glass pass overhead on mobile/SwiftShader and eliminates
 * shared geometry disposal races across detailed player + rival cars.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadModelClone } from './assetLoader';
import type { AirFilterId, EngineBlockId, LiveryId, TurboId } from './raceSettings';

type P = [number, number, number];
type Mat = THREE.MeshStandardMaterial;
const V = (p: P) => new THREE.Vector3(...p);
const rgb = (color: number, metalness = 0, roughness = 0.5) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });
const paintMat = (color: number) =>
  new THREE.MeshPhysicalMaterial({
    name: 'paint 1',
    color,
    metalness: 0.42,
    roughness: 0.24,
    clearcoat: 0.95,
    clearcoatRoughness: 0.14,
  });
const glassMat = () =>
  new THREE.MeshPhysicalMaterial({
    name: 'glass',
    color: 0x0f1f30,
    metalness: 0.78,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
const lightMat = (color: number, name: string) =>
  new THREE.MeshStandardMaterial({
    name,
    color,
    emissive: color,
    emissiveIntensity: 1.8,
    roughness: 0.2,
    metalness: 0.15,
  });

function mesh(g: THREE.Group, geo: THREE.BufferGeometry, mat: Mat, pos: P = [0, 0, 0], rotation?: P) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  if (rotation) m.rotation.set(...rotation);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
function ell(g: THREE.Group, mat: Mat, p: P, s: P, rot?: P) {
  const o = mesh(g, new THREE.SphereGeometry(1, 20, 12), mat, p, rot);
  o.scale.set(...s);
  return o;
}
function rod(g: THREE.Group, mat: Mat, a: P, b: P, r: number, r2 = r, sides = 12) {
  const delta = V(b).sub(V(a));
  const o = mesh(g, new THREE.CylinderGeometry(r2, r, delta.length(), sides), mat);
  o.position.copy(V(a).addScaledVector(delta, 0.5));
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return o;
}
function line(g: THREE.Group, mat: Mat, points: P[], radius: number) {
  const curve = new THREE.CatmullRomCurve3(points.map(V), false, 'centripetal');
  return mesh(g, new THREE.TubeGeometry(curve, Math.max(8, points.length * 5), radius, 6, false), mat);
}
function plate(g: THREE.Group, mat: Mat, points: P[], thick = 0.015) {
  const positions: number[] = [];
  const idx: number[] = [];
  for (const d of [0, thick]) for (const p of points) positions.push(p[0], p[1], p[2] + d);
  const n = points.length;
  for (let i = 1; i < n - 1; i++) {
    idx.push(0, i, i + 1, n, n + i + 1, n + i);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    idx.push(i, j, n + i, j, n + j, n + i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return mesh(g, geo, mat);
}
function skin(g: THREE.Group, mat: Mat, rows: P[][]) {
  const p: number[] = [];
  const uv: number[] = [];
  const ind: number[] = [];
  const sides = rows[0].length;
  rows.forEach((row, i) =>
    row.forEach((v, j) => {
      p.push(...v);
      uv.push(j / (sides - 1), i / (rows.length - 1));
    }),
  );
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < sides - 1; j++) {
      const a = i * sides + j;
      const b = a + sides;
      ind.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(ind);
  geo.computeVertexNormals();
  return mesh(g, geo, mat);
}
function batch(g: THREE.Group) {
  g.updateMatrixWorld(true);
  const groups = new Map<Mat, THREE.BufferGeometry[]>();
  const originals: THREE.Mesh[] = [];
  for (const c of [...g.children]) {
    if (!(c instanceof THREE.Mesh) || Array.isArray(c.material)) continue;
    const m = c.material as Mat;
    const geo = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
    c.updateMatrix();
    geo.applyMatrix4(c.matrix);
    if (!geo.getAttribute('uv')) {
      geo.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count * 2), 2),
      );
    }
    const list = groups.get(m) ?? [];
    list.push(geo);
    groups.set(m, list);
    originals.push(c);
  }
  for (const [mat, geos] of groups) {
    const merged = mergeGeometries(geos, false);
    if (merged) {
      mesh(g, merged, mat);
      for (const o of originals.filter((o) => o.material === mat)) {
        g.remove(o);
        o.geometry.dispose();
      }
    }
    geos.forEach((geo) => geo.dispose());
  }
}

interface Hub {
  pivot: THREE.Group;
  steerPivot: THREE.Group;
  radius: number;
}
function wheel(
  parent: THREE.Group,
  p: P,
  radius: number,
  width: number,
  rimColor: number,
  spokes: number,
  front: boolean,
): Hub {
  const steerPivot = new THREE.Group();
  const pivot = new THREE.Group();
  steerPivot.position.set(...p);
  steerPivot.add(pivot);
  parent.add(steerPivot);
  const rubber = rgb(0x17191b, 0, 0.91);
  const tread = rgb(0x0b0d0f, 0, 0.95);
  const rim = rgb(rimColor, 0.84, 0.24);
  rim.userData.__isRim = true;
  const disc = rgb(0xa6a7a5, 0.82, 0.34);
  const caliper = rgb(0xe63946, 0.25, 0.3);
  const r = radius;
  const w = width * 0.5;
  const pts = [
    [-w * 0.82, r * 0.68],
    [-w * 0.96, r * 0.78],
    [-w, r * 0.91],
    [-w * 0.76, r * 0.98],
    [-w * 0.46, r],
    [w * 0.46, r],
    [w * 0.76, r * 0.98],
    [w, r * 0.91],
    [w * 0.96, r * 0.78],
    [w * 0.82, r * 0.68],
    [-w * 0.82, r * 0.68],
  ].map(([x, y]) => new THREE.Vector2(y, x));
  mesh(pivot, new THREE.LatheGeometry(pts, 40), rubber, [0, 0, 0], [0, 0, -Math.PI / 2]);
  const drum = new THREE.CylinderGeometry(r * 0.70, r * 0.70, width * 0.84, 32, 1, true);
  mesh(pivot, drum, rim, [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) {
    const x = s * w * 0.84;
    mesh(pivot, new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.018, 32), disc, [x * 0.69, 0, 0], [0, 0, Math.PI / 2]);
    for (let j = 0; j < 16; j++) {
      const a = (j * Math.PI) / 8;
      mesh(
        pivot,
        new THREE.CircleGeometry(r * 0.022, 7),
        tread,
        [x * 0.69 + s * 0.010, Math.sin(a) * r * 0.46, Math.cos(a) * r * 0.46],
        [0, (s * Math.PI) / 2, 0],
      );
    }
    mesh(pivot, new THREE.TorusGeometry(r * 0.69, r * 0.045, 8, 36), rim, [x, 0, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < spokes; i++) {
      const a = (i * 2 * Math.PI) / spokes;
      const a0 = a + 0.17;
      rod(
        pivot,
        rim,
        [x, Math.sin(a0) * r * 0.15, Math.cos(a0) * r * 0.15],
        [x, Math.sin(a) * r * 0.63, Math.cos(a) * r * 0.63],
        r * 0.055,
        r * 0.032,
        6,
      );
      if (spokes <= 5) {
        rod(
          pivot,
          rim,
          [x, Math.sin(a0 - 0.14) * r * 0.18, Math.cos(a0 - 0.14) * r * 0.18],
          [x, Math.sin(a - 0.13) * r * 0.63, Math.cos(a - 0.13) * r * 0.63],
          r * 0.032,
          r * 0.024,
          6,
        );
      }
    }
    mesh(pivot, new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.035, 16), rim, [x, 0, 0], [0, 0, Math.PI / 2]);
    ell(steerPivot, caliper, [s * w * 0.57, r * 0.18, -r * 0.43], [0.028, r * 0.21, r * 0.125], [0.25, 0, 0]);
  }
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI * 2) / 16;
    rod(
      pivot,
      tread,
      [-w * 0.58, Math.cos(a) * r * 0.998, Math.sin(a) * r * 0.998],
      [w * 0.58, Math.cos(a + 0.024) * r * 0.998, Math.sin(a + 0.024) * r * 0.998],
      0.007,
      0.007,
      4,
    );
  }
  batch(pivot);
  steerPivot.name = front ? 'front-steer' : 'rear-axle';
  pivot.name = 'wheel-spin';
  return { pivot, steerPivot, radius };
}

export type PaintFinish = 'metallic' | 'pearl' | 'satin' | 'gloss';
export type RimStyle = 'original' | 'five' | 'mesh' | 'split';
export type BumperStyle = 'stock' | 'sport' | 'gt' | 'drift';
export type MirrorStyle = 'stock' | 'carbon' | 'f1' | 'rally';
export interface VehicleStyle {
  finish?: PaintFinish;
  rimStyle?: RimStyle;
  tint?: number;
  neon?: number;
  detailed?: boolean;
  engineBlock?: EngineBlockId;
  turbo?: TurboId;
  airFilter?: AirFilterId;
  livery?: LiveryId;
  wheelScale?: number;
  tireWidthScale?: number;
  frontBumper?: BumperStyle;
  rearBumper?: BumperStyle;
  mirrorStyle?: MirrorStyle;
}

export function customizePaint(m: THREE.MeshPhysicalMaterial, style: VehicleStyle) {
  const f = style.finish ?? 'metallic';
  if (f === 'pearl') {
    m.metalness = 0.42;
    m.roughness = 0.18;
    m.clearcoat = 1;
    m.clearcoatRoughness = 0.08;
    m.iridescence = 0.72;
    m.iridescenceIOR = 1.4;
    m.iridescenceThicknessMinimum = 220;
    m.iridescenceThicknessMaximum = 520;
  } else if (f === 'satin') {
    m.metalness = 0.34;
    m.roughness = 0.46;
    m.clearcoat = 0.25;
    m.clearcoatRoughness = 0.44;
    m.iridescence = 0;
  } else if (f === 'gloss') {
    m.metalness = 0.16;
    m.roughness = 0.15;
    m.clearcoat = 1;
    m.clearcoatRoughness = 0.08;
    m.iridescence = 0;
  } else {
    m.metalness = 0.62;
    m.roughness = 0.22;
    m.clearcoat = 1;
    m.clearcoatRoughness = 0.11;
    m.iridescence = 0;
  }
  m.needsUpdate = true;
}

export function tuneGlass(m: THREE.MeshPhysicalMaterial, style: VehicleStyle) {
  // Always keep transmission = 0 for rock-solid fast rendering across mobile & desktop GPUs
  m.transmission = 0;
  m.transparent = true;
  m.opacity = 0.62;
  m.depthWrite = false;
  m.metalness = 0.78;
  m.roughness = 0.08;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.05;
  if (style.tint !== undefined) {
    m.color.setHex(style.tint);
  }
  m.needsUpdate = true;
}

function spokesFor(original: number, style?: RimStyle) {
  return style === 'five' ? 5 : style === 'mesh' ? 14 : style === 'split' ? 8 : original;
}

let cachedScratchTex: THREE.CanvasTexture | null = null;
function getScratchOverlayTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedScratchTex) return cachedScratchTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 512, 512);
  // Crisp white/silver paint scrape streaks + dark impact dents/scuffs
  for (let i = 0; i < 62; i++) {
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    const len = 36 + (i % 6) * 26;
    const ang = -0.35 + ((i % 7) - 3) * 0.18;
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.strokeStyle = i % 3 === 0 ? 'rgba(18,22,28,0.82)' : 'rgba(226,232,240,0.88)';
    g.lineWidth = i % 4 === 0 ? 5 : 2.2;
    g.beginPath();
    g.moveTo(-len * 0.5, 0);
    g.lineTo(len * 0.5, (i % 3) * 2 - 2);
    g.stroke();
    g.restore();
  }
  // Soft dark scuff patches simulating crumpled/dented paint areas
  for (const [cx, cy, rr] of [[120, 140, 56], [390, 210, 48], [260, 420, 62]] as [number, number, number][]) {
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, rr);
    grad.addColorStop(0, 'rgba(12,14,18,0.72)');
    grad.addColorStop(0.6, 'rgba(40,46,56,0.34)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  }
  cachedScratchTex = new THREE.CanvasTexture(c);
  cachedScratchTex.colorSpace = THREE.SRGBColorSpace;
  return cachedScratchTex;
}

/**
 * Updates paint color, paint finish, glass tint, rim color, and optional neon underglow IN-PLACE in <1ms!
 * Eliminates garage lag completely when clicking swatches or tuning options.
 */
export function updateCarMaterialsInPlace(
  car: CarMesh,
  paintHex: number,
  rimHex: number,
  finish: PaintFinish,
  tintHex: number,
  neonHex = 0,
) {
  car.paint.color.setHex(paintHex);
  if (car.paint instanceof THREE.MeshPhysicalMaterial) {
    customizePaint(car.paint, { finish });
  }
  if (car.glass instanceof THREE.MeshPhysicalMaterial) {
    tuneGlass(car.glass, { tint: tintHex });
  } else {
    car.glass.color.setHex(tintHex);
  }
  car.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial && /^paint(?:_| |$)/i.test(m.name)) { m.color.setHex(paintHex); if(m instanceof THREE.MeshPhysicalMaterial) customizePaint(m,{finish}); }
        if (m.userData?.__isRim && m instanceof THREE.MeshStandardMaterial) {
          m.color.setHex(rimHex);
          m.needsUpdate = true;
        }
      }
      if (obj.userData?.__isNeonGlow && obj.material instanceof THREE.MeshBasicMaterial) {
        obj.visible = neonHex > 0;
        if (neonHex > 0) obj.material.color.setHex(neonHex);
      }
    }
  });
}

/**
 * Applies visible bodywork damage (scratches, dark scuffs, subtle crooked hood/bumper tilt) scaled 0..100%.
 * Pass 0 to restore pristine showroom finish after Garage Repair.
 */
export function applyCarDamageVisual(car: CarMesh, damagePct: number) {
  const d = THREE.MathUtils.clamp(damagePct / 100, 0, 1);
  // Slightly dull & roughen paint finish when damaged
  if (car.paint instanceof THREE.MeshPhysicalMaterial) {
    if (car.paint.userData.__baseRough === undefined) {
      car.paint.userData.__baseRough = car.paint.roughness;
      car.paint.userData.__baseClear = car.paint.clearcoat;
    }
    car.paint.roughness = THREE.MathUtils.lerp(car.paint.userData.__baseRough as number, 0.72, d * 0.8);
    car.paint.clearcoat = THREE.MathUtils.lerp(car.paint.userData.__baseClear as number, 0.15, d * 0.9);
  }
  // Subtle realistic crumpled body/hood misalignment when dented!
  car.bodyGroup.rotation.z = d > 0.25 ? Math.sin(d * 8.1) * (d - 0.2) * 0.045 : 0;
  if (car.hoodPivot && !car.root.userData.__hoodManualOpen) {
    car.hoodPivot.rotation.x = d > 0.45 ? -(d - 0.45) * 0.22 : 0;
  }

  let scratchGroup = car.bodyGroup.getObjectByName('damage-scratches') as THREE.Group | undefined;
  if (d <= 0.03) {
    if (scratchGroup) scratchGroup.visible = false;
    return;
  }
  if (!scratchGroup) {
    const tex = getScratchOverlayTexture();
    if (!tex) return;
    scratchGroup = new THREE.Group();
    scratchGroup.name = 'damage-scratches';
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: d * 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    mat.userData.__isDamageMat = true;
    // Front bumper / hood scratch decal
    const frontDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.1), mat);
    frontDecal.rotation.x = -Math.PI / 2 + 0.18;
    frontDecal.position.set(0, 0.76, 1.45);
    // Side scrape panels (left & right doors/fenders)
    const sideL = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.56), mat);
    sideL.rotation.y = -Math.PI / 2;
    sideL.position.set(-0.99, 0.58, 0.15);
    const sideR = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.56), mat);
    sideR.rotation.y = Math.PI / 2;
    sideR.position.set(0.99, 0.58, 0.15);
    scratchGroup.add(frontDecal, sideL, sideR);
    car.bodyGroup.add(scratchGroup);
  }
  scratchGroup.visible = true;
  scratchGroup.traverse((c) => {
    if (c instanceof THREE.Mesh && c.material instanceof THREE.MeshBasicMaterial && c.material.userData.__isDamageMat) {
      c.material.opacity = Math.min(0.96, 0.18 + d * 0.85);
    }
  });
}

function addNeon(root: THREE.Group, color: number, width: number, length: number) {
  const mat = new THREE.MeshBasicMaterial({
    color: color > 0 ? color : 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.18, length * 0.92), mat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.04;
  glow.userData.__isNeonGlow = true;
  glow.visible = color > 0;
  root.add(glow);
}

export type BodyKit = 'stock' | 'track' | 'wide';
type Shape =
  | 'italian'
  | 'rear-engine'
  | 'gt'
  | 'muscle'
  | 'hatch'
  | 'sedan'
  | 'wedge'
  | 'hyper'
  | 'prototype'
  | 'roadster'
  | 'rally'
  | 'jdm'
  | 'classic'
  | 'pickup'
  | 'suv'
  | 'kart'
  | 'buggy'
  | 'formula';
interface Profile {
  shape: Shape;
  length: number;
  width: number;
  height: number;
  frontAxle: number;
  rearAxle: number;
  widths: number[];
  decks: number[];
  cabin: [number, number, number, number];
  spokes: number;
  radius: number;
}
const PROFILES: Record<string, Profile> = {
  corsa_monza: { shape: 'italian', length: 4.57, width: 1.99, height: 1.17, frontAxle: 1.43, rearAxle: -1.35, widths: [0.78, 0.97, 1, 0.95, 0.87, 0.94, 0.99, 0.96, 0.72], decks: [0.60, 0.76, 0.80, 0.77, 0.71, 0.67, 0.71, 0.61, 0.43], cabin: [-0.69, -0.32, 0.08, 0.54], spokes: 5, radius: 0.35 },
  coupe_stuttgart: { shape: 'rear-engine', length: 4.44, width: 1.90, height: 1.29, frontAxle: 1.35, rearAxle: -1.26, widths: [0.72, 0.93, 1, 0.91, 0.85, 0.87, 0.96, 0.89, 0.67], decks: [0.56, 0.73, 0.81, 0.82, 0.78, 0.72, 0.74, 0.66, 0.48], cabin: [-0.86, -0.45, 0.17, 0.57], spokes: 5, radius: 0.355 },
  rs_turbo_v8: { shape: 'gt', length: 4.77, width: 2.00, height: 1.26, frontAxle: 1.42, rearAxle: -1.42, widths: [0.83, 0.96, 1, 0.88, 0.86, 0.92, 0.99, 0.97, 0.87], decks: [0.65, 0.78, 0.80, 0.76, 0.72, 0.78, 0.81, 0.75, 0.59], cabin: [-0.80, -0.57, -0.16, 0.22], spokes: 10, radius: 0.365 },
  citadine_gt: { shape: 'hatch', length: 4.12, width: 1.84, height: 1.48, frontAxle: 1.29, rearAxle: -1.25, widths: [0.87, 0.96, 0.98, 0.98, 0.96, 0.93, 0.95, 0.94, 0.85], decks: [0.82, 0.85, 0.87, 0.85, 0.83, 0.80, 0.82, 0.78, 0.65], cabin: [-0.94, -0.81, 0.22, 0.59], spokes: 6, radius: 0.33 },
  berline_elan: { shape: 'sedan', length: 4.83, width: 1.92, height: 1.40, frontAxle: 1.43, rearAxle: -1.45, widths: [0.84, 0.93, 0.97, 0.94, 0.93, 0.94, 0.97, 0.96, 0.87], decks: [0.73, 0.80, 0.84, 0.83, 0.83, 0.82, 0.83, 0.80, 0.64], cabin: [-0.72, -0.43, 0.20, 0.59], spokes: 9, radius: 0.35 },
  toro_veloce: { shape: 'wedge', length: 4.58, width: 2.09, height: 1.12, frontAxle: 1.42, rearAxle: -1.37, widths: [0.91, 1, 1, 0.94, 0.86, 0.92, 0.99, 0.91, 0.68], decks: [0.77, 0.82, 0.82, 0.80, 0.72, 0.65, 0.70, 0.54, 0.39], cabin: [-0.65, -0.31, 0.10, 0.55], spokes: 5, radius: 0.35 },
  eclair_w16: { shape: 'hyper', length: 4.75, width: 2.08, height: 1.20, frontAxle: 1.45, rearAxle: -1.4, widths: [0.86, 0.99, 1, 0.95, 0.90, 0.96, 1, 0.94, 0.77], decks: [0.66, 0.77, 0.83, 0.82, 0.77, 0.72, 0.78, 0.66, 0.5], cabin: [-0.74, -0.39, 0.14, 0.56], spokes: 8, radius: 0.36 },
  apex_proto: { shape: 'prototype', length: 4.90, width: 2.16, height: 1.02, frontAxle: 1.49, rearAxle: -1.47, widths: [0.96, 1, 1, 0.88, 0.76, 0.88, 1, 0.99, 0.93], decks: [0.57, 0.70, 0.78, 0.67, 0.59, 0.56, 0.77, 0.61, 0.39], cabin: [-0.57, -0.28, 0.06, 0.37], spokes: 6, radius: 0.34 },
  muscle_500: { shape: 'muscle', length: 4.92, width: 2.02, height: 1.36, frontAxle: 1.47, rearAxle: -1.46, widths: [0.89, 0.99, 1, 0.96, 0.93, 0.94, 0.98, 0.97, 0.91], decks: [0.76, 0.86, 0.85, 0.82, 0.83, 0.88, 0.88, 0.83, 0.69], cabin: [-0.83, -0.55, -0.16, 0.24], spokes: 5, radius: 0.37 },
  roadster_s: { shape: 'roadster', length: 4.21, width: 1.87, height: 1.15, frontAxle: 1.32, rearAxle: -1.22, widths: [0.71, 0.96, 1, 0.90, 0.81, 0.91, 0.99, 0.90, 0.70], decks: [0.57, 0.70, 0.77, 0.69, 0.65, 0.72, 0.77, 0.62, 0.44], cabin: [-0.56, -0.44, -0.26, 0.12], spokes: 8, radius: 0.34 },
  // +10 Nouveaux véhicules réalistes & fun
  kart_gp: { shape: 'kart', length: 2.2, width: 1.42, height: 0.96, frontAxle: 0.78, rearAxle: -0.74, widths: [1, 1, 1], decks: [0.3, 0.3, 0.3], cabin: [-0.5, -0.2, 0.1, 0.3], spokes: 5, radius: 0.22 },
  kart_turbo: { shape: 'kart', length: 2.45, width: 1.56, height: 1.02, frontAxle: 0.86, rearAxle: -0.82, widths: [1, 1, 1], decks: [0.32, 0.32, 0.32], cabin: [-0.5, -0.2, 0.1, 0.3], spokes: 6, radius: 0.24 },
  buggy_dune: { shape: 'buggy', length: 3.85, width: 2.02, height: 1.54, frontAxle: 1.32, rearAxle: -1.26, widths: [1, 1, 1], decks: [0.6, 0.6, 0.6], cabin: [-0.5, -0.2, 0.1, 0.4], spokes: 6, radius: 0.43 },
  rally_grb: { shape: 'rally', length: 4.35, width: 1.98, height: 1.44, frontAxle: 1.36, rearAxle: -1.32, widths: [0.89, 1, 1, 0.96, 0.94, 0.96, 1, 0.98, 0.86], decks: [0.76, 0.84, 0.87, 0.85, 0.82, 0.79, 0.82, 0.77, 0.64], cabin: [-0.88, -0.68, 0.18, 0.56], spokes: 8, radius: 0.36 },
  drift_jdm: { shape: 'jdm', length: 4.55, width: 1.96, height: 1.28, frontAxle: 1.38, rearAxle: -1.36, widths: [0.86, 0.98, 1, 0.93, 0.90, 0.94, 1, 0.96, 0.86], decks: [0.66, 0.79, 0.82, 0.79, 0.76, 0.75, 0.79, 0.72, 0.56], cabin: [-0.78, -0.45, 0.08, 0.48], spokes: 6, radius: 0.355 },
  classic_gt: { shape: 'classic', length: 4.86, width: 1.96, height: 1.34, frontAxle: 1.46, rearAxle: -1.42, widths: [0.87, 0.97, 0.99, 0.95, 0.94, 0.96, 0.99, 0.96, 0.88], decks: [0.74, 0.85, 0.86, 0.83, 0.82, 0.84, 0.86, 0.81, 0.68], cabin: [-0.82, -0.52, -0.14, 0.28], spokes: 5, radius: 0.365 },
  pickup_baja: { shape: 'pickup', length: 5.18, width: 2.12, height: 1.78, frontAxle: 1.62, rearAxle: -1.56, widths: [0.92, 1, 1, 0.96, 0.96, 0.96, 1, 0.99, 0.92], decks: [0.92, 0.96, 0.98, 0.96, 0.98, 1.0, 1.02, 0.96, 0.86], cabin: [-0.10, -0.05, 0.32, 0.60], spokes: 6, radius: 0.45 },
  suv_apex: { shape: 'suv', length: 4.92, width: 2.08, height: 1.68, frontAxle: 1.52, rearAxle: -1.48, widths: [0.90, 0.98, 1, 0.98, 0.97, 0.97, 1, 0.98, 0.90], decks: [0.94, 1.0, 1.02, 1.0, 0.98, 0.96, 0.98, 0.94, 0.82], cabin: [-0.88, -0.74, 0.24, 0.58], spokes: 10, radius: 0.42 },
  hot_hatch_rs: { shape: 'hatch', length: 4.24, width: 1.89, height: 1.44, frontAxle: 1.32, rearAxle: -1.28, widths: [0.89, 0.98, 1, 0.97, 0.95, 0.96, 0.99, 0.97, 0.88], decks: [0.80, 0.85, 0.87, 0.85, 0.82, 0.80, 0.83, 0.77, 0.64], cabin: [-0.90, -0.78, 0.20, 0.56], spokes: 10, radius: 0.345 },
  formula_open: { shape: 'formula', length: 4.95, width: 2.06, height: 1.02, frontAxle: 1.66, rearAxle: -1.56, widths: [1, 1, 1], decks: [0.35, 0.35, 0.35], cabin: [-0.4, -0.1, 0.1, 0.3], spokes: 8, radius: 0.36 },
};

export interface CarMesh {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  hoodPivot?: THREE.Group;
  trunkPivot?: THREE.Group;
  engineBay?: THREE.Group;
  frunkBay?: THREE.Group;
  steeringWheel?: THREE.Object3D | null;
  interiorEyeLocal?: THREE.Vector3 | null;
  hasInterior?: boolean;
  frontBumperZ?: number;
  bodyLength?: number;
  bodyHeight?: number;
  wheels: (Hub & { front: boolean })[];
  paint: Mat;
  glass: Mat;
  headlight: Mat;
  brake: Mat;
}

const spline = (values: number[], t: number) => {
  const p = THREE.MathUtils.clamp(t, 0, 1) * (values.length - 1);
  const i = Math.min(values.length - 2, Math.floor(p));
  const u = p - i;
  const a = values[Math.max(0, i - 1)];
  const b = values[i];
  const c = values[i + 1];
  const d = values[Math.min(values.length - 1, i + 2)];
  return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
};
function box(g: THREE.Group, mat: Mat, p: P, s: P, rot?: P) {
  return mesh(g, new THREE.BoxGeometry(...s), mat, p, rot);
}

let conceptTemplate: THREE.Group | null = null;
let conceptBaseSize = new THREE.Vector3(2.0, 1.25, 4.7);
let conceptBaseHubs: Array<{ pos: THREE.Vector3; radius: number; width: number }> = [];
let conceptPromise: Promise<boolean> | null = null;
let wheelRacingTemplate: THREE.Group | null = null;
let kartTemplate: THREE.Group | null = null;
let raceCarTemplate: THREE.Group | null = null;
let raceFutureTemplate: THREE.Group | null = null;
let sedanSportsTemplate: THREE.Group | null = null;
let hatchbackTemplate: THREE.Group | null = null;
let lastVehicleLoadError: string | null = null;

function prepareConceptBase(root: THREE.Group) {
  root.updateMatrixWorld(true);
  const wheelNamesList = ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'];
  const hubs = wheelNamesList.map((name, i) => {
    const node = root.getObjectByName(name);
    if (!node) {
      return {
        node: null,
        pos: new THREE.Vector3(i % 2 ? -0.92 : 0.92, 0.36, i < 2 ? 1.43 : -1.35),
        radius: 0.36,
        width: 0.27,
      };
    }
    node.quaternion.identity();
    root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(node, true);
    const v = b.getSize(new THREE.Vector3());
    return { node, pos: b.getCenter(new THREE.Vector3()), radius: Math.max(0.24, v.y * 0.5), width: Math.max(0.18, v.x) };
  });
  const baseBounds = new THREE.Box3().setFromObject(root, true);
  baseBounds.getSize(conceptBaseSize);
  conceptBaseHubs = hubs.map((h) => ({ pos: h.pos.clone(), radius: h.radius, width: h.width }));
  for (const h of hubs) h.node?.removeFromParent();
  root.getObjectByName('Axles')?.removeFromParent();
  root.updateMatrixWorld(true);
}

export function getVehicleLoadStatus(): { ready: boolean; error: string | null; loadedModels: string[] } {
  const loadedModels: string[] = [];
  if (conceptTemplate) loadedModels.push('/assets/models/concept_car.glb');
  if (wheelRacingTemplate) loadedModels.push('/assets/models/wheel_racing.glb');
  if (kartTemplate) loadedModels.push('/assets/models/kart_oobi.glb');
  if (raceCarTemplate) loadedModels.push('/assets/models/race_car.glb');
  if (raceFutureTemplate) loadedModels.push('/assets/models/race_future.glb');
  if (sedanSportsTemplate) loadedModels.push('/assets/models/sedan_sports.glb');
  if (hatchbackTemplate) loadedModels.push('/assets/models/hatchback_sports.glb');
  return { ready: Boolean(conceptTemplate), error: lastVehicleLoadError, loadedModels };
}

export function prepareDetailedCar(): Promise<boolean> {
  if (conceptTemplate) return Promise.resolve(true);
  if (!conceptPromise) {
    lastVehicleLoadError = null;
    conceptPromise = Promise.allSettled([
      loadModelClone('concept_car', { targetLength: 4.7, castShadow: true }).then(({ root }) => {
        prepareConceptBase(root);
        conceptTemplate = root;
      }),
      loadModelClone('wheel_racing', { targetSize: 0.72, castShadow: true }).then(({ root }) => {
        wheelRacingTemplate = root;
      }),
      loadModelClone('kart_oobi', { targetLength: 2.35, castShadow: true }).then(({ root }) => {
        kartTemplate = root;
      }),
      loadModelClone('race_car', { targetLength: 4.72, castShadow: true }).then(({ root }) => {
        raceCarTemplate = root;
      }),
      loadModelClone('race_future', { targetLength: 4.78, castShadow: true }).then(({ root }) => {
        raceFutureTemplate = root;
      }),
      loadModelClone('sedan_sports', { targetLength: 4.65, castShadow: true }).then(({ root }) => {
        sedanSportsTemplate = root;
      }),
      loadModelClone('hatchback_sports', { targetLength: 4.22, castShadow: true }).then(({ root }) => {
        hatchbackTemplate = root;
      }),
    ]).then((results) => {
      const conceptResult = results[0];
      if (conceptResult.status === 'rejected') {
        lastVehicleLoadError = `Impossible de charger /assets/models/concept_car.glb : ${String(conceptResult.reason)}`;
        console.error('[BUZZ Vehicles]', lastVehicleLoadError);
        conceptPromise = null;
        return false;
      }
      results.forEach((res, idx) => {
        if (res.status === 'rejected') {
          console.warn(`[BUZZ Vehicles] Modèle secondaire #${idx} non chargé :`, res.reason);
        }
      });
      return true;
    });
  }
  return conceptPromise;
}

const BODY_MORPHS: Record<string, [number, number, number, number, number]> = {
  // Original 10 silhouettes
  corsa_monza: [0, 0, 0, 0, 0],
  coupe_stuttgart: [-0.32, 0.10, -0.04, 0.10, 0.08],
  rs_turbo_v8: [-0.48, 0.02, 0.17, 0.03, 0.10],
  citadine_gt: [-0.15, 0.37, 0.15, -0.05, 0.28],
  berline_elan: [-0.30, 0.15, 0.25, -0.04, 0.22],
  toro_veloce: [0.10, 0.09, -0.13, 0.14, -0.095],
  eclair_w16: [-0.08, 0.13, 0.06, 0.22, 0.02],
  apex_proto: [0.16, -0.02, -0.16, 0.19, -0.17],
  muscle_500: [-0.43, 0.26, 0.27, 0.12, 0.17],
  roadster_s: [-0.23, -0.09, 0.10, -0.08, -0.12],
  // Complete coverage for all 25 user-catalog vehicles
  noir_phantom: [0.12, 0.08, -0.12, 0.18, -0.11],
  valkyrie_aero: [0.18, -0.04, -0.18, 0.21, -0.15],
  stealth_proto: [0.14, 0.04, -0.14, 0.20, -0.12],
  carbon_fury: [0.08, 0.06, -0.06, 0.16, -0.07],
  formula_open: [0.22, -0.06, -0.22, 0.10, -0.20],
  mistral_w12: [-0.24, 0.16, 0.18, 0.06, 0.15],
  obsidian_gt: [-0.18, 0.08, 0.08, 0.16, 0.02],
  shadow_v8: [-0.12, 0.05, 0.04, 0.14, -0.04],
  solaris_rs: [-0.06, 0.04, -0.04, 0.12, -0.05],
  emerald_v12: [-0.28, 0.09, 0.14, 0.08, 0.06],
  city_phantom: [-0.30, 0.16, 0.24, -0.02, 0.20],
  classic_gt: [-0.42, 0.22, 0.26, 0.10, 0.14],
  heritage_70: [-0.36, 0.12, 0.18, 0.08, 0.04],
  rally_grb: [-0.14, 0.28, 0.12, 0.14, 0.22],
  alpine_rally_rs: [-0.18, 0.34, 0.14, 0.10, 0.26],
  suv_apex: [-0.28, 0.42, 0.24, 0.12, 0.46],
};
const wheelNames = ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'];

interface SculptEntry {
  model: THREE.Group;
  hubs: { pos: THREE.Vector3; radius: number; width: number }[];
}
// Safe cache keyed by carId: never disposes geometry while another car on track uses it!
const sculptCache = new Map<string, SculptEntry>();

function sculptConcept(id: string): SculptEntry | null {
  if (!conceptTemplate || conceptBaseHubs.length === 0) return null;
  const f = profileForId(id);
  const sx = THREE.MathUtils.clamp(f.width / Math.max(0.5, conceptBaseSize.x), 0.78, 1.24);
  const sy = THREE.MathUtils.clamp(f.height / Math.max(0.5, conceptBaseSize.y), 0.80, 1.48);
  const sz = THREE.MathUtils.clamp(f.length / Math.max(0.5, conceptBaseSize.z), 0.75, 1.18);
  // Instant zero-copy scene graph clone: shares all 162,766 GPU vertices across cars (<1ms!)
  const model = conceptTemplate.clone(true);
  model.scale.set(sx, sy, sz);
  const hubs = conceptBaseHubs.map((h) => ({
    pos: new THREE.Vector3(h.pos.x * sx, h.radius * Math.min(1.18, sy), h.pos.z * sz),
    radius: h.radius * Math.min(1.18, sy),
    width: THREE.MathUtils.clamp(h.width * sx, 0.20, 0.38),
  }));
  // Keep unused map reference clean
  void BODY_MORPHS;
  void wheelNames;
  void sculptCache;
  return { model, hubs };
}

function buildGlbVehicleAsset(
  template: THREE.Group,
  color: number,
  rimColor: number,
  style: VehicleStyle,
  targetWheelNames: string[] = ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right'],
): CarMesh {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const model = template.clone(true);
  model.updateMatrixWorld(true);

  const paint = paintMat(color);
  customizePaint(paint, style);
  const glass = glassMat();
  tuneGlass(glass, style);
  const headlight = lightMat(0xf4fbff, 'headlight');
  headlight.emissiveIntensity = 2.4;
  const brake = lightMat(0xff1e38, 'brakelight');
  brake.emissiveIntensity = 1.4;

  const wheels: CarMesh['wheels'] = [];
  targetWheelNames.forEach((name, i) => {
    const node = model.getObjectByName(name);
    if (!node) return;
    const b = new THREE.Box3().setFromObject(node);
    const sz = b.getSize(new THREE.Vector3());
    const ctr = b.getCenter(new THREE.Vector3());
    node.removeFromParent();
    const front = name.includes('front') || i < 2;
    const r = Math.max(0.18, sz.y * 0.5) * THREE.MathUtils.clamp(style.wheelScale ?? 1, 0.85, 1.25);
    const w = Math.max(0.16, sz.x) * THREE.MathUtils.clamp(style.tireWidthScale ?? 1, 0.8, 1.4);
    const steerPivot = new THREE.Group();
    const pivot = new THREE.Group();
    steerPivot.position.set(ctr.x, r, ctr.z);
    steerPivot.add(pivot);
    const clonedWheel = node.clone(true);
    clonedWheel.position.sub(ctr);
    clonedWheel.scale.set(
      THREE.MathUtils.clamp(style.tireWidthScale ?? 1, 0.8, 1.4),
      THREE.MathUtils.clamp(style.wheelScale ?? 1, 0.85, 1.25),
      THREE.MathUtils.clamp(style.wheelScale ?? 1, 0.85, 1.25),
    );
    clonedWheel.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.userData.__sharedGeo = true;
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    pivot.add(clonedWheel);
    root.add(steerPivot);
    wheels.push({ steerPivot, pivot, radius: r, front });
    void w;
  });

  // Subtle tint upgrade keeping real GLB colormap texture intact
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.userData.__sharedGeo = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const nextMats = mats.map((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          const copy = m.clone();
          if (!copy.map) {
            copy.color.setHex(color);
          } else {
            copy.color.setHex(0xffffff).lerp(new THREE.Color(color), 0.28);
          }
          copy.metalness = 0.35;
          copy.roughness = 0.28;
          return copy;
        }
        return m;
      });
      o.material = Array.isArray(o.material) ? nextMats : nextMats[0];
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  bodyGroup.add(model);
  root.add(bodyGroup);
  addNeon(root, style.neon ?? 0, 1.9, 4.2);
  void rimColor;
  return { root, bodyGroup, wheels, paint, glass, headlight, brake };
}

function buildDetailedCar(
  id: string,
  color: number,
  rimColor: number,
  kit: BodyKit,
  style: VehicleStyle,
): CarMesh | null {
  const sculpt = sculptConcept(id);
  if (!sculpt) return null;
  const f = profileForId(id);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const model = sculpt.model.clone(true);
  bodyGroup.add(model);
  root.add(bodyGroup);

  const oldPaint: THREE.MeshPhysicalMaterial[] = [];
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) {
        if (m.name.toLowerCase().startsWith('paint 1') && m instanceof THREE.MeshPhysicalMaterial) oldPaint.push(m);
      }
    }
  });
  const paint = oldPaint[0]?.clone() ?? paintMat(color);
  paint.color.setHex(color);
  customizePaint(paint, style);
  if (paint.normalScale) paint.normalScale.set(0.24, 0.24);
  paint.envMapIntensity = 1.3;

  // Matching secondary accent paint (so car never shows leftover factory Carmine/Pearl stripes!)
  const paintAccent = rgb(color, 0.55, 0.28);
  paintAccent.color.multiplyScalar(kit === 'stock' ? 0.36 : 0.16);

  const glass = glassMat();
  tuneGlass(glass, style);

  const headlight = lightMat(0xf4fbff, 'headlight');
  headlight.emissiveIntensity = 2.6;
  const brake = lightMat(0xff1e38, 'brakelight');
  brake.emissiveIntensity = 1.45;

  const matMap = new Map<THREE.Material, THREE.Material>();
  const resolve = (m: THREE.Material) => {
    const nm = (m.name || '').toLowerCase();
    if (nm.startsWith('paint 1')) return paint;
    if (nm.startsWith('paint 2')) return paintAccent;
    if (nm.includes('glass')) return glass;
    if (nm.includes('headlight')) return headlight;
    if (nm.includes('brakelight')) return brake;
    if (!matMap.has(m)) {
      const copy = m.clone();
      if (copy instanceof THREE.MeshPhysicalMaterial && copy.transmission > 0) {
        copy.transmission = 0;
        copy.transparent = true;
        copy.opacity = 0.62;
        copy.depthWrite = false;
      }
      matMap.set(m, copy);
    }
    return matMap.get(m)!;
  };
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.userData.__sharedGeo = true;
      o.material = Array.isArray(o.material) ? o.material.map(resolve) : resolve(o.material);
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  const wScale = THREE.MathUtils.clamp(style.wheelScale ?? 1, 0.84, 1.24);
  const twScale = THREE.MathUtils.clamp(style.tireWidthScale ?? 1, 0.78, 1.42);
  const wheels: CarMesh['wheels'] = [];
  for (let i = 0; i < 4; i++) {
    const { pos, radius, width } = sculpt.hubs[i];
    const front = i < 2;
    const r = radius * wScale;
    const w = width * twScale;
    const h = wheel(root, [pos.x, r, pos.z], r, w, rimColor, spokesFor(f.spokes, style.rimStyle), front);
    wheels.push({ ...h, front });
  }
  void wheelRacingTemplate;

  const carbon = rgb(0x14181e, 0.55, 0.36);
  const dark = rgb(0x101419, 0.18, 0.55);
  const metal = rgb(0x939fa9, 0.84, 0.24);
  const L = f.length / 2;
  const W = f.width / 2;
  const isHyper = ['toro_veloce', 'eclair_w16', 'apex_proto', 'noir_phantom', 'valkyrie_aero', 'stealth_proto', 'carbon_fury'].includes(id);

  // Honor customizable front & rear bumpers on the real 3D GLB car!
  const fBump = style.frontBumper ?? (kit === 'wide' ? 'gt' : kit === 'track' ? 'sport' : 'stock');
  const rBump = style.rearBumper ?? (kit === 'wide' ? 'gt' : kit === 'track' ? 'sport' : 'stock');
  if (fBump !== 'stock') {
    addFrontBumper(bodyGroup, fBump, W * 0.92, L, 0.62, paint, carbon, dark, metal, isHyper);
  }
  if (rBump !== 'stock') {
    addRearBumper(bodyGroup, rBump, W * 0.92, L, 0.72, paint, carbon, dark, metal, brake, isHyper);
  }

  if (kit !== 'stock') {
    const extra = kit === 'wide' ? 0.13 : kit === 'track' ? 0.085 : 0.045;
    for (const s of [-1, 1]) {
      line(bodyGroup, carbon, [[s * W * 0.92, 0.17, -1.16], [s * W * 0.94, 0.16, 0], [s * W * 0.92, 0.17, 1]], 0.035 + extra * 0.18);
      if (kit === 'wide') {
        for (const w of wheels.filter((w) => Math.sign(w.steerPivot.position.x) === s)) {
          const p = w.steerPivot.position;
          const arc = Array.from({ length: 25 }, (_, j) => {
            const a = (j * Math.PI) / 24;
            return [p.x + s * 0.14, p.y + Math.sin(a) * (w.radius + 0.065), p.z + Math.cos(a) * (w.radius + 0.065)] as P;
          });
          line(bodyGroup, paint, arc, 0.035);
        }
      }
    }
  }
  if (kit !== 'stock' && (id === 'apex_proto' || id === 'valkyrie_aero')) {
    for (const side of [-1, 1]) box(bodyGroup, carbon, [side * W * 0.55, 0.80, -L + 0.36], [0.06, 0.54, 0.22]);
    box(bodyGroup, carbon, [0, 1.04, -L + 0.36], [W * 1.76, 0.065, 0.37], [0.09, 0, 0]);
  }
  if (kit !== 'stock' && (id === 'rs_turbo_v8' || id === 'muscle_500')) {
    for (const sign of [-1, 1]) rod(bodyGroup, carbon, [sign * W * 0.55, 0.26, -L + 0.12], [sign * W * 0.55, 0.26, -L - 0.035], 0.065, 0.064, 14);
  }
  addNeon(root, style.neon ?? 0, f.width, f.length);
  return { root, bodyGroup, wheels, paint, glass, headlight, brake };
}

const liveryCache = new Map<LiveryId, THREE.CanvasTexture>();
function createLiveryOverlayTexture(livery: LiveryId): THREE.CanvasTexture | null {
  if (!livery || livery === 'none' || typeof document === 'undefined') return null;
  const cached = liveryCache.get(livery);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 512, 512);
  if (livery === 'stripes') {
    // Crisp motorsport twin center stripes with razor pinstripes
    g.fillStyle = 'rgba(248,250,252,0.96)';
    g.fillRect(206, 0, 38, 512);
    g.fillRect(268, 0, 38, 512);
    g.fillStyle = '#0ea5e9';
    g.fillRect(190, 0, 8, 512);
    g.fillRect(314, 0, 8, 512);
  } else if (livery === 'flames') {
    // Sleek sweeping hot-rod contour flames (no boxy fill)
    const grad = g.createLinearGradient(0, 480, 0, 40);
    grad.addColorStop(0, '#dc2626');
    grad.addColorStop(0.55, '#f97316');
    grad.addColorStop(1, '#fef08a');
    g.fillStyle = grad;
    for (const [cx, scale] of [[155, 0.78], [256, 1.0], [357, 0.78]] as const) {
      g.beginPath();
      g.moveTo(cx - 28 * scale, 512);
      g.bezierCurveTo(cx - 38 * scale, 350, cx - 10 * scale, 220, cx + 6 * scale, 90 + (1 - scale) * 90);
      g.bezierCurveTo(cx + 22 * scale, 230, cx + 40 * scale, 350, cx + 28 * scale, 512);
      g.closePath();
      g.fill();
    }
  } else if (livery === 'drift_tribal') {
    // Sharp angular motorsport diagonal slash + clean racing circle badge
    g.fillStyle = 'rgba(248,250,252,0.94)';
    g.beginPath();
    g.moveTo(0, 360);
    g.lineTo(512, 110);
    g.lineTo(512, 175);
    g.lineTo(0, 425);
    g.closePath();
    g.fill();
    g.fillStyle = '#ff007a';
    g.beginPath();
    g.moveTo(0, 438);
    g.lineTo(512, 188);
    g.lineTo(512, 212);
    g.lineTo(0, 462);
    g.closePath();
    g.fill();
    g.fillStyle = '#0f172a';
    g.beginPath();
    g.arc(256, 256, 62, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = 'italic 900 54px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('360', 256, 258);
  } else if (livery === 'checkers') {
    // Clean tapering racing checkered band
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 12; x++) {
        if ((x + y) % 2 === 0) {
          const alpha = Math.max(0.18, 0.92 - y * 0.11);
          g.fillStyle = `rgba(248,250,252,${alpha})`;
          g.fillRect(x * 44, 120 + y * 36, 44, 36);
        }
      }
    }
  } else if (livery === 'lightning') {
    // Sharp electric cyan & white vector bolt
    g.fillStyle = '#00e5ff';
    g.beginPath();
    g.moveTo(318, 28);
    g.lineTo(148, 258);
    g.lineTo(258, 258);
    g.lineTo(182, 488);
    g.lineTo(372, 212);
    g.lineTo(268, 212);
    g.closePath();
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 5;
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  liveryCache.set(livery, tex);
  return tex;
}

function getCanopyGlassTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;

  // Base tinted glass color (white multiplies with material.color so tint picker works!)
  g.fillStyle = '#d4e2ee';
  g.fillRect(0, 0, w, h);

  // Subtle curved reflection sheen across glass panels
  const sheen = g.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.32, 'rgba(200,225,248,0.06)');
  sheen.addColorStop(0.58, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(1, 'rgba(150,185,220,0.08)');
  g.fillStyle = sheen;
  g.fillRect(0, 0, w, h);

  // U maps laterally across canopy (-bw -> +bw), V maps rear -> front (0 = cBack, 1 = cFront)
  // Remember Canvas Y=0 is V=1 (FRONT windshield top/bottom in Three.js flipY=true)!
  const drawPill = (x: number, y: number, pw: number, ph: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, pw, ph, r);
    g.fill();
  };

  // Gloss piano-black ceramic frit border separating FRONT windshield, SIDE windows, and REAR window smoothly!
  const frit = '#0b0f14';

  // Top roof center band (covers the curved upper shell smoothly)
  g.fillStyle = '#0f141c';
  g.fillRect(0, 0, w, 30); // front cowl rubber seal (flush)
  g.fillRect(0, h - 30, w, 30); // rear deck rubber seal (flush)

  // Flush curved A-pillar strips between front windshield and side windows
  for (const x of [172, w - 172]) {
    g.save();
    g.fillStyle = frit;
    g.beginPath();
    g.moveTo(x - 24, 0);
    g.lineTo(x + 24, 0);
    g.lineTo(x + 18, 360);
    g.lineTo(x - 18, 360);
    g.closePath();
    g.fill();
    g.restore();
  }

  // Flush curved C-pillar strips between rear glass and side quarter windows
  for (const x of [176, w - 176]) {
    g.save();
    g.fillStyle = frit;
    g.beginPath();
    g.moveTo(x - 26, h - 360);
    g.lineTo(x + 26, h - 360);
    g.lineTo(x + 42, h);
    g.lineTo(x - 42, h);
    g.closePath();
    g.fill();
    g.restore();
  }

  // Flush curved windshield header / brow & rear window header (follows rounded glass line!)
  g.strokeStyle = frit;
  g.lineWidth = 34;
  g.lineCap = 'round';
  // Front windshield top arch
  g.beginPath();
  g.moveTo(155, 290);
  g.quadraticCurveTo(w * 0.5, 240, w - 155, 290);
  g.stroke();
  // Rear window top arch
  g.beginPath();
  g.moveTo(155, h - 295);
  g.quadraticCurveTo(w * 0.5, h - 255, w - 155, h - 295);
  g.stroke();

  // Slim flush gloss-black B-pillar separating front door window from rear quarter window on BOTH sides
  for (const x0 of [0, w - 210]) {
    drawPill(x0, 565, 210, 34, 14, frit);
    // Flush side beltline trim along bottom of side glass
    drawPill(x0 < w * 0.5 ? 0 : w - 26, 0, 26, h, 8, frit);
  }

  // Subtle rounded inner corner ceramic dots mask on front windshield
  g.fillStyle = 'rgba(8, 11, 16, 0.55)';
  g.beginPath();
  g.arc(w * 0.5, 28, 34, 0, Math.PI * 2); // rear-view mirror mount pad
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let cachedCanopyTex: THREE.CanvasTexture | null = null;
function canopyGlassTexture(): THREE.CanvasTexture | null {
  if (!cachedCanopyTex) cachedCanopyTex = getCanopyGlassTexture();
  return cachedCanopyTex;
}

function addFrontBumper(
  body: THREE.Group,
  kind: BumperStyle,
  fw: number,
  L: number,
  ny: number,
  paint: Mat,
  carbon: Mat,
  dark: Mat,
  metal: Mat,
  isHyper: boolean,
) {
  const baseY = isHyper ? 0.11 : 0.16;
  const mouthY = isHyper ? 0.22 : 0.28;
  const mouthZ = L - (isHyper ? 0.00 : -0.02);
  const towMat = rgb(0xe11d48, 0.12, 0.42);
  const pipeMat = rgb(0x38bdf8, 0.78, 0.22);

  // Sculpted wrap-around lower front splitter lip — unmistakably distinct per style!
  const chinW = fw * (kind === 'gt' ? 1.13 : kind === 'sport' ? 1.07 : kind === 'drift' ? 1.04 : 0.99);
  const chinD = kind === 'gt' ? 0.42 : kind === 'sport' ? 0.30 : kind === 'drift' ? 0.22 : 0.19;
  const chinMat = kind === 'stock' ? paint : carbon;
  ell(body, chinMat, [0, baseY + 0.032, mouthZ - 0.02 + (kind === 'gt' ? 0.08 : kind === 'sport' ? 0.03 : 0)], [chinW, 0.036, chinD]);

  // Deep recessed central radiator intake mouth + crisp horizontal aero blade
  const mouthW = fw * (kind === 'drift' ? 1.24 : kind === 'gt' ? 1.08 : 0.98);
  const mouthH = kind === 'drift' ? 0.25 : 0.18;
  ell(body, dark, [0, mouthY, mouthZ - 0.06], [mouthW * 0.52, mouthH * 0.52, 0.16]);
  ell(body, carbon, [0, mouthY - 0.01, mouthZ + 0.015], [mouthW * 0.48, 0.016, 0.06]);

  // Sculpted corner air intakes curving around the nose
  for (const s of [-1, 1]) {
    ell(body, dark, [s * fw * 0.68, mouthY + 0.025, mouthZ - 0.10], [fw * 0.18, 0.088, 0.13], [0, s * 0.28, 0]);
    // Outer sweeping trim fin
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.19, 0.20),
      kind === 'stock' ? paint : carbon,
    );
    blade.position.set(s * fw * 0.88, mouthY + 0.02, mouthZ - 0.11);
    blade.rotation.set(0.08, s * 0.22, -s * 0.14);
    body.add(blade);
  }

  // Twin vertical aero strakes on Sport / GT / Stock hypercar
  if (kind !== 'drift' && (isHyper || kind === 'sport' || kind === 'gt')) {
    for (const sx of [-0.28, 0.28]) {
      const strake = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, 0.24), carbon);
      strake.position.set(sx, mouthY - 0.01, mouthZ + 0.01);
      strake.rotation.x = 0.20;
      body.add(strake);
    }
  }

  // Exposed front-mount aluminum intercooler core for Sport & Drift!
  if (kind === 'sport' || kind === 'drift') {
    const icW = kind === 'drift' ? fw * 1.08 : fw * 0.82;
    const icH = kind === 'drift' ? 0.21 : 0.14;
    box(body, metal, [0, mouthY + 0.01, mouthZ + 0.035], [icW, icH, 0.075]);
    for (let r = -2; r <= 2; r++) {
      box(body, dark, [0, mouthY + 0.01 + r * 0.032, mouthZ + 0.074], [icW * 0.96, 0.008, 0.01]);
    }
    if (kind === 'drift') {
      // Curved anodized blue turbo charge pipes + front tow strap + exposed bash bar!
      for (const s of [-1, 1]) {
        line(
          body,
          pipeMat,
          [
            [s * (icW * 0.50), mouthY + 0.01, mouthZ + 0.04],
            [s * (icW * 0.64), mouthY + 0.06, mouthZ - 0.04],
            [s * (icW * 0.58), mouthY + 0.10, mouthZ - 0.20],
          ],
          0.026,
        );
      }
      rod(body, metal, [-fw * 0.80, mouthY - 0.06, mouthZ + 0.09], [fw * 0.80, mouthY - 0.06, mouthZ + 0.09], 0.026);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.17), towMat);
      strap.position.set(fw * 0.42, mouthY - 0.06, mouthZ + 0.14);
      strap.rotation.y = 0.22;
      body.add(strap);
    }
  }

  // Sport & GT prominent corner dive-plane canards + GT splitter support rods & endplates
  if (kind === 'sport' || kind === 'gt') {
    for (const s of [-1, 1]) {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.26), carbon);
      canard.position.set(s * (fw * 0.94), mouthY + 0.10, mouthZ - 0.12);
      canard.rotation.set(0.22, s * 0.28, -s * 0.22);
      body.add(canard);

      if (kind === 'gt') {
        const canardTop = canard.clone();
        canardTop.position.y += 0.11;
        canardTop.scale.setScalar(0.88);
        body.add(canardTop);
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.20, 0.36), carbon);
        ep.position.set(s * (chinW + 0.01), baseY + 0.11, mouthZ + 0.01);
        body.add(ep);
        rod(body, metal, [s * 0.40, baseY + 0.05, mouthZ + 0.20], [s * 0.34, mouthY + 0.10, mouthZ + 0.02], 0.011);
      }
    }
  }
  void ny;
}

function addRearBumper(
  body: THREE.Group,
  kind: BumperStyle,
  tw: number,
  L: number,
  ty: number,
  paint: Mat,
  carbon: Mat,
  dark: Mat,
  metal: Mat,
  brakeMat: Mat,
  isHyper: boolean,
) {
  const towMat = rgb(0xe11d48, 0.12, 0.42);
  const burnTipMat = rgb(0x38bdf8, 0.85, 0.18);
  const zBack = -L + 0.05;

  // Sculpted curved rear upper heat-extractor vent fascia (replaces flat wall!)
  ell(body, dark, [0, Math.max(0.46, ty - 0.12), -L + 0.02], [tw * 0.82, 0.115, 0.12]);
  // Fine horizontal carbon louver slats inside the rear heat extractor grille
  for (let lv = -1; lv <= 1; lv++) {
    ell(body, carbon, [0, Math.max(0.46, ty - 0.12) + lv * 0.042, -L - 0.02], [tw * 0.72, 0.012, 0.045]);
  }

  // Swept upswept aerodynamic rear underbody diffuser + curved fins
  if (kind !== 'drift') {
    const diffD = kind === 'gt' ? 0.38 : kind === 'sport' ? 0.28 : 0.20;
    const diffMat = kind === 'stock' ? dark : carbon;
    ell(body, diffMat, [0, 0.19, zBack - (diffD - 0.18) * 0.42], [tw * 0.84, 0.088, diffD * 0.68], [-0.26, 0, 0]);
    const fins = kind === 'gt' ? [-0.62, -0.37, -0.14, 0.14, 0.37, 0.62] : kind === 'sport' ? [-0.54, -0.22, 0.22, 0.54] : [-0.36, 0.36];
    for (const fx of fins) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.17, diffD + 0.06), carbon);
      fin.position.set(fx * Math.min(1, tw / 0.88), 0.185, zBack - (diffD - 0.20) * 0.44);
      fin.rotation.x = -0.28;
      body.add(fin);
    }
  } else {
    // Exposed curved aluminum drift bash bar + red tow strap
    line(
      body,
      metal,
      [
        [-tw * 0.78, 0.25, -L + 0.08],
        [-tw * 0.45, 0.26, -L - 0.08],
        [tw * 0.45, 0.26, -L - 0.08],
        [tw * 0.78, 0.25, -L + 0.08],
      ],
      0.036,
    );
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.16), towMat);
    strap.position.set(0.0, 0.22, -L - 0.14);
    body.add(strap);
  }

  // GT prominent central F1-style triangular rain brake light + corner aero vents
  if (kind === 'gt') {
    const rainLight = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.09, 3), brakeMat);
    rainLight.position.set(0, 0.22, -L - 0.16);
    rainLight.rotation.x = -Math.PI / 2;
    body.add(rainLight);
    for (const s of [-1, 1]) {
      ell(body, dark, [s * tw * 0.76, 0.42, zBack - 0.02], [0.09, 0.12, 0.05]);
      box(body, carbon, [s * tw * 0.87, 0.42, zBack - 0.06], [0.032, 0.24, 0.16]);
    }
  }

  // Sculpted quad/dual/cannon exhaust tips nestled cleanly in the rear fascia!
  for (const s of [-1, 1]) {
    if (kind === 'gt' || (isHyper && kind === 'stock')) {
      for (const ex of [0.14, 0.28]) {
        rod(body, metal, [s * ex, 0.34, -L + 0.10], [s * ex, 0.34, -L - 0.11], 0.048, 0.054);
        rod(body, dark, [s * ex, 0.34, -L - 0.095], [s * ex, 0.34, -L - 0.115], 0.037, 0.037);
      }
    } else if (kind === 'drift') {
      rod(body, burnTipMat, [s * tw * 0.46, 0.26, -L + 0.10], [s * tw * 0.54, 0.29, -L - 0.18], 0.072, 0.078);
      rod(body, dark, [s * tw * 0.53, 0.286, -L - 0.16], [s * tw * 0.542, 0.292, -L - 0.185], 0.056, 0.056);
    } else if (kind === 'sport') {
      rod(body, burnTipMat, [s * tw * 0.52, 0.27, -L + 0.10], [s * tw * 0.52, 0.27, -L - 0.12], 0.062, 0.066);
      rod(body, dark, [s * tw * 0.52, 0.27, -L - 0.105], [s * tw * 0.52, 0.27, -L - 0.125], 0.046, 0.046);
    } else {
      rod(body, metal, [s * tw * 0.56, 0.27, -L + 0.10], [s * tw * 0.56, 0.27, -L - 0.08], 0.048, 0.052);
    }
  }
  void paint;
}

function addWingMirrors(
  body: THREE.Group,
  kind: MirrorStyle,
  s: -1 | 1,
  W: number,
  my: number,
  mz: number,
  paint: Mat,
  carbon: Mat,
  dark: Mat,
  ledMat: Mat,
) {
  if (kind === 'f1') {
    rod(body, carbon, [s * W * 0.72, my - 0.08, mz], [s * W * 1.04, my + 0.02, mz - 0.04], 0.013);
    rod(body, carbon, [s * W * 0.78, my - 0.02, mz + 0.06], [s * W * 1.04, my + 0.04, mz - 0.02], 0.011);
    ell(body, carbon, [s * W * 1.09, my + 0.035, mz - 0.04], [0.115, 0.032, 0.065]);
    ell(body, dark, [s * W * 1.09, my + 0.035, mz - 0.088], [0.085, 0.022, 0.012]);
  } else if (kind === 'rally') {
    rod(body, dark, [s * W * 0.72, my - 0.05, mz], [s * W * 1.01, my + 0.07, mz - 0.02], 0.024);
    ell(body, paint, [s * W * 1.08, my + 0.09, mz - 0.03], [0.125, 0.076, 0.076]);
    ell(body, ledMat, [s * W * 1.11, my + 0.09, mz + 0.038], [0.072, 0.016, 0.012]);
  } else if (kind === 'carbon') {
    rod(body, carbon, [s * W * 0.72, my - 0.06, mz], [s * W * 1.03, my + 0.08, mz - 0.04], 0.02);
    ell(body, carbon, [s * W * 1.07, my + 0.09, mz - 0.05], [0.13, 0.058, 0.092]);
  } else {
    rod(body, paint, [s * W * 0.72, my - 0.06, mz], [s * W * 1.02, my + 0.06, mz - 0.03], 0.022);
    ell(body, paint, [s * W * 1.06, my + 0.07, mz - 0.04], [0.125, 0.062, 0.095]);
  }
}

/**
 * High-detail sculpted motorsport engine bay — ZERO boxy stacked cubes!
 * Curved cylinder banks, ribbed valve covers, sweeping TubeGeometry intake runners
 * & titanium exhaust headers, spiral snail turbos, billet pulleys & belt,
 * twin cooling fans, coolant expansion cylinder, oil cap & carbon strut brace.
 */
function buildEngineBay(style: VehicleStyle, yBase: number, zCenter: number, scale = 1): THREE.Group {
  const bay = new THREE.Group();
  bay.position.set(0, yBase, zCenter);
  bay.scale.setScalar(scale);

  const eb = style.engineBlock ?? 'v8_super';
  const tb = style.turbo ?? 'none';
  const af = style.airFilter ?? 'stock';

  const blockMat = rgb(0x4b5563, 0.80, 0.34);
  const aluMat = rgb(0xd4dce4, 0.90, 0.22);
  const chrome = rgb(0xeef4fa, 0.96, 0.14);
  const titanium = rgb(0xa89f91, 0.88, 0.26);
  const darkCarbon = rgb(0x181d24, 0.42, 0.34);
  const siliconeBlue = rgb(0x0284c7, 0.08, 0.38);
  const redCover = rgb(0xc81e1e, 0.42, 0.24);
  const goldHeat = rgb(0xd4a026, 0.82, 0.26);
  const rubber = rgb(0x15181d, 0.05, 0.9);
  const coolantMat = rgb(0x38bdf8, 0.1, 0.25);

  // Recessed sculpted carbon engine bay surround & firewall heat shield
  ell(bay, darkCarbon, [0, -0.06, 0], [0.64, 0.05, 0.56]);
  for (const s of [-1, 1]) {
    // Slanted carbon side bay heat-shields
    ell(bay, darkCarbon, [s * 0.56, 0.10, 0], [0.06, 0.14, 0.48], [0, 0, s * 0.18]);
    // Billet suspension tower domes + mounting bolts
    mesh(bay, new THREE.CylinderGeometry(0.082, 0.102, 0.06, 20), aluMat, [s * 0.50, 0.24, 0.20]);
    mesh(bay, new THREE.CylinderGeometry(0.036, 0.036, 0.075, 12), darkCarbon, [s * 0.50, 0.24, 0.20]);
    for (let b = 0; b < 3; b++) {
      const ba = (b * Math.PI * 2) / 3;
      mesh(bay, new THREE.CylinderGeometry(0.011, 0.011, 0.082, 6), chrome, [s * 0.50 + Math.cos(ba) * 0.062, 0.24, 0.20 + Math.sin(ba) * 0.062]);
    }
  }
  // Curved billet-and-carbon X strut tower brace bar!
  line(
    bay,
    chrome,
    [
      [-0.50, 0.26, 0.20],
      [-0.24, 0.34, 0.24],
      [0.24, 0.34, 0.24],
      [0.50, 0.26, 0.20],
    ],
    0.018,
  );
  // Subtle gold reflective rear heat-shield bulkhead
  ell(bay, goldHeat, [0, 0.11, -0.46], [0.48, 0.13, 0.03]);

  // Curved cast-aluminum oil pan & lower rounded crank case
  ell(bay, blockMat, [0, 0.03, 0], [0.24, 0.11, 0.36]);
  mesh(bay, new THREE.CylinderGeometry(0.11, 0.11, 0.62, 18), blockMat, [0, 0.08, 0], [Math.PI / 2, 0, 0]);

  // Front serpentine pulley assembly & rubber belt drive
  for (const [px, py, pr] of [[0, 0.09, 0.068], [0.11, 0.17, 0.044], [-0.11, 0.15, 0.048]] as [number, number, number][]) {
    mesh(bay, new THREE.CylinderGeometry(pr, pr, 0.032, 18), aluMat, [px, py, 0.36], [Math.PI / 2, 0, 0]);
    mesh(bay, new THREE.CylinderGeometry(pr * 0.45, pr * 0.45, 0.040, 10), darkCarbon, [px, py, 0.36], [Math.PI / 2, 0, 0]);
  }
  line(
    bay,
    rubber,
    [
      [0, 0.025, 0.36],
      [0.14, 0.15, 0.36],
      [0.10, 0.21, 0.36],
      [-0.11, 0.195, 0.36],
      [-0.14, 0.12, 0.36],
      [0, 0.025, 0.36],
    ],
    0.011,
  );

  // Rear cylindrical coolant expansion reservoir + red oil cap
  mesh(bay, new THREE.CylinderGeometry(0.056, 0.052, 0.13, 18), aluMat, [-0.42, 0.14, -0.22]);
  mesh(bay, new THREE.CylinderGeometry(0.048, 0.048, 0.05, 16), coolantMat, [-0.42, 0.16, -0.22]);
  mesh(bay, new THREE.CylinderGeometry(0.024, 0.026, 0.022, 14), redCover, [-0.42, 0.215, -0.22]);

  // Helper to sculpt a rounded ribbed cylinder head + valve cover bank
  const addBank = (side: number, tilt: number, cyls: number, coverMat: Mat, bankZLen: number) => {
    const bank = new THREE.Group();
    bank.position.set(side * (cyls === 0 ? 0 : 0.175), 0.14, 0);
    bank.rotation.z = tilt;

    // Rounded cast head core
    ell(bank, aluMat, [0, 0.0, 0], [0.105, 0.072, bankZLen * 0.56]);
    // Sculpted anodized valve cover shell
    ell(bank, coverMat, [0, 0.068, 0], [0.098, 0.055, bankZLen * 0.54]);
    // Machined cooling ribs across top of valve cover
    for (let r = -1; r <= 1; r++) {
      rod(bank, chrome, [r * 0.036, 0.118, -bankZLen * 0.44], [r * 0.036, 0.118, bankZLen * 0.44], 0.008);
    }
    const count = Math.max(3, Math.abs(cyls));
    for (let i = 0; i < count; i++) {
      const cz = -bankZLen * 0.36 + (bankZLen * 0.72 * i) / Math.max(1, count - 1);
      // Individual coil-pack boot + bolt
      mesh(bank, new THREE.CylinderGeometry(0.022, 0.025, 0.036, 12), darkCarbon, [0, 0.125, cz]);
      mesh(bank, new THREE.CylinderGeometry(0.011, 0.011, 0.044, 8), chrome, [0, 0.128, cz]);
      // Sweeping curved titanium exhaust header pipe curling down from each cylinder!
      const hs = side === 0 ? 1 : side;
      line(
        bay,
        titanium,
        [
          [hs * (side === 0 ? 0.10 : 0.25), 0.14, cz],
          [hs * 0.34, 0.12, cz - 0.03],
          [hs * 0.33, 0.05, cz - 0.14],
          [hs * 0.26, 0.03, -0.34],
        ],
        0.017,
      );
    }
    bay.add(bank);
  };

  // Build engine configuration with REAL curved plenums & runners!
  if (eb === 'i4_turbo') {
    addBank(0, 0, 4, redCover, 0.54);
    // Curved billet intake plenum + 4 swept curved intake runners
    mesh(bay, new THREE.CylinderGeometry(0.052, 0.052, 0.50, 18), aluMat, [-0.18, 0.24, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) {
      const rz = -0.19 + i * 0.127;
      line(bay, aluMat, [[-0.04, 0.22, rz], [-0.13, 0.28, rz], [-0.18, 0.25, rz]], 0.020);
    }
  } else if (eb === 'v6_twin') {
    addBank(-1, 0.44, 3, siliconeBlue, 0.48);
    addBank(1, -0.44, 3, siliconeBlue, 0.48);
    // Central rounded twin-plenum sculpted carbon intake manifold
    for (const s of [-1, 1]) {
      ell(bay, darkCarbon, [s * 0.075, 0.26, 0], [0.068, 0.045, 0.25]);
      for (let i = 0; i < 3; i++) {
        const rz = -0.15 + i * 0.15;
        line(bay, aluMat, [[s * 0.16, 0.20, rz], [s * 0.11, 0.28, rz], [s * 0.07, 0.27, rz]], 0.019);
      }
    }
  } else if (eb === 'v8_super') {
    addBank(-1, 0.48, 4, goldHeat, 0.58);
    addBank(1, -0.48, 4, goldHeat, 0.58);
    // Cast V8 high-flow central intake plenum with curved crossover runners
    ell(bay, aluMat, [0, 0.255, 0], [0.115, 0.055, 0.29]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const rz = -0.19 + i * 0.126;
        line(bay, chrome, [[s * 0.18, 0.21, rz], [s * 0.11, 0.29, rz], [0, 0.265, rz]], 0.018);
      }
    }
  } else {
    // Exotic V12 with twin sculpted red heads & 12 gleaming velocity trumpet stacks!
    addBank(-1, 0.50, 6, redCover, 0.68);
    addBank(1, -0.50, 6, redCover, 0.68);
    for (const s of [-1, 1]) {
      ell(bay, darkCarbon, [s * 0.088, 0.265, 0], [0.066, 0.042, 0.34]);
      for (let i = 0; i < 6; i++) {
        const tz = -0.25 + i * 0.10;
        mesh(bay, new THREE.CylinderGeometry(0.028, 0.019, 0.085, 14), chrome, [s * 0.088, 0.305, tz]);
        mesh(bay, new THREE.TorusGeometry(0.028, 0.006, 8, 16), chrome, [s * 0.088, 0.348, tz], [Math.PI / 2, 0, 0]);
      }
    }
  }

  // Turbo / Supercharger sculpted mechanical hardware (kept compact inside bay!)
  const addTurboSnail = (side: number, zOff: number) => {
    mesh(bay, new THREE.TorusGeometry(0.068, 0.030, 14, 24), chrome, [side * 0.34, 0.19, zOff], [0, Math.PI / 2, 0]);
    mesh(bay, new THREE.CylinderGeometry(0.042, 0.042, 0.055, 16), aluMat, [side * 0.34, 0.19, zOff], [0, 0, Math.PI / 2]);
    // Turbine exhaust snail housing (warm bronze/titanium)
    mesh(bay, new THREE.TorusGeometry(0.055, 0.024, 12, 20), titanium, [side * 0.34, 0.19, zOff - 0.075], [0, Math.PI / 2, 0]);
    // Curved silicone charge pipe with stainless clamps
    line(
      bay,
      siliconeBlue,
      [
        [side * 0.34, 0.25, zOff + 0.01],
        [side * 0.26, 0.29, zOff + 0.08],
        [side * 0.10, 0.27, 0.16],
      ],
      0.024,
    );
  };

  if (tb === 'single') {
    addTurboSnail(1, 0.22);
  } else if (tb === 'twin') {
    addTurboSnail(-1, 0.20);
    addTurboSnail(1, 0.20);
  } else if (tb === 'blower') {
    // Sculpted billet Roots twin-screw supercharger with rounded butterfly scoop
    mesh(bay, new THREE.CylinderGeometry(0.095, 0.095, 0.34, 18), aluMat, [-0.06, 0.30, 0.02], [Math.PI / 2, 0, 0]);
    mesh(bay, new THREE.CylinderGeometry(0.095, 0.095, 0.34, 18), aluMat, [0.06, 0.30, 0.02], [Math.PI / 2, 0, 0]);
    ell(bay, darkCarbon, [0, 0.36, 0.04], [0.155, 0.052, 0.19]);
    for (const dx of [-0.08, 0, 0.08]) {
      mesh(bay, new THREE.CylinderGeometry(0.030, 0.030, 0.028, 16), redCover, [dx, 0.36, 0.21], [Math.PI / 2, 0, 0]);
    }
    rod(bay, darkCarbon, [0, 0.10, 0.34], [0, 0.31, 0.31], 0.034);
  }

  // Sculpted Air Intake Filters
  if (af === 'stock') {
    ell(bay, darkCarbon, [-0.36, 0.16, 0.30], [0.105, 0.068, 0.12]);
  } else if (af === 'cone_red') {
    mesh(bay, new THREE.CylinderGeometry(0.044, 0.078, 0.18, 20), redCover, [-0.38, 0.20, 0.28], [Math.PI / 2, 0, 0]);
    line(bay, chrome, [[-0.38, 0.20, 0.19], [-0.24, 0.25, 0.12], [-0.14, 0.24, 0.08]], 0.024);
  } else if (af === 'dual_blue') {
    for (const s of [-1, 1]) {
      mesh(bay, new THREE.CylinderGeometry(0.040, 0.068, 0.16, 20), siliconeBlue, [s * 0.38, 0.20, 0.30], [Math.PI / 2, 0, 0]);
    }
  } else if (af === 'carbon_ram') {
    ell(bay, darkCarbon, [0, 0.25, 0.34], [0.28, 0.062, 0.11]);
    for (const s of [-1, 1]) {
      line(bay, siliconeBlue, [[s * 0.20, 0.25, 0.30], [s * 0.14, 0.27, 0.18], [s * 0.08, 0.26, 0.08]], 0.024);
    }
  }

  return bay;
}

/**
 * Clean sculpted front luggage / cooling bay revealed under the front opening hood ("Capot").
 */
function buildFrunkBay(yBase: number, zCenter: number, scale = 1): THREE.Group {
  const frunk = new THREE.Group();
  frunk.position.set(0, yBase, zCenter);
  frunk.scale.setScalar(scale);

  const tubMat = rgb(0x13171d, 0.18, 0.72);
  const aluMat = rgb(0xcbd5e1, 0.88, 0.24);
  const carbon = rgb(0x1b212a, 0.45, 0.36);
  const redCap = rgb(0xdc2626, 0.2, 0.4);
  const blueCap = rgb(0x0284c7, 0.15, 0.35);

  // Molded carbon luggage tub + angled radiator cooling duct
  ell(frunk, tubMat, [0, -0.02, 0], [0.54, 0.06, 0.42]);
  // Twin aluminum angled radiator cores with twin electric fans
  for (const s of [-1, 1]) {
    box(frunk, aluMat, [s * 0.22, 0.06, 0.24], [0.26, 0.04, 0.16], [0.42, 0, 0]);
    mesh(frunk, new THREE.TorusGeometry(0.065, 0.012, 8, 20), carbon, [s * 0.22, 0.085, 0.23], [Math.PI / 2 - 0.42, 0, 0]);
  }
  // Curved front carbon strut brace bar
  line(
    frunk,
    carbon,
    [
      [-0.46, 0.10, -0.14],
      [0, 0.14, -0.18],
      [0.46, 0.10, -0.14],
    ],
    0.018,
  );
  // Brake fluid & washer reservoirs
  mesh(frunk, new THREE.CylinderGeometry(0.045, 0.042, 0.09, 16), aluMat, [0.36, 0.07, -0.04]);
  mesh(frunk, new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12), redCap, [0.36, 0.125, -0.04]);
  mesh(frunk, new THREE.CylinderGeometry(0.038, 0.036, 0.08, 16), blueCap, [-0.36, 0.06, -0.02]);

  return frunk;
}

/**
 * Shared sculpted spoiler mounted FLUSH to the exact curved rear deck of any of the 50 cars!
 */
export function addCarSpoiler(
  bodyGroup: THREE.Group,
  id: string,
  spoiler: 'none' | 'sport' | 'gt',
  paintHex: number,
) {
  if (spoiler === 'none') return;
  const f = profileForId(id);
  const L = f.length * 0.5;
  const W = f.width * 0.5;
  const rearZ = -L + 0.18;
  const t = THREE.MathUtils.clamp((rearZ + L) / (2 * L), 0, 1);
  const deckY = spline(f.decks, t) - 0.01;
  const wingW = f.width * (spoiler === 'gt' ? 0.96 : 0.80);
  const wingH = spoiler === 'gt' ? 0.25 : 0.12;

  const darkMat = rgb(0x13171e, 0.55, 0.30);
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: spoiler === 'gt' ? 0x161b23 : paintHex,
    metalness: 0.48,
    roughness: 0.22,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });

  const wing = new THREE.Group();
  wing.position.set(0, deckY + wingH, rearZ - 0.05);

  // Curved airfoil wing blade (rounded ellipse profile, zero boxy slab!)
  const blade = ell(wing, wingMat, [0, 0, 0], [wingW * 0.5, 0.024, spoiler === 'gt' ? 0.16 : 0.11], [spoiler === 'gt' ? 0.14 : 0.09, 0, 0]);
  void blade;

  for (const s of [-1, 1]) {
    const sx = s * Math.min(W * 0.48, spoiler === 'gt' ? 0.48 : 0.40);
    // Swept swan-neck mounting pylons attached cleanly down onto the deck!
    line(
      wing,
      darkMat,
      [
        [sx, -wingH - 0.03, 0.05],
        [sx, -wingH * 0.45, -0.01],
        [sx, 0.01, -0.02],
      ],
      spoiler === 'gt' ? 0.026 : 0.022,
    );
    if (spoiler === 'gt') {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.19, 0.30), darkMat);
      endplate.position.set(s * wingW * 0.5, -0.01, 0);
      endplate.rotation.x = 0.08;
      wing.add(endplate);
    }
  }
  bodyGroup.add(wing);
}

function buildGoKart(f: Profile, color: number, rimColor: number, style: VehicleStyle): CarMesh {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paint = paintMat(color);
  customizePaint(paint, style);
  const glass = glassMat();
  const steel = rgb(0x334155, 0.8, 0.32);
  const black = rgb(0x11151b, 0.15, 0.78);
  const chrome = rgb(0xdbe4ec, 0.9, 0.2);
  const headlight = lightMat(0xfef9c3, 'headlight');
  const brake = lightMat(0xff1e38, 'brakelight');

  // Low tubular chassis plate
  box(body, steel, [0, 0.14, 0], [0.76, 0.04, 1.56]);
  for (const s of [-1, 1]) {
    rod(body, steel, [s * 0.36, 0.14, -0.78], [s * 0.36, 0.14, 0.84], 0.028);
    // Painted aero sidepods
    box(body, paint, [s * 0.50, 0.21, 0.02], [0.22, 0.20, 1.02]);
  }
  // Front fairing nose & bumper
  box(body, paint, [0, 0.24, 0.86], [0.84, 0.18, 0.30], [0.15, 0, 0]);
  rod(body, black, [-0.52, 0.15, 1.04], [0.52, 0.15, 1.04], 0.036);
  // Rear bumper & taillight
  rod(body, black, [-0.62, 0.22, -0.96], [0.62, 0.22, -0.96], 0.038);
  box(body, brake, [0, 0.26, -0.98], [0.26, 0.05, 0.04]);
  // Bucket racing seat
  box(body, black, [0, 0.22, -0.14], [0.46, 0.12, 0.44]);
  box(body, black, [0, 0.48, -0.34], [0.44, 0.46, 0.09], [-0.26, 0, 0]);
  // Steering column & racing wheel
  rod(body, steel, [0, 0.24, 0.62], [0, 0.56, 0.24], 0.022);
  mesh(body, new THREE.TorusGeometry(0.14, 0.02, 8, 22), black, [0, 0.56, 0.24], [-0.45, 0, 0]);
  // Number plate fairing
  box(body, paint, [0, 0.46, 0.64], [0.36, 0.28, 0.06], [-0.45, 0, 0]);
  // Rear axle + exhaust pipe
  rod(body, chrome, [-0.62, f.radius, f.rearAxle], [0.62, f.radius, f.rearAxle], 0.028);
  rod(body, chrome, [0.28, 0.34, -0.45], [0.32, 0.42, -0.92], 0.045, 0.06);

  // Visible miniature engine bay behind seat!
  const engineBay = buildEngineBay(style, 0.32, -0.56, 0.52);
  body.add(engineBay);

  const wheels: CarMesh['wheels'] = [];
  for (const front of [true, false]) {
    for (const s of [-1, 1]) {
      const z = front ? f.frontAxle : f.rearAxle;
      const w = front ? 0.18 : 0.26;
      const x = s * (f.width * 0.5 - w * 0.42);
      const h = wheel(root, [x, f.radius, z], f.radius, w, rimColor, spokesFor(f.spokes, style.rimStyle), front);
      wheels.push({ ...h, front });
    }
  }
  addNeon(root, style.neon ?? 0, f.width, f.length);
  return { root, bodyGroup: body, engineBay, wheels, paint, glass, headlight, brake };
}

function buildDuneBuggy(f: Profile, color: number, rimColor: number, style: VehicleStyle): CarMesh {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paint = paintMat(color);
  customizePaint(paint, style);
  const glass = glassMat();
  const cage = rgb(0x1f2937, 0.72, 0.36);
  const metal = rgb(0xcbd5e1, 0.85, 0.25);
  const black = rgb(0x12161c, 0.12, 0.82);
  const headlight = lightMat(0xfef9c3, 'headlight');
  const brake = lightMat(0xff1e38, 'brakelight');

  // High-clearance desert tub
  box(body, paint, [0, 0.58, 0.05], [1.26, 0.34, 2.35]);
  box(body, paint, [0, 0.78, 0.92], [1.05, 0.16, 0.95], [0.16, 0, 0]);
  // Full tubular roll cage
  for (const s of [-1, 1]) {
    rod(body, cage, [s * 0.56, 0.72, 0.65], [s * 0.48, 1.48, 0.18], 0.042);
    rod(body, cage, [s * 0.48, 1.48, 0.18], [s * 0.48, 1.48, -0.78], 0.042);
    rod(body, cage, [s * 0.48, 1.48, -0.78], [s * 0.56, 0.72, -1.28], 0.042);
    rod(body, cage, [s * 0.54, 0.72, -1.28], [s * 0.56, 0.72, 0.65], 0.04);
    // Suspension arms
    rod(body, metal, [s * 0.5, 0.45, f.frontAxle], [s * 0.86, f.radius, f.frontAxle], 0.036);
    rod(body, metal, [s * 0.5, 0.45, f.rearAxle], [s * 0.86, f.radius, f.rearAxle], 0.036);
    // Twin seats
    box(body, black, [s * 0.28, 0.92, -0.18], [0.38, 0.44, 0.12], [-0.2, 0, 0]);
    // Taillights
    ell(body, brake, [s * 0.44, 0.74, -1.16], [0.11, 0.06, 0.04]);
  }
  rod(body, cage, [-0.48, 1.48, 0.18], [0.48, 1.48, 0.18], 0.042);
  rod(body, cage, [-0.48, 1.48, -0.78], [0.48, 1.48, -0.78], 0.042);
  // Roof LED rally lightbar
  box(body, headlight, [0, 1.54, 0.22], [0.84, 0.065, 0.08]);
  // Rear exposed engine bay
  const engineBay = buildEngineBay(style, 0.72, -1.02, 0.72);
  body.add(engineBay);

  const wheels: CarMesh['wheels'] = [];
  for (const front of [true, false]) {
    for (const s of [-1, 1]) {
      const z = front ? f.frontAxle : f.rearAxle;
      const w = front ? 0.32 : 0.38;
      const h = wheel(root, [s * (f.width * 0.5 - 0.15), f.radius, z], f.radius, w, rimColor, spokesFor(f.spokes, style.rimStyle), front);
      wheels.push({ ...h, front });
    }
  }
  addNeon(root, style.neon ?? 0, f.width, f.length);
  return { root, bodyGroup: body, engineBay, wheels, paint, glass, headlight, brake };
}

function buildFormulaCar(f: Profile, color: number, rimColor: number, style: VehicleStyle): CarMesh {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paint = paintMat(color);
  customizePaint(paint, style);
  const glass = glassMat();
  const carbon = rgb(0x14181e, 0.55, 0.35);
  const metal = rgb(0x94a3b8, 0.85, 0.25);
  const headlight = lightMat(0xeef8ff, 'headlight');
  const brake = lightMat(0xff1e38, 'brakelight');

  // Monocoque & sleek nose cone
  box(body, paint, [0, 0.34, 0.25], [0.64, 0.34, 2.35]);
  mesh(body, new THREE.CylinderGeometry(0.11, 0.32, 1.55, 12), paint, [0, 0.29, 1.75], [Math.PI / 2, 0, 0]);
  // Wide multi-element front wing
  box(body, carbon, [0, 0.12, 2.32], [1.98, 0.05, 0.42]);
  for (const s of [-1, 1]) {
    box(body, paint, [s * 0.99, 0.22, 2.28], [0.04, 0.24, 0.46]);
    // Sculpted sidepods
    box(body, paint, [s * 0.58, 0.32, -0.35], [0.46, 0.30, 1.85]);
    // Exposed wishbone suspension arms
    rod(body, carbon, [s * 0.28, 0.32, f.frontAxle], [s * 0.86, f.radius, f.frontAxle], 0.025);
    rod(body, carbon, [s * 0.28, 0.32, f.rearAxle], [s * 0.86, f.radius, f.rearAxle], 0.028);
  }
  // Airbox intake & engine cover fin
  box(body, paint, [0, 0.72, -0.65], [0.38, 0.46, 1.55]);
  box(body, carbon, [0, 0.82, -1.25], [0.04, 0.42, 0.95]);
  // Halo cockpit protection
  mesh(body, new THREE.TorusGeometry(0.28, 0.028, 8, 22, Math.PI), carbon, [0, 0.62, 0.12], [Math.PI / 2, 0, 0]);
  // Rear rain light & diffuser
  box(body, carbon, [0, 0.14, -2.18], [1.18, 0.16, 0.35]);
  box(body, brake, [0, 0.22, -2.38], [0.14, 0.10, 0.04]);
  // Rear wing
  for (const s of [-1, 1]) box(body, carbon, [s * 0.46, 0.62, -2.16], [0.04, 0.56, 0.30]);
  box(body, paint, [0, 0.88, -2.20], [1.26, 0.06, 0.32], [0.14, 0, 0]);
  // Livery decal on nose
  const livTex = createLiveryOverlayTexture(style.livery ?? 'none');
  if (livTex) {
    const dec = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 1.3),
      new THREE.MeshBasicMaterial({ map: livTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    dec.rotation.x = -Math.PI / 2;
    dec.position.set(0, 0.52, 0.95);
    body.add(dec);
  }

  const wheels: CarMesh['wheels'] = [];
  for (const front of [true, false]) {
    for (const s of [-1, 1]) {
      const z = front ? f.frontAxle : f.rearAxle;
      const w = front ? 0.32 : 0.42;
      const h = wheel(root, [s * (f.width * 0.5 - w * 0.45), f.radius, z], f.radius, w, rimColor, spokesFor(f.spokes, style.rimStyle), front);
      wheels.push({ ...h, front });
    }
  }
  // Tiny engine bay visible when inspecting engine in garage
  const engineBay = buildEngineBay(style, 0.35, -1.05, 0.65);
  body.add(engineBay);
  addNeon(root, style.neon ?? 0, f.width, f.length);
  void metal;
  return { root, bodyGroup: body, engineBay, wheels, paint, glass, headlight, brake };
}

let cachedCarbonTex: THREE.CanvasTexture | null = null;
function getCarbonWeaveTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedCarbonTex) return cachedCarbonTex;
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b1f24';
  g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const shift = ((x + y) / 8) % 2 === 0;
      g.fillStyle = shift ? '#2b3038' : '#14171b';
      g.fillRect(x, y, 4, 8);
      g.fillStyle = shift ? '#181b20' : '#2f353d';
      g.fillRect(x + 4, y, 4, 8);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(x, y, 8, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCarbonTex = tex;
  return tex;
}

function buildHypercarFromRef(
  id: string,
  f: Profile,
  color: number,
  rimColor: number,
  kit: BodyKit,
  style: VehicleStyle,
): CarMesh {
  const L = f.length * 0.5;
  const W = f.width * 0.5;
  const R = f.radius * THREE.MathUtils.clamp(style.wheelScale ?? 1, 0.84, 1.24);
  const wScale = THREE.MathUtils.clamp(style.tireWidthScale ?? 1, 0.78, 1.42);
  const wide = kit === 'wide' ? 0.11 : kit === 'track' ? 0.045 : 0;

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Gloss automotive clearcoat paint
  const paint = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.30,
    roughness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.42,
    side: THREE.DoubleSide,
  });
  customizePaint(paint, style);

  // Satin woven carbon-fiber material for roof center, splitter, diffuser, vents & mirrors
  const carbonTex = getCarbonWeaveTexture();
  const carbon = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonTex ?? undefined,
    metalness: 0.38,
    roughness: 0.34,
    clearcoat: 0.68,
    clearcoatRoughness: 0.20,
    side: THREE.DoubleSide,
  });

  const darkRecess = rgb(0x0b0e12, 0.28, 0.84);
  const pianoBlack = rgb(0x0d1117, 0.48, 0.14);
  const metal = rgb(0xb0bac6, 0.88, 0.20);

  // Responsive tinted reflective automotive glass with flush silkscreen frit border texture (NO roll-cage tubes!)
  const canopyTex = canopyGlassTexture();
  const tintHex = style.tint ?? 0x162535;
  // Brighten tint slightly when multiplied with canopy texture so all 4 tint swatches show clearly
  const glassColor = new THREE.Color(tintHex).lerp(new THREE.Color(0x527598), 0.28);
  const glass = new THREE.MeshPhysicalMaterial({
    color: glassColor,
    map: canopyTex ?? undefined,
    metalness: 0.48,
    roughness: 0.05,
    transparent: false,
    depthWrite: true,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.75,
    side: THREE.DoubleSide,
  });

  const headlight = lightMat(0xf8fcff, 'headlight');
  headlight.emissiveIntensity = 2.6;
  const brake = lightMat(0xff1e38, 'brakelight');
  brake.emissiveIntensity = 1.9;

  const q = (z: number) => THREE.MathUtils.clamp((z + L) / (2 * L), 0, 1);
  const flareAt = (z: number) =>
    Math.max(
      Math.exp(-(((z - f.frontAxle) / 0.48) ** 2)),
      Math.exp(-(((z - f.rearAxle) / 0.54) ** 2)),
    );

  // Sculpted teardrop hypercar cross-sections with BOAT-TAIL AERODYNAMIC REAR TAPER & UPSWEPT DIFFUSER!
  function sec(z: number) {
    const t = q(z);
    const flare = flareAt(z);
    const baseWidth = W * spline(f.widths, t) + wide * flare;
    const waistPinch = Math.exp(-(((z + 0.05) / 0.68) ** 2)) * 0.052;
    // Smooth rounded rear corner taper (eliminates boxy flat rear!)
    const rearTaperT = z < -L * 0.50 ? Math.min(1, (-L * 0.50 - z) / (L * 0.50)) : 0;
    const rearTaper = Math.pow(rearTaperT, 1.85) * 0.19;
    // Smooth rounded front nose corner taper
    const frontTaperT = z > L * 0.60 ? Math.min(1, (z - L * 0.60) / (L * 0.40)) : 0;
    const frontTaper = Math.pow(frontTaperT, 2.0) * 0.14;

    const w = Math.max(W * 0.66, baseWidth - waistPinch - rearTaper * W - frontTaper * W);

    // Sweeping low nose drop & sculpted fastback rear taper + subtle ducktail kick at very tip!
    const noseDrop = z > L * 0.52 ? Math.pow((z - L * 0.52) / (L * 0.48), 1.6) * 0.23 : 0;
    const rearSlope = z < -L * 0.45 ? Math.pow((-L * 0.45 - z) / (L * 0.55), 1.55) * 0.11 : 0;
    const duckKick = z < -L * 0.78 ? Math.pow((-L * 0.78 - z) / (L * 0.22), 1.8) * 0.058 : 0;
    const h = Math.max(0.32, spline(f.decks, t) - noseDrop - rearSlope + duckKick + flare * 0.052);

    const dist = Math.min(Math.abs(z - f.frontAxle), Math.abs(z - f.rearAxle));
    const ar = R + 0.042;
    // Upswept aerodynamic rear diffuser curve underneath the tail!
    const diffuserRise = z < f.rearAxle - 0.1 ? Math.pow(Math.min(1, (f.rearAxle - 0.1 - z) / (L - Math.abs(f.rearAxle) + 0.1)), 1.45) * 0.17 : 0;
    const baseBottom =
      dist < ar
        ? R + Math.sqrt(Math.max(0, ar * ar - dist * dist))
        : THREE.MathUtils.lerp(R * 0.74, 0.12 + diffuserRise, THREE.MathUtils.smoothstep(dist, ar, ar + 0.09));
    const bottom = Math.min(h - 0.16, baseBottom);
    const shoulder = Math.max(h - 0.062 + flare * 0.030, bottom + 0.04);
    return { w, h, bottom, shoulder, flare, rearTaperT, frontTaperT };
  }

  // Exact surface crown height helper (used to place headlights & trim FLUSH on top of the paint!)
  function crownAt(z: number) {
    const { w, h, bottom, shoulder, flare } = sec(z);
    const centerDip = z > 0.32 ? THREE.MathUtils.smoothstep(z, 0.32, L - 0.22) * 0.082 : 0;
    // Subtle recessed center rear deck trough between muscular rear haunches!
    const rearTrough = z < -0.35 ? Math.exp(-(((z + L * 0.56) / 0.55) ** 2)) * 0.042 : 0;
    const crown = Math.max(bottom + 0.05, h + 0.026 + flare * 0.016);
    const center = Math.max(bottom + 0.04, h - centerDip - rearTrough + 0.008);
    return { w, h, bottom, shoulder, crown, center };
  }

  const rows: P[][] = [];
  const N = 104;
  for (let i = 0; i <= N; i++) {
    const z = -L + (2 * L * i) / N;
    const { w, bottom, shoulder, crown, center } = crownAt(z);
    const mid = Math.max(bottom + 0.018, shoulder - 0.14);
    // Curve rear & front tip subtly backward/forward in Z for wrapped plan-view corners!
    const zEdgePull = z < -L * 0.58 ? Math.pow((-L * 0.58 - z) / (L * 0.42), 1.6) * 0.18 : 0;
    const zFrontPull = z > L * 0.62 ? Math.pow((z - L * 0.62) / (L * 0.38), 1.7) * 0.15 : 0;
    const zOut = z + zEdgePull - zFrontPull;
    const zMid = z + (zEdgePull - zFrontPull) * 0.38;
    rows.push([
      [-w * 0.88, bottom, zOut],
      [-w * 0.96, mid, zOut],
      [-w, shoulder - 0.01, zOut],
      [-w * 0.96, shoulder + 0.036, zOut],
      [-w * 0.86, crown - 0.006, zMid],
      [-w * 0.66, crown + 0.024, zMid],
      [-w * 0.40, THREE.MathUtils.lerp(crown, center, 0.62), z],
      [0, center, z],
      [w * 0.40, THREE.MathUtils.lerp(crown, center, 0.62), z],
      [w * 0.66, crown + 0.024, zMid],
      [w * 0.86, crown - 0.006, zMid],
      [w * 0.96, shoulder + 0.036, zOut],
      [w, shoulder - 0.01, zOut],
      [w * 0.96, mid, zOut],
      [w * 0.88, bottom, zOut],
    ]);
  }
  skin(body, paint, rows);

  // Curved wrapped end closures (matches exact curved rows[0] / rows[N] instead of flat rectangular wall!)
  const closeEnd = (endRow: P[], mat: Mat) => {
    const cx = 0;
    const cy = (endRow[0][1] + endRow[7][1]) * 0.5;
    const cz = (endRow[0][2] + endRow[7][2]) * 0.5;
    const fan: P[] = [];
    const idx: number[] = [];
    fan.push([cx, cy, cz]);
    for (const p of endRow) fan.push(p);
    for (let k = 1; k < endRow.length; k++) {
      idx.push(0, k, k + 1);
    }
    const pos: number[] = [];
    for (const p of fan) pos.push(p[0], p[1], p[2]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    mesh(body, geo, mat);
  };
  closeEnd(rows[0], darkRecess);
  closeEnd(rows[rows.length - 1], darkRecess);

  // Solid undertray floor & dark inner chassis core (completely blocks see-through angles)
  box(body, darkRecess, [0, 0.13, -0.02], [W * 1.48, 0.09, f.length * 0.82]);
  box(body, darkRecess, [0, 0.34, 0.02], [W * 1.38, 0.30, f.length * 0.48]);

  // Clean minimalist door shutlines & tiny flush horizontal handle recess (NO round door blobs!)
  for (const s of [-1, 1]) {
    const dFrontZ = f.frontAxle - R - 0.09;
    const dRearZ = -0.34;
    const wF = sec(dFrontZ).w + 0.004;
    const wR = sec(dRearZ).w + 0.004;
    line(body, darkRecess, [[s * wF, 0.22, dFrontZ], [s * wF, sec(dFrontZ).shoulder - 0.01, dFrontZ]], 0.007);
    line(body, darkRecess, [[s * wR, 0.22, dRearZ], [s * wR, sec(dRearZ).shoulder - 0.01, dRearZ]], 0.007);
    // Razor-thin slim flush door handle slot
    const hz = dRearZ + 0.26;
    const hSec = sec(hz);
    box(body, darkRecess, [s * (hSec.w + 0.003), hSec.shoulder - 0.08, hz], [0.012, 0.020, 0.13]);
  }

  // Smooth wrap-around aerodynamic teardrop canopy (flush curved glazing — ZERO roll-cage tubes!)
  const [cBack, cRoofBack, cRoofFront, cFront] = f.cabin.map((x) => x * L);
  const cabRows: P[][] = [];
  const roofRows: P[][] = [];
  const cPillarL: P[][] = [];
  const cPillarR: P[][] = [];
  const aPillarL: P[][] = [];
  const aPillarR: P[][] = [];

  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const z = THREE.MathUtils.lerp(cBack, cFront, t);
    const rearT = THREE.MathUtils.smoothstep(z, cBack, cRoofBack);
    const frontT = 1 - THREE.MathUtils.smoothstep(z, cRoofFront, cFront);
    const rise = Math.min(rearT, frontT);
    const base = sec(z).h - 0.018;
    const domeArch = 0.036 * Math.sin(t * Math.PI);
    const top = THREE.MathUtils.lerp(base, f.height + domeArch, rise);
    const bw = W * (0.64 + 0.095 * Math.sin(t * Math.PI));
    const rw = bw * 0.72;
    const row: P[] = [
      [-bw, base, z],
      [-rw - (bw - rw) * (1 - rise), top - 0.068 * rise, z],
      [-rw * 0.62, top - 0.007 * rise, z],
      [0, top + 0.014 * rise, z],
      [rw * 0.62, top - 0.007 * rise, z],
      [rw + (bw - rw) * (1 - rise), top - 0.068 * rise, z],
      [bw, base, z],
    ];
    cabRows.push(row);

    // Flush curved carbon roof center cap sitting only +0.008m above the glass curvature!
    if (z >= cRoofBack - 0.05 && z <= cRoofFront + 0.05) {
      roofRows.push(row.slice(1, 6).map(([x, y, zz]) => [x, y + 0.008, zz] as P));
    }

    // Flush sculpted body-color A-pillar surface strips following EXACT glass curvature (NO protruding bars!)
    if (z >= cRoofFront - 0.05 && z <= cFront + 0.01) {
      const sOff = 0.006;
      aPillarL.push([
        [row[1][0] - sOff * 0.6, row[1][1] + sOff, z],
        [THREE.MathUtils.lerp(row[1][0], row[2][0], 0.28), THREE.MathUtils.lerp(row[1][1], row[2][1], 0.28) + sOff, z],
      ]);
      aPillarR.push([
        [THREE.MathUtils.lerp(row[5][0], row[4][0], 0.28), THREE.MathUtils.lerp(row[5][1], row[4][1], 0.28) + sOff, z],
        [row[5][0] + sOff * 0.6, row[5][1] + sOff, z],
      ]);
    }

    // Flush sculpted body-color C-pillar rear buttresses tapering smoothly into rear haunches!
    if (z >= cBack - 0.01 && z <= cRoofBack + 0.08) {
      const sOff = 0.009;
      cPillarL.push([
        [row[0][0] - sOff, row[0][1] + sOff, z],
        [row[1][0] - sOff * 0.4, row[1][1] + sOff, z],
        [THREE.MathUtils.lerp(row[1][0], row[2][0], 0.36), THREE.MathUtils.lerp(row[1][1], row[2][1], 0.36) + sOff, z],
      ]);
      cPillarR.push([
        [THREE.MathUtils.lerp(row[5][0], row[4][0], 0.36), THREE.MathUtils.lerp(row[5][1], row[4][1], 0.36) + sOff, z],
        [row[5][0] + sOff * 0.4, row[5][1] + sOff, z],
        [row[6][0] + sOff, row[6][1] + sOff, z],
      ]);
    }
  }
  skin(body, glass, cabRows);
  if (roofRows.length >= 2) skin(body, carbon, roofRows);
  if (aPillarL.length >= 2) skin(body, pianoBlack, aPillarL);
  if (aPillarR.length >= 2) skin(body, pianoBlack, aPillarR);
  if (cPillarL.length >= 2) skin(body, paint, cPillarL);
  if (cPillarR.length >= 2) skin(body, paint, cPillarR);

  // Subtle recessed interior wipers tucked cleanly under windshield cowl
  for (const wx of [-0.22, 0.14]) {
    rod(body, pianoBlack, [wx, sec(cFront).h + 0.006, cFront + 0.01], [wx + 0.34, sec(cFront).h + 0.025, cFront - 0.08], 0.008);
  }

  // Customizable Sculpted 3D Front Bumper (stock / sport / gt / drift)
  const fw = sec(L - 0.08).w;
  addFrontBumper(body, style.frontBumper ?? 'stock', fw, L, sec(L).h, paint, carbon, darkRecess, metal, true);

  // UNMISTAKABLY VISIBLE sculpted recessed front headlights hugging EXACT fender crown height!
  const clearLens = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.1,
    roughness: 0.04,
    clearcoat: 1,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    const zF = L - 0.24;
    const zM = L - 0.50;
    const zB = L - 0.78;
    const cF = crownAt(zF);
    const cM = crownAt(zM);
    const cB = crownAt(zB);

    // Smoked headlight housing sitting flush/proud above the curved fender surface
    const bezelPts: P[] = [
      [s * cF.w * 0.50, cF.crown - 0.005, zF],
      [s * cM.w * 0.68, cM.crown + 0.036, zM],
      [s * cB.w * 0.80, cB.crown + 0.040, zB],
    ];
    line(body, pianoBlack, bezelPts, 0.062);

    // Razor-sharp glowing white LED DRL signature blade sweeping along the outer edge!
    const drlPts: P[] = [
      [s * cF.w * 0.48, cF.crown + 0.026, zF + 0.05],
      [s * cM.w * 0.67, cM.crown + 0.068, zM + 0.02],
      [s * cB.w * 0.81, cB.crown + 0.072, zB],
    ];
    line(body, headlight, drlPts, 0.018);

    // Dual glowing LED projector core pods right inside the bezel
    ell(body, headlight, [s * cF.w * 0.58, cF.crown + 0.030, zF - 0.06], [0.042, 0.024, 0.052], [0.24, 0, 0]);
    ell(body, headlight, [s * cM.w * 0.71, cM.crown + 0.058, zM - 0.03], [0.038, 0.022, 0.048], [0.22, 0, 0]);

    // Clear glossy outer lens dome
    line(body, clearLens, drlPts.map(([x, y, z]) => [x, y + 0.006, z + 0.008] as P), 0.044);
  }

  // Subtle metallic front nose crest emblem
  const noseC = crownAt(L - 0.18);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.010, 0.030), metal);
  badge.position.set(0, noseC.center + 0.012, L - 0.18);
  badge.rotation.x = 0.28;
  body.add(badge);

  // Clean sculpted carbon side skirts + customizable wing mirrors (NO round door blobs!)
  for (const s of [-1, 1]) {
    const skirtZ1 = f.rearAxle + R + 0.10;
    const skirtZ2 = f.frontAxle - R - 0.10;
    const skirtW = kit === 'wide' ? 0.125 : kit === 'track' ? 0.105 : 0.085;
    ell(
      body,
      kit === 'stock' ? paint : carbon,
      [s * (W * 0.94 + wide * 0.55), 0.125, (skirtZ1 + skirtZ2) * 0.5],
      [skirtW, 0.025, (skirtZ2 - skirtZ1) * 0.52],
    );

    const mz = cFront - 0.30;
    const my = sec(mz).h + 0.095;
    addWingMirrors(body, style.mirrorStyle ?? 'carbon', s as -1 | 1, W, my, mz, paint, carbon, darkRecess, headlight);
  }

  // Customizable Sculpted 3D Rear Bumper + wrap-around glowing curved LED taillight blades!
  const tw = sec(-L + 0.08).w;
  const ty = sec(-L + 0.08).h;
  addRearBumper(body, style.rearBumper ?? 'stock', tw, L, ty, paint, carbon, darkRecess, metal, brake, true);
  for (const s of [-1, 1]) {
    const tIn = crownAt(-L + 0.04);
    const tMid = crownAt(-L + 0.14);
    const tOut = crownAt(-L + 0.34);
    // Smoked rear taillight bezel wrapping smoothly around the tapered rear corner
    line(
      body,
      pianoBlack,
      [
        [s * tw * 0.14, tIn.h - 0.04, -L + 0.01],
        [s * tw * 0.58, tMid.h - 0.03, -L + 0.06],
        [s * tOut.w * 0.96, tOut.h - 0.045, -L + 0.30],
      ],
      0.036,
    );
    // Crisp glowing LED wrap-around taillight blade
    line(
      body,
      brake,
      [
        [s * tw * 0.15, tIn.h - 0.035, -L - 0.008],
        [s * tw * 0.59, tMid.h - 0.026, -L + 0.045],
        [s * tOut.w * 0.975, tOut.h - 0.04, -L + 0.28],
      ],
      0.017,
    );
  }

  // Shared racing livery applied cleanly across BOTH the hood & the roof!
  const livTex = createLiveryOverlayTexture(style.livery ?? 'none');
  const livMat = livTex
    ? new THREE.MeshBasicMaterial({
        map: livTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      })
    : null;
  if (livMat) {
    const roofLen = Math.max(0.5, cRoofFront - cRoofBack);
    const roofZ = (cRoofFront + cRoofBack) * 0.5;
    const roofDecal = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.96, roofLen * 0.96), livMat);
    roofDecal.rotation.x = -Math.PI / 2;
    roofDecal.position.set(0, f.height + 0.056, roofZ);
    body.add(roofDecal);
  }

  // Hinged FRONT Hood (`hoodPivot`) — lifts to reveal clean sculpted frunk/cooling bay!
  const hoodZBack = cFront + 0.02;
  const hoodZFront = L - 0.42;
  const hoodLen = Math.max(0.70, hoodZFront - hoodZBack);
  const hoodMidY = crownAt((hoodZBack + hoodZFront) * 0.5).center;
  const frunkBay = buildFrunkBay(hoodMidY - 0.21, hoodZBack + hoodLen * 0.46, Math.min(0.88, hoodLen / 1.05));
  frunkBay.visible = false; // Hidden completely while hood is closed!
  body.add(frunkBay);

  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, crownAt(hoodZBack).center + 0.015, hoodZBack);
  const ventW = W * 0.42;
  const ventL = hoodLen * 0.36;
  ell(hoodPivot, carbon, [0, 0.008, ventL + 0.06], [ventW, 0.018, ventL], [0.095, 0, 0]);
  ell(hoodPivot, darkRecess, [0, 0.017, ventL * 0.85 + 0.07], [ventW * 0.70, 0.014, ventL * 0.70], [0.095, 0, 0]);
  if (livMat) {
    const hoodDecal = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.82, hoodLen * 0.84), livMat);
    hoodDecal.rotation.x = -Math.PI / 2 + 0.11;
    hoodDecal.position.set(0, 0.028, hoodLen * 0.44);
    hoodPivot.add(hoodDecal);
  }
  body.add(hoodPivot);

  // Hinged REAR Engine Deck / Trunk (`trunkPivot`) — lifts to reveal REAL sculpted engine bay!
  const trunkZFront = cBack - 0.02;
  const trunkZBack = -L + 0.26;
  const trunkLen = Math.max(0.72, trunkZFront - trunkZBack);
  const trunkMidZ = (trunkZFront + trunkZBack) * 0.5;
  const trunkMidY = crownAt(trunkMidZ).center;
  const engineBay = buildEngineBay(style, trunkMidY - 0.28, trunkMidZ, Math.min(0.92, trunkLen / 1.02));
  engineBay.visible = false; // Completely hidden when trunk/engine deck is closed!
  body.add(engineBay);

  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, crownAt(trunkZFront).center + 0.016, trunkZFront);
  // Sculpted louvered carbon-glass rear engine bay cover resting cleanly flush on the deck!
  const coverW = W * 0.50;
  const coverL = trunkLen * 0.45;
  ell(trunkPivot, carbon, [0, 0.008, -coverL - 0.02], [coverW, 0.018, coverL], [-0.07, 0, 0]);
  for (let lv = 0; lv < 4; lv++) {
    const lz = -0.16 - lv * (trunkLen * 0.18);
    ell(trunkPivot, darkRecess, [0, 0.017 - lv * 0.01, lz], [coverW * (0.76 - lv * 0.08), 0.010, 0.028], [-0.07, 0, 0]);
  }
  body.add(trunkPivot);

  batch(body);

  // Tight recessed dark wheel-well arches & concave multi-spoke forged rims!
  const linerMat = rgb(0x080a0d, 0.08, 0.96);
  const archLipMat = kit === 'wide' ? carbon : paint;
  const wheels: CarMesh['wheels'] = [];
  for (const front of [true, false]) {
    for (const s of [-1, 1]) {
      const z = front ? f.frontAxle : f.rearAxle;
      const w = sec(z).w;
      const tireW = (kit === 'wide' ? 0.36 : kit === 'track' ? 0.32 : front ? 0.28 : 0.33) * wScale;
      const archR = R + 0.045;
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(archR, archR, tireW + 0.14, 24, 1, true, 0, Math.PI),
        linerMat,
      );
      well.position.set(s * (w - 0.14), R + 0.005, z);
      well.rotation.set(0, 0, Math.PI / 2);
      body.add(well);

      const lip = new THREE.Mesh(
        new THREE.TorusGeometry(archR + 0.012, kit === 'wide' ? 0.045 : 0.022, 8, 28, Math.PI),
        archLipMat,
      );
      lip.position.set(s * (w - 0.012 + (kit === 'wide' ? 0.028 : 0)), R + 0.005, z);
      lip.rotation.y = Math.PI / 2;
      body.add(lip);

      const spokes = style.rimStyle && style.rimStyle !== 'original' ? spokesFor(f.spokes, style.rimStyle) : 10;
      const h = wheel(root, [s * (w - 0.115), R, z], R, tireW, rimColor, spokes, front);
      wheels.push({ ...h, front });
    }
  }

  addNeon(root, style.neon ?? 0, f.width, f.length);
  void id;
  return { root, bodyGroup: body, hoodPivot, trunkPivot, engineBay, frunkBay, wheels, paint, glass, headlight, brake };
}

function profileForId(id: string): Profile {
  if (PROFILES[id]) return PROFILES[id];
  // Deterministic sculpted aerodynamic proportions for all 50 showroom vehicles!
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const r = () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
  const isCompact = id.includes('kart') || id.includes('micro') || id.includes('compact') || id.includes('hatch') || id.includes('city');
  const isSuv = id.includes('suv') || id.includes('pickup') || id.includes('baja') || id.includes('raid') || id.includes('dakar');
  const isHyper = id.includes('hyper') || id.includes('proto') || id.includes('w16') || id.includes('v12') || id.includes('aero') || id.includes('formula') || id.includes('stealth');

  const length = isCompact ? 4.05 + r() * 0.32 : isSuv ? 4.82 + r() * 0.32 : isHyper ? 4.66 + r() * 0.32 : 4.46 + r() * 0.34;
  const width = isCompact ? 1.88 + r() * 0.1 : isSuv ? 2.08 + r() * 0.08 : isHyper ? 2.05 + r() * 0.12 : 1.96 + r() * 0.12;
  const height = isCompact ? 1.24 + r() * 0.08 : isSuv ? 1.48 + r() * 0.10 : isHyper ? 1.12 + r() * 0.08 : 1.19 + r() * 0.09;
  const deckScale = isSuv ? 1.22 : isCompact ? 1.06 : 1.0;
  const wheelR = isSuv ? 0.40 + r() * 0.03 : isCompact ? 0.33 + r() * 0.02 : 0.35 + r() * 0.025;
  const frontAxle = length * (0.295 + r() * 0.022);
  const rearAxle = -length * (0.285 + r() * 0.022);
  return {
    shape: isSuv ? 'suv' : isCompact ? 'hatch' : isHyper ? 'hyper' : 'italian',
    length,
    width,
    height,
    frontAxle,
    rearAxle,
    widths: [0.80 + r() * 0.08, 0.96, 1, 0.94, 0.86 + r() * 0.06, 0.93, 1, 0.94, 0.72 + r() * 0.1],
    decks: [0.62, 0.76, 0.80, 0.77, 0.72, 0.67, 0.72, 0.61, 0.43].map((v) => v * deckScale),
    cabin: isCompact ? [-0.78, -0.44, 0.12, 0.56] : [-0.70, -0.35, 0.10, 0.55],
    spokes: [5, 6, 7, 8, 10][Math.floor(r() * 5)],
    radius: wheelR,
  };
}


const suppliedPaths: Record<string,string> = {"eclair_w16": "hypercar", "noir_phantom": "wedge-supercar", "valkyrie_aero": "gt-race-supercar", "stealth_proto": "electric-hypercar", "carbon_fury": "electric-super-gt", "apex_proto": "endurance-prototype", "formula_open": "formula-racer", "mistral_w12": "electric-sports-saloon", "corsa_monza": "v12-grand-tourer", "toro_veloce": "front-engine-track-supercar", "rs_turbo_v8": "american-v8-supercar", "obsidian_gt": "gt-race-car", "shadow_v8": "black-sports-car", "solaris_rs": "orange-sports-car", "emerald_v12": "v12-grand-coupe", "berline_elan": "four-door-super-saloon", "city_phantom": "super-saloon", "muscle_500": "drag-coupe", "classic_gt": "classic-v8-fastback", "heritage_70": "classic-formula-racer", "citadine_gt": "pocket-rocket-hatch", "rally_grb": "rally-car", "alpine_rally_rs": "rally-hatchback", "suv_apex": "super-suv", "kart_gp": "racing-kart"};
const suppliedModels = new Map<string,THREE.Group>();
const suppliedPending = new Map<string,Promise<boolean>>();
export function prepareSuppliedCar(id:string):Promise<boolean> {
 if (!suppliedPaths[id]) return Promise.resolve(false);
 if (suppliedModels.has(id)) return Promise.resolve(true);
 const pending = suppliedPending.get(id); if(pending) return pending;
 const job = new GLTFLoader().loadAsync('/assets/models/refresh/cars/'+suppliedPaths[id]+'.glb').then(g=>{ suppliedModels.set(id,g.scene); return true; }).catch(e=>{console.error('BUZZ car',id,e); return false;}).finally(()=>suppliedPending.delete(id));
 suppliedPending.set(id,job); return job;
}
export function isSuppliedCarReady(id:string):boolean { return suppliedModels.has(id); }
function suppliedCar(id:string,color:number,rimColor?:number,finish?:VehicleStyle['finish']):CarMesh|null {
 const source=suppliedModels.get(id); if(!source)return null;
 const root=new THREE.Group(), bodyGroup=new THREE.Group(), model=source.clone(true);
 model.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(model); const center=bounds.getCenter(new THREE.Vector3()); const bSize=bounds.getSize(new THREE.Vector3());
 model.position.set(-center.x,-bounds.min.y,-center.z); bodyGroup.add(model); root.add(bodyGroup); root.updateMatrixWorld(true);
 const wheels:CarMesh['wheels']=[];
 for(const name of ['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR']) {
  const node=model.getObjectByName(name); if(!node)continue;
  const b=new THREE.Box3().setFromObject(node); const c=b.getCenter(new THREE.Vector3());
  const steerPivot=new THREE.Group(), pivot=new THREE.Group(); steerPivot.position.copy(c); root.add(steerPivot); steerPivot.add(pivot); pivot.updateMatrixWorld(true); pivot.attach(node);
  wheels.push({steerPivot,pivot,radius:b.getSize(new THREE.Vector3()).y/2,front:name.includes('_F')});
 }
 // Locate real GLB Steering_Wheel node & compute exact driver eye-level position inside the cabin
 const steeringWheel=model.getObjectByName('Steering_Wheel') || null;
 let interiorEyeLocal:THREE.Vector3|null=null;
 let hasInterior=false;
 if(steeringWheel){
  steeringWheel.updateWorldMatrix(true,false);
  const swBox=new THREE.Box3().setFromObject(steeringWheel);
  if(!swBox.isEmpty()){
   const swCenter=swBox.getCenter(new THREE.Vector3());
   // Eye position slightly behind (-Z) and above (+Y) the real steering wheel, aligned horizontally with driver seat (LHD/RHD/center aware)
   const eye=cockpitEye(swCenter.y,bSize.y,bSize.z);
   interiorEyeLocal=new THREE.Vector3(swCenter.x,eye.y,swCenter.z-eye.setback);
   hasInterior=true;
  }
 }
 // Optional front/rear bay display anchors so "Ouvrir le compartiment moteur" shows the real GLB engine block & turbo visibly
 const frunkBay=new THREE.Group();
 frunkBay.name='buzz-supplied-frunk-bay';
 frunkBay.position.set(0, Math.min(bSize.y*0.64, 0.92), bSize.z*0.26);
 frunkBay.visible=false;
 const engineBay=new THREE.Group();
 engineBay.name='buzz-supplied-engine-bay';
 engineBay.position.set(0, Math.min(bSize.y*0.62, 0.90), -bSize.z*0.22);
 engineBay.visible=false;
 // Subtle dark bay floor frame under mounted GLB engine when revealed
 const bayBaseMat=new THREE.MeshStandardMaterial({color:0x0f172a,metalness:0.45,roughness:0.65});
 const bayTrimMat=new THREE.MeshStandardMaterial({color:0x38bdf8,emissive:0x0284c7,emissiveIntensity:0.6,roughness:0.3,metalness:0.8});
 for(const bay of [frunkBay,engineBay]){
  const tray=new THREE.Mesh(new THREE.BoxGeometry(0.96,0.03,0.92),bayBaseMat);
  const rim=new THREE.Mesh(new THREE.BoxGeometry(1.02,0.02,0.98),bayTrimMat);
  rim.position.y=-0.015;
  bay.add(tray,rim);
  bodyGroup.add(bay);
 }
 // Hinged carbon inspection covers (subtle lift when engine bay opens; invisible when closed so GLB bodywork stays 100% intact!)
 const hoodPivot=new THREE.Group(); hoodPivot.position.set(0, Math.min(bSize.y*0.66, 0.95), bSize.z*0.14);
 const trunkPivot=new THREE.Group(); trunkPivot.position.set(0, Math.min(bSize.y*0.66, 0.95), -bSize.z*0.08);
 bodyGroup.add(hoodPivot,trunkPivot);

 const paint=paintMat(color), glass=glassMat(), headlight=lightMat(0xffffff,'headlight'), brake=lightMat(0xff0000,'brakelight');
 root.traverse(o=>{
  if(o instanceof THREE.Mesh){
   o.userData.__sharedGeo=true;o.castShadow=true;o.receiveShadow=true;
   o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();
   const mats=Array.isArray(o.material)?o.material:[o.material];
   for(const m of mats){
    if(m instanceof THREE.MeshStandardMaterial){
     if(/^(rim|wheel_rim|alloy)/i.test(m.name)) m.userData.__isRim=true;
     if(/glass|wind/i.test(m.name)){
      m.transparent=true;
      m.depthWrite=false;
      if(m.opacity>0.55) m.opacity=0.45;
      m.userData.__isGlass=true;
     }
    }
   }
  }
 });
 bodyGroup.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof THREE.MeshStandardMaterial&&/^paint(?:_| |$)/i.test(m.name)){m.color.setHex(color);if(m instanceof THREE.MeshPhysicalMaterial&&finish)customizePaint(m,{finish});}});
 if(rimColor!==undefined){
  root.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof THREE.MeshStandardMaterial&&m.userData.__isRim)m.color.setHex(rimColor);});
 }
 return {
  root,
  bodyGroup,
  hoodPivot,
  trunkPivot,
  engineBay,
  frunkBay,
  steeringWheel,
  interiorEyeLocal,
  hasInterior,
  frontBumperZ: bSize.z * 0.5,
  bodyLength: bSize.z,
  bodyHeight: bSize.y,
  wheels,
  paint,
  glass,
  headlight,
  brake,
 };
}

export function buildSportCar(
  id: string,
  color: number,
  rimColor: number,
  kit: BodyKit = 'stock',
  style: VehicleStyle = {},
): CarMesh {
  const supplied = suppliedCar(id,color); if(supplied) return supplied;
  if (suppliedPaths[id]) throw new Error(`Modèle sélectionné non chargé : ${id}`);
  const f = profileForId(id);
  if (style.detailed !== false) {
    // 1. Real GLB Kart with driver & rotating wheels (only for karts)
    if ((id === 'kart_gp' || id === 'kart_turbo') && kartTemplate) {
      return buildGlbVehicleAsset(kartTemplate, color, rimColor, style);
    }
    // 2. Real 97-mesh photorealistic concept_car.glb scaled to each vehicle's true proportions
    const detailed = buildDetailedCar(id, color, rimColor, kit, style);
    if (detailed) return detailed;

    console.warn(`[BUZZ Vehicles] Modèle GLB concept_car pas encore prêt pour "${id}". Hydratation automatique en attente.`);
  }
  return buildHypercarFromRef(id, f, color, rimColor, kit, style);
}

/** Real high-detail concept_car.glb (GPU-shared zero-copy) for AI rivals & multiplayer peers. */
export function buildRivalGlbCar(index: number, color: number, rimColor: number, fallbackId = 'corsa_monza'): CarMesh {
  const finishes: Array<VehicleStyle['finish']> = ['metallic', 'pearl', 'satin', 'gloss'];
  const supplied = suppliedCar(fallbackId, color, rimColor, finishes[index % finishes.length]);
  if (supplied) {
    if (index % 3 === 1) {
      addCarSpoiler(supplied.bodyGroup, fallbackId, index % 2 === 0 ? 'sport' : 'gt', color);
    }
    return supplied;
  }
  const rimStyles: RimStyle[] = ['original', 'five', 'mesh', 'split'];
  const kits: BodyKit[] = ['stock', 'track', 'wide', 'stock'];
  const detailed = buildDetailedCar(
    fallbackId,
    color,
    rimColor,
    kits[index % kits.length],
    { finish: index % 3 === 0 ? 'pearl' : 'metallic', rimStyle: rimStyles[index % rimStyles.length] },
  );
  if (detailed) return detailed;
  void raceCarTemplate;
  void raceFutureTemplate;
  void sedanSportsTemplate;
  void hatchbackTemplate;
  return buildHypercarFromRef(fallbackId, profileForId(fallbackId), color, rimColor, 'stock', { finish: 'metallic' });
}

/** Spawns a real high-detail GPU-shared concept_car.glb traffic vehicle (zero blocky toy cars!). */
export function buildTrafficGlbCar(index: number, color: number): THREE.Group | null {
  const ids = ['berline_elan', 'coupe_stuttgart', 'citadine_gt', 'corsa_monza', 'muscle_500', 'rs_turbo_v8'];
  const car = buildDetailedCar(ids[index % ids.length], color, 0xcbd5e1, 'stock', { finish: 'metallic' });
  return car ? car.root : null;
}

// Legacy builder retained unused for reference safety
export function _buildLegacySportCar(
  id: string,
  color: number,
  rimColor: number,
  kit: BodyKit = 'stock',
  style: VehicleStyle = {},
): CarMesh {
  const f = PROFILES[id] ?? PROFILES.corsa_monza;
  void buildGoKart;
  void buildDuneBuggy;
  void buildFormulaCar;
  const L = f.length * 0.5;
  const W = f.width * 0.5;
  const R = f.radius * THREE.MathUtils.clamp(style.wheelScale ?? 1, 0.84, 1.24);
  const wScale = THREE.MathUtils.clamp(style.tireWidthScale ?? 1, 0.78, 1.42);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paint = paintMat(color);
  const glass = glassMat();
  const black = rgb(0x101419, 0.18, 0.55);
  const trim = rgb(0x25292e, 0.62, 0.31);
  const metal = rgb(0x939fa9, 0.84, 0.24);
  customizePaint(paint, style);
  paint.envMapIntensity = 1.1;
  tuneGlass(glass, style);
  glass.envMapIntensity = 1.1;

  const headlight = lightMat(0xeef8ff, 'headlight');
  headlight.emissiveIntensity = 1.8;
  const brake = lightMat(0xff1e38, 'brakelight');
  brake.emissiveIntensity = 1.3;
  paint.side = THREE.DoubleSide;
  glass.side = THREE.DoubleSide;
  black.side = THREE.DoubleSide;

  const round = f.shape === 'rear-engine' || f.shape === 'roadster';
  const angular = f.shape === 'wedge' || f.shape === 'prototype';
  const longHood = f.shape === 'gt' || f.shape === 'muscle';
  const wide = kit === 'wide' ? 0.085 : 0;
  const carbon = rgb(0x181d22, 0.55, 0.42);
  const q = (z: number) => (z + L) / (2 * L);
  const flareAt = (z: number) => Math.max(Math.exp(-(((z - f.frontAxle) / 0.46) ** 2)), Math.exp(-(((z - f.rearAxle) / 0.46) ** 2)));

  function section(z: number) {
    const t = q(z);
    const flare = flareAt(z);
    const w = W * spline(f.widths, t) + wide * flare;
    const h = spline(f.decks, t);
    const dist = Math.min(Math.abs(z - f.frontAxle), Math.abs(z - f.rearAxle));
    const ar = R + 0.045;
    const bottom =
      dist < ar
        ? R + Math.sqrt(Math.max(0, ar * ar - dist * dist))
        : THREE.MathUtils.lerp(R, 0.18, THREE.MathUtils.smoothstep(dist, ar, ar + 0.06));
    const shoulder = Math.max(h - 0.085 + flare * 0.04, bottom + 0.035);
    return { w, h, bottom, shoulder, flare };
  }

  const mainRows: P[][] = [];
  for (let i = 0; i <= 96; i++) {
    const z = -L + (2 * L * i) / 96;
    const { w, h, bottom, shoulder, flare } = section(z);
    const top = Math.max(h + 0.035, shoulder + 0.016);
    const mid = Math.max(bottom + 0.012, shoulder - 0.19);
    const center = top - (round ? 0.035 * flare : angular ? 0.012 : 0);
    mainRows.push([
      [-w * 0.91, bottom, z],
      [-w * 0.975, mid, z],
      [-w, shoulder - 0.015, z],
      [-w * 0.985, shoulder + 0.035, z],
      [-w * 0.92, top - 0.007, z],
      [-w * 0.75, top + 0.018, z],
      [-w * 0.48, center + 0.015, z],
      [0, center, z],
      [w * 0.48, center + 0.015, z],
      [w * 0.75, top + 0.018, z],
      [w * 0.92, top - 0.007, z],
      [w * 0.985, shoulder + 0.035, z],
      [w, shoulder - 0.015, z],
      [w * 0.975, mid, z],
      [w * 0.91, bottom, z],
    ]);
  }
  skin(body, paint, mainRows);
  box(body, black, [0, 0.225, 0], [W * 1.52, 0.11, f.length * 0.77]);

  for (const s of [-1, 1]) {
    const get = (z: number) => {
      const a = section(z);
      return [s * (a.w * 0.95 + 0.003), a.bottom + 0.012, z] as P;
    };
    for (const zc of [f.frontAxle, f.rearAxle]) {
      const arc = Array.from({ length: 25 }, (_, i) => get(zc + (i / 24 - 0.5) * (R + 0.11) * 2));
      line(body, kit === 'wide' ? carbon : trim, arc, kit === 'wide' ? 0.027 : 0.012);
    }
    const a = f.rearAxle + R + 0.11;
    const b = f.frontAxle - R - 0.11;
    line(
      body,
      kit === 'stock' ? trim : carbon,
      Array.from({ length: 11 }, (_, i) => {
        const z = THREE.MathUtils.lerp(a, b, i / 10);
        return [s * (section(z).w * 0.94 + (kit === 'stock' ? 0 : 0.035)), 0.185, z] as P;
      }),
      kit === 'stock' ? 0.035 : 0.065,
    );
    const doorRear = L * f.cabin[0] - 0.10;
    const doorFront = L * f.cabin[3] - 0.10;
    const handleZ = doorRear + 0.30;
    ell(body, trim, [s * (section(handleZ).w + 0.005), section(handleZ).shoulder - 0.075, handleZ], [0.016, 0.023, 0.10]);
    const mz = L * f.cabin[3] - 0.14;
    const my = section(mz).h + 0.13;
    addWingMirrors(body, style.mirrorStyle ?? 'stock', s as -1 | 1, W, my, mz, paint, carbon, black, headlight);
  }

  for (const [z, end] of [[-L, mainRows[0]], [L, mainRows[mainRows.length - 1]]] as [number, P[]][]) {
    const w = Math.abs(end[2][0]);
    const y = end[7][1];
    const d = z > 0 ? 0.018 : -0.018;
    plate(body, paint, [[-w * 0.83, 0.18, z], [-w * 0.98, 0.34, z], [-w * 0.98, y - 0.07, z], [-w * 0.60, y, z], [0, y, z], [w * 0.60, y, z], [w * 0.98, y - 0.07, z], [w * 0.98, 0.34, z], [w * 0.83, 0.18, z]], d);
  }

  const [back, roofBack, roofFront, front] = f.cabin.map((x) => x * L);
  const open = f.shape === 'roadster';
  const cabin: P[][] = [];
  const roof: P[][] = [];
  const cabWidth = round ? 0.76 : f.shape === 'prototype' ? 0.60 : f.shape === 'hatch' ? 0.82 : 0.74;
  for (let i = 0; i <= 40; i++) {
    const z = THREE.MathUtils.lerp(back, front, i / 40);
    const t = i / 40;
    const rearT = THREE.MathUtils.smoothstep(z, back, roofBack);
    const frontT = 1 - THREE.MathUtils.smoothstep(z, roofFront, front);
    const rise = Math.min(rearT, frontT);
    const base = section(z).h + 0.014;
    const arch = round ? 0.04 * Math.sin(t * Math.PI) : 0.013 * Math.sin(t * Math.PI);
    const top = THREE.MathUtils.lerp(base, f.height + arch, rise);
    const bw = W * (cabWidth + 0.035 * Math.sin(t * Math.PI));
    const rw = bw * (round ? 0.72 : f.shape === 'hatch' ? 0.9 : 0.81);
    const row: P[] = [
      [-bw, base, z],
      [-rw - (bw - rw) * (1 - rise), top - 0.075 * rise, z],
      [-rw * 0.64, top - 0.009 * rise, z],
      [0, top + 0.013 * rise, z],
      [rw * 0.64, top - 0.009 * rise, z],
      [rw + (bw - rw) * (1 - rise), top - 0.075 * rise, z],
      [bw, base, z],
    ];
    cabin.push(row);
    if (z >= roofBack && z <= roofFront) roof.push(row.slice(1, 6).map(([x, y, zz]) => [x, y + 0.012, zz] as P));
  }
  if (open) {
    ell(body, black, [0, 0.77, -0.27], [W * 0.61, 0.035, 0.67]);
    for (const s of [-1, 1]) {
      ell(body, black, [s * 0.34, 0.84, -0.38], [0.22, 0.16, 0.29], [-0.16, 0, 0]);
      ell(body, black, [s * 0.34, 1.04, -0.52], [0.20, 0.27, 0.11], [-0.12, 0, 0]);
    }
    skin(body, glass, cabin.slice(28));
  } else {
    skin(body, glass, cabin);
    if (roof.length >= 2) skin(body, paint, roof);
  }

  const fw = section(L).w;
  const tw = section(-L).w;
  const ny = section(L).h;
  const ty = section(-L).h;
  const grilleW = longHood ? 0.82 : f.shape === 'hyper' ? 0.35 : f.shape === 'hatch' ? 0.65 : 0.57;
  ell(body, black, [0, 0.35, L + 0.018], [fw * grilleW, longHood ? 0.25 : 0.12, 0.045]);

  for (const s of [-1, 1]) {
    if (round) {
      const z = L - 0.27;
      const x = s * W * 0.71;
      const y = section(z).h + 0.045;
      ell(body, headlight, [x, y + 0.056, z + 0.025], [0.091, 0.022, 0.10], [-0.28, 0, s * 0.11]);
    } else if (f.shape === 'muscle') {
      for (const dx of [0.52, 0.75]) ell(body, headlight, [s * fw * dx, ny - 0.085, L + 0.068], [0.078, 0.078, 0.018]);
    } else {
      line(body, headlight, [[s * fw * 0.54, ny - 0.045, L + 0.032], [s * W * 0.82, section(L - 0.16).h + 0.04, L - 0.16]], 0.026);
    }
    if (f.shape === 'italian') {
      for (const dx of [0.43, 0.71]) ell(body, brake, [s * tw * dx, ty - 0.04, -L - 0.047], [0.077, 0.065, 0.022]);
    } else {
      line(body, brake, [[s * tw * 0.24, ty - 0.04, -L - 0.061], [s * tw * 0.79, ty - 0.04, -L - 0.062]], 0.03);
    }
  }
  // Customizable sculpted 3D Front & Rear Bumpers!
  addFrontBumper(body, style.frontBumper ?? (kit === 'wide' ? 'gt' : kit === 'track' ? 'sport' : 'stock'), fw, L, ny, paint, carbon, black, metal, false);
  addRearBumper(body, style.rearBumper ?? (kit === 'wide' ? 'gt' : kit === 'track' ? 'sport' : 'stock'), tw, L, ty, paint, carbon, black, metal, brake, false);

  // Rally roof scoop + quad front fog lamps
  if (f.shape === 'rally') {
    box(body, black, [0, f.height + 0.04, 0.05], [0.28, 0.08, 0.44]);
    for (const dx of [-0.28, -0.1, 0.1, 0.28]) {
      ell(body, headlight, [dx, ny - 0.10, L + 0.08], [0.065, 0.065, 0.03]);
    }
  }

  // Pickup open cargo bed chrome roll bar & spare tire
  if (f.shape === 'pickup') {
    const bedMat = rgb(0x161a20, 0.2, 0.85);
    box(body, bedMat, [0, 0.72, -1.25], [W * 1.56, 0.08, 1.85]);
    for (const s of [-1, 1]) {
      rod(body, metal, [s * W * 0.72, 1.0, -0.45], [s * W * 0.66, 1.66, -0.45], 0.042);
      rod(body, metal, [s * W * 0.66, 1.66, -0.45], [s * W * 0.72, 1.0, -1.25], 0.036);
    }
    rod(body, metal, [-W * 0.66, 1.66, -0.45], [W * 0.66, 1.66, -0.45], 0.042);
    mesh(body, new THREE.TorusGeometry(0.32, 0.12, 8, 20), bedMat, [0, 0.88, -1.38], [Math.PI / 2, 0, 0]);
  }

  batch(body);

  // Dark recessed wheel-well arches hugging EVERY wheel tightly so tires never float or clip
  const linerMat = rgb(0x090c10, 0.08, 0.96);
  const archLipMat = kit === 'wide' ? carbon : paint;
  const wheels: CarMesh['wheels'] = [];
  for (const front of [true, false]) {
    for (const s of [-1, 1]) {
      const z = front ? f.frontAxle : f.rearAxle;
      const w = section(z).w;
      const tireW = (kit === 'wide' ? 0.35 : 0.29) * wScale;
      const archR = R + 0.055;
      // Inner recessed wheel-well arch cylinder liner
      const wellGeo = new THREE.CylinderGeometry(archR, archR, tireW + 0.12, 22, 1, true, 0, Math.PI);
      const well = new THREE.Mesh(wellGeo, linerMat);
      well.position.set(s * (w - 0.14), R + 0.01, z);
      well.rotation.set(0, 0, Math.PI / 2);
      body.add(well);
      // Outer painted/carbon fender lip hugging the tire arch cleanly
      const lipGeo = new THREE.TorusGeometry(archR + 0.015, kit === 'wide' ? 0.048 : 0.028, 8, 24, Math.PI);
      const lip = new THREE.Mesh(lipGeo, archLipMat);
      lip.position.set(s * (w - 0.01 + (kit === 'wide' ? 0.025 : 0)), R + 0.01, z);
      lip.rotation.y = Math.PI / 2;
      body.add(lip);

      const h = wheel(root, [s * (w - 0.12), R, z], R, tireW, rimColor, spokesFor(f.spokes, style.rimStyle), front);
      wheels.push({ ...h, front });
    }
  }

  // Real 3D Engine Bay tucked beneath the hood + Hinged opening hood panel!
  const hoodZBack = Math.max(0.32, L * f.cabin[3] + 0.05);
  const hoodZFront = L - 0.14;
  const hoodLen = Math.max(0.75, hoodZFront - hoodZBack);
  const hoodY = Math.max(0.54, section((hoodZBack + hoodZFront) * 0.5).h - 0.02);
  const engineBay = buildEngineBay(style, hoodY - 0.22, hoodZBack + hoodLen * 0.48, Math.min(0.95, hoodLen / 1.15));
  body.add(engineBay);

  // If drag blower supercharger is equipped, keep its chrome scoop protruding through hood!
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, hoodY + 0.03, hoodZBack);
  const hoodWidth = Math.min(f.width * 0.72, section(hoodZBack + hoodLen * 0.5).w * 1.48);
  const hoodPanel = new THREE.Mesh(
    new THREE.BoxGeometry(hoodWidth, 0.045, hoodLen),
    paint,
  );
  hoodPanel.position.set(0, 0.01, hoodLen * 0.5);
  hoodPanel.rotation.x = Math.max(0, (section(hoodZBack).h - section(hoodZFront).h) / hoodLen) * 0.65;
  hoodPanel.castShadow = true;
  hoodPivot.add(hoodPanel);

  // Subtle hood air intake vent
  const vent = new THREE.Mesh(new THREE.BoxGeometry(hoodWidth * 0.34, 0.028, hoodLen * 0.24), carbon);
  vent.position.set(0, 0.042, hoodLen * 0.46);
  hoodPivot.add(vent);

  // Clean flush racing livery ONLY on hood & roof centerline (no stiff floating door planes!)
  const livTex = createLiveryOverlayTexture(style.livery ?? 'none');
  if (livTex) {
    const livMat = new THREE.MeshBasicMaterial({
      map: livTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const hoodDecal = new THREE.Mesh(new THREE.PlaneGeometry(hoodWidth * 0.88, hoodLen * 0.86), livMat);
    hoodDecal.rotation.x = -Math.PI / 2 + hoodPanel.rotation.x;
    hoodDecal.position.set(0, 0.048, hoodLen * 0.5);
    hoodPivot.add(hoodDecal);

    if (!open && roof.length >= 2) {
      const roofDecal = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, Math.max(0.65, (roofFront - roofBack) * 0.86)), livMat);
      roofDecal.rotation.x = -Math.PI / 2;
      roofDecal.position.set(0, f.height + 0.040, (roofBack + roofFront) * 0.5);
      body.add(roofDecal);
    }
  }
  body.add(hoodPivot);

  addNeon(root, style.neon ?? 0, f.width, f.length);
  return { root, bodyGroup: body, hoodPivot, engineBay, wheels, paint, glass, headlight, brake };
}

export const MOTO_MODELS = [
  { id: 'apex', label: 'Apex R1X', description: 'Superbike japonaise · carénage intégral', speed: 1.10, grip: 1.05, kind: 'sport', style: 0 },
  { id: 'cbrx', label: 'Fireblade XR', description: 'Superbike · doubles optiques', speed: 1.09, grip: 1.08, kind: 'sport', style: 1 },
  { id: 'ninja', label: 'Shadow ZX', description: 'Superbike · nez affûté', speed: 1.12, grip: 1.02, kind: 'sport', style: 2 },
  { id: 'ducale', label: 'Vento V4', description: 'Superbike italienne · ailes aérodynamiques', speed: 1.14, grip: 1.06, kind: 'sport', style: 3 },
  { id: 'street', label: 'Street RS', description: 'Roadster sportif', speed: 0.98, grip: 1.10, kind: 'naked', style: 0 },
  { id: 'rally', label: 'Terra X', description: 'Trail rallye · bulle haute', speed: 0.94, grip: 1.16, kind: 'rally', style: 0 },
  { id: 'sporttour', label: 'Grand Tour', description: 'Sport GT · longue distance', speed: 1.00, grip: 1.08, kind: 'tour', style: 1 },
  { id: 'cafe', label: 'Café 900', description: 'Café racer · optique ronde', speed: 0.95, grip: 1.04, kind: 'naked', style: 1 },
  { id: 'cruiser', label: 'V-Twin 1200', description: 'Cruiser · selle basse', speed: 0.90, grip: 0.98, kind: 'cruiser', style: 2 },
  { id: 'tracker', label: 'Tracker 700', description: 'Scrambler · suspension haute', speed: 0.96, grip: 1.13, kind: 'rally', style: 2 },
] as const;
export type MotoModelId = (typeof MOTO_MODELS)[number]['id'];

export function buildSportBike(id: MotoModelId, color: number, suit: number, helmetColor: number, custom: VehicleStyle = {}) {
  const root = new THREE.Group();
  const frame = new THREE.Group();
  const rider = new THREE.Group();
  root.add(frame, rider);
  const spec = MOTO_MODELS.find((x) => x.id === id) ?? MOTO_MODELS[0];
  const rally = spec.kind === 'rally';
  const cruiser = spec.kind === 'cruiser';
  const tour = spec.kind === 'tour';
  const naked = spec.kind === 'naked' || cruiser;
  const style = spec.style;
  const R = rally ? 0.36 : 0.325;
  const A = cruiser ? 1.06 : tour ? 0.96 : rally ? 0.94 : 0.87 + style * 0.018;
  const seat = cruiser ? 0.65 : rally ? 0.96 : tour ? 0.88 : 0.82 + style * 0.012;
  const paint = paintMat(color);
  const steel = rgb(0x879099, 0.78, 0.31);
  const chrome = rgb(0xbbc5c9, 0.86, 0.22);
  const engine = rgb(0x414951, 0.64, 0.5);
  const black = rgb(0x101419, 0.15, 0.7);
  const glass = glassMat();
  customizePaint(paint, custom);
  tuneGlass(glass, custom);
  const head = lightMat(0xe6f8ff, 'headlight');
  const tail = lightMat(0xff1025, 'brakelight');
  for (const s of [-1, 1]) {
    rod(frame, steel, [s * 0.18, 0.45, -A], [s * 0.21, 0.48, -0.17], 0.055, 0.046);
    rod(frame, steel, [s * 0.16, 0.51, -0.22], [s * 0.17, 0.93, 0.49], 0.036);
    rod(frame, chrome, [s * 0.13, R, A], [s * 0.15, 1.02, 0.52], 0.038, 0.029);
    rod(frame, steel, [s * 0.23, 0.32, -0.48], [s * 0.27, 0.48, -1.03], 0.065, 0.075);
  }
  ell(frame, engine, [0, 0.49, 0.04], [0.23, 0.25, 0.31]);
  ell(frame, paint, [0, seat + 0.08, 0.10], [cruiser ? 0.30 : 0.265, cruiser ? 0.17 : 0.19, cruiser ? 0.49 : 0.36], [0.18, 0, 0]);
  ell(frame, black, [0, seat, -0.36], [0.23, 0.065, 0.37], [0.13, 0, 0]);
  ell(frame, paint, [0, seat - 0.055, -0.72], [tour ? 0.28 : 0.185, 0.095, cruiser ? 0.39 : 0.33], [-0.18, 0, 0]);
  ell(frame, tail, [0, seat - 0.056, -1.005], [0.15, 0.046, 0.026]);
  const top = rally ? 1.27 : tour ? 1.16 : cruiser ? 0.86 : 1.01 + style * 0.015;
  if (!naked) {
    ell(frame, paint, [0, top - 0.18, 0.72], [0.22, 0.22, 0.34]);
    ell(frame, glass, [0, top + 0.04, 0.65], [0.16, 0.14, 0.24], [-0.45, 0, 0]);
  }
  ell(frame, head, [0, top - 0.12, 0.96], [0.09, 0.04, 0.04]);
  batch(frame);
  const front = wheel(root, [0, R, A], R, 0.18, 0x89949d, spokesFor(6, custom.rimStyle), true);
  const rear = wheel(root, [0, R, -A], R, 0.23, 0x89949d, spokesFor(6, custom.rimStyle), false);
  const leather = rgb(suit, 0.02, 0.84);
  const helmet = paintMat(helmetColor);
  ell(rider, leather, [0, seat + 0.25, -0.05], [0.21, 0.24, 0.34], [0.55, 0, 0]);
  ell(rider, helmet, [0, seat + 0.50, 0.24], [0.132, 0.148, 0.176]);
  batch(rider);
  addNeon(root, custom.neon ?? 0, 0.72, 2.4);
  return { root, rider, frontSteer: front.steerPivot, wheels: [front.pivot, rear.pivot], radius: R };
}
