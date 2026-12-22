import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameId } from '../core/types';
import { buildCatalogSculpture } from './catalogModels';
import { isSoftwareGl } from './coreEngine';

const snapshotCache = new Map<GameId, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedEnv: THREE.Texture | null = null;

function ensureBaker() {
  if (sharedRenderer) return { renderer: sharedRenderer, env: sharedEnv! };
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 420;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isSoftwareGl,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(420, 420, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  sharedRenderer = renderer;
  sharedEnv = env;
  return { renderer, env };
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    const disposeMat = (m: THREE.Material) => {
      const rec = m as unknown as Record<string, unknown>;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
        const tex = rec[k];
        if (tex instanceof THREE.Texture) tex.dispose();
      }
      m.dispose();
    };
    if (Array.isArray(mat)) mat.forEach(disposeMat);
    else if (mat) disposeMat(mat);
  });
}

export function getCachedCatalogSnapshot(gameId: GameId): string | null {
  return snapshotCache.get(gameId) ?? null;
}

export function bakeCatalogSnapshot(gameId: GameId): string {
  const existing = snapshotCache.get(gameId);
  if (existing) return existing;

  const { renderer, env } = ensureBaker();
  const scene = new THREE.Scene();
  scene.environment = env;

  const hemi = new THREE.HemisphereLight(0xf4fbff, 0x739878, 1.15);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff8eb, 2.05);
  key.position.set(4.5, 6.2, 5.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x4fc3ff, 1.15);
  rim.position.set(-4.5, 2.8, -4.5);
  scene.add(rim);

  const model = buildCatalogSculpture(gameId);
  scene.add(model);

  // Auto-frame bounding sphere tightly so all 30 objects share balanced visual presence
  const box = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  model.position.sub(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.5);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  const dist = (maxDim / (2 * Math.tan(THREE.MathUtils.degToRad(17)))) * 1.38;
  camera.position.set(dist * 0.14, dist * 0.22, dist);
  camera.lookAt(0, 0, 0);

  renderer.clear();
  renderer.render(scene, camera);
  const dataUrl = renderer.domElement.toDataURL('image/png');

  disposeGroup(model);
  scene.remove(model);
  snapshotCache.set(gameId, dataUrl);
  return dataUrl;
}

export function disposeCatalogBaker() {
  if (sharedEnv) {
    sharedEnv.dispose();
    sharedEnv = null;
  }
  if (sharedRenderer) {
    sharedRenderer.dispose();
    sharedRenderer = null;
  }
}
