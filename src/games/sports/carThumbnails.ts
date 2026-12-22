import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildSportCar } from '../../three/raceVehicles';
import type { CarSpec } from '../../three/raceSettings';

const THUMB_VERSION = 'v4_aero50_';
const thumbnailCache = new Map<string, string>();

const STUDIO_PAINT_HEX = [
  0x1b8ce8, // 0 Bleu Hyper
  0x0f5cc0, // 1 Bleu Cobalt
  0xd91f26, // 2 Rouge Corsa
  0x475569, // 3 Gris Titane
  0x1c2128, // 4 Noir Obsidienne
  0xebeff4, // 5 Blanc Glacier
  0xfacc15, // 6 Jaune Racing
  0xf97316, // 7 Orange Apex
  0x059669, // 8 Vert Émeraude
  0x6d28d9, // 9 Violet Nocturne
  0x5c3621, // 10 Chocolat
];

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) m.dispose();
    }
  });
}

function createSoftCardShadowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 18, 128, 128, 118);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(30, 41, 59, 0.18)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getCachedCarThumbnail(carId: string): string | undefined {
  return thumbnailCache.get(THUMB_VERSION + carId);
}

/**
 * Generates crisp 3/4 isometric white-studio PNG thumbnails for every car using
 * the real 3D buildSportCar() builder. Runs once per session and frees its
 * temporary WebGLRenderer immediately when finished.
 */
export function generateCarThumbnails(
  cars: CarSpec[],
  onThumb: (carId: string, dataUrl: string) => void,
  isCancelled: () => boolean,
): void {
  const pending = cars.filter((c) => !thumbnailCache.has(THUMB_VERSION + c.id));
  if (pending.length === 0) return;

  let renderer: THREE.WebGLRenderer | null = null;
  let envTex: THREE.Texture | null = null;
  let shadowTex: THREE.CanvasTexture | null = null;

  try {
    const w = 280;
    const h = 172;
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);

    const pmrem = new THREE.PMREMGenerator(renderer);
    envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.55);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfffaf2, 1.85);
    key.position.set(5, 9, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xdbeafe, 1.05);
    rim.position.set(-6, 5, -5);
    scene.add(rim);

    // Subtle soft ground shadow under every car on white studio card
    shadowTex = createSoftCardShadowTex();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowGeo = new THREE.PlaneGeometry(3.2, 5.4);
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);

    const camera = new THREE.PerspectiveCamera(28, w / h, 0.5, 40);
    // Clean 3/4 elevated isometric angle matching Forza showroom cards!
    camera.position.set(-4.9, 3.65, 5.55);
    camera.lookAt(0, 0.42, 0.08);

    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();

    let idx = 0;
    const cleanup = () => {
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex?.dispose();
      envTex?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        renderer = null;
      }
    };

    const step = () => {
      if (isCancelled() || !renderer) {
        cleanup();
        return;
      }
      const batchEnd = Math.min(pending.length, idx + 2);
      for (; idx < batchEnd; idx++) {
        const car = pending[idx];
        const paintHex = STUDIO_PAINT_HEX[car.defaultPaintIdx % STUDIO_PAINT_HEX.length] ?? 0x1b8ce8;
        const rimHex = car.category === 'Classique' ? 0xc4b59a : 0x3b424c;
        const built = buildSportCar(car.id, paintHex, rimHex, 'stock', {
          finish: 'metallic',
          rimStyle: 'original',
          detailed: false,
        });
        // Frame each vehicle cleanly regardless of length (kart vs pickup vs hypercar)
        box.setFromObject(built.root);
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x * 1.45, size.y * 1.9, size.z, 2.2);
        const scale = 4.4 / maxDim;
        built.root.scale.setScalar(scale);
        built.root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        shadowPlane.scale.setScalar(scale * 0.96);

        scene.add(built.root);
        renderer.render(scene, camera);
        const url = renderer.domElement.toDataURL('image/png');
        scene.remove(built.root);
        disposeObject3D(built.root);

        thumbnailCache.set(THUMB_VERSION + car.id, url);
        onThumb(car.id, url);
      }
      if (idx < pending.length) {
        requestAnimationFrame(step);
      } else {
        cleanup();
      }
    };

    requestAnimationFrame(step);
  } catch {
    shadowTex?.dispose();
    envTex?.dispose();
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
  }
}
