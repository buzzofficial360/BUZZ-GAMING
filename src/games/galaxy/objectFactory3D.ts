import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SpaceObjectKind, SpecialKind } from './types';

/**
 * Optional external GLB/glTF override registry.
 * Call registerGalaxyGlbOverride('planet', '/assets/aistudio/my_planet.glb')
 * to replace any procedural 3D piece with a custom GLB/glTF asset seamlessly.
 */
const glbOverrides = new Map<SpaceObjectKind, string>();
const glbTemplateCache = new Map<SpaceObjectKind, THREE.Group>();
const gltfLoader = new GLTFLoader();

export function registerGalaxyGlbOverride(kind: SpaceObjectKind, url: string) {
  glbOverrides.set(kind, url);
  glbTemplateCache.delete(kind);
}

async function ensureGlbTemplate(kind: SpaceObjectKind): Promise<THREE.Group | null> {
  if (glbTemplateCache.has(kind)) return glbTemplateCache.get(kind)!;
  const url = glbOverrides.get(kind);
  if (!url) return null;
  try {
    const gltf = await gltfLoader.loadAsync(url);
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 0.72 / maxDim;
    root.scale.setScalar(scale);
    root.position.sub(center.multiplyScalar(scale));
    glbTemplateCache.set(kind, root);
    return root;
  } catch {
    return null;
  }
}

// Distinct, high-contrast colors for instant readability on every galaxy board
export const OBJECT_COLORS: Record<SpaceObjectKind, { main: number; accent: number; emissive: number }> = {
  planet: { main: 0x06b6d4, accent: 0x67e8f9, emissive: 0x0e7490 },
  sun: { main: 0xfacc15, accent: 0xf97316, emissive: 0xea580c },
  moon: { main: 0xe0f2fe, accent: 0xbae6fd, emissive: 0x475569 },
  star: { main: 0xfde047, accent: 0xffffff, emissive: 0xd97706 },
  cosmic_crystal: { main: 0xf43f8e, accent: 0xf9a8d4, emissive: 0xbe185d },
  meteorite: { main: 0x6366f1, accent: 0xa5b4fc, emissive: 0x4338ca },
  comet: { main: 0x22d3ee, accent: 0xe0f2fe, emissive: 0x0284c7 },
  satellite: { main: 0x10b981, accent: 0x38bdf8, emissive: 0x047857 },
  energy_sphere: { main: 0x38bdf8, accent: 0x7dd3fc, emissive: 0x0284c7 },
  dark_matter: { main: 0x9333ea, accent: 0xc084fc, emissive: 0x581c87 },
  mini_galaxy: { main: 0xc084fc, accent: 0xf472b6, emissive: 0x6b21a8 },
  black_hole: { main: 0x09090b, accent: 0xfb923c, emissive: 0x7c2d12 },
};

// Shared procedural CanvasTexture cache to keep memory tiny & crisp
const texCache = new Map<string, THREE.CanvasTexture>();

function getCanvasTexture(key: string, draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 256): THREE.CanvasTexture {
  const cached = texCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

function getPlanetTex() {
  return getCanvasTexture('planet_jewel_v2', (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.14, '#0284c7');
    g.addColorStop(0.32, '#06b6d4');
    g.addColorStop(0.48, '#2dd4bf');
    g.addColorStop(0.64, '#0ea5e9');
    g.addColorStop(0.84, '#1d4ed8');
    g.addColorStop(1, '#0c1938');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Rich swirling atmospheric cloud bands & aurora ribbons
    for (let i = 0; i < 26; i++) {
      const y = (i / 26) * s;
      ctx.fillStyle =
        i % 4 === 0
          ? 'rgba(254, 240, 138, 0.24)'
          : i % 3 === 0
            ? 'rgba(165, 243, 252, 0.34)'
            : 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= s; x += 24) {
        const wave = Math.sin((x / s) * Math.PI * 2 + i * 0.8) * 6;
        ctx.lineTo(x, y + wave);
      }
      ctx.lineTo(s, y + 10);
      ctx.lineTo(0, y + 10);
      ctx.closePath();
      ctx.fill();
    }

    // Glowing cyclone storm eye
    const eye = ctx.createRadialGradient(s * 0.56, s * 0.52, 2, s * 0.56, s * 0.52, s * 0.15);
    eye.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    eye.addColorStop(0.38, 'rgba(103, 232, 249, 0.65)');
    eye.addColorStop(0.75, 'rgba(250, 204, 21, 0.35)');
    eye.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = eye;
    ctx.beginPath();
    ctx.ellipse(s * 0.56, s * 0.52, s * 0.16, s * 0.09, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Sparkling icy polar crowns
    const topCap = ctx.createLinearGradient(0, 0, 0, s * 0.16);
    topCap.addColorStop(0, 'rgba(224,242,254,0.75)');
    topCap.addColorStop(1, 'rgba(224,242,254,0)');
    ctx.fillStyle = topCap;
    ctx.fillRect(0, 0, s, s * 0.16);
  }, 512);
}

