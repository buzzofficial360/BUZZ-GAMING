import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { bindResponsiveCameraFit } from '../../three/cameraFraming';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';

const ROWS = 6;
const COLS = 7;

export default function Puissance4Game({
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

    const curve = getLevelCurve(level, 203);
    const ctx = createManagedThree(container, {
      fov: 44,
      bgHex: 0x0f172a,
      shadowRange: 14,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.5,
      hdriIntensity: 0.42,
      envIntensity: 1.2,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(0x0f172a, 22, 52);
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'wood',
      y: -3.6,
      radius: 22,
      repeat: 6,
      tint: 0x6e513b,
      roughness: 0.58,
    });

    const grid: Array<Array<0 | 1 | 2>> = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    const spacing = 1.05;

    // Stand frame
    const frameMat = new THREE.MeshPhysicalMaterial({ color: curve.tier % 2 === 0 ? 0x334155 : 0x1d4ed8, roughness: 0.24, metalness: 0.35, clearcoat: 0.7 });
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(COLS * spacing + 0.7, ROWS * spacing + 0.7, 0.26), frameMat);
    backPlate.position.set(0, 0, -0.22);
    scene.add(backPlate);

    const holeGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 20);
    holeGeo.rotateX(Math.PI / 2);
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x0b1220 });
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const hole = new THREE.Mesh(holeGeo, holeMat);
        hole.position.set((c - 3) * spacing, (r - 2.5) * spacing, -0.07);
        scene.add(hole);
      }
    }

    const baseStand = new THREE.Mesh(new THREE.BoxGeometry(COLS * spacing + 1.4, 0.4, 1.4), frameMat);
    baseStand.position.set(0, -3.65, 0);
    scene.add(baseStand);

    const redMat = new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.16, clearcoat: 0.9 });
    const yelMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.16, clearcoat: 0.9 });
    const discGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 24);
    discGeo.rotateX(Math.PI / 2);

    const previewDisc = new THREE.Mesh(discGeo, redMat);
    previewDisc.position.set(0, 3.85, 0.08);
    scene.add(previewDisc);

    const dropping: Array<{ mesh: THREE.Mesh; targetY: number; vy: number }> = [];
    let hoverCol = 3;
    let turn: 1 | 2 = 1;
    let aiTimer = 0;
    let finished = false;
    let movesCount = 0;

    const checkWin = (player: 1 | 2): boolean => {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (grid[r][c] !== player) continue;
          const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
          for (const [dr, dc] of dirs) {
            let count = 1;
            for (let k = 1; k < 4; k++) {
              const nr = r + dr * k;
              const nc = c + dc * k;
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc] === player) count++;
              else break;
            }
            if (count >= 4) return true;
          }
        }
      }
      return false;
    };

    const getDropRow = (col: number): number => {
      for (let r = 0; r < ROWS; r++) {
        if (grid[r][col] === 0) return r;
      }
      return -1;
    };

    const dropToken = (col: number, player: 1 | 2) => {
      const row = getDropRow(col);
      if (row < 0) return false;
      grid[row][col] = player;
      movesCount++;
      const mesh = new THREE.Mesh(discGeo, player === 1 ? redMat : yelMat);
      mesh.position.set((col - 3) * spacing, 4.2, 0.08);
      scene.add(mesh);
      dropping.push({ mesh, targetY: (row - 2.5) * spacing, vy: 0 });
      buzzAudio.hit(player === 1 ? 0.9 : 0.75);

      if (checkWin(player)) {
        finished = true;
        if (player === 1) {
          buzzAudio.win();
          onFinishRef.current({ won: true, score: Math.max(250, 900 - movesCount * 15), statsLabel: 'Puissance 4 réussie !' });
        } else {
          buzzAudio.lose();
          onFinishRef.current({ won: false, score: 120, statsLabel: 'L’IA a aligné 4 jetons.' });
        }
      } else if (movesCount >= ROWS * COLS) {
        finished = true;
        onFinishRef.current({ won: false, score: 180, statsLabel: 'Match nul !' });
      } else {
        turn = player === 1 ? 2 : 1;
        if (turn === 2) aiTimer = 0.48;
      }
      return true;
    };

    const chooseAiCol = (): number => {
      const valid = Array.from({ length: COLS }, (_, c) => c).filter((c) => getDropRow(c) >= 0);
      // Try winning move
      for (const c of valid) {
        const r = getDropRow(c);
        grid[r][c] = 2;
        const win = checkWin(2);
        grid[r][c] = 0;
        if (win) return c;
      }
      // Block player win
      if (Math.random() < 0.55 + curve.aiSkill * 0.4) {
        for (const c of valid) {
          const r = getDropRow(c);
          grid[r][c] = 1;
          const win = checkWin(1);
          grid[r][c] = 0;
          if (win) return c;
        }
      }
      // Center preference
      valid.sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3) + (Math.random() - 0.5) * (3 - curve.aiSkill * 2));
      return valid[0];
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      hoverCol = THREE.MathUtils.clamp(Math.floor((nx + 0.72) / 1.44 * COLS), 0, COLS - 1);
      previewDisc.position.x = (hoverCol - 3) * spacing;
    };
    const onPointerDown = () => {
      if (finished || pausedRef.current || turn !== 1) return;
      dropToken(hoverCol, 1);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') hoverCol = Math.max(0, hoverCol - 1);
      if (e.key === 'ArrowRight') hoverCol = Math.min(COLS - 1, hoverCol + 1);
      previewDisc.position.x = (hoverCol - 3) * spacing;
      if ((e.key === ' ' || e.key === 'Enter') && turn === 1 && !finished) {
        e.preventDefault();
        dropToken(hoverCol, 1);
      }
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    bindResponsiveCameraFit(
      ctx,
      new THREE.Box3(new THREE.Vector3(-4.5, -3.9, -0.85), new THREE.Vector3(4.5, 4.45, 0.85)),
      new THREE.Vector3(0, 0.08, 1.0),
      { padX: 0.08, padTop: 0.12, padBottom: 0.1 }
    );

    ctx.startLoop((dt) => {
      for (const d of dropping) {
        if (d.mesh.position.y > d.targetY) {
          d.vy -= 30 * dt;
          d.mesh.position.y = Math.max(d.targetY, d.mesh.position.y + d.vy * dt);
        }
      }
      previewDisc.visible = turn === 1 && !finished;
      if (pausedRef.current || finished) return;
      if (turn === 2) {
        aiTimer -= dt;
        if (aiTimer <= 0) {
          dropToken(chooseAiCol(), 2);
        }
      }
      onHudRef.current({
        score: movesCount * 40,
        secondaryLabel: 'Coups',
        secondaryValue: movesCount,
        statusText: turn === 1 ? 'À vous de jouer (Rouges)' : 'L’IA joue…',
      });
    });

    return () => {
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
