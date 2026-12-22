import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';

export default function CasseBriquesGame({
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

    const curve = getLevelCurve(level, 305);
    const ctx = createManagedThree(container, {
      fov: 46,
      bgHex: 0x0b1526,
      shadowRange: 16,
      hdri: 'night_city',
      hdriBackground: true,
      hdriBlur: 0.3,
      hdriIntensity: 0.55,
      envIntensity: 1.3,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'brick',
      vertical: true,
      y: 0,
      z: -0.62,
      radius: 18,
      repeat: 5,
      tint: 0x2c3c58,
      roughness: 0.78,
    });

    const arenaW = 12;
    const arenaH = 14;
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(arenaW + 0.6, arenaH + 0.6),
      new THREE.MeshStandardMaterial({ color: 0x0e1c31, roughness: 0.7 }),
    );
    back.position.z = -0.5;
    scene.add(back);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x00aaff, emissive: 0x0055aa, emissiveIntensity: 0.45 });
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.24, arenaH, 0.8), frameMat);
    wallL.position.set(-arenaW / 2 - 0.12, 0, 0);
    const wallR = wallL.clone();
    wallR.position.x = arenaW / 2 + 0.12;
    const wallT = new THREE.Mesh(new THREE.BoxGeometry(arenaW + 0.5, 0.24, 0.8), frameMat);
    wallT.position.set(0, arenaH / 2 + 0.12, 0);
    scene.add(wallL, wallR, wallT);

    // Bricks
    const colors = [0xef4444, 0xf97316, 0xfacc15, 0x10b981, 0x00aaff];
    const rows = Math.min(6, 3 + Math.floor(curve.tier * 0.7));
    const cols = 8;
    const bW = 1.28;
    const bH = 0.55;
    const bricks: Array<{ mesh: THREE.Mesh; x: number; y: number; hp: number; alive: boolean }> = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hp = level >= 10 && r === 0 ? 2 : 1;
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(bW, bH, 0.55),
          new THREE.MeshPhysicalMaterial({ color: colors[r % colors.length], roughness: 0.2, clearcoat: 0.8 }),
        );
        const x = (c - (cols - 1) / 2) * (bW + 0.12);
        const y = 5.4 - r * (bH + 0.16);
        m.position.set(x, y, 0);
        scene.add(m);
        bricks.push({ mesh: m, x, y, hp, alive: true });
      }
    }

    const paddle = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.36, 0.65),
      new THREE.MeshPhysicalMaterial({ color: 0x00b4ff, metalness: 0.75, roughness: 0.18, clearcoat: 0.9 }),
    );
    paddle.position.set(0, -5.6, 0);
    scene.add(paddle);

    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x00d9ff, emissiveIntensity: 0.6 }),
    );
    scene.add(ball);

    let px = 0;
    let bx = 0;
    let by = -4.9;
    let vx = 0;
    let vy = 0;
    let launched = false;
    let lives = 3;
    let score = 0;
    let finished = false;
    const spd = 8.4 + curve.t * 5.2;

    const launch = () => {
      if (launched || finished) return;
      launched = true;
      vx = (Math.random() > 0.5 ? 1 : -1) * spd * 0.55;
      vy = spd * 0.88;
      buzzAudio.hit(1.0);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      px = THREE.MathUtils.clamp(nx * 5.4, -4.6, 4.6);
    };
    const onPointerDown = () => launch();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') px = Math.max(-4.6, px - 0.8);
      if (e.key === 'ArrowRight') px = Math.min(4.6, px + 0.8);
      if (e.key === ' ') {
        e.preventDefault();
        launch();
      }
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    camera.position.set(0, 0, 17.5);
    camera.lookAt(0, 0, 0);

    ctx.startLoop((dt) => {
      if (pausedRef.current || finished) return;
      paddle.position.x = THREE.MathUtils.damp(paddle.position.x, px, 16, dt);

      if (!launched) {
        bx = paddle.position.x;
        by = -5.05;
        ball.position.set(bx, by, 0);
      } else {
        bx += vx * dt;
        by += vy * dt;

        if (bx < -arenaW / 2 + 0.26) { bx = -arenaW / 2 + 0.26; vx = Math.abs(vx); buzzAudio.bounce(0.9); }
        if (bx > arenaW / 2 - 0.26) { bx = arenaW / 2 - 0.26; vx = -Math.abs(vx); buzzAudio.bounce(0.9); }
        if (by > arenaH / 2 - 0.26) { by = arenaH / 2 - 0.26; vy = -Math.abs(vy); buzzAudio.bounce(1.0); }

        if (vy < 0 && by <= -5.2 && by >= -5.9 && Math.abs(bx - paddle.position.x) < 1.5) {
          vy = Math.abs(vy);
          vx = (bx - paddle.position.x) * 4.4;
          buzzAudio.hit(1.1);
        }

        let aliveCount = 0;
        for (const b of bricks) {
          if (!b.alive) continue;
          aliveCount++;
          if (Math.abs(bx - b.x) < bW / 2 + 0.24 && Math.abs(by - b.y) < bH / 2 + 0.24) {
            vy = -vy;
            b.hp--;
            if (b.hp <= 0) {
              b.alive = false;
              b.mesh.visible = false;
              aliveCount--;
              score += 100;
              buzzAudio.pop(1.3);
            } else {
              (b.mesh.material as THREE.MeshPhysicalMaterial).color.setHex(0xffffff);
              buzzAudio.bounce(1.4);
            }
            break;
          }
        }

        if (aliveCount === 0 && !finished) {
          finished = true;
          buzzAudio.win();
          onFinishRef.current({ won: true, score: score + lives * 200, statsLabel: 'Toutes les briques détruites !' });
          return;
        }

        if (by < -arenaH / 2 - 0.5) {
          lives--;
          launched = false;
          buzzAudio.lose();
          if (lives <= 0) {
            finished = true;
            onFinishRef.current({ won: false, score, statsLabel: `${bricks.filter((b) => !b.alive).length}/${bricks.length} briques détruites` });
          }
        }
        ball.position.set(bx, by, 0);
      }

      onHudRef.current({
        score,
        lives,
        maxLives: 3,
        secondaryLabel: 'Briques',
        secondaryValue: bricks.filter((b) => b.alive).length,
        statusText: launched ? undefined : 'Cliquez ou Espace pour lancer',
      });
    });

    return () => {
      alive = false;
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
