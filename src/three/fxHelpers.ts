import * as THREE from 'three';

export interface ParticleSystem {
  group: THREE.Group;
  /** Emits soft radial glowing sparks/embers/debris (backwards compatible, zero squares). */
  emit: (pos: THREE.Vector3, count: number, colorHex: number, speed?: number, spread?: number, gravity?: number) => void;
  /** Emits realistic bright metal/impact sparks with high velocity and gravity. */
  emitSparks: (pos: THREE.Vector3, count: number, intensity?: number, normalDir?: THREE.Vector3) => void;
  /** Emits soft billowing smoke/dust/spray puffs using NormalBlending (never additive neon). */
  emitSmoke: (pos: THREE.Vector3, count: number, colorHex?: number, sizeScale?: number, rise?: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

/** Generates a smooth radial Gaussian sprite texture so WebGL points NEVER appear as squares. */
function createSoftSparkTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.22, 'rgba(255,245,220,0.92)');
  grad.addColorStop(0.55, 'rgba(255,210,140,0.35)');
  grad.addColorStop(1.0, 'rgba(255,180,90,0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Generates a cloudy soft puff texture for realistic tire smoke, dust, gravel haze, and water spray. */
function createSmokePuffTexture(): THREE.CanvasTexture {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, size, size);
  const puffs = [
    { x: 48, y: 48, r: 34, a: 0.55 },
    { x: 34, y: 42, r: 24, a: 0.42 },
    { x: 62, y: 44, r: 22, a: 0.38 },
    { x: 46, y: 60, r: 24, a: 0.35 },
    { x: 44, y: 34, r: 20, a: 0.32 },
  ];
  for (const p of puffs) {
    const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    gr.addColorStop(0, `rgba(255,255,255,${p.a})`);
    gr.addColorStop(0.55, `rgba(235,238,242,${p.a * 0.45})`);
    gr.addColorStop(1, 'rgba(220,225,230,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dual-layer realistic GPU particle pool:
 * 1) Soft textured sparks/glow embers (AdditiveBlending radial sprite)
 * 2) Soft cloudy smoke/dust/water puffs (NormalBlending cloud sprite)
 * Zero hard-edged untextured squares anywhere in BUZZ Gaming.
 */
export function createParticleSystem(maxParticles = 420, size = 0.28): ParticleSystem {
  const group = new THREE.Group();
  const sparkTex = createSoftSparkTexture();
  const smokeTex = createSmokePuffTexture();

  // --- Layer 1: Sparks / Energy embers (circular radial glow) ---
  const spCount = Math.max(40, Math.floor(maxParticles * 0.65));
  const spPos = new Float32Array(spCount * 3);
  const spCol = new Float32Array(spCount * 3);
  const spVx = new Float32Array(spCount);
  const spVy = new Float32Array(spCount);
  const spVz = new Float32Array(spCount);
  const spLife = new Float32Array(spCount);
  const spMax = new Float32Array(spCount);
  const spGrav = new Float32Array(spCount);
  const spBaseR = new Float32Array(spCount);
  const spBaseG = new Float32Array(spCount);
  const spBaseB = new Float32Array(spCount);

  for (let i = 0; i < spCount; i++) spPos[i * 3 + 1] = -9999;

  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
  const spMat = new THREE.PointsMaterial({
    size: Math.max(0.24, size * 1.15),
    map: sparkTex,
    alphaMap: sparkTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const spPoints = new THREE.Points(spGeo, spMat);
  spPoints.frustumCulled = false;
  group.add(spPoints);

  // --- Layer 2: Smoke / Dust / Water Spray (soft normal-blended clouds) ---
  const smCount = Math.max(32, Math.floor(maxParticles * 0.45));
  const smPos = new Float32Array(smCount * 3);
  const smCol = new Float32Array(smCount * 3);
  const smVx = new Float32Array(smCount);
  const smVy = new Float32Array(smCount);
  const smVz = new Float32Array(smCount);
  const smLife = new Float32Array(smCount);
  const smMax = new Float32Array(smCount);
  const smBaseR = new Float32Array(smCount);
  const smBaseG = new Float32Array(smCount);
  const smBaseB = new Float32Array(smCount);

  for (let i = 0; i < smCount; i++) smPos[i * 3 + 1] = -9999;

  const smGeo = new THREE.BufferGeometry();
  smGeo.setAttribute('position', new THREE.BufferAttribute(smPos, 3));
  smGeo.setAttribute('color', new THREE.BufferAttribute(smCol, 3));
  const smMat = new THREE.PointsMaterial({
    size: Math.max(1.25, size * 4.2),
    map: smokeTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.NormalBlending,
    sizeAttenuation: true,
  });
  const smPoints = new THREE.Points(smGeo, smMat);
  smPoints.frustumCulled = false;
  group.add(smPoints);

  let spCursor = 0;
  let smCursor = 0;
  const tmpColor = new THREE.Color();

  const emit = (
    pos: THREE.Vector3,
    count: number,
    colorHex: number,
    speed = 6,
    spread = 0.5,
    gravity = -9.8
  ) => {
    tmpColor.setHex(colorHex);
    const isDustLike = colorHex === 0xe2e8f0 || colorHex === 0xd4a373 || colorHex === 0x94a3b8 || colorHex === 0x64748b || colorHex === 0xf1f5f9;
    if (isDustLike) {
      emitSmoke(pos, Math.min(count, 4), colorHex, 1.0, Math.max(0.8, speed * 0.3));
      return;
    }
    for (let k = 0; k < count; k++) {
      const i = spCursor;
      spCursor = (spCursor + 1) % spCount;
      spPos[i * 3] = pos.x + (Math.random() - 0.5) * spread;
      spPos[i * 3 + 1] = pos.y + (Math.random() - 0.5) * spread * 0.5;
      spPos[i * 3 + 2] = pos.z + (Math.random() - 0.5) * spread;
      spBaseR[i] = tmpColor.r;
      spBaseG[i] = tmpColor.g;
      spBaseB[i] = tmpColor.b;
      spCol[i * 3] = tmpColor.r;
      spCol[i * 3 + 1] = tmpColor.g;
      spCol[i * 3 + 2] = tmpColor.b;
      spVx[i] = (Math.random() - 0.5) * speed * 1.4;
      spVy[i] = (Math.random() * 0.75 + 0.25) * speed;
      spVz[i] = (Math.random() - 0.5) * speed * 1.4;
      spMax[i] = 0.28 + Math.random() * 0.38;
      spLife[i] = spMax[i];
      spGrav[i] = gravity;
    }
    spGeo.attributes.position.needsUpdate = true;
    spGeo.attributes.color.needsUpdate = true;
  };

  const emitSparks = (
    pos: THREE.Vector3,
    count: number,
    intensity = 1.0,
    normalDir?: THREE.Vector3
  ) => {
    const clamped = Math.max(1, Math.round(count * Math.min(1.5, Math.max(0.3, intensity))));
    const speed = 4.5 + intensity * 6.5;
    for (let k = 0; k < clamped; k++) {
      const i = spCursor;
      spCursor = (spCursor + 1) % spCount;
      spPos[i * 3] = pos.x + (Math.random() - 0.5) * 0.35;
      spPos[i * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.2;
      spPos[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.35;
      // Realistic incandescent spark color range (white-hot -> amber -> orange)
      const heat = Math.random();
      spBaseR[i] = 1.0;
      spBaseG[i] = 0.55 + heat * 0.42;
      spBaseB[i] = 0.12 + heat * 0.55;
      spCol[i * 3] = spBaseR[i];
      spCol[i * 3 + 1] = spBaseG[i];
      spCol[i * 3 + 2] = spBaseB[i];
      const nx = normalDir ? normalDir.x * speed * 0.55 : 0;
      const nz = normalDir ? normalDir.z * speed * 0.55 : 0;
      spVx[i] = nx + (Math.random() - 0.5) * speed * 1.1;
      spVy[i] = 1.8 + Math.random() * speed * 0.65;
      spVz[i] = nz + (Math.random() - 0.5) * speed * 1.1;
      spMax[i] = 0.18 + Math.random() * 0.26;
      spLife[i] = spMax[i];
      spGrav[i] = -14.5;
    }
    spGeo.attributes.position.needsUpdate = true;
    spGeo.attributes.color.needsUpdate = true;
  };

  const emitSmoke = (
    pos: THREE.Vector3,
    count: number,
    colorHex = 0xcbd5e1,
    sizeScale = 1.0,
    rise = 1.8
  ) => {
    tmpColor.setHex(colorHex);
    for (let k = 0; k < count; k++) {
      const i = smCursor;
      smCursor = (smCursor + 1) % smCount;
      smPos[i * 3] = pos.x + (Math.random() - 0.5) * 0.7 * sizeScale;
      smPos[i * 3 + 1] = pos.y + Math.random() * 0.35;
      smPos[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.7 * sizeScale;
      smBaseR[i] = tmpColor.r;
      smBaseG[i] = tmpColor.g;
      smBaseB[i] = tmpColor.b;
      smCol[i * 3] = tmpColor.r;
      smCol[i * 3 + 1] = tmpColor.g;
      smCol[i * 3 + 2] = tmpColor.b;
      smVx[i] = (Math.random() - 0.5) * 1.8 * sizeScale;
      smVy[i] = rise * (0.6 + Math.random() * 0.7);
      smVz[i] = (Math.random() - 0.5) * 1.8 * sizeScale;
      smMax[i] = 0.55 + Math.random() * 0.55;
      smLife[i] = smMax[i];
    }
    smGeo.attributes.position.needsUpdate = true;
    smGeo.attributes.color.needsUpdate = true;
  };

  const update = (dt: number) => {
    let spDirty = false;
    let spColDirty = false;
    for (let i = 0; i < spCount; i++) {
      if (spLife[i] <= 0) continue;
      spDirty = true;
      spColDirty = true;
      spLife[i] -= dt;
      if (spLife[i] <= 0) {
        spPos[i * 3 + 1] = -9999;
        continue;
      }
      const fade = Math.max(0, spLife[i] / spMax[i]);
      spVy[i] += spGrav[i] * dt;
      spVx[i] *= 1 - 0.8 * dt;
      spVz[i] *= 1 - 0.8 * dt;
      spPos[i * 3] += spVx[i] * dt;
      spPos[i * 3 + 1] += spVy[i] * dt;
      spPos[i * 3 + 2] += spVz[i] * dt;
      spCol[i * 3] = spBaseR[i] * fade;
      spCol[i * 3 + 1] = spBaseG[i] * fade * fade;
      spCol[i * 3 + 2] = spBaseB[i] * fade * fade;
    }
    if (spDirty) spGeo.attributes.position.needsUpdate = true;
    if (spColDirty) spGeo.attributes.color.needsUpdate = true;

    let smDirty = false;
    let smColDirty = false;
    for (let i = 0; i < smCount; i++) {
      if (smLife[i] <= 0) continue;
      smDirty = true;
      smColDirty = true;
      smLife[i] -= dt;
      if (smLife[i] <= 0) {
        smPos[i * 3 + 1] = -9999;
        continue;
      }
      const fade = Math.max(0, smLife[i] / smMax[i]);
      smVx[i] *= 1 - 1.4 * dt;
      smVz[i] *= 1 - 1.4 * dt;
      smPos[i * 3] += smVx[i] * dt;
      smPos[i * 3 + 1] += smVy[i] * dt;
      smPos[i * 3 + 2] += smVz[i] * dt;
      smCol[i * 3] = smBaseR[i] * fade;
      smCol[i * 3 + 1] = smBaseG[i] * fade;
      smCol[i * 3 + 2] = smBaseB[i] * fade;
    }
    if (smDirty) smGeo.attributes.position.needsUpdate = true;
    if (smColDirty) smGeo.attributes.color.needsUpdate = true;
  };

  const dispose = () => {
    spGeo.dispose();
    spMat.dispose();
    smGeo.dispose();
    smMat.dispose();
    sparkTex.dispose();
    smokeTex.dispose();
  };

  return { group, emit, emitSparks, emitSmoke, update, dispose };
}
