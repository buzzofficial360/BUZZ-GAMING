import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export type HdriKey = 'day_sky' | 'sunset' | 'night_city' | 'studio';

export type PbrTextureKey =
  | 'asphalt'
  | 'grass'
  | 'rock'
  | 'sand'
  | 'wood'
  | 'brick'
  | 'concrete'
  | 'marble';

export type ModelKey =
  | 'concept_car'
  | 'race_car'
  | 'race_future'
  | 'sedan_sports'
  | 'hatchback_sports'
  | 'kart_oobi'
  | 'kart_oodi'
  | 'kart_ooli'
  | 'kart_oopi'
  | 'motorcycle'
  | 'wheel_racing'
  | 'paddock_tents'
  | 'paddock_forest'
  | 'cone'
  | 'runner_coin'
  | 'pine_tree_1'
  | 'pine_tree_3'
  | 'birch_tree_1'
  | 'palm_tree_1'
  | 'cactus_1'
  | 'rock_1'
  | 'rock_4'
  | 'bush_1'
  | 'building_2'
  | 'building_3'
  | 'building_4'
  | 'streetlight'
  | 'fish_1'
  | 'fish_2'
  | 'fish_3'
  | 'shark'
  | 'athlete'
  | 'flamingo'
  | 'chess_set'
  | 'barrel';

const MODEL_PATHS: Record<ModelKey, string> = {
  concept_car: '/assets/models/concept_car.glb',
  race_car: '/assets/models/race_car.glb',
  race_future: '/assets/models/race_future.glb',
  sedan_sports: '/assets/models/sedan_sports.glb',
  hatchback_sports: '/assets/models/hatchback_sports.glb',
  kart_oobi: '/assets/models/kart_oobi.glb',
  kart_oodi: '/assets/models/kart_oodi.glb',
  kart_ooli: '/assets/models/kart_ooli.glb',
  kart_oopi: '/assets/models/kart_oopi.glb',
  motorcycle: '/assets/models/motorcycle.glb',
  wheel_racing: '/assets/models/wheel_racing.glb',
  paddock_tents: '/assets/models/paddock_tents.glb',
  paddock_forest: '/assets/models/paddock_forest.glb',
  cone: '/assets/models/cone.glb',
  runner_coin: '/assets/models/runner_coin.glb',
  pine_tree_1: '/assets/models/pine_tree_1.glb',
  pine_tree_3: '/assets/models/pine_tree_3.glb',
  birch_tree_1: '/assets/models/birch_tree_1.glb',
  palm_tree_1: '/assets/models/palm_tree_1.glb',
  cactus_1: '/assets/models/cactus_1.glb',
  rock_1: '/assets/models/rock_1.glb',
  rock_4: '/assets/models/rock_4.glb',
  bush_1: '/assets/models/bush_1.glb',
  building_2: '/assets/models/building_2.glb',
  building_3: '/assets/models/building_3.glb',
  building_4: '/assets/models/building_4.glb',
  streetlight: '/assets/models/streetlight.glb',
  fish_1: '/assets/models/fish_1.glb',
  fish_2: '/assets/models/fish_2.glb',
  fish_3: '/assets/models/fish_3.glb',
  shark: '/assets/models/shark.glb',
  athlete: '/assets/models/athlete.glb',
  flamingo: '/assets/models/flamingo.glb',
  chess_set: '/assets/models/chess_set/chess_set_1k.gltf',
  barrel: '/assets/models/barrel/Barrel_01_1k.gltf',
};

const HDRI_PATHS: Record<HdriKey, string> = {
  day_sky: '/assets/hdri/day_sky.hdr',
  sunset: '/assets/hdri/sunset.hdr',
  night_city: '/assets/hdri/night_city.hdr',
  studio: '/assets/hdri/studio.hdr',
};

export interface PbrTextureSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

const gltfLoader = new GLTFLoader();
const hdrLoader = new HDRLoader();
const texLoader = new THREE.TextureLoader();