function getSunTex() {
  return getCanvasTexture('sun_plasma', (ctx, s) => {
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 140; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = 8 + Math.random() * 22;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, i % 3 === 0 ? 'rgba(254,249,195,0.85)' : 'rgba(250,204,21,0.55)');
      rg.addColorStop(1, 'rgba(234,88,12,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function getMoonTex() {
  return getCanvasTexture('moon_regolith', (ctx, s) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 45; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = 5 + Math.random() * 18;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(100,116,139,0.45)' : 'rgba(241,245,249,0.35)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(71,85,105,0.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });
}

function getMeteorTex() {
  return getCanvasTexture('meteor_obsidian_v2', (ctx, s) => {
    const bg = ctx.createLinearGradient(0, 0, s, s);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(0.5, '#312e81');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);
    // Glowing crystalline energy craters instead of plain brown/red rock
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = 6 + Math.random() * 18;
      const cg = ctx.createRadialGradient(x, y, 0, x, y, r);
      if (i % 3 === 0) {
        cg.addColorStop(0, 'rgba(129, 140, 248, 0.72)');
        cg.addColorStop(0.6, 'rgba(56, 189, 248, 0.25)');
        cg.addColorStop(1, 'rgba(30, 27, 75, 0)');
      } else {
        cg.addColorStop(0, 'rgba(15, 23, 42, 0.75)');
        cg.addColorStop(1, 'rgba(30, 27, 75, 0)');
      }
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function getRingTex(innerHex: string, outerHex: string) {
  return getCanvasTexture(`ring_${innerHex}_${outerHex}`, (ctx, s) => {
    const cx = s / 2;
    ctx.clearRect(0, 0, s, s);
    const rg = ctx.createRadialGradient(cx, cx, s * 0.28, cx, cx, s * 0.49);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.18, innerHex);
    rg.addColorStop(0.45, 'rgba(255,255,255,0.65)');
    rg.addColorStop(0.7, outerHex);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cx, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Star 5-point extruded geometry cache
let starGeoCache: THREE.ExtrudeGeometry | null = null;
function getStarGeometry(): THREE.ExtrudeGeometry {
  if (starGeoCache) return starGeoCache;
  const shape = new THREE.Shape();
  const points = 5;
  const outer = 0.36;
  const inner = 0.16;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  starGeoCache = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  starGeoCache.center();
  return starGeoCache;
}

// Spiral mini-galaxy particle geometry cache
let miniGalaxyGeo: THREE.BufferGeometry | null = null;
function getMiniGalaxyGeo(): THREE.BufferGeometry {
  if (miniGalaxyGeo) return miniGalaxyGeo;
  const count = 90;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c1 = new THREE.Color(0xf472b6);
  const c2 = new THREE.Color(0x38bdf8);
  const cTmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const arm = i % 3;
    const t = i / count;
    const rad = 0.05 + t * 0.34;
    const angle = arm * ((Math.PI * 2) / 3) + t * 5.0;
    positions[i * 3] = Math.cos(angle) * rad;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 0.05;
    positions[i * 3 + 2] = Math.sin(angle) * rad;
    cTmp.lerpColors(c1, c2, t);
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  miniGalaxyGeo = new THREE.BufferGeometry();
  miniGalaxyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  miniGalaxyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return miniGalaxyGeo;
}

function buildSpecialOverlay(special: SpecialKind): THREE.Group | null {
  if (special === 'none') return null;
  const g = new THREE.Group();
  g.name = 'special_overlay';

  if (special === 'beam_h' || special === 'beam_v') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.045, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x00e1ff }),
    );
    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.02, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    if (special === 'beam_v') {
      ring.rotation.y = Math.PI / 2;
      ringInner.rotation.y = Math.PI / 2;
    } else {
      ring.rotation.x = Math.PI / 2;
      ringInner.rotation.x = Math.PI / 2;
    }
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const a1 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.23, 6), arrowMat);
    const a2 = a1.clone();
    if (special === 'beam_h') {
      a1.rotation.z = -Math.PI / 2;
      a1.position.x = 0.46;
      a2.rotation.z = Math.PI / 2;
      a2.position.x = -0.46;
    } else {
      a1.position.y = 0.46;
      a2.rotation.z = Math.PI;
      a2.position.y = -0.46;
    }
    g.add(ring, ringInner, a1, a2);
    g.userData.spin = 1.4;
    return g;
  }

  if (special === 'satellite') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.036, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.12, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    orb.position.set(0.44, 0, 0.14);
    const orb2 = orb.clone();
    orb2.position.set(-0.44, 0, 0.14);
    g.add(halo, orb, orb2);
    g.userData.spin = 3.1;
    return g;
  }

  if (special === 'cosmic_blast' || special === 'multi_lightning') {
    const color = special === 'cosmic_blast' ? 0xf97316 : 0x38bdf8;
    const r1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.028, 10, 26),
      new THREE.MeshBasicMaterial({ color }),
    );
    const r2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.39, 0.022, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    r2.rotation.x = Math.PI / 2;
    g.add(r1, r2);
    g.userData.spin = 2.2;
    return g;
  }

  if (special === 'supernova') {
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, wireframe: true, transparent: true, opacity: 0.72 }),
    );
    const corona = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.036, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xfb7185 }),
    );
    g.add(core, corona);
    g.userData.spin = 3.0;
    return g;
  }

  if (special === 'black_hole') {
    const disk = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.045, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xa855f7 }),
    );
    disk.rotation.x = Math.PI * 0.35;
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.02, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfb923c }),
    );
    inner.rotation.x = -Math.PI * 0.28;
    g.add(disk, inner);
    g.userData.spin = 3.4;
    return g;
  }

  // galactic_phenomenon
  const rA = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.036, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x00e1ff }),
  );
  const rB = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.036, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xf472b6 }),
  );
  rB.rotation.x = Math.PI / 2;
  const rC = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.03, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  );
  rC.rotation.y = Math.PI / 2;
  g.add(rA, rB, rC);
  g.userData.spin = 4.2;
  return g;
}

