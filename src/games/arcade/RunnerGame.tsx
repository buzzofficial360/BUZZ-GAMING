import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createPbrMaterial, loadModelClone } from '../../three/assetLoader';
import { createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { createParticleSystem } from '../../three/fxHelpers';

export default function RunnerGame({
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

    const curve = getLevelCurve(level, 304);
    const targetDist = 260 + level * 16;
    const baseSpeed = 16 + curve.t * 14;
    let alive = true;

    const ctx = createManagedThree(container, {
      fov: 60,
      near: 0.2,
      far: 240,
      bgHex: 0xd9926b,
      shadowRange: 24,
      hdri: level % 2 === 0 ? 'night_city' : 'sunset',
      hdriBackground: true,
      hdriBlur: 0.02,
      envIntensity: 1.05,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(level % 2 === 0 ? 0x0e182e : 0xd89c78, 36, 130);

    // Real Poly Haven PBR asphalt urban running track
    const trackMat = createPbrMaterial('asphalt', {
      repeatX: 1,
      repeatY: 16,
      normalScale: 0.85,
      fallbackColor: 0x293548,
      tint: 0xbac4cf,
      roughness: 0.85,
      anisotropy: ctx.maxAnisotropy,
      isAlive: () => alive,
    });
    const track = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 240), trackMat);
    track.rotation.x = -Math.PI / 2;
    track.position.z = -90;
    track.receiveShadow = true;
    scene.add(track);

    // PBR concrete sidewalks
    const sideMat = createPbrMaterial('concrete', {
      repeatX: 3,
      repeatY: 18,
      normalScale: 0.8,
      fallbackColor: 0x4b5563,
      tint: 0x8b95a5,
      roughness: 0.9,
      isAlive: () => alive,
    });
    for (const sx of [-10, 10]) {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 240), sideMat);
      sw.rotation.x = -Math.PI / 2;
      sw.position.set(sx, 0.02, -90);
      scene.add(sw);
    }

    for (const sx of [-1.5, 1.5]) {
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(0.12, 240),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(sx, 0.03, -90);
      scene.add(stripe);
    }

    // Real Quaternius city buildings scrolling past
    const buildings: THREE.Group[] = [];
    void Promise.all([
      loadModelClone('building_2', { targetHeight: 24, castShadow: false }),
      loadModelClone('building_3', { targetHeight: 19, castShadow: false }),
      loadModelClone('building_4', { targetHeight: 28, castShadow: false }),
    ]).then((list) => {
      if (!alive) return;
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const b = list[i % list.length].root.clone(true);
        b.position.set(side * (16 + (i % 3) * 3), 0, -i * 15 + 10);
        b.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        buildings.push(b);
        scene.add(b);
      }
    });

    // Real animated GLB athlete (`Xbot.glb`) running via AnimationMixer
    const runner = new THREE.Group();
    scene.add(runner);
    let mixer: THREE.AnimationMixer | null = null;
    void loadModelClone('athlete', {
      targetHeight: 2.0,
      useSkeleton: true,
      castShadow: !isSoftwareGl,
    }).then(({ root, animations }) => {
      if (!alive) return;
      root.rotation.y = Math.PI; // face downrange (-Z)
      runner.add(root);
      if (animations.length > 0) {
        mixer = new THREE.AnimationMixer(root);
        const runClip = animations.find((a) => a.name.toLowerCase().includes('run')) || animations[0];
        mixer.clipAction(runClip).play();
      }
    });

    // Real Poly Haven PBR barrels as lane obstacles
    const obstacles: Array<{ mesh: THREE.Group; lane: number; z: number }> = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const lane = Math.floor(Math.random() * 3) - 1;
      const z = -28 - i * 19;
      g.position.set(lane * 2.8, 0, z);
      scene.add(g);
      obstacles.push({ mesh: g, lane, z });
    }
    void loadModelClone('barrel', { targetHeight: 1.25, castShadow: !isSoftwareGl }).then(({ root }) => {
      if (!alive) return;
      obstacles.forEach((o) => {
        const b1 = root.clone(true);
        b1.position.x = -0.45;
        const b2 = root.clone(true);
        b2.position.x = 0.45;
        o.mesh.add(b1, b2);
      });
    });

    // Real Kenney coins
    const coins: Array<{ mesh: THREE.Group; lane: number; z: number }> = [];
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      const lane = Math.floor(Math.random() * 3) - 1;
      const z = -18 - i * 11;
      g.position.set(lane * 2.8, 0.9, z);
      scene.add(g);
      coins.push({ mesh: g, lane, z });
    }
    void loadModelClone('runner_coin', { targetSize: 0.95, castShadow: false }).then(({ root }) => {
      if (!alive) return;
      coins.forEach((c) => c.mesh.add(root.clone(true)));
    });

    const particles = createParticleSystem(140, 0.28);
    scene.add(particles.group);

    let lane = 0;
    let runnerX = 0;
    let runnerY = 0;
    let vy = 0;
    let dist = 0;
    let score = 0;
    let lives = 3;
    let finished = false;
    let invuln = 0;

    const shiftLane = (d: number) => { lane = THREE.MathUtils.clamp(lane + d, -1, 1); buzzAudio.click(); };
    const jump = () => { if (runnerY <= 0.05) { vy = 11.2; buzzAudio.bounce(1.2); } };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') shiftLane(-1);
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') shiftLane(1);
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w' || e.key === ' ') {
        e.preventDefault();
        jump();
      }
    };
    let sx = 0;
    let sy = 0;
    const onPointerDown = (e: PointerEvent) => { sx = e.clientX; sy = e.clientY; };
    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.abs(dy) > 30 && dy < 0) jump();
      else if (Math.abs(dx) > 30) shiftLane(dx > 0 ? 1 : -1);
    };
    window.addEventListener('keydown', onKeyDown);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);

    camera.position.set(0, 4.1, 7.6);
    camera.lookAt(0, 1.4, -10);

    ctx.startLoop((dt, elapsed) => {
      particles.update(dt);
      if (pausedRef.current || finished) return;
      if (mixer) mixer.update(dt * (1 + curve.t * 0.45));

      dist += baseSpeed * dt;
      score += Math.round(dt * 18);
      if (invuln > 0) invuln -= dt;

      if (trackMat.map) trackMat.map.offset.y = -(dist * 0.16) % 1;
      if (trackMat.normalMap) trackMat.normalMap.offset.y = -(dist * 0.16) % 1;
      if (sideMat.map) sideMat.map.offset.y = -(dist * 0.12) % 1;

      runnerX = THREE.MathUtils.damp(runnerX, lane * 2.8, 12, dt);
      vy -= 27 * dt;
      runnerY = Math.max(0, runnerY + vy * dt);
      if (runnerY <= 0) vy = 0;
      runner.position.set(runnerX, runnerY, 0);
      runner.rotation.z = THREE.MathUtils.damp(runner.rotation.z, (runnerX - lane * 2.8) * 0.08, 8, dt);

      for (const b of buildings) {
        b.position.z += baseSpeed * dt;
        if (b.position.z > 20) b.position.z -= 240;
      }

      for (const o of obstacles) {
        o.z += baseSpeed * dt;
        if (o.z > 8) {
          o.z -= 114;
          o.lane = Math.floor(Math.random() * 3) - 1;
        }
        o.mesh.position.set(o.lane * 2.8, 0, o.z);
        if (invuln <= 0 && Math.abs(o.z) < 0.85 && Math.abs(o.lane * 2.8 - runnerX) < 1.1 && runnerY < 1.0) {
          lives--;
          invuln = 1.0;
          buzzAudio.crash();
          particles.emit(new THREE.Vector3(runnerX, 1.0, 0), 12, 0xf97316, 8, 0.5, -10);
          if (lives <= 0) {
            finished = true;
            onFinishRef.current({ won: false, score, statsLabel: `${Math.round(dist)}/${targetDist} m` });
            return;
          }
        }
      }

      for (const c of coins) {
        c.z += baseSpeed * dt;
        if (c.z > 8) {
          c.z -= 88;
          c.lane = Math.floor(Math.random() * 3) - 1;
        }
        c.mesh.position.set(c.lane * 2.8, 1.05, c.z);
        c.mesh.rotation.y = elapsed * 4;
        if (Math.abs(c.z) < 0.95 && Math.abs(c.lane * 2.8 - runnerX) < 1.2) {
          score += 50;
          particles.emit(c.mesh.position.clone(), 8, 0xfacc15, 6, 0.4, -6);
          c.z -= 88;
          buzzAudio.coin();
        }
      }

      if (dist >= targetDist) {
        finished = true;
        buzzAudio.win();
        onFinishRef.current({ won: true, score: score + lives * 200, statsLabel: `${targetDist} m franchis !` });
      }

      onHudRef.current({
        score,
        lives,
        maxLives: 3,
        secondaryLabel: 'Dist.',
        secondaryValue: `${Math.round(dist)}/${targetDist} m`,
      });
    });

    return () => {
      alive = false;
      window.removeEventListener('keydown', onKeyDown);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
