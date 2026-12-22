import * as THREE from 'three';
import { createPbrMaterial, type PbrTextureKey } from './assetLoader';

function hash2(x: number, z: number, seed: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, seed = 1, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += amp * smoothNoise(x * freq, z * freq, seed + i * 19.3);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return val / norm;
}

export interface MountainRingOptions {
  innerRadius: number;
  outerRadius: number;
  maxHeight: number;
  centerX?: number;
  centerZ?: number;
  baseY?: number;
  segmentsRadial?: number;
  segmentsRing?: number;
  seed?: number;
  theme?: 'alpine' | 'coastal' | 'desert' | 'city';
  pbr?: PbrTextureKey;
  anisotropy?: number;
  isAlive?: () => boolean;
}

/**
 * Generates a continuous, smooth, organic multi-octave FBM mountain ridge ring
 * with elevation-based vertex color blending (foothills -> rock cliffs -> snow/sand peaks)
 * paired with real Poly Haven PBR normal & roughness maps. Zero pyramidal cones!
 */
export function buildOrganicMountainRing(opts: MountainRingOptions): THREE.Mesh {
  const segR = opts.segmentsRadial ?? 96;
  const segW = opts.segmentsRing ?? 18;
  const innerR = opts.innerRadius;
  const outerR = opts.outerRadius;
  const maxH = opts.maxHeight;
  const cx = opts.centerX ?? 0;
  const cz = opts.centerZ ?? 0;
  const baseY = opts.baseY ?? -3;
  const seed = opts.seed ?? 7;
  const theme = opts.theme ?? 'alpine';

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cLow = new THREE.Color(
    theme === 'desert' ? 0xc07b47 : theme === 'coastal' ? 0xa39778 : theme === 'city' ? 0x262e3d : 0x4c6b42
  );
  const cMid = new THREE.Color(
    theme === 'desert' ? 0x8f492d : theme === 'coastal' ? 0x766c62 : theme === 'city' ? 0x364152 : 0x6b727a
  );
  const cHigh = new THREE.Color(
    theme === 'desert' ? 0xd8a373 : theme === 'coastal' ? 0xb8ad9c : theme === 'city' ? 0x475569 : 0xe8eff5
  );
  const tmpColor = new THREE.Color();

  for (let ir = 0; ir <= segR; ir++) {
    const a = (ir / segR) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);

    for (let iw = 0; iw <= segW; iw++) {
      const t = iw / segW; // 0 = inner foot, 1 = outer edge
      const radius = THREE.MathUtils.lerp(innerR, outerR, t);
      const wx = cx + cosA * radius;
      const wz = cz + sinA * radius;

      // Bell-shaped ridge envelope so foothills slope gently upward into natural peaks
      const envelope = Math.sin(t * Math.PI);
      const n1 = fbm2D(wx * 0.0085, wz * 0.0085, seed, 5);
      const n2 = fbm2D(wx * 0.022, wz * 0.022, seed + 13, 3);
      const ridge = 1.0 - Math.abs(n1 * 2 - 1);
      const hNorm = Math.pow(envelope, 1.35) * (0.28 + 0.72 * (ridge * 0.7 + n2 * 0.3));
      const y = baseY + hNorm * maxH;

      positions.push(wx, y, wz);
      uvs.push(ir * 0.4, iw * 0.5);

      if (hNorm < 0.35) {
        tmpColor.copy(cLow).lerp(cMid, hNorm / 0.35);
      } else {
        tmpColor.copy(cMid).lerp(cHigh, Math.min(1, (hNorm - 0.35) / 0.55));
      }
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  const stride = segW + 1;
  for (let ir = 0; ir < segR; ir++) {
    for (let iw = 0; iw < segW; iw++) {
      const a = ir * stride + iw;
      const b = a + 1;
      const c = (ir + 1) * stride + iw;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = createPbrMaterial(opts.pbr ?? 'rock', {
    repeatX: 1,
    repeatY: 1,
    normalScale: 1.05,
    fallbackColor: 0xffffff,
    tint: 0xffffff,
    roughness: 0.94,
    anisotropy: opts.anisotropy ?? 4,
    side: THREE.DoubleSide,
    isAlive: opts.isAlive,
  });
  mat.vertexColors = true;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}