/**
 * Builds a distinctive, multi-part composite PBR 3D spatial object.
 * If a GLB/glTF override was registered for this kind, it swaps in asynchronously.
 */
export function buildSpaceObject3D(kind: SpaceObjectKind, special: SpecialKind = 'none'): THREE.Group {
  const root = new THREE.Group();
  root.userData.kind = kind;
  root.userData.special = special;

  const model = new THREE.Group();
  model.name = 'model_body';
  root.add(model);

  const pal = OBJECT_COLORS[kind];

  switch (kind) {
    case 'planet': {
      // Jewel-like cosmic ringed world with dual translucent bands & orbiting micro-moon
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 28, 22),
        new THREE.MeshPhysicalMaterial({
          map: getPlanetTex(),
          roughness: 0.16,
          metalness: 0.18,
          clearcoat: 1,
          clearcoatRoughness: 0.12,
        }),
      );
      const ringOuter = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.46, 36),
        new THREE.MeshBasicMaterial({
          map: getRingTex('rgba(254,240,138,0.85)', 'rgba(34,211,238,0.75)'),
          side: THREE.DoubleSide,
          transparent: true,
        }),
      );
      ringOuter.rotation.x = Math.PI * 0.38;
      ringOuter.rotation.y = 0.28;
      const ringInner = new THREE.Mesh(
        new THREE.TorusGeometry(0.31, 0.014, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.85 }),
      );
      ringInner.rotation.x = Math.PI * 0.38;
      ringInner.rotation.y = 0.28;
      const atmo = new THREE.Mesh(
        new THREE.SphereGeometry(0.285, 20, 16),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.2, depthWrite: false }),
      );
      const microMoon = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0x38bdf8, emissiveIntensity: 0.45, roughness: 0.25 }),
      );
      microMoon.position.set(0.36, 0.19, 0.14);
      model.add(sphere, atmo, ringOuter, ringInner, microMoon);
      break;
    }

    case 'sun': {
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 22, 16),
        new THREE.MeshStandardMaterial({
          map: getSunTex(),
          emissive: 0xf97316,
          emissiveIntensity: 0.9,
          roughness: 0.35,
        }),
      );
      const corona = new THREE.Mesh(
        new THREE.SphereGeometry(0.33, 18, 14),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.25 }),
      );
      const flareMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.17, 5), flareMat);
        spike.position.set(Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0);
        spike.rotation.z = a - Math.PI / 2;
        model.add(spike);
      }
      model.add(core, corona);
      break;
    }

    case 'moon': {
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 22, 16),
        new THREE.MeshStandardMaterial({
          map: getMoonTex(),
          roughness: 0.72,
          metalness: 0.08,
        }),
      );
      const crescent = new THREE.Mesh(
        new THREE.TorusGeometry(0.29, 0.025, 8, 22, Math.PI * 1.2),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.65 }),
      );
      crescent.rotation.z = 0.7;
      model.add(body, crescent);
      break;
    }

    case 'star': {
      const starMesh = new THREE.Mesh(
        getStarGeometry(),
        new THREE.MeshPhysicalMaterial({
          color: 0xfde047,
          emissive: 0xd97706,
          emissiveIntensity: 0.62,
          metalness: 0.78,
          roughness: 0.16,
          clearcoat: 1,
        }),
      );
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
      );
      gem.position.z = 0.09;
      model.add(starMesh, gem);
      break;
    }

    case 'cosmic_crystal': {
      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: 0xf43f8e,
        emissive: 0x9d174d,
        emissiveIntensity: 0.45,
        roughness: 0.06,
        metalness: 0.18,
        clearcoat: 1,
      });
      const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), crystalMat);
      main.scale.set(0.82, 1.38, 0.82);
      const sideL = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), crystalMat);
      sideL.position.set(-0.18, -0.06, 0.04);
      sideL.rotation.z = 0.52;
      sideL.scale.set(0.7, 1.25, 0.7);
      const sideR = sideL.clone();
      sideR.position.set(0.18, -0.08, -0.03);
      sideR.rotation.z = -0.46;
      const glint = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.08, 0),
        new THREE.MeshBasicMaterial({ color: 0xfce7f3 }),
      );
      glint.position.set(0, 0.18, 0.14);
      model.add(main, sideL, sideR, glint);
      break;
    }

    case 'meteorite': {
      // Sculpted obsidian-indigo crystal asteroid with glowing sapphire crystal spires
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24, 0),
        new THREE.MeshPhysicalMaterial({
          map: getMeteorTex(),
          roughness: 0.34,
          metalness: 0.45,
          emissive: 0x312e81,
          emissiveIntensity: 0.38,
          clearcoat: 0.65,
        }),
      );
      rock.scale.set(1.06, 0.94, 0.96);
      const veinMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const v1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), veinMat);
      v1.position.set(0.19, 0.16, 0.12);
      v1.scale.set(0.7, 1.3, 0.7);
      v1.rotation.z = -0.5;
      const v2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), new THREE.MeshBasicMaterial({ color: 0xc084fc }));
      v2.position.set(-0.2, -0.14, 0.14);
      v2.rotation.z = 0.65;
      const orbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.31, 0.015, 8, 22),
        new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.62 }),
      );
      orbitRing.rotation.set(0.8, 0.4, 0.2);
      model.add(rock, v1, v2, orbitRing);
      break;
    }

    case 'comet': {
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 18, 14),
        new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.72,
          roughness: 0.12,
          clearcoat: 1,
        }),
      );
      head.position.set(-0.1, 0.08, 0.05);
      const tail1 = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.46, 10),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 }),
      );
      tail1.position.set(0.12, -0.09, -0.02);
      tail1.rotation.z = -Math.PI * 0.72;
      const tail2 = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.36, 8),
        new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.82 }),
      );
      tail2.position.set(0.1, -0.07, 0.04);
      tail2.rotation.z = -Math.PI * 0.72;
      model.add(tail1, tail2, head);
      break;
    }

    case 'satellite': {
      const bus = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 }),
      );
      const panelMat = new THREE.MeshPhysicalMaterial({
        color: 0x10b981,
        emissive: 0x047857,
        emissiveIntensity: 0.45,
        metalness: 0.65,
        roughness: 0.2,
        clearcoat: 0.9,
      });
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.03), panelMat);
      wingL.position.x = -0.25;
      const wingR = wingL.clone();
      wingR.position.x = 0.25;
      const dish = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.08, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.25 }),
      );
      dish.position.set(0, 0.16, 0.06);
      dish.rotation.x = Math.PI * 0.85;
      model.add(bus, wingL, wingR, dish);
      model.rotation.z = 0.32;
      break;
    }

    case 'energy_sphere': {
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 18, 14),
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: 0x00c2ff,
          emissiveIntensity: 1.0,
          roughness: 0.08,
        }),
      );
      const g1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.29, 0.025, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      );
      const g2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.29, 0.022, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
      );
      g2.rotation.x = Math.PI / 2;
      model.add(core, g1, g2);
      break;
    }

    case 'dark_matter': {
      const shardMat = new THREE.MeshPhysicalMaterial({
        color: 0x2e1065,
        emissive: 0x7e22ce,
        emissiveIntensity: 0.65,
        metalness: 0.75,
        roughness: 0.15,
        clearcoat: 1,
      });
      const main = new THREE.Mesh(new THREE.IcosahedronGeometry(0.23, 0), shardMat);
      const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), shardMat);
      s1.position.set(0.22, 0.18, 0.06);
      const s2 = s1.clone();
      s2.position.set(-0.22, -0.15, 0.08);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.02, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0xc084fc }),
      );
      rim.rotation.set(0.6, 0.4, 0);
      model.add(main, s1, s2, rim);
      break;
    }

    case 'mini_galaxy': {
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
      );
      const pts = new THREE.Points(
        getMiniGalaxyGeo(),
        new THREE.PointsMaterial({
          size: 0.07,
          vertexColors: true,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      const disc = new THREE.Mesh(
        new THREE.RingGeometry(0.06, 0.34, 24),
        new THREE.MeshBasicMaterial({
          color: 0xc084fc,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
        }),
      );
      disc.rotation.x = Math.PI * 0.5;
      model.add(disc, pts, core);
      model.rotation.x = 0.65;
      break;
    }

    case 'black_hole': {
      const voidCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 18, 14),
        new THREE.MeshBasicMaterial({ color: 0x05020a }),
      );
      const accretion = new THREE.Mesh(
        new THREE.TorusGeometry(0.29, 0.048, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0xf97316 }),
      );
      accretion.rotation.x = Math.PI * 0.38;
      const lens = new THREE.Mesh(
        new THREE.TorusGeometry(0.23, 0.018, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xfde047 }),
      );
      lens.rotation.y = 0.25;
      model.add(voidCore, accretion, lens);
      break;
    }
  }

  // Subtle rim aura tinted by piece color for maximum pop against dark space
  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.37, 24),
    new THREE.MeshBasicMaterial({
      color: pal.accent,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glowRing.position.z = -0.18;
  root.add(glowRing);

  // Special power overlay
  const overlay = buildSpecialOverlay(special);
  if (overlay) root.add(overlay);

  // Non-blocking optional GLB/glTF hydration if registered
  if (glbOverrides.has(kind)) {
    ensureGlbTemplate(kind).then((tmpl) => {
      if (!tmpl) return;
      const clone = tmpl.clone(true);
      model.clear();
      model.add(clone);
    });
  }

  return root;
}