const modelCache = new Map<ModelKey, Promise<GLTF>>();
const hdriRawCache = new Map<HdriKey, Promise<THREE.DataTexture>>();
const pbrCache = new Map<PbrTextureKey, Promise<PbrTextureSet>>();

function loadTextureAsync(url: string, isSRGB: boolean): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      (err) => reject(err)
    );
  });
}

/** Loads a cached HDRI texture from /public/assets/hdri/. */
export function loadHdriRaw(key: HdriKey): Promise<THREE.DataTexture> {
  let p = hdriRawCache.get(key);
  if (!p) {
    p = new Promise<THREE.DataTexture>((resolve, reject) => {
      hdrLoader.load(
        HDRI_PATHS[key],
        (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          resolve(tex);
        },
        undefined,
        (err) => {
          hdriRawCache.delete(key);
          reject(err);
        }
      );
    });
    hdriRawCache.set(key, p);
  }
  return p;
}

/**
 * Applies a real local Poly Haven CC0 HDRI as the scene environment (IBL)
 * and optionally as the skybox background. Returns a cleanup function.
 */
export async function applyHdriToScene(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  key: HdriKey,
  opts: {
    asBackground?: boolean;
    backgroundBlurriness?: number;
    backgroundIntensity?: number;
    environmentIntensity?: number;
    isAlive?: () => boolean;
  } = {}
): Promise<THREE.Texture | null> {
  try {
    const raw = await loadHdriRaw(key);
    if (opts.isAlive && !opts.isAlive()) return null;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(raw);
    pmrem.dispose();

    const prevEnv = scene.environment;
    scene.environment = envRT.texture;
    if ('environmentIntensity' in scene && opts.environmentIntensity !== undefined) {
      scene.environmentIntensity = opts.environmentIntensity;
    }

    if (opts.asBackground) {
      scene.background = raw;
      scene.backgroundBlurriness = opts.backgroundBlurriness ?? 0.04;
      scene.backgroundIntensity = opts.backgroundIntensity ?? 1.0;
    }

    if (prevEnv && prevEnv !== envRT.texture) {
      // Keep prevEnv managed by caller if RoomEnvironment; don't double-dispose cached raw
    }
    return envRT.texture;
  } catch (err) {
    console.warn(`[BUZZ Assets] HDRI "${key}" fallback to RoomEnvironment:`, err);
    return null;
  }
}

/** Loads a cached Poly Haven CC0 PBR texture set (diffuse + normal GL + roughness). */
export function loadPbrSet(key: PbrTextureKey): Promise<PbrTextureSet> {
  let p = pbrCache.get(key);
  if (!p) {
    const base = `/assets/textures/${key}`;
    p = Promise.all([
      loadTextureAsync(`${base}/diff.jpg`, true),
      loadTextureAsync(`${base}/nor.jpg`, false),
      loadTextureAsync(`${base}/rough.jpg`, false),
    ])
      .then(([map, normalMap, roughnessMap]) => ({ map, normalMap, roughnessMap }))
      .catch((err) => {
        pbrCache.delete(key);
        throw err;
      });
    pbrCache.set(key, p);
  }
  return p;
}

/** Clones texture references with custom tiling repeat & anisotropy so materials don't clash. */
export async function getTiledPbrSet(
  key: PbrTextureKey,
  repeatX: number,
  repeatY: number,
  anisotropy = 4
): Promise<PbrTextureSet> {
  const base = await loadPbrSet(key);
  const setup = (t: THREE.Texture) => {
    const c = t.clone();
    c.wrapS = THREE.RepeatWrapping;
    c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(repeatX, repeatY);
    c.anisotropy = anisotropy;
    c.colorSpace = t.colorSpace;
    c.needsUpdate = true;
    return c;
  };
  return {
    map: setup(base.map),
    normalMap: setup(base.normalMap),
    roughnessMap: setup(base.roughnessMap),
  };
}

