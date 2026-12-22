import * as THREE from 'three';
import { loadModelClone } from './assetLoader';

export interface AnimatedAthlete {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  actions: Record<string, THREE.AnimationAction>;
  currentAction: string;
  rightArm?: THREE.Object3D;
  rightForeArm?: THREE.Object3D;
  rightHand?: THREE.Object3D;
  swingTimer: number;
  swingDir: 1 | -1;
  setClip: (name: string, fade?: number) => void;
  update: (dt: number, moveSpeed: number) => void;
  triggerSwing: (dir?: 1 | -1) => void;
  dispose: () => void;
}

/** Builds a sculpted 3D tennis racket (handle, grip, throat, oval frame, translucent string bed). */
export function buildTennisRacket(): THREE.Group {
  const g = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.1 });
  const frameMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.28,
    metalness: 0.55,
    clearcoat: 0.7,
  });
  const stringMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
  });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.24, 8), handleMat);
  handle.position.y = 0.12;
  g.add(handle);

  const throatL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.18, 6), frameMat);
  throatL.position.set(-0.045, 0.30, 0);
  throatL.rotation.z = -0.32;
  const throatR = throatL.clone();
  throatR.position.x = 0.045;
  throatR.rotation.z = 0.32;
  g.add(throatL, throatR);

  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 10, 26), frameMat);
  hoop.scale.set(0.88, 1.18, 0.75);
  hoop.position.y = 0.54;
  g.add(hoop);

  // Subtle cross-hatched string mesh
  const bed = new THREE.Mesh(new THREE.CircleGeometry(0.135, 18), stringMat);
  bed.scale.set(0.86, 1.16, 1);
  bed.position.y = 0.54;
  g.add(bed);

  // Fine string lines for crisp realism
  const wireMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.75 });
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.032;
    const h = 0.3 * Math.sqrt(Math.max(0.05, 1 - (x / 0.12) ** 2));
    const vStr = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, h, 4), wireMat);
    vStr.position.set(x, 0.54, 0);
    g.add(vStr);

    const y = i * 0.038;
    const w = 0.23 * Math.sqrt(Math.max(0.05, 1 - (y / 0.16) ** 2));
    const hStr = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, w, 4), wireMat);
    hStr.rotation.z = Math.PI / 2;
    hStr.position.set(0, 0.54 + y, 0);
    g.add(hStr);
  }

  return g;
}

/**
 * Loads the real rigged skeletal athlete GLB (Xbot.glb via SkeletonUtils.clone),
 * tints jersey & joint materials uniquely, binds real idle/walk/run/agree/sad clips,
 * and supports optional 3D racket attachment to mixamorig:RightHand.
 */
export async function createAnimatedAthlete(opts: {
  jerseyHex: number;
  jointHex?: number;
  height?: number;
  withRacket?: boolean;
  racketColor?: number;
  castShadow?: boolean;
}): Promise<AnimatedAthlete> {
  const { root, animations } = await loadModelClone('athlete', {
    targetHeight: opts.height ?? 1.85,
    useSkeleton: true,
    castShadow: opts.castShadow ?? true,
    receiveShadow: true,
  });

  // Clone materials per athlete instance so rivals have distinct jersey colors
  const jerseyMat = new THREE.MeshPhysicalMaterial({
    color: opts.jerseyHex,
    roughness: 0.42,
    metalness: 0.18,
    clearcoat: 0.25,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: opts.jointHex ?? 0x1e293b,
    roughness: 0.52,
    metalness: 0.32,
  });

  let meshIdx = 0;
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh) {
      m.material = meshIdx === 0 ? jerseyMat : jointMat;
      meshIdx++;
    }
  });

  const rightArm = root.getObjectByName('mixamorig:RightArm');
  const rightForeArm = root.getObjectByName('mixamorig:RightForeArm');
  const rightHand = root.getObjectByName('mixamorig:RightHand');

  if (opts.withRacket && rightHand) {
    const racket = buildTennisRacket();
    if (opts.racketColor !== undefined) {
      racket.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh && mesh.material instanceof THREE.MeshPhysicalMaterial) {
          const cloned = mesh.material.clone();
          cloned.color.setHex(opts.racketColor!);
          mesh.material = cloned;
        }
      });
    }
    // Scale racket inversely to the GLB root normalization scale so it stays real-world ~0.72m
    const s = root.scale.x || 1;
    racket.scale.setScalar(1 / Math.max(0.01, s));
    racket.rotation.set(Math.PI * 0.42, 0.25, -Math.PI * 0.18);
    racket.position.set(0, 0.04 / Math.max(0.01, s), 0);
    rightHand.add(racket);
  }

  let mixer: THREE.AnimationMixer | null = null;
  const actions: Record<string, THREE.AnimationAction> = {};
  if (animations.length > 0) {
    mixer = new THREE.AnimationMixer(root);
    for (const clip of animations) {
      actions[clip.name] = mixer.clipAction(clip);
    }
    if (actions.idle) {
      actions.idle.play();
    }
  }

  let currentAction = 'idle';
  let swingTimer = 0;
  let swingDir: 1 | -1 = 1;

  const setClip = (name: string, fade = 0.2) => {
    if (!mixer || currentAction === name || !actions[name]) return;
    const prev = actions[currentAction];
    const next = actions[name];
    next.reset().fadeIn(fade).play();
    if (prev) prev.fadeOut(fade);
    currentAction = name;
  };

  const update = (dt: number, moveSpeed: number) => {
    if (mixer) {
      if (swingTimer <= 0) {
        if (moveSpeed > 3.2) setClip('run', 0.18);
        else if (moveSpeed > 0.55) setClip('walk', 0.18);
        else setClip('idle', 0.22);
      }
      mixer.update(dt);
    }
    // Layered procedural forehand/backhand swing on top of skeletal animation
    if (swingTimer > 0 && rightArm) {
      swingTimer = Math.max(0, swingTimer - dt);
      const p = 1 - swingTimer / 0.34;
      const arc = Math.sin(p * Math.PI);
      rightArm.rotation.x += -arc * 1.15;
      rightArm.rotation.z += swingDir * (p - 0.5) * 1.35;
      if (rightForeArm) {
        rightForeArm.rotation.y += swingDir * arc * 0.65;
      }
    }
  };

  const triggerSwing = (dir: 1 | -1 = 1) => {
    swingDir = dir;
    swingTimer = 0.34;
  };

  const dispose = () => {
    mixer?.stopAllAction();
    jerseyMat.dispose();
    jointMat.dispose();
  };

  return {
    root,
    mixer,
    actions,
    currentAction,
    rightArm,
    rightForeArm,
    rightHand,
    swingTimer,
    swingDir,
    setClip,
    update,
    triggerSwing,
    dispose,
  };
}
