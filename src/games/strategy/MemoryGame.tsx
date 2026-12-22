import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve, seededRand } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createCardBackTexture, createMemoryFaceTexture } from '../../three/textures';

const SYMBOLS = ['⚡', '★', '◆', '▲', '●', '♣', '♥', '♦', '♠', '✿', '☾', '☀'];
const COLORS = ['#0077ff', '#e11d48', '#10b981', '#f59e0b', '#8b5cf6', '#0ea5e9', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#22c55e', '#dc2626'];

interface MemCard {
  pairId: number;
  mesh: THREE.Group;
  flipped: boolean;
  matched: boolean;
  angle: number;
}

export default function MemoryGame({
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

    const curve = getLevelCurve(level, 207);
    const rand = seededRand(curve.seed);
    const pairs = Math.min(12, 4 + Math.floor(level / 4));
    const totalCards = pairs * 2;
    const cols = pairs <= 4 ? 4 : pairs <= 6 ? 4 : 6;
    const rows = Math.ceil(totalCards / cols);

    const ctx = createManagedThree(container, {
      fov: 44,
      bgHex: 0x162032,
      shadowRange: 14,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.45,
      hdriIntensity: 0.42,
      envIntensity: 1.15,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'wood',
      y: -0.14,
      radius: 22,
      repeat: 6,
      tint: 0x624632,
      roughness: 0.62,
    });

    const backTex = createCardBackTexture('#0077ff');
    const faceTexs: THREE.CanvasTexture[] = [];
    const deck: number[] = [];
    for (let p = 0; p < pairs; p++) {
      faceTexs.push(createMemoryFaceTexture(SYMBOLS[p % SYMBOLS.length], COLORS[p % COLORS.length]));
      deck.push(p, p);
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    const cards: MemCard[] = [];
    const cW = 1.25;
    const cH = 1.48;
    const gap = 0.22;

    const backMat = new THREE.MeshPhysicalMaterial({ map: backTex, roughness: 0.25, clearcoat: 0.65 });
    const sideMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const cardGeo = new THREE.BoxGeometry(cW, 0.08, cH);

    for (let i = 0; i < totalCards; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const pairId = deck[i];
      const fMat = new THREE.MeshPhysicalMaterial({ map: faceTexs[pairId], roughness: 0.22, clearcoat: 0.65 });
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(cardGeo, [sideMat, sideMat, fMat, backMat, sideMat, sideMat]);
      mesh.castShadow = true;
      group.add(mesh);
      group.position.set(
        (c - (cols - 1) / 2) * (cW + gap),
        0.1,
        (r - (rows - 1) / 2) * (cH + gap),
      );
      group.rotation.z = Math.PI; // face down initially
      mesh.userData.cardIndex = i;
      scene.add(group);
      cards.push({ pairId, mesh: group, flipped: false, matched: false, angle: Math.PI });
    }

    const maxMoves = Math.max(pairs * 2 + 4, Math.floor(pairs * 3.4 - curve.t * pairs));
    let moves = 0;
    let matches = 0;
    let score = 0;
    let firstIdx: number | null = null;
    let secondIdx: number | null = null;
    let checkTimer = 0;
    let finished = false;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      if (finished || pausedRef.current || checkTimer > 0) return;
      const rect = container.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(cards.map((c) => c.mesh.children[0]));
      if (hits.length === 0) return;
      const idx = hits[0].object.userData.cardIndex as number;
      const card = cards[idx];
      if (!card || card.flipped || card.matched) return;

      card.flipped = true;
      buzzAudio.flip();
      if (firstIdx === null) {
        firstIdx = idx;
      } else {
        secondIdx = idx;
        moves++;
        checkTimer = 0.65;
      }
    };
    container.addEventListener('pointerdown', onPointerDown);

    camera.position.set(0, Math.max(8.2, rows * 2.45), Math.max(5.5, rows * 1.4));
    camera.lookAt(0, 0, 0);

    ctx.startLoop((dt) => {
      for (const c of cards) {
        const target = c.flipped || c.matched ? 0 : Math.PI;
        c.angle = THREE.MathUtils.damp(c.angle, target, 11, dt);
        c.mesh.rotation.z = c.angle;
        c.mesh.position.y = THREE.MathUtils.damp(c.mesh.position.y, c.matched ? -0.05 : c.flipped ? 0.35 : 0.1, 10, dt);
      }

      if (pausedRef.current || finished) return;
      if (checkTimer > 0) {
        checkTimer -= dt;
        if (checkTimer <= 0 && firstIdx !== null && secondIdx !== null) {
          const a = cards[firstIdx];
          const b = cards[secondIdx];
          if (a.pairId === b.pairId) {
            a.matched = true;
            b.matched = true;
            matches++;
            score += 180;
            buzzAudio.coin();
            if (matches >= pairs) {
              finished = true;
              buzzAudio.win();
              onFinishRef.current({ won: true, score: score + Math.max(0, maxMoves - moves) * 40, statsLabel: `${pairs} paires en ${moves} coups` });
            }
          } else {
            a.flipped = false;
            b.flipped = false;
            buzzAudio.bounce(0.6);
            if (moves >= maxMoves) {
              finished = true;
              buzzAudio.lose();
              onFinishRef.current({ won: false, score, statsLabel: `${matches}/${pairs} paires trouvées` });
            }
          }
          firstIdx = null;
          secondIdx = null;
        }
      }

      onHudRef.current({
        score,
        secondaryLabel: 'Paires',
        secondaryValue: `${matches}/${pairs}`,
        objectiveText: `Essais restants : ${Math.max(0, maxMoves - moves)}`,
      });
    });

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      backTex.dispose();
      faceTexs.forEach((t) => t.dispose());
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