/** Applies a real Poly Haven PBR texture set directly onto a MeshStandardMaterial or MeshPhysicalMaterial. */
export async function applyPbrToMaterial(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  key: PbrTextureKey,
  opts: {
    repeatX?: number;
    repeatY?: number;
    normalScale?: number;
    anisotropy?: number;
    tint?: THREE.ColorRepresentation;
    roughness?: number;
    isAlive?: () => boolean;
  } = {}
): Promise<void> {
  try {
    const set = await getTiledPbrSet(
      key,
      opts.repeatX ?? 1,
      opts.repeatY ?? 1,
      opts.anisotropy ?? 4
    );
    if (opts.isAlive && !opts.isAlive()) {
      set.map.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
      return;
    }
    mat.map = set.map;
    mat.normalMap = set.normalMap;
    mat.roughnessMap = set.roughnessMap;
    mat.normalScale = new THREE.Vector2(opts.normalScale ?? 1.0, opts.normalScale ?? 1.0);
    if (opts.tint !== undefined) mat.color.set(opts.tint);
    if (opts.roughness !== undefined) mat.roughness = opts.roughness;
    else mat.roughness = 1.0; // Let roughnessMap drive physical microsurface
    mat.needsUpdate = true;
  } catch (err) {
    console.warn(`[BUZZ Assets] PBR "${key}" unavailable:`, err);
  }
}

/** Creates a MeshStandardMaterial already wired to receive real PBR maps asynchronously. */
export function createPbrMaterial(
  key: PbrTextureKey,
  opts: {
    repeatX?: number;
    repeatY?: number;
    normalScale?: number;
    fallbackColor?: THREE.ColorRepresentation;
    tint?: THREE.ColorRepresentation;
    roughness?: number;
    metalness?: number;
    anisotropy?: number;
    side?: THREE.Side;
    isAlive?: () => boolean;
  } = {}
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: opts.fallbackColor ?? opts.tint ?? 0xffffff,
    roughness: opts.roughness ?? 0.85,
    metalness: opts.metalness ?? 0.04,
    side: opts.side ?? THREE.FrontSide,
  });
  void applyPbrToMaterial(mat, key, {
    repeatX: opts.repeatX,
    repeatY: opts.repeatY,
    normalScale: opts.normalScale,
    anisotropy: opts.anisotropy,
    tint: opts.tint ?? 0xffffff,
    roughness: opts.roughness ?? 1.0,
    isAlive: opts.isAlive,
  }).catch(() => {});
  return mat;
}

/** Loads a cached GLTF/GLB model from /public/assets/models/. */
export function loadModelGltf(key: ModelKey): Promise<GLTF> {
  let p = modelCache.get(key);
  if (!p) {
    p = new Promise<GLTF>((resolve, reject) => {
      gltfLoader.load(
        MODEL_PATHS[key],
        (gltf) => resolve(gltf),
        undefined,
        (err) => {
          modelCache.delete(key);
          reject(err);
        }
      );
    });
    modelCache.set(key, p);
  }
  return p;
}

export interface CloneOptions {
  /** Scale model so its largest dimension matches targetSize (or use exact height via targetHeight). */
  targetSize?: number;
  targetHeight?: number;
  targetLength?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  groundY?: number;
  centerXZ?: boolean;
  useSkeleton?: boolean;
  rotateY?: number;
}

/**
 * Loads a GLB model and returns a fresh cloned Object3D normalized to the requested size,
 * centered on XZ, grounded at `groundY`, and with shadows enabled.
 */
export async function loadModelClone(
  key: ModelKey,
  opts: CloneOptions = {}
): Promise<{ root: THREE.Group; animations: THREE.AnimationClip[]; source: GLTF }> {
  const gltf = await loadModelGltf(key);
  const inner = opts.useSkeleton ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);

  inner.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.userData.__sharedGeo = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        const rec = m as unknown as Record<string, unknown>;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'emissiveMap', 'alphaMap']) {
          const t = rec[k];
          if (t && t instanceof THREE.Texture) t.userData.__sharedTex = true;
        }
      });
      if (opts.castShadow !== false) mesh.castShadow = true;
      if (opts.receiveShadow !== false) mesh.receiveShadow = true;
    }
  });

  if (opts.rotateY) {
    inner.rotation.y = opts.rotateY;
  }

  const root = new THREE.Group();
  root.add(inner);
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let s = 1;
  if (opts.targetHeight && size.y > 0.0001) {
    s = opts.targetHeight / size.y;
  } else if (opts.targetLength && Math.max(size.x, size.z) > 0.0001) {
    s = opts.targetLength / Math.max(size.x, size.z);
  } else if (opts.targetSize) {
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 0.0001) s = opts.targetSize / maxDim;
  }

  inner.scale.multiplyScalar(s);
  inner.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(inner);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  if (opts.centerXZ !== false) {
    inner.position.x -= scaledCenter.x;
    inner.position.z -= scaledCenter.z;
  }
  inner.position.y += (opts.groundY ?? 0) - scaledBox.min.y;

  return { root, animations: gltf.animations, source: gltf };
}

