import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';

const COLORS = [0x0ea5e9, 0xec4899, 0xfacc15, 0x10b981, 0x8b5cf6];

interface Bubble {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  color: number;
  alive: boolean;
}

export default function BubbleGame({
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

    const curve = getLevelCurve(level, 306);
    const numColors = Math.min(5, 3 + Math.floor(curve.tier / 2));
    const ctx = createManagedThree(container, {
      fov: 46,
      bgHex: 0x0f1a2d,
      shadowRange: 14,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.45,
      hdriIntensity: 0.48,
      envIntensity: 1.35,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'concrete',
      vertical: true,
      y: 0,
      z: -2.0,
      radius: 18,
      repeat: 4,
      tint: 0x2e4361,
      roughness: 0.75,
    });

    const w = 10.6;
    const r = 0.48;
    const bGeo = new THREE.SphereGeometry(r, 20, 16);
    const mats = COLORS.map(
      (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.08, clearcoat: 1, iridescence: 0.6 }),
    );

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.28 });
    const lWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 14, 0.6), frameMat);
    lWall.position.set(-w / 2 - 0.12, 0, 0);
    const rWall = lWall.clone();
    rWall.position.x = w / 2 + 0.12;
    scene.add(lWall, rWall);

    const bubbles: Bubble[] = [];
    const rows = Math.min(6, 3 + Math.floor(curve.tier * 0.6));
    const cols = 10;
    for (let row = 0; row < rows; row++) {
      const offset = row % 2 === 1 ? r * 0.92 : 0;
      const count = row % 2 === 1 ? cols - 1 : cols;
      for (let col = 0; col < count; col++) {
        const bx = -w / 2 + r * 1.05 + col * (r * 2.04) + offset;
        const by = 5.4 - row * (r * 1.78);
        const colorIdx = Math.floor(Math.random() * numColors);
        const mesh = new THREE.Mesh(bGeo, mats[colorIdx]);
        mesh.position.set(bx, by, 0);
        scene.add(mesh);
        bubbles.push({ mesh, x: bx, y: by, color: colorIdx, alive: true });
      }
    }

    let nextColor = Math.floor(Math.random() * numColors);
    const shooter = new THREE.Mesh(bGeo, mats[nextColor]);
    shooter.position.set(0, -5.2, 0);
    scene.add(shooter);

    const aimLine = new THREE.Mesh(
      new THREE.PlaneGeometry(0.08, 4.6),
      new THREE.MeshBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0.7 }),
    );
    scene.add(aimLine);

    let aimAngle = Math.PI / 2;
    let flying = false;
    let fx = 0;
    let fy = -5.2;
    let fvx = 0;
    let fvy = 0;
    let shots = 0;
    const maxShots = Math.max(20, 42 - Math.floor(curve.t * 14));
    let score = 0;
    let finished = false;

    const popCluster = (seedBubble: Bubble) => {
      const cluster: Bubble[] = [];
      const visited = new Set<Bubble>();
      const queue = [seedBubble];
      visited.add(seedBubble);
      while (queue.length > 0) {
        const cur = queue.shift()!;
        cluster.push(cur);
        for (const other of bubbles) {
          if (other.alive && !visited.has(other) && other.color === seedBubble.color && Math.hypot(other.x - cur.x, other.y - cur.y) < r * 2.38) {
            visited.add(other);
            queue.push(other);
          }
        }
      }
      if (cluster.length >= 3) {
        cluster.forEach((b) => {
          b.alive = false;
          b.mesh.visible = false;
        });
        score += cluster.length * 80;
        buzzAudio.pop(Math.min(5, cluster.length - 1));
      } else {
        buzzAudio.hit(0.6);
      }
    };

    const fire = () => {
      if (flying || finished || pausedRef.current) return;
      flying = true;
      shots++;
      fx = 0;
      fy = -5.2;
      fvx = Math.cos(aimAngle) * 16.5;
      fvy = Math.sin(aimAngle) * 16.5;
      aimLine.visible = false;
      buzzAudio.bounce(1.1);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      aimAngle = THREE.MathUtils.clamp(Math.PI / 2 - nx * 1.12, 0.25, Math.PI - 0.25);
    };
    const onPointerDown = () => fire();
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerdown', onPointerDown);

    camera.position.set(0, 0, 17.5);
    camera.lookAt(0, 0, 0);

    ctx.startLoop((dt) => {
      if (pausedRef.current || finished) return;
      if (!flying) {
        aimLine.visible = true;
        aimLine.position.set(Math.cos(aimAngle) * 2.3, -5.2 + Math.sin(aimAngle) * 2.3, 0);
        aimLine.rotation.z = aimAngle - Math.PI / 2;
      } else {
        fx += fvx * dt;
        fy += fvy * dt;
        if (fx < -w / 2 + r) { fx = -w / 2 + r; fvx = Math.abs(fvx); buzzAudio.bounce(0.8); }
        if (fx > w / 2 - r) { fx = w / 2 - r; fvx = -Math.abs(fvx); buzzAudio.bounce(0.8); }

        const hit = bubbles.some((b) => b.alive && Math.hypot(fx - b.x, fy - b.y) < r * 1.92) || fy >= 5.5;
        if (hit) {
          const m = new THREE.Mesh(bGeo, mats[nextColor]);
          m.position.set(fx, fy, 0);
          scene.add(m);
          const placed: Bubble = { mesh: m, x: fx, y: fy, color: nextColor, alive: true };
          bubbles.push(placed);
          popCluster(placed);

          flying = false;
          nextColor = Math.floor(Math.random() * numColors);
          shooter.material = mats[nextColor];
          shooter.position.set(0, -5.2, 0);

          const remaining = bubbles.filter((b) => b.alive).length;
          if (remaining === 0) {
            finished = true;
            buzzAudio.win();
            onFinishRef.current({ won: true, score: score + 400, statsLabel: 'Plateau nettoyé !' });
          } else if (shots >= maxShots) {
            finished = true;
            buzzAudio.lose();
            onFinishRef.current({ won: false, score, statsLabel: `${remaining} bulles restantes` });
          }
          return;
        }
        shooter.position.set(fx, fy, 0);
      }

      onHudRef.current({
        score,
        secondaryLabel: 'Bulles',
        secondaryValue: bubbles.filter((b) => b.alive).length,
        objectiveText: `Tirs restants : ${Math.max(0, maxShots - shots)}`,
      });
    });

    return () => {
      alive = false;
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-crosshair" />;
}
