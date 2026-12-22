import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { bindResponsiveCameraFit } from '../../three/cameraFraming';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';

export default function OxoGame({
  level,
  paused,
  restartKey,
  onHudChange,
  onFinish,
}: GameComponentProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [playerSymbol, setPlayerSymbol] = useState<'X' | 'O' | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onHudRef = useRef(onHudChange);
  onHudRef.current = onHudChange;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    setPlayerSymbol(null);
  }, [level, restartKey]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !playerSymbol) return;

    const curve = getLevelCurve(level, 204);
    const N = level >= 25 ? 4 : 3;
    const winLen = N === 4 ? 4 : 3;
    const ctx = createManagedThree(container, {
      fov: 44,
      bgHex: 0x0e1a2b,
      shadowRange: 12,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.45,
      hdriIntensity: 0.45,
      envIntensity: 1.25,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'marble',
      y: -0.22,
      radius: 20,
      repeat: 5,
      tint: 0xc8d2de,
      roughness: 0.35,
    });

    const board: Array<Array<'' | 'X' | 'O'>> = Array.from({ length: N }, () => Array(N).fill(''));
    const cellSize = N === 4 ? 1.55 : 2.0;

    // Sculpted base grid
    const barMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.28 });
    const totalW = N * cellSize;
    for (let i = 1; i < N; i++) {
      const offset = -totalW / 2 + i * cellSize;
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, totalW), barMat);
      v.position.set(offset, 0, 0);
      const h = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.24, 0.14), barMat);
      h.position.set(0, 0, offset);
      scene.add(v, h);
    }

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(totalW + 0.6, 0.2, totalW + 0.6),
      new THREE.MeshPhysicalMaterial({ color: 0x16243a, roughness: 0.35, clearcoat: 0.5 }),
    );
    plate.position.y = -0.2;
    scene.add(plate);

    const xMat = new THREE.MeshPhysicalMaterial({ color: 0x0077ff, metalness: 0.7, roughness: 0.15, clearcoat: 0.9 });
    const oMat = new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.16, clearcoat: 0.9 });

    const spawnSymbol = (sym: 'X' | 'O', r: number, c: number) => {
      const g = new THREE.Group();
      if (sym === 'X') {
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(cellSize * 0.68, 0.28, 0.24), xMat);
        b1.rotation.y = Math.PI / 4;
        const b2 = b1.clone();
        b2.rotation.y = -Math.PI / 4;
        g.add(b1, b2);
      } else {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(cellSize * 0.28, 0.11, 14, 28), oMat);
        ring.rotation.x = Math.PI / 2;
        g.add(ring);
      }
      g.position.set((c - (N - 1) / 2) * cellSize, 0.24, (r - (N - 1) / 2) * cellSize);
      scene.add(g);
    };

    const checkWin = (sym: 'X' | 'O'): boolean => {
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
            let cnt = 0;
            for (let k = 0; k < winLen; k++) {
              const nr = r + dr * k;
              const nc = c + dc * k;
              if (nr >= 0 && nr < N && nc >= 0 && nc < N && board[nr][nc] === sym) cnt++;
            }
            if (cnt === winLen) return true;
          }
        }
      }
      return false;
    };

    const aiSymbol: 'X' | 'O' = playerSymbol === 'X' ? 'O' : 'X';
    let turn: 'X' | 'O' = 'X';
    let moves = 0;
    let finished = false;
    let aiTimer = turn === aiSymbol ? 0.5 : 0;

    const place = (r: number, c: number, sym: 'X' | 'O') => {
      if (board[r][c] !== '' || finished) return false;
      board[r][c] = sym;
      moves++;
      spawnSymbol(sym, r, c);
      buzzAudio.hit(sym === 'X' ? 1.0 : 0.85);
      if (checkWin(sym)) {
        finished = true;
        if (sym === playerSymbol) {
          buzzAudio.win();
          onFinishRef.current({ won: true, score: 500 + (N * N - moves) * 60, statsLabel: `Victoire avec ${sym} !` });
        } else {
          buzzAudio.lose();
          onFinishRef.current({ won: false, score: 120, statsLabel: `L’IA gagne avec ${sym}.` });
        }
      } else if (moves >= N * N) {
        finished = true;
        onFinishRef.current({ won: false, score: 200, statsLabel: 'Match nul !' });
      } else {
        turn = sym === 'X' ? 'O' : 'X';
        if (turn === aiSymbol) aiTimer = 0.45;
      }
      return true;
    };

    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const ndc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      if (finished || pausedRef.current || turn !== playerSymbol) return;
      const rect = container.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, hit)) return;
      const c = Math.floor(hit.x / cellSize + N / 2);
      const r = Math.floor(hit.z / cellSize + N / 2);
      if (r >= 0 && r < N && c >= 0 && c < N) place(r, c, playerSymbol);
    };
    container.addEventListener('pointerdown', onPointerDown);

    const halfOxo = (totalW + 0.7) * 0.5;
    bindResponsiveCameraFit(
      ctx,
      new THREE.Box3(new THREE.Vector3(-halfOxo, -0.35, -halfOxo), new THREE.Vector3(halfOxo, 0.55, halfOxo)),
      new THREE.Vector3(0, 1.0, 0.76),
      { padX: 0.09, padTop: 0.12, padBottom: 0.09 }
    );

    ctx.startLoop((dt) => {
      if (pausedRef.current || finished) return;
      if (turn === aiSymbol) {
        aiTimer -= dt;
        if (aiTimer <= 0) {
          const empties: Array<[number, number]> = [];
          for (let r = 0; r < N; r++) {
            for (let c = 0; c < N; c++) {
              if (board[r][c] === '') empties.push([r, c]);
            }
          }
          // Try win, then block, then center
          let pick: [number, number] | null = null;
          for (const [r, c] of empties) {
            board[r][c] = aiSymbol;
            if (checkWin(aiSymbol)) pick = [r, c];
            board[r][c] = '';
            if (pick) break;
          }
          if (!pick && Math.random() < 0.45 + curve.aiSkill * 0.5) {
            for (const [r, c] of empties) {
              board[r][c] = playerSymbol;
              if (checkWin(playerSymbol)) pick = [r, c];
              board[r][c] = '';
              if (pick) break;
            }
          }
          if (!pick) {
            pick = empties[Math.floor(Math.random() * empties.length)];
          }
          if (pick) place(pick[0], pick[1], aiSymbol);
        }
      }
      onHudRef.current({
        score: moves * 50,
        secondaryLabel: 'Vous',
        secondaryValue: `${playerSymbol} (${N}×${N})`,
        statusText: turn === playerSymbol ? 'À vous de jouer' : 'L’IA réfléchit…',
      });
    });

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      alive = false;
      ctx.dispose();
    };
  }, [playerSymbol, level, restartKey]);

  if (!playerSymbol) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0e1a2b] text-white px-6">
        <h2 className="font-display text-3xl font-bold tracking-tight">Choisissez votre symbole</h2>
        <p className="mt-2 text-sm text-sky-200">X commence la partie · Niveau {level}/100</p>
        <div className="mt-8 flex items-center gap-6">
          <button
            type="button"
            onClick={() => {
              buzzAudio.click();
              setPlayerSymbol('X');
            }}
            className="w-32 h-32 rounded-2xl bg-[#0077ff]/20 border-2 border-[#0077ff] hover:bg-[#0077ff]/35 font-display text-6xl font-bold text-sky-300 transition-colors cursor-pointer"
          >
            X
          </button>
          <button
            type="button"
            onClick={() => {
              buzzAudio.click();
              setPlayerSymbol('O');
            }}
            className="w-32 h-32 rounded-2xl bg-amber-500/20 border-2 border-amber-400 hover:bg-amber-500/35 font-display text-6xl font-bold text-amber-300 transition-colors cursor-pointer"
          >
            O
          </button>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