/**
 * Helper to create a clean deep copy of materials inside a cloned car/prop
 * so paint color can be changed independently per car instance.
 */
export function cloneModelMaterials(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      if (Array.isArray(m.material)) {
        m.material = m.material.map((mat) => mat.clone());
      } else if (m.material) {
        m.material = m.material.clone();
      }
    }
  });
}

/** Recolors the primary car paint materials on concept_car.glb or Kenney race cars. */
export function recolorVehicle(
  root: THREE.Object3D,
  paintHex: THREE.ColorRepresentation,
  accentHex?: THREE.ColorRepresentation
): void {
  const c1 = new THREE.Color(paintHex);
  const c2 = accentHex !== undefined ? new THREE.Color(accentHex) : c1.clone().multiplyScalar(0.35);
  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((mat) => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      const n = (mat.name || '').toLowerCase();
      if (n.includes('paint 1')) {
        mat.color.copy(c1);
        mat.roughness = 0.16;
        mat.metalness = 0.72;
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          mat.clearcoat = 1.0;
          mat.clearcoatRoughness = 0.07;
          mat.iridescence = 0;
        }
        mat.side = THREE.FrontSide;
        mat.needsUpdate = true;
      } else if (n.includes('paint 2')) {
        mat.color.copy(c2);
        mat.roughness = 0.24;
        mat.metalness = 0.62;
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          mat.clearcoat = 0.85;
          mat.clearcoatRoughness = 0.1;
          mat.iridescence = 0;
        }
        mat.needsUpdate = true;
      } else if (
        n.includes('glass') ||
        (mat instanceof THREE.MeshPhysicalMaterial && mat.transmission > 0)
      ) {
        // Convert expensive/glitch-prone transmission glass into crisp reflective automotive glass
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          mat.transmission = 0;
          mat.ior = 1.5;
          mat.clearcoat = 1.0;
          mat.clearcoatRoughness = 0.04;
        }
        mat.color.setHex(0x0b1729);
        mat.metalness = 0.82;
        mat.roughness = 0.08;
        mat.transparent = true;
        mat.opacity = 0.56;
        mat.depthWrite = false;
        mat.needsUpdate = true;
      } else if (n.includes('rim1') || n.includes('rim2')) {
        mat.color.copy(n.includes('rim1') ? new THREE.Color(0xcbd5e1) : c2);
        mat.metalness = 0.9;
        mat.roughness = 0.22;
        mat.needsUpdate = true;
      } else if (n.includes('brake') && !n.includes('brakelight')) {
        mat.color.setHex(0xe11d48);
        mat.metalness = 0.45;
        mat.roughness = 0.3;
        mat.needsUpdate = true;
      } else if (n.includes('brakelight')) {
        mat.color.setHex(0xdc2626);
        mat.emissive.set('#ff1c2b');
        mat.emissiveIntensity = 1.35;
        mat.needsUpdate = true;
      } else if (n.includes('headlight')) {
        mat.color.setHex(0xffffff);
        mat.emissive.set('#fff6de');
        mat.emissiveIntensity = 2.6;
        mat.needsUpdate = true;
      } else if (n.includes('signallight')) {
        mat.emissive.set('#f59e0b');
        mat.emissiveIntensity = 0.9;
      }
    });
  });
}
