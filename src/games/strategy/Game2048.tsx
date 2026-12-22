import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createNumberTileTexture } from '../../three/textures';

const TILE_COLORS: Record<number, string> = {
  2: '#e2e8f0', 4: '#cbd5e1', 8: '#fb923c', 16: '#f97316',
  32: '#ef4444', 64: '#dc2626', 128: '#facc15', 256: '#eab308',
  512: '#0ea5e9', 1024: '#0284c7', 2048: '#10b981', 4096: '#8b5cf6',
};

export default function Game2048({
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

    const curve = getLevelCurve(level, 206);
    const N = level >= 35 ? 5 : 4;
    const targetTile = level <= 5 ? 64 : level <= 15 ? 128 : level <= 35 ? 256 : level <= 65 ? 512 : 1024;
    const ctx = createManagedThree(container, {
      fov: 42,
      bgHex: 0x151e2b,
      shadowRange: 12,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.48,
      hdriIntensity: 0.44,
      envIntensity: 1.2,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'wood',
      y: -0.38,
      radius: 20,
      repeat: 5,
      tint: 0x7c5a40,
      roughness: 0.6,
    });

    const cell = N === 5 ? 1.0 : 1.24;
    const total = N * cell + 0.5;
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(total, 0.36, total),
      new THREE.MeshStandardMaterial({ color: 0x3b2c23, roughness: 0.48 }),
    );
    tray.position.y = -0.2;
    scene.add(tray);

    const slotGeo = new THREE.BoxGeometry(cell * 0.88, 0.08, cell * 0.88);
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x261d18, roughness: 0.7 });
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const s = new THREE.Mesh(slotGeo, slotMat);
        s.position.set((c - (N - 1) / 2) * cell, -0.01, (r - (N - 1) / 2) * cell);
        scene.add(s);
      }
    }

    const tileGroup = new THREE.Group();
    scene.add(tileGroup);
    const tileTexCache = new Map<number, THREE.CanvasTexture>();
    const getTex = (val: number) => {
      let t = tileTexCache.get(val);
      if (!t) {
        const bg = TILE_COLORS[val] || '#0f172a';
        const fg = val <= 4 ? '#0f172a' : '#ffffff';
        t = createNumberTileTexture(String(val), bg, fg);
        tileTexCache.set(val, t);
      }
      return t;
    };

    const grid: number[][] = Array.from({ length: N }, () => Array(N).fill(0));
    let score = 0;
    let finished = false;
    let maxVal = 0;

    const spawnRandom = () => {
      const empty: Array<[number, number]> = [];
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) if (grid[r][c] === 0) empty.push([r, c]);
      }
      if (empty.length === 0) return;
      const [r, c] = empty[Math.floor(Math.random() * empty.length)];
      grid[r][c] = Math.random() < 0.85 ? 2 : 4;
    };

    const syncMeshes = () => {
      while (tileGroup.children.length > 0) tileGroup.remove(tileGroup.children[0]);
      maxVal = 0;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const val = grid[r][c];
          if (val === 0) continue;
          if (val > maxVal) maxVal = val;
          const h = 0.22 + Math.min(0.45, Math.log2(val) * 0.04);
          const geo = new THREE.BoxGeometry(cell * 0.86, h, cell * 0.86);
          const mat = new THREE.MeshPhysicalMaterial({ map: getTex(val), roughness: 0.2, clearcoat: 0.75 });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set((c - (N - 1) / 2) * cell, h / 2 + 0.02, (r - (N - 1) / 2) * cell);
          mesh.castShadow = true;
          tileGroup.add(mesh);
        }
      }
      onHudRef.current({
        score,
        secondaryLabel: 'Max',
        secondaryValue: `${maxVal}/${targetTile}`,
        objectiveText: `Atteignez la tuile ${targetTile}`,
      });
    };

    const slideLine = (line: number[]): { next: number[]; gained: number; moved: boolean } => {
      const compact = line.filter((v) => v !== 0);
      const out: number[] = [];
      let gained = 0;
      for (let i = 0; i < compact.length; i++) {
        if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
          const merged = compact[i] * 2;
          out.push(merged);
          gained += merged;
          i++;
        } else {
          out.push(compact[i]);
        }
      }
      while (out.length < N) out.push(0);
      const moved = out.some((v, idx) => v !== line[idx]);
      return { next: out, gained, moved };
    };

    const canMove = () => {
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (grid[r][c] === 0) return true;
          if (c + 1 < N && grid[r][c] === grid[r][c + 1]) return true;
          if (r + 1 < N && grid[r][c] === grid[r + 1][c]) return true;
        }
      }
      return false;
    };

    const move = (dir: 'left' | 'right' | 'up' | 'down') => {
      if (pausedRef.current || finished) return;
      let anyMoved = false;
      let totalGained = 0;
      if (dir === 'left' || dir === 'right') {
        for (let r = 0; r < N; r++) {
          const row = dir === 'right' ? [...grid[r]].reverse() : [...grid[r]];
          const res = slideLine(row);
          if (res.moved) anyMoved = true;
          totalGained += res.gained;
          grid[r] = dir === 'right' ? res.next.reverse() : res.next;
        }
      } else {
        for (let c = 0; c < N; c++) {
          const col = Array.from({ length: N }, (_, r) => grid[r][c]);
          const line = dir === 'down' ? col.reverse() : col;
          const res = slideLine(line);
          if (res.moved) anyMoved = true;
          totalGained += res.gained;
          const finalCol = dir === 'down' ? res.next.reverse() : res.next;
          for (let r = 0; r < N; r++) grid[r][c] = finalCol[r];
        }
      }
      if (!anyMoved) return;
      score += totalGained;
      if (totalGained > 0) buzzAudio.pop(1 + Math.min(4, totalGained / 32));
      else buzzAudio.click();
      spawnRandom();
      syncMeshes();

      if (maxVal >= targetTile && !finished) {
        finished = true;
        buzzAudio.win();
        onFinishRef.current({ won: true, score: score + 300, statsLabel: `Tuile ${targetTile} atteinte !` });
      } else if (!canMove() && !finished) {
        finished = true;
        buzzAudio.lose();
        onFinishRef.current({ won: false, score, statsLabel: `Bloqué à ${maxVal}` });
      }
    };

    spawnRandom();
    spawnRandom();
    syncMeshes();

    let sx = 0;
    let sy = 0;
    const onPointerDown = (e: PointerEvent) => {
      sx = e.clientX;
      sy = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
      else move(dy > 0 ? 'down' : 'up');
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') move('left');
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') move('right');
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') move('up');
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') move('down');
    };
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    camera.position.set(0, 7.6, 5.0);
    camera.lookAt(0, 0, 0.25);

    ctx.startLoop((dt, elapsed) => {
      if (pausedRef.current) return;
      tileGroup.position.y = Math.sin(elapsed * 2) * 0.015;
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 7.6, 4, dt);
    });

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      tileTexCache.forEach((t) => t.dispose());
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
