import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve, seededRand } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createPbrMaterial } from '../../three/assetLoader';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';

function generateMaze(w: number, h: number, seed: number): number[][] {
  const rand = seededRand(seed);
  const grid = Array.from({ length: h }, () => Array(w).fill(1));
  const carve = (x: number, y: number) => {
    grid[y][x] = 0;
    const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
    for (let i = dirs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
    }
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx > 0 && nx < w - 1 && ny > 0 && ny < h - 1 && grid[ny][nx] === 1) {
        grid[y + dy / 2][x + dx / 2] = 0;
        carve(nx, ny);
      }
    }
  };
  carve(1, 1);
  grid[h - 2][w - 2] = 0;
  return grid;
}

export default function LabyrintheGame({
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
  const inputRef = useRef({ u: false, d: false, l: false, r: false });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const curve = getLevelCurve(level, 210);
    const dim = Math.min(15, 7 + Math.floor(level / 8) * 2);
    const maze = generateMaze(dim, dim, curve.seed);
    const wallColors = [0x0f766e, 0xb45309, 0x3b82f6, 0x475569, 0x7e22ce];
    const wallColor = wallColors[(curve.tier - 1) % wallColors.length];

    const ctx = createManagedThree(container, {
      fov: 50,
      bgHex: 0x0e1824,
      shadowRange: 20,
      hdri: 'sunset',
      hdriBackground: true,
      hdriBlur: 0.08,
      hdriIntensity: 0.55,
      envIntensity: 0.95,
    });
    const { scene, camera } = ctx;
    const cell = 1.6;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'grass',
      y: -0.06,
      radius: 30,
      repeat: 10,
      tint: 0x5c7552,
      roughness: 0.94,
      withRocks: true,
    });

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(dim * cell + 2, dim * cell + 2),
      createPbrMaterial('concrete', {
        repeatX: 6,
        repeatY: 6,
        normalScale: 0.9,
        fallbackColor: 0x263140,
        tint: 0x6b7788,
        roughness: 0.85,
        anisotropy: ctx.maxAnisotropy,
        isAlive: () => alive,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = createPbrMaterial('brick', {
      repeatX: 1,
      repeatY: 1,
      normalScale: 1.0,
      fallbackColor: wallColor,
      tint: wallColor,
      roughness: 0.88,
      anisotropy: ctx.maxAnisotropy,
      isAlive: () => alive,
    });
    const wallGeo = new THREE.BoxGeometry(cell, 1.4, cell);
    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        if (maze[y][x] === 1) {
          const w = new THREE.Mesh(wallGeo, wallMat);
          w.position.set((x - dim / 2 + 0.5) * cell, 0.7, (y - dim / 2 + 0.5) * cell);
          w.castShadow = true;
          w.receiveShadow = true;
          scene.add(w);
        }
      }
    }

    const toWorld = (gx: number, gy: number) => ({
      x: (gx - dim / 2 + 0.5) * cell,
      z: (gy - dim / 2 + 0.5) * cell,
    });

    // Exit beacon
    const exitW = toWorld(dim - 2, dim - 2);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.55, 3.6, 16),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6 }),
    );
    beacon.position.set(exitW.x, 1.8, exitW.z);
    scene.add(beacon);

    // Collectible stars
    const stars: Array<{ mesh: THREE.Mesh; x: number; z: number; collected: boolean }> = [];
    const starGeo = new THREE.OctahedronGeometry(0.28, 0);
    const starMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.5 });
    for (let y = 1; y < dim - 1; y += 2) {
      for (let x = 1; x < dim - 1; x += 2) {
        if (maze[y][x] === 0 && (x + y) % 4 === 0 && !(x === 1 && y === 1) && !(x === dim - 2 && y === dim - 2)) {
          const wp = toWorld(x, y);
          const sm = new THREE.Mesh(starGeo, starMat);
          sm.position.set(wp.x, 0.65, wp.z);
          scene.add(sm);
          stars.push({ mesh: sm, x: wp.x, z: wp.z, collected: false });
        }
      }
    }

    // Glowing player sphere
    const player = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 22, 18),
      new THREE.MeshPhysicalMaterial({ color: 0x00aaff, emissive: 0x0066dd, emissiveIntensity: 0.45, roughness: 0.1, clearcoat: 1 }),
    );
    const startW = toWorld(1, 1);
    player.position.set(startW.x, 0.42, startW.z);
    player.castShadow = true;
    scene.add(player);

    let px = startW.x;
    let pz = startW.z;
    let score = 0;
    let timer = Math.max(40, 95 - Math.floor(curve.t * 35));
    let finished = false;

    const isWallAt = (wx: number, wz: number) => {
      const r = 0.36;
      const pts = [[wx - r, wz - r], [wx + r, wz - r], [wx - r, wz + r], [wx + r, wz + r]];
      for (const [cx, cz] of pts) {
        const gx = Math.floor(cx / cell + dim / 2);
        const gy = Math.floor(cz / cell + dim / 2);
        if (gx < 0 || gy < 0 || gx >= dim || gy >= dim || maze[gy][gx] === 1) return true;
      }
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') inputRef.current.u = true;
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') inputRef.current.d = true;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') inputRef.current.l = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') inputRef.current.r = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') inputRef.current.u = false;
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') inputRef.current.d = false;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') inputRef.current.l = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') inputRef.current.r = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    ctx.startLoop((dt, elapsed) => {
      if (pausedRef.current || finished) return;
      timer -= dt;
      const inp = inputRef.current;
      const spd = 6.2;
      const mx = ((inp.r ? 1 : 0) - (inp.l ? 1 : 0)) * spd * dt;
      const mz = ((inp.d ? 1 : 0) - (inp.u ? 1 : 0)) * spd * dt;
      if (!isWallAt(px + mx, pz)) px += mx;
      if (!isWallAt(px, pz + mz)) pz += mz;
      player.position.set(px, 0.42 + Math.sin(elapsed * 5) * 0.04, pz);

      for (const s of stars) {
        if (!s.collected) {
          s.mesh.rotation.y += dt * 2.5;
          if (Math.hypot(px - s.x, pz - s.z) < 0.72) {
            s.collected = true;
            s.mesh.visible = false;
            score += 120;
            buzzAudio.coin();
          }
        }
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, px, 6, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 9.5 + dim * 0.42, 4, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, pz + 7.2, 6, dt);
      camera.lookAt(px, 0, pz);

      if (Math.hypot(px - exitW.x, pz - exitW.z) < 0.85) {
        finished = true;
        buzzAudio.win();
        onFinishRef.current({ won: true, score: score + 350 + Math.floor(timer * 10), statsLabel: 'Sortie du labyrinthe atteinte !' });
      } else if (timer <= 0) {
        finished = true;
        buzzAudio.lose();
        onFinishRef.current({ won: false, score, statsLabel: 'Temps écoulé !' });
      }

      onHudRef.current({
        score,
        timerSeconds: timer,
        objectiveText: 'Rejoignez le faisceau bleu électrique',
      });
    });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      <div className="absolute bottom-4 right-4 z-20 grid grid-cols-3 gap-1.5 sm:hidden">
        <div />
        <button type="button" onPointerDown={() => (inputRef.current.u = true)} onPointerUp={() => (inputRef.current.u = false)} className="w-11 h-11 rounded-lg bg-[#0a1322]/85 border border-white/20 text-white">▲</button>
        <div />
        <button type="button" onPointerDown={() => (inputRef.current.l = true)} onPointerUp={() => (inputRef.current.l = false)} className="w-11 h-11 rounded-lg bg-[#0a1322]/85 border border-white/20 text-white">◀</button>
        <button type="button" onPointerDown={() => (inputRef.current.d = true)} onPointerUp={() => (inputRef.current.d = false)} className="w-11 h-11 rounded-lg bg-[#0a1322]/85 border border-white/20 text-white">▼</button>
        <button type="button" onPointerDown={() => (inputRef.current.r = true)} onPointerUp={() => (inputRef.current.r = false)} className="w-11 h-11 rounded-lg bg-[#0a1322]/85 border border-white/20 text-white">▶</button>
      </div>
    </div>
  );
}
