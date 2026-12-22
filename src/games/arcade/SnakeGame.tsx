import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceOutdoorVenue } from '../../three/envEnhancer';
import { createGrassTexture } from '../../three/textures';

const GRID = 16;

export default function SnakeGame({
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
  const dirRef = useRef<{ x: number; z: number }>({ x: 1, z: 0 });
  const nextDirRef = useRef<{ x: number; z: number }>({ x: 1, z: 0 });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const curve = getLevelCurve(level, 303);
    const targetLen = Math.min(28, 8 + Math.floor(level / 4));
    const stepTime = Math.max(0.085, 0.2 - curve.t * 0.1);
    dirRef.current = { x: 1, z: 0 };
    nextDirRef.current = { x: 1, z: 0 };

    const ctx = createManagedThree(container, {
      fov: 46,
      bgHex: 0x0f2018,
      shadowRange: 18,
      hdri: 'day_sky',
      hdriBackground: true,
      hdriBlur: 0.08,
      hdriIntensity: 0.72,
      envIntensity: 1.0,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceOutdoorVenue(scene, ctx.maxAnisotropy, () => alive, {
      radius: 16,
      groundPbr: 'grass',
      groundTint: 0x5c844c,
      groundY: -0.08,
      treeKey: 'pine_tree_1',
      treeCount: 12,
    });

    const cell = 0.9;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID * cell, GRID * cell),
      new THREE.MeshStandardMaterial({ map: createGrassTexture(4, 4, '#1e5b34', '#266c3f'), roughness: 0.88 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Border stones
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
    const borderGeoH = new THREE.BoxGeometry(GRID * cell + 1.0, 0.7, 0.5);
    const borderGeoV = new THREE.BoxGeometry(0.5, 0.7, GRID * cell + 0.5);
    const b1 = new THREE.Mesh(borderGeoH, wallMat); b1.position.set(0, 0.3, -GRID * cell / 2 - 0.25);
    const b2 = b1.clone(); b2.position.z = GRID * cell / 2 + 0.25;
    const b3 = new THREE.Mesh(borderGeoV, wallMat); b3.position.set(-GRID * cell / 2 - 0.25, 0.3, 0);
    const b4 = b3.clone(); b4.position.x = GRID * cell / 2 + 0.25;
    scene.add(b1, b2, b3, b4);

    const toWorld = (gx: number, gz: number) => ({
      x: (gx - GRID / 2 + 0.5) * cell,
      z: (gz - GRID / 2 + 0.5) * cell,
    });

    const snake: Array<{ x: number; z: number }> = [
      { x: 6, z: 8 },
      { x: 5, z: 8 },
      { x: 4, z: 8 },
    ];
    const snakeGroup = new THREE.Group();
    scene.add(snakeGroup);
    const headMat = new THREE.MeshPhysicalMaterial({ color: 0x00c2ff, roughness: 0.16, clearcoat: 0.9 });
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0x10b981, roughness: 0.24, clearcoat: 0.8 });
    const segGeo = new THREE.SphereGeometry(0.38, 16, 12);

    const apple = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 18, 14),
      new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.14, clearcoat: 1 }),
    );
    scene.add(apple);

    let food = { x: 11, z: 8 };
    const placeFood = () => {
      do {
        food = { x: Math.floor(Math.random() * GRID), z: Math.floor(Math.random() * GRID) };
      } while (snake.some((s) => s.x === food.x && s.z === food.z));
      const wp = toWorld(food.x, food.z);
      apple.position.set(wp.x, 0.35, wp.z);
    };
    placeFood();

    const syncSnake = () => {
      while (snakeGroup.children.length > 0) snakeGroup.remove(snakeGroup.children[0]);
      snake.forEach((s, i) => {
        const m = new THREE.Mesh(segGeo, i === 0 ? headMat : bodyMat);
        const wp = toWorld(s.x, s.z);
        m.position.set(wp.x, 0.36, wp.z);
        m.scale.setScalar(i === 0 ? 1.12 : Math.max(0.68, 1 - i * 0.014));
        m.castShadow = true;
        snakeGroup.add(m);
      });
    };
    syncSnake();

    let acc = 0;
    let score = 0;
    let finished = false;

    const setDir = (dx: number, dz: number) => {
      if (dirRef.current.x === -dx && dirRef.current.z === -dz) return;
      nextDirRef.current = { x: dx, z: dz };
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') setDir(0, -1);
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') setDir(0, 1);
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') setDir(-1, 0);
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') setDir(1, 0);
    };
    window.addEventListener('keydown', onKeyDown);

    camera.position.set(0, 15.2, 10.6);
    camera.lookAt(0, 0, 0.4);

    ctx.startLoop((dt, elapsed) => {
      if (pausedRef.current || finished) return;
      apple.position.y = 0.36 + Math.sin(elapsed * 5) * 0.06;
      acc += dt;
      if (acc >= stepTime) {
        acc = 0;
        dirRef.current = nextDirRef.current;
        const head = { x: snake[0].x + dirRef.current.x, z: snake[0].z + dirRef.current.z };
        if (head.x < 0 || head.x >= GRID || head.z < 0 || head.z >= GRID || snake.some((s) => s.x === head.x && s.z === head.z)) {
          finished = true;
          buzzAudio.crash();
          onFinishRef.current({ won: false, score, statsLabel: `Longueur atteinte : ${snake.length}/${targetLen}` });
          return;
        }
        snake.unshift(head);
        if (head.x === food.x && head.z === food.z) {
          score += 100;
          buzzAudio.coin();
          if (snake.length >= targetLen) {
            finished = true;
            buzzAudio.win();
            onFinishRef.current({ won: true, score: score + 300, statsLabel: `Longueur ${snake.length} atteinte !` });
            return;
          }
          placeFood();
        } else {
          snake.pop();
        }
        syncSnake();
      }
      onHudRef.current({
        score,
        secondaryLabel: 'Longueur',
        secondaryValue: `${snake.length}/${targetLen}`,
        objectiveText: `Mangez les pommes jusqu’à ${targetLen}`,
      });
    });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  const setDirSafe = (dx: number, dz: number) => {
    if (dirRef.current.x === -dx && dirRef.current.z === -dz) return;
    nextDirRef.current = { x: dx, z: dz };
  };

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      <div className="absolute bottom-4 right-4 z-20 grid grid-cols-3 gap-1.5 sm:hidden">
        <div />
        <button type="button" onClick={() => setDirSafe(0, -1)} className="w-11 h-11 rounded-lg bg-[#0a1322]/85 border border-white/20 text-white">▲</button>
        <div />
        <button type="button" onClick={() => setDirSafe(-1, 0)} className="w-11 h-11 rounded-lg bg-[#0a1322]/85 border border-white/20 text-white">◀</button>
        <button type="button" onClick={() => setDirSafe(0, 1)} className="w-11 h-11 rounded-lg bg-[#0a1322]/85 border border-white/20 text-white">▼</button>
        <button type="button" onClick={() => setDirSafe(1, 0)} className="w-11 h-11 rounded-lg bg-[#0a1322]/85 border border-white/20 text-white">▶</button>
      </div>
    </div>
  );
}
