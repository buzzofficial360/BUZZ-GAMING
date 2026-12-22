import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createPbrMaterial } from '../../three/assetLoader';
import { createManagedThree } from '../../three/coreEngine';
import { bindResponsiveCameraFit } from '../../three/cameraFraming';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createParticleSystem } from '../../three/fxHelpers';
import {
  DAMES_SIZE,
  applyDamesMove,
  chooseAiDamesMove,
  countPieces,
  createInitialDamesBoard,
  getLegalDamesMoves,
  isDarkSquare,
  type DamesCell,
  type DamesMove,
} from './damesRules';

/** Builds a realistic turned wooden International Draughts piece via LatheGeometry. */
function buildTurnedPieceGeometry(isKing: boolean): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.39, 0.04),
    new THREE.Vector2(0.37, 0.09),
    new THREE.Vector2(0.39, 0.14),
    new THREE.Vector2(0.35, 0.19),
    new THREE.Vector2(0.29, 0.21),
    new THREE.Vector2(0.25, 0.19),
    new THREE.Vector2(0.18, 0.21),
    new THREE.Vector2(0.0, 0.20),
  ];
  if (isKing) {
    // Stacked double crown height for flying kings (dames)
    pts.length = 0;
    pts.push(
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.37, 0.0),
      new THREE.Vector2(0.40, 0.06),
      new THREE.Vector2(0.36, 0.14),
      new THREE.Vector2(0.40, 0.22),
      new THREE.Vector2(0.35, 0.30),
      new THREE.Vector2(0.39, 0.36),
      new THREE.Vector2(0.33, 0.42),
      new THREE.Vector2(0.24, 0.42),
      new THREE.Vector2(0.18, 0.39),
      new THREE.Vector2(0.0, 0.39)
    );
  }
  return new THREE.LatheGeometry(pts, 28);
}

function createBoardFrameTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3d2415';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.strokeStyle = '#c89d4e';
  ctx.lineWidth = 6;
  ctx.strokeRect(42, 42, 940, 940);

  // Classic International Draughts numbered notation along edges (1..50 / A..J)
  ctx.fillStyle = '#e6c88a';
  ctx.font = 'bold 26px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const letters = 'ABCDEFGHIJ';
  for (let i = 0; i < 10; i++) {
    const pos = 98 + i * 86;
    ctx.fillText(letters[i], pos, 24);
    ctx.fillText(letters[i], pos, 1000);
    ctx.fillText(String(10 - i), 22, pos);
    ctx.fillText(String(10 - i), 1002, pos);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function DamesGame({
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

    const curve = getLevelCurve(level, 111);
    const ctx = createManagedThree(container, {
      fov: 40,
      bgHex: 0x1b1512,
      shadowRange: 14,
      hdri: 'studio',
      hdriBackground: false,
      envIntensity: 1.0,
    });
    const { scene, camera } = ctx;
    let alive = true;

    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'wood',
      y: -0.68,
      radius: 22,
      repeat: 5,
      tint: 0x5c3e2b,
      roughness: 0.72,
    });

    const boardFrameTex = createBoardFrameTexture();
    const SQ = 0.96;
    const HALF = ((DAMES_SIZE - 1) * SQ) / 2;
    const boardSpan = DAMES_SIZE * SQ;
    const toWorld = (r: number, c: number) => ({
      x: c * SQ - HALF,
      z: r * SQ - HALF,
    });

    // Engraved walnut outer frame + brass corner brackets
    const frameMesh = new THREE.Mesh(
      new THREE.BoxGeometry(boardSpan + 1.45, 0.56, boardSpan + 1.45),
      new THREE.MeshStandardMaterial({ map: boardFrameTex, roughness: 0.38, metalness: 0.08 })
    );
    frameMesh.position.y = -0.34;
    frameMesh.receiveShadow = true;
    scene.add(frameMesh);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.9, roughness: 0.24 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.58, 0.45), brassMat);
        corner.position.set(sx * (boardSpan / 2 + 0.56), -0.33, sz * (boardSpan / 2 + 0.56));
        scene.add(corner);
      }
    }

    // PBR maple (light) & walnut (dark) squares
    const lightMat = createPbrMaterial('wood', {
      repeatX: 0.5,
      repeatY: 0.5,
      normalScale: 0.4,
      fallbackColor: 0xe6cda6,
      tint: 0xf4e1be,
      roughness: 0.42,
      anisotropy: ctx.maxAnisotropy,
      isAlive: () => alive,
    });
    const darkMat = createPbrMaterial('wood', {
      repeatX: 0.5,
      repeatY: 0.5,
      normalScale: 0.55,
      fallbackColor: 0x4b2b18,
      tint: 0x5c341f,
      roughness: 0.44,
      anisotropy: ctx.maxAnisotropy,
      isAlive: () => alive,
    });

    const tileGeo = new THREE.BoxGeometry(SQ, 0.14, SQ);
    const tileMeshes: THREE.Mesh[] = [];
    for (let r = 0; r < DAMES_SIZE; r++) {
      for (let c = 0; c < DAMES_SIZE; c++) {
        const dark = isDarkSquare(r, c);
        const tile = new THREE.Mesh(tileGeo, dark ? darkMat : lightMat);
        const { x, z } = toWorld(r, c);
        tile.position.set(x, -0.07, z);
        tile.receiveShadow = true;
        tile.userData = { r, c };
        tileMeshes.push(tile);
        scene.add(tile);
      }
    }

    const pawnGeo = buildTurnedPieceGeometry(false);
    const kingGeo = buildTurnedPieceGeometry(true);
    const whiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5ecd6,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
    const blackMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b1f26,
      roughness: 0.22,
      metalness: 0.08,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });

    const pieceGroup = new THREE.Group();
    const hlGroup = new THREE.Group();
    scene.add(pieceGroup, hlGroup);
    const particles = createParticleSystem(70, 0.22);
    scene.add(particles.group);

    let board: DamesCell[][] = createInitialDamesBoard();
    let legalMoves: DamesMove[] = getLegalDamesMoves(board, 1);
    let selected: [number, number] | null = null;
    let turn: 'player' | 'ai' = 'player';
    let aiTimer = 0;
    let finished = false;
    let score = 0;
    let capturesTotal = 0;

    // Animated hop tween state
    let animHop: {
      mesh: THREE.Group;
      path: Array<[number, number]>;
      step: number;
      t: number;
      onDone: () => void;
    } | null = null;

    const buildPieceMesh = (cell: DamesCell): THREE.Group => {
      const g = new THREE.Group();
      const isKing = Math.abs(cell) === 2;
      const body = new THREE.Mesh(isKing ? kingGeo : pawnGeo, cell > 0 ? whiteMat : blackMat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      if (isKing) {
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.042, 10, 24), brassMat);
        crown.rotation.x = Math.PI / 2;
        crown.position.y = 0.42;
        g.add(crown);
      }
      return g;
    };

    const rebuildPieces = () => {
      pieceGroup.clear();
      for (let r = 0; r < DAMES_SIZE; r++) {
        for (let c = 0; c < DAMES_SIZE; c++) {
          const v = board[r][c];
          if (v === 0) continue;
          const m = buildPieceMesh(v);
          const { x, z } = toWorld(r, c);
          m.position.set(x, 0.005, z);
          m.userData = { r, c };
          pieceGroup.add(m);
        }
      }
    };

    const rebuildHighlights = () => {
      hlGroup.clear();
      if (turn !== 'player' || animHop || finished) return;
      const mustCapture = legalMoves.some((m) => m.captures.length > 0);

      // Highlight pieces that can legally move (amber ring if mandatory capture!)
      const activeOrigins = new Set(legalMoves.map((m) => `${m.from[0]},${m.from[1]}`));
      if (selected) {
        const { x, z } = toWorld(selected[0], selected[1]);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.36, 0.47, 28),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 0.03, z);
        hlGroup.add(ring);

        const movesFromSel = legalMoves.filter(
          (m) => m.from[0] === selected![0] && m.from[1] === selected![1]
        );
        for (const m of movesFromSel) {
          const pos = toWorld(m.to[0], m.to[1]);
          const dot = new THREE.Mesh(
            new THREE.RingGeometry(0.16, 0.31, 24),
            new THREE.MeshBasicMaterial({
              color: m.captures.length > 0 ? 0xf59e0b : 0x22c55e,
              side: THREE.DoubleSide,
            })
          );
          dot.rotation.x = -Math.PI / 2;
          dot.position.set(pos.x, 0.032, pos.z);
          hlGroup.add(dot);
        }
      } else if (mustCapture) {
        for (const key of activeOrigins) {
          const [rr, cc] = key.split(',').map(Number);
          const pos = toWorld(rr, cc);
          const warn = new THREE.Mesh(
            new THREE.RingGeometry(0.36, 0.46, 24),
            new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
          );
          warn.rotation.x = -Math.PI / 2;
          warn.position.set(pos.x, 0.028, pos.z);
          hlGroup.add(warn);
        }
      }
    };

    const pushHud = (status?: string) => {
      const counts = countPieces(board);
      const maxCap = legalMoves[0]?.captures.length ?? 0;
      const capMsg =
        turn === 'player' && maxCap > 0
          ? `Prise obligatoire (${maxCap} pion${maxCap > 1 ? 's' : ''})`
          : undefined;
      onHudRef.current({
        score,
        secondaryLabel: 'Pions 10×10',
        secondaryValue: `Blancs ${counts.white} · Noirs ${counts.black}`,
        objectiveText: turn === 'player' ? 'À vous (Blancs)' : "Réflexion de l'IA...",
        statusText: status ?? capMsg,
      });
    };

    const executeMoveAnimated = (move: DamesMove, side: 'player' | 'ai') => {
      const mover = pieceGroup.children.find(
        (ch) => ch.userData.r === move.from[0] && ch.userData.c === move.from[1]
      ) as THREE.Group | undefined;

      const finishApply = () => {
        board = applyDamesMove(board, move);
        for (const [cr, cc] of move.captures) {
          const p = toWorld(cr, cc);
          particles.emit(new THREE.Vector3(p.x, 0.25, p.z), 8, side === 'player' ? 0xfacc15 : 0xef4444, 2.8, 0.42, -9);
        }
        if (side === 'player') {
          capturesTotal += move.captures.length;
          score += move.captures.length * 140 + (move.promotes ? 220 : 10);
          if (move.promotes) buzzAudio.boost();
          else if (move.captures.length > 0) buzzAudio.coin();
          else buzzAudio.click();
        } else {
          if (move.captures.length > 0) buzzAudio.hit(0.75);
          else buzzAudio.click();
        }

        rebuildPieces();
        const nextSide = side === 'player' ? -1 : 1;
        legalMoves = getLegalDamesMoves(board, nextSide);
        const counts = countPieces(board);

        if (legalMoves.length === 0 || counts.white === 0 || counts.black === 0) {
          finished = true;
          const won = side === 'player';
          if (won) buzzAudio.win();
          else buzzAudio.lose();
          onFinishRef.current({
            won,
            score: won ? score + 600 + counts.white * 50 : score,
            statsLabel: won
              ? `Victoire ! ${capturesTotal} captures · ${counts.white} restants`
              : `Défaite · ${counts.black} pions noirs restants`,
          });
          return;
        }

        turn = side === 'player' ? 'ai' : 'player';
        selected = null;
        if (turn === 'ai') aiTimer = 0.52;
        rebuildHighlights();
        pushHud(move.promotes ? (side === 'player' ? 'DAME !' : 'Dame noire') : undefined);
      };

      if (!mover || move.path.length < 2) {
        finishApply();
        return;
      }
      animHop = { mesh: mover, path: move.path, step: 0, t: 0, onDone: finishApply };
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || finished || turn !== 'player' || animHop) return;
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(tileMeshes);
      if (hits.length === 0) return;

      const r = hits[0].object.userData.r as number;
      const c = hits[0].object.userData.c as number;

      // If clicking a legal destination for the currently selected piece
      if (selected) {
        const chosen = legalMoves.find(
          (m) =>
            m.from[0] === selected![0] &&
            m.from[1] === selected![1] &&
            m.to[0] === r &&
            m.to[1] === c
        );
        if (chosen) {
          hlGroup.clear();
          executeMoveAnimated(chosen, 'player');
          return;
        }
      }

      // Otherwise select a piece that has at least one legal move under prise majoritaire
      const hasMove = legalMoves.some((m) => m.from[0] === r && m.from[1] === c);
      if (hasMove) {
        selected = [r, c];
        buzzAudio.click();
        rebuildHighlights();
      } else if (board[r][c] > 0 && legalMoves.some((m) => m.captures.length > 0)) {
        pushHud(`Prise majoritaire obligatoire ! (${legalMoves[0].captures.length} pions)`);
        buzzAudio.hit(0.4);
      }
    };
    container.addEventListener('pointerdown', onPointerDown);

    rebuildPieces();
    rebuildHighlights();
    pushHud('Dames Internationales 10×10 — 20 pions chacun');

    bindResponsiveCameraFit(
      ctx,
      new THREE.Box3(new THREE.Vector3(-5.65, -0.55, -5.65), new THREE.Vector3(5.65, 0.65, 5.65)),
      new THREE.Vector3(0, 1.08, 0.88),
      { padX: 0.08, padTop: 0.12, padBottom: 0.09 }
    );

    ctx.startLoop((dt) => {
      particles.update(dt);
      if (pausedRef.current || finished) return;

      if (animHop) {
        animHop.t += dt * 4.4;
        const fromSq = animHop.path[animHop.step];
        const toSq = animHop.path[animHop.step + 1];
        const p0 = toWorld(fromSq[0], fromSq[1]);
        const p1 = toWorld(toSq[0], toSq[1]);
        const u = Math.min(1, animHop.t);
        animHop.mesh.position.set(
          THREE.MathUtils.lerp(p0.x, p1.x, u),
          0.005 + Math.sin(u * Math.PI) * 0.72,
          THREE.MathUtils.lerp(p0.z, p1.z, u)
        );
        if (u >= 1) {
          animHop.step++;
          animHop.t = 0;
          if (animHop.step >= animHop.path.length - 1) {
            const done = animHop.onDone;
            animHop = null;
            done();
          }
        }
        return;
      }

      if (turn === 'ai') {
        aiTimer -= dt;
        if (aiTimer <= 0) {
          const best = chooseAiDamesMove(board, curve.aiSkill);
          if (best) {
            executeMoveAnimated(best, 'ai');
          } else {
            finished = true;
            buzzAudio.win();
            onFinishRef.current({ won: true, score: score + 600, statsLabel: "L'IA est bloquée : Victoire !" });
          }
        }
      }
    });

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      alive = false;
      boardFrameTex.dispose();
      pawnGeo.dispose();
      kingGeo.dispose();
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
