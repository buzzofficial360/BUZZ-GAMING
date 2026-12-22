import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createTargetTexture } from '../../three/textures';

interface TargetNode {
  mesh: THREE.Mesh;
  active: boolean;
  decoy: boolean;
  ttl: number;
  baseY: number;
}

export default function ReflexesGame({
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

    const curve = getLevelCurve(level, 307);
    const goalScore = 400 + level * 60;
    const ctx = createManagedThree(container, {
      fov: 46,
      bgHex: 0x0d1726,
      shadowRange: 14,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.4,
      hdriIntensity: 0.45,
      envIntensity: 1.25,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'concrete',
      y: -0.45,
      radius: 22,
      repeat: 6,
      tint: 0x3b485c,
      roughness: 0.68,
    });

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 0.4, 8.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.35 }),
    );
    floor.position.y = -0.2;
    scene.add(floor);

    const targetTex = createTargetTexture();
    const nodes: TargetNode[] = [];
    const geo = new THREE.CylinderGeometry(0.75, 0.82, 0.35, 24);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const m = new THREE.Mesh(
          geo,
          new THREE.MeshPhysicalMaterial({ map: targetTex, color: 0x334155, roughness: 0.25, clearcoat: 0.8 }),
        );
        m.position.set((c - 1.5) * 2.25, 0.1, (r - 1) * 2.25);
        m.userData.idx = nodes.length;
        scene.add(m);
        nodes.push({ mesh: m, active: false, decoy: false, ttl: 0, baseY: 0.1 });
      }
    }

    let score = 0;
    let combo = 0;
    let timer = Math.max(25, 48 - curve.t * 14);
    let spawnAcc = 0;
    let finished = false;
    const spawnInterval = Math.max(0.38, 0.95 - curve.t * 0.5);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || finished) return;
      const rect = container.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(nodes.map((n) => n.mesh));
      if (hits.length === 0) return;
      const node = nodes[hits[0].object.userData.idx as number];
      if (!node || !node.active) return;

      node.active = false;
      if (node.decoy) {
        combo = 0;
        score = Math.max(0, score - 80);
        buzzAudio.buzz();
      } else {
        combo++;
        score += 60 + combo * 15;
        buzzAudio.pop(combo);
        if (score >= goalScore && !finished) {
          finished = true;
          buzzAudio.win();
          onFinishRef.current({ won: true, score, statsLabel: `Réflexes éclairs ! Score ${score}` });
        }
      }
    };
    container.addEventListener('pointerdown', onPointerDown);

    camera.position.set(0, 7.6, 8.2);
    camera.lookAt(0, 0, 0.2);

    ctx.startLoop((dt) => {
      if (pausedRef.current || finished) return;
      timer -= dt;
      spawnAcc += dt;
      if (spawnAcc >= spawnInterval) {
        spawnAcc = 0;
        const inactive = nodes.filter((n) => !n.active);
        if (inactive.length > 0) {
          const pick = inactive[Math.floor(Math.random() * inactive.length)];
          pick.active = true;
          pick.decoy = Math.random() < 0.2 + curve.t * 0.14;
          pick.ttl = Math.max(0.75, 1.8 - curve.t * 0.85);
        }
      }

      for (const n of nodes) {
        const mat = n.mesh.material as THREE.MeshPhysicalMaterial;
        if (n.active) {
          n.ttl -= dt;
          if (n.ttl <= 0) {
            n.active = false;
            if (!n.decoy) combo = 0;
          }
          n.mesh.position.y = THREE.MathUtils.damp(n.mesh.position.y, 0.85, 14, dt);
          mat.color.setHex(n.decoy ? 0xef4444 : 0x00c2ff);
          mat.emissive.setHex(n.decoy ? 0x991b1b : 0x0055cc);
          mat.emissiveIntensity = 0.55;
        } else {
          n.mesh.position.y = THREE.MathUtils.damp(n.mesh.position.y, 0.08, 12, dt);
          mat.color.setHex(0x334155);
          mat.emissiveIntensity = 0;
        }
      }

      onHudRef.current({
        score,
        secondaryLabel: 'Objectif',
        secondaryValue: goalScore,
        combo,
        timerSeconds: timer,
        objectiveText: 'Frappez le bleu · Évitez le rouge',
      });

      if (timer <= 0 && !finished) {
        finished = true;
        const won = score >= goalScore;
        if (won) buzzAudio.win();
        else buzzAudio.lose();
        onFinishRef.current({ won, score, statsLabel: `${score}/${goalScore} points` });
      }
    });

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      targetTex.dispose();
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
