import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createPbrMaterial, loadModelClone, type ModelKey } from '../../three/assetLoader';
import { createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { createParticleSystem } from '../../three/fxHelpers';
import { buildOrganicMountainRing } from '../../three/terrainBuilder';
import { createWaterTexture } from '../../three/textures';

const SPECIES: Array<{ name: string; weight: number; model: ModelKey }> = [
  { name: 'Perche', weight: 1.2, model: 'fish_1' },
  { name: 'Truite', weight: 2.1, model: 'fish_2' },
  { name: 'Brochet', weight: 3.8, model: 'fish_3' },
  { name: 'Saumon Doré', weight: 5.2, model: 'fish_2' },
  { name: 'Requin Côtière', weight: 8.5, model: 'shark' },
];

export default function PecheGame({
  level,
  paused,
  restartKey,
  onHudChange,
  onFinish,
}: GameComponentProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onHudRef = useRef(onHudChange);
  onHudRef.current = onHudChange;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const curve = getLevelCurve(level, 109);
    let alive = true;
    const ctx = createManagedThree(container, {
      fov: 50,
      bgHex: 0x8fd3f4,
      shadowRange: 22,
      hdri: 'day_sky',
      hdriBackground: true,
      hdriBlur: 0.02,
      envIntensity: 1.1,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(0x9ad1ee, 28, 110);

    // Reflective water lake surface
    const waterTex = createWaterTexture();
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshPhysicalMaterial({
        map: waterTex,
        color: 0x1680a6,
        roughness: 0.12,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.receiveShadow = true;
    scene.add(water);

    // PBR walnut wooden dock
    const dockMat = createPbrMaterial('wood', {
      repeatX: 2,
      repeatY: 3,
      normalScale: 1.0,
      fallbackColor: 0x8a5a32,
      tint: 0x9c724d,
      roughness: 0.85,
      isAlive: () => alive,
    });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.35, 6.8), dockMat);
    dock.position.set(0, 0.55, 6.6);
    dock.receiveShadow = true;
    dock.castShadow = !isSoftwareGl;
    scene.add(dock);

    // Natural PBR shoreline with rock boulders & real Quaternius pine/birch trees
    const shoreMat = createPbrMaterial('grass', {
      repeatX: 12,
      repeatY: 3,
      normalScale: 1.0,
      fallbackColor: 0x2c6e3b,
      tint: 0x8eb07c,
      roughness: 0.94,
      isAlive: () => alive,
    });
    const shore = new THREE.Mesh(new THREE.BoxGeometry(120, 3.0, 22), shoreMat);
    shore.position.set(0, 0.7, -34);
    scene.add(shore);

    // Distant smooth organic FBM mountain ridge surrounding the lake
    const lakeMountains = buildOrganicMountainRing({
      innerRadius: 58,
      outerRadius: 118,
      maxHeight: 34,
      centerX: 0,
      centerZ: -12,
      baseY: -1.5,
      segmentsRadial: isSoftwareGl ? 48 : 80,
      segmentsRing: isSoftwareGl ? 8 : 14,
      seed: 19,
      theme: 'alpine',
      pbr: 'rock',
      isAlive: () => alive,
    });
    scene.add(lakeMountains);

    // Real trees & animated flamingos
    const mixers: THREE.AnimationMixer[] = [];
    void loadModelClone('pine_tree_1', { targetHeight: 10.5, castShadow: !isSoftwareGl }).then(({ root }) => {
      if (!alive) return;
      for (let i = -8; i <= 8; i++) {
        const p = root.clone(true);
        p.position.set(i * 5.6, 2.0, -27 - (Math.abs(i) % 3) * 3.5);
        p.scale.setScalar(0.85 + (Math.abs(i) % 3) * 0.16);
        p.rotation.y = i * 1.1;
        scene.add(p);
      }
    });
    void loadModelClone('rock_4', { targetSize: 3.4, castShadow: false }).then(({ root }) => {
      if (!alive) return;
      for (const rx of [-12, -5.5, 6.8, 13.5]) {
        const r = root.clone(true);
        r.position.set(rx, -0.2, -23.5);
        scene.add(r);
      }
    });
    const birdGroup = new THREE.Group();
    scene.add(birdGroup);
    void loadModelClone('flamingo', { targetSize: 2.2, castShadow: false }).then(({ root, animations }) => {
      if (!alive) return;
      for (let i = 0; i < 3; i++) {
        const b = root.clone(true);
        b.userData = { phase: i * 2.1, r: 22 + i * 5, y: 12 + i * 2 };
        birdGroup.add(b);
        if (animations.length > 0) {
          const m = new THREE.AnimationMixer(b);
          m.clipAction(animations[0]).play();
          mixers.push(m);
        }
      }
    });

    // Ambient swimming real GLB fish silhouettes visible just below the water
    const ambientFish: THREE.Group[] = [];
    const fishKeys: ModelKey[] = ['fish_1', 'fish_2', 'fish_3'];
    fishKeys.forEach((fk, i) => {
      void loadModelClone(fk, { targetLength: 1.5, useSkeleton: true, castShadow: false }).then(({ root, animations }) => {
        if (!alive) return;
        root.position.set((i - 1) * 4.5, -0.25, -4.5 - i * 2.5);
        root.userData = { speed: 0.4 + i * 0.15, offset: i * 2.3 };
        ambientFish.push(root);
        scene.add(root);
        if (animations.length > 0) {
          const m = new THREE.AnimationMixer(root);
          m.clipAction(animations[0]).play();
          mixers.push(m);
        }
      });
    });

    // Fishing rod
    const rodGroup = new THREE.Group();
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.065, 4.9, 10),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.25 })
    );
    rod.position.set(0, 1.5, -1.6);
    rod.rotation.x = -Math.PI / 3;
    rodGroup.add(rod);
    rodGroup.position.set(0.75, 0.95, 5.2);
    scene.add(rodGroup);

    // Bobber
    const bobber = new THREE.Group();
    const bTop = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    const bBot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    bobber.add(bTop, bBot);
    bobber.position.set(0, 0.05, -2.5);
    bobber.visible = false;
    scene.add(bobber);

    // Caught fish showcase holder (swapped with real animated GLB fish!)
    const fishHolder = new THREE.Group();
    fishHolder.visible = false;
    scene.add(fishHolder);
    const loadedSpecies: Partial<Record<ModelKey, { root: THREE.Group; animations: THREE.AnimationClip[] }>> = {};
    (['fish_1', 'fish_2', 'fish_3', 'shark'] as ModelKey[]).forEach((mk) => {
      void loadModelClone(mk, { targetLength: mk === 'shark' ? 2.6 : 1.75, useSkeleton: true, castShadow: true }).then((res) => {
        if (!alive) return;
        loadedSpecies[mk] = res;
      });
    });

    const particles = createParticleSystem(140, 0.26);
    scene.add(particles.group);

    const targetWeight = 3 + level * 0.45;
    let totalWeight = 0;
    let score = 0;
    let phase: 'idle' | 'waiting' | 'bite' | 'reeling' | 'caught' = 'idle';
    let timer = Math.max(45, 78 - Math.floor(curve.t * 25));
    let phaseTimer = 0;
    let reelProgress = 0;
    let fishReveal = 0;
    let holding = false;
    let finished = false;
    let statusMsg = 'Cliquez ou Espace pour lancer';
    let currentSpecies = SPECIES[0];

    const startCast = () => {
      phase = 'waiting';
      bobber.visible = true;
      bobber.position.set((Math.random() - 0.5) * 4.5, 0.05, -2.2 - Math.random() * 5);
      phaseTimer = 1.6 + Math.random() * 2.2;
      buzzAudio.bounce(0.7);
      particles.emit(bobber.position.clone(), 8, 0xe0f2fe, 4, 0.35, -9);
      statusMsg = 'Attendez la touche…';
    };

    const onActionDown = () => {
      if (finished || pausedRef.current) return;
      holding = true;
      if (phase === 'idle') {
        startCast();
      } else if (phase === 'bite') {
        phase = 'reeling';
        reelProgress = 0.25;
        currentSpecies = SPECIES[Math.min(SPECIES.length - 1, Math.floor(Math.random() * Math.min(SPECIES.length, 2 + curve.tier)))];
        buzzAudio.hit(1.1);
        particles.emit(bobber.position.clone(), 12, 0xbae6fd, 6, 0.4, -10);
        statusMsg = `Ferré ! Maintenez (${currentSpecies.name})`;
      } else if (phase === 'waiting') {
        phase = 'idle';
        bobber.visible = false;
        statusMsg = 'Trop tôt ! Relancez';
      }
    };
    const onActionUp = () => { holding = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ') { e.preventDefault(); if (!e.repeat) onActionDown(); }
    };
    const onKeyUp = (e: KeyboardEvent) => { if (e.key === ' ') onActionUp(); };

    container.addEventListener('pointerdown', onActionDown);
    window.addEventListener('pointerup', onActionUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    camera.position.set(0, 3.6, 8.6);
    camera.lookAt(0, 0.4, -3.5);

    ctx.startLoop((dt, elapsed) => {
      particles.update(dt);
      mixers.forEach((m) => m.update(dt));
      birdGroup.children.forEach((b) => {
        const { phase: ph, r, y } = b.userData;
        const a = ph + elapsed * 0.28;
        b.position.set(Math.cos(a) * r, y + Math.sin(elapsed + ph) * 1.2, -22 + Math.sin(a) * r * 0.5);
        b.rotation.y = -a;
      });
      ambientFish.forEach((f) => {
        const { speed, offset } = f.userData;
        const a = elapsed * speed + offset;
        f.position.x = Math.sin(a) * 6.5;
        f.position.z = -5.5 + Math.cos(a * 0.7) * 3.5;
        f.rotation.y = Math.cos(a) > 0 ? Math.PI / 2 : -Math.PI / 2;
      });

      if (pausedRef.current || finished) return;
      timer -= dt;
      waterTex.offset.set(elapsed * 0.025, elapsed * 0.018);

      if (phase === 'waiting') {
        phaseTimer -= dt;
        bobber.position.y = 0.04 + Math.sin(elapsed * 3.5) * 0.05;
        rodGroup.rotation.x = THREE.MathUtils.damp(rodGroup.rotation.x, 0, 5, dt);
        if (phaseTimer <= 0) {
          phase = 'bite';
          phaseTimer = Math.max(1.1, 2.2 - curve.t * 0.9);
          buzzAudio.coin();
          particles.emit(bobber.position.clone(), 8, 0xe0f2fe, 4, 0.3, -8);
          statusMsg = 'ÇA MORD ! CLIQUEZ !';
        }
      } else if (phase === 'bite') {
        phaseTimer -= dt;
        bobber.position.y = -0.22 + Math.sin(elapsed * 24) * 0.08;
        rodGroup.rotation.x = 0.14;
        if (phaseTimer <= 0) {
          phase = 'idle';
          bobber.visible = false;
          statusMsg = 'Échappé ! Relancez';
        }
      } else if (phase === 'reeling') {
        rodGroup.rotation.x = holding ? -0.32 : -0.1;
        bobber.position.y = -0.1 + Math.sin(elapsed * 18) * 0.1;
        bobber.position.x += Math.sin(elapsed * 9) * dt * 1.4;
        if (holding) {
          reelProgress += dt * (0.48 - curve.t * 0.12);
          bobber.position.z += dt * 3.2;
          if (Math.random() < 0.25) particles.emit(bobber.position.clone(), 2, 0xe0f2fe, 3.5, 0.3, -8);
        } else {
          reelProgress -= dt * 0.18;
        }
        if (reelProgress >= 1) {
          phase = 'caught';
          fishReveal = 1.4;
          totalWeight += currentSpecies.weight;
          score += Math.round(currentSpecies.weight * 90);
          fishHolder.clear();
          const tpl = loadedSpecies[currentSpecies.model];
          if (tpl) {
            fishHolder.add(tpl.root.clone(true));
          }
          fishHolder.visible = true;
          bobber.visible = false;
          particles.emit(new THREE.Vector3(0, 1.0, 1.6), 16, 0xbae6fd, 6.5, 0.5, -10);
          buzzAudio.win();
          statusMsg = `${currentSpecies.name} (${currentSpecies.weight.toFixed(1)} kg) !`;
        } else if (reelProgress <= 0) {
          phase = 'idle';
          bobber.visible = false;
          statusMsg = 'Décroché !';
        }
      } else if (phase === 'caught') {
        fishReveal -= dt;
        fishHolder.position.set(0, 1.6 + Math.sin(fishReveal * 5) * 0.35, 2.0);
        fishHolder.rotation.y += dt * 3.2;
        if (fishReveal <= 0) {
          fishHolder.visible = false;
          if (totalWeight >= targetWeight) {
            finished = true;
            onFinishRef.current({ won: true, score, statsLabel: `${totalWeight.toFixed(1)} kg pêchés !` });
            return;
          }
          phase = 'idle';
          statusMsg = 'Cliquez pour relancer';
        }
      }

      onHudRef.current({
        score,
        secondaryLabel: 'Poids',
        secondaryValue: `${totalWeight.toFixed(1)}/${targetWeight.toFixed(1)} kg`,
        timerSeconds: timer,
        statusText: phase === 'reeling' ? `Ferrage ${Math.round(reelProgress * 100)}%` : statusMsg,
      });

      if (timer <= 0 && !finished) {
        finished = true;
        buzzAudio.lose();
        onFinishRef.current({ won: totalWeight >= targetWeight, score, statsLabel: `${totalWeight.toFixed(1)}/${targetWeight.toFixed(1)} kg` });
      }
    });

    return () => {
      alive = false;
      container.removeEventListener('pointerdown', onActionDown);
      window.removeEventListener('pointerup', onActionUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
