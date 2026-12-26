import * as THREE from 'three';
import { createPbrMaterial, loadModelClone, type PbrTextureKey } from './assetLoader';
import { isSoftwareGl } from './coreEngine';
import { buildOrganicMountainRing } from './terrainBuilder';

/**
 * Adds real Poly Haven PBR perimeter ground, rock hills, and real Quaternius trees/buildings
 * around outdoor sports venues (Tennis, Football, Golf).
 */
export function enhanceOutdoorVenue(
  scene: THREE.Scene,
  anisotropy: number,
  isAlive: () => boolean,
  opts: {
    radius?: number;
    groundPbr?: PbrTextureKey;
    groundTint?: number;
    groundY?: number;
    treeKey?: 'pine_tree_1' | 'birch_tree_1' | 'palm_tree_1';
    treeCount?: number;
    withBuildings?: boolean;
    withBirds?: boolean;
  } = {}
): { update: (dt: number, elapsed: number) => void } {
  const radius = opts.radius ?? 28;
  const groundY = opts.groundY ?? -0.18;

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(140, 48),
    createPbrMaterial(opts.groundPbr ?? 'grass', {
      repeatX: 16,
      repeatY: 16,
      normalScale: 0.9,
      fallbackColor: opts.groundTint ?? 0x628c51,
      tint: opts.groundTint ?? 0x92b07d,
      roughness: 0.95,
      anisotropy,
      isAlive,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = groundY;
  ground.receiveShadow = true;
  scene.add(ground);

  // Distant smooth organic FBM hills / mountain ridge ring
  const ridge = buildOrganicMountainRing({
    innerRadius: radius + 34,
    outerRadius: radius + 92,
    maxHeight: 28,
    baseY: groundY - 1.5,
    segmentsRadial: isSoftwareGl ? 48 : 80,
    segmentsRing: isSoftwareGl ? 8 : 14,
    seed: Math.round(radius) + 7,
    theme: opts.groundPbr === 'sand' ? 'desert' : 'alpine',
    pbr: 'rock',
    anisotropy,
    isAlive,
  });
  scene.add(ridge);

  // Real Quaternius trees around the arena perimeter
  const treeKey = opts.treeKey ?? 'pine_tree_1';
  const treeCount = isSoftwareGl ? 8 : (opts.treeCount ?? 18);
  void loadModelClone(treeKey, { targetHeight: 9.5, castShadow: !isSoftwareGl }).then(({ root }) => {
    if (!isAlive()) return;
    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2 + 0.15;
      const dist = radius + 6 + (i % 3) * 5;
      const t = root.clone(true);
      t.position.set(Math.cos(a) * dist, groundY, Math.sin(a) * dist);
      t.scale.setScalar(0.8 + (i % 4) * 0.12);
      t.rotation.y = i * 1.7;
      scene.add(t);
    }
  }).catch(() => {});

  if (opts.withBuildings) {
    void Promise.all([
      loadModelClone('building_2', { targetHeight: 20, castShadow: false }),
      loadModelClone('building_3', { targetHeight: 16, castShadow: false }),
    ]).then((list) => {
      if (!isAlive()) return;
      for (let i = 0; i < 8; i++) {
        const a = Math.PI + (i / 7 - 0.5) * 1.8;
        const b = list[i % list.length].root.clone(true);
        b.position.set(Math.cos(a) * (radius + 26), groundY, Math.sin(a) * (radius + 26));
        b.rotation.y = -a + Math.PI / 2;
        scene.add(b);
      }
    }).catch(() => {});
  }

  const mixers: THREE.AnimationMixer[] = [];
  const birds: THREE.Group[] = [];
  if (opts.withBirds) {
    void loadModelClone('flamingo', { targetSize: 2.0, castShadow: false }).then(({ root, animations }) => {
      if (!isAlive()) return;
      for (let i = 0; i < 3; i++) {
        const b = root.clone(true);
        b.userData = { a0: i * 2.1, r: radius + 12 + i * 5, y: 15 + i * 2.5 };
        birds.push(b);
        scene.add(b);
        if (animations.length > 0) {
          const m = new THREE.AnimationMixer(b);
          m.clipAction(animations[0]).play();
          mixers.push(m);
        }
      }
    }).catch(() => {});
  }

  return {
    update: (dt: number, elapsed: number) => {
      mixers.forEach((m) => m.update(dt));
      birds.forEach((b) => {
        const { a0, r, y } = b.userData;
        const a = a0 + elapsed * 0.25;
        b.position.set(Math.cos(a) * r, y + Math.sin(elapsed + a0) * 1.2, Math.sin(a) * r);
        b.rotation.y = -a;
      });
    },
  };
}

/**
 * Adds a rich real Poly Haven PBR floor/tabletop surface beneath indoor/strategy/arcade games
 * so no game floats in an empty void.
 */
export function enhanceTabletopOrArena(
  scene: THREE.Scene,
  anisotropy: number,
  isAlive: () => boolean,
  opts: {
    pbr: PbrTextureKey;
    y?: number;
    radius?: number;
    repeat?: number;
    tint?: number;
    roughness?: number;
    vertical?: boolean;
    z?: number;
    withCornerBarrels?: boolean;
    withRocks?: boolean;
  }
): void {
  const rep = opts.repeat ?? 6;
  const mat = createPbrMaterial(opts.pbr, {
    repeatX: rep,
    repeatY: rep,
    normalScale: 0.9,
    fallbackColor: opts.tint ?? 0x3b3028,
    tint: opts.tint ?? 0xffffff,
    roughness: opts.roughness ?? 0.78,
    anisotropy,
    isAlive,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry((opts.radius ?? 26) * 2.2, (opts.radius ?? 26) * 2.2),
    mat
  );
  if (opts.vertical) {
    mesh.position.set(0, opts.y ?? 0, opts.z ?? -6);
  } else {
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = opts.y ?? -0.52;
  }
  mesh.receiveShadow = true;
  scene.add(mesh);

  if (opts.withCornerBarrels) {
    void loadModelClone('barrel', { targetHeight: 1.5, castShadow: !isSoftwareGl }).then(({ root }) => {
      if (!isAlive()) return;
      for (const [bx, bz] of [[-9.5, -6], [9.5, -6]]) {
        const b = root.clone(true);
        b.position.set(bx, opts.y ?? -0.52, bz);
        scene.add(b);
      }
    }).catch(() => {});
  }

  if (opts.withRocks) {
    void loadModelClone('rock_4', { targetSize: 2.2, castShadow: false }).then(({ root }) => {
      if (!isAlive()) return;
      for (const [rx, rz] of [[-12, -10], [12, -10], [-14, 2], [14, 2]]) {
        const r = root.clone(true);
        r.position.set(rx, opts.y ?? -0.52, rz);
        r.rotation.y = rx * 0.7;
        scene.add(r);
      }
    }).catch(() => {});
  }
}
