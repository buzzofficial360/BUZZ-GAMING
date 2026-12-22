import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createPbrMaterial, loadModelGltf } from '../../three/assetLoader';
import { createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { bindResponsiveCameraFit } from '../../three/cameraFraming';
import { createParticleSystem } from '../../three/fxHelpers';
import { buildChessPiece } from '../../three/sharedBuilders';
import { createCheckerTexture } from '../../three/textures';

function createChessFrameTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3b2416';
  g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = '#c8a15a';
  g.lineWidth = 4;
  g.strokeRect(46, 46, 932, 932);
  g.fillStyle = '#ebd29b';
  g.font = 'bold 28px serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const files = 'ABCDEFGH';
  for (let i = 0; i < 8; i++) {
    const p = 108 + i * 115.4;
    g.fillText(files[i], p, 24);
    g.fillText(files[i], p, 1000);
    g.fillText(String(8 - i), 24, p);
    g.fillText(String(8 - i), 1000, p);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type PieceType = 'P' | 'R' | 'N' | 'B' | 'Q' | 'K';
interface ChessUnit {
  id: number;
  type: PieceType;
  side: 'w' | 'b';
  r: number;
  c: number;
  hasMoved: boolean;
  mesh: THREE.Object3D;
}

const PIECE_VALUE: Record<PieceType, number> = { P: 10, N: 30, B: 32, R: 50, Q: 90, K: 900 };

const GLTF_PIECE_NAMES: Record<PieceType, string> = {
  P: 'piece_pawn',
  R: 'piece_rook',
  N: 'piece_knight',
  B: 'piece_bishop',
  Q: 'piece_queen',
  K: 'piece_king',
};

export default function EchecsGame({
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

    const curve = getLevelCurve(level, 202);
    let alive = true;
    const ctx = createManagedThree(container, {
      fov: 40,
      bgHex: 0x161412,
      shadowRange: 14,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.45,
      hdriIntensity: 0.42,
      envIntensity: 1.15,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(0x161412, 24, 52);

    // Rich walnut tabletop underneath the chess board
    const tableMat = createPbrMaterial('wood', {
      repeatX: 4,
      repeatY: 4,
      normalScale: 0.85,
      fallbackColor: 0x3b2618,
      tint: 0x8f674b,
      roughness: 0.72,
      anisotropy: ctx.maxAnisotropy,
      isAlive: () => alive,
    });
    const table = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 0.5, 48), tableMat);
    table.position.y = -0.68;
    table.receiveShadow = true;
    scene.add(table);

    const N = 8;
    const frameTex = createChessFrameTexture();
    frameTex.anisotropy = ctx.maxAnisotropy;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(N + 0.95, 0.42, N + 0.95),
      new THREE.MeshStandardMaterial({ map: frameTex, roughness: 0.4, metalness: 0.08 })
    );
    frame.position.y = -0.22;
    frame.receiveShadow = true;
    frame.castShadow = !isSoftwareGl;
    scene.add(frame);

    const topTex = createCheckerTexture(
      curve.tier % 2 === 0 ? '#2b3e52' : '#4a3222',
      curve.tier % 2 === 0 ? '#e5eef8' : '#efe3d1',
      8
    );
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(N, N),
      new THREE.MeshPhysicalMaterial({ map: topTex, roughness: 0.24, clearcoat: 0.65, clearcoatRoughness: 0.18 })
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.01;
    top.receiveShadow = true;
    scene.add(top);

    const particles = createParticleSystem(120, 0.24);
    scene.add(particles.group);

    const toWorld = (r: number, c: number) => ({ x: c - 3.5, z: r - 3.5 });
    const inBounds = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

    const units: ChessUnit[] = [];
    let uid = 1;
    // Cache templates from Poly Haven CC0 chess_set_1k.gltf once loaded
    const realTemplates: Partial<Record<`${'w' | 'b'}_${PieceType}`, THREE.Object3D>> = {};

    const createNormalizedPiece = (type: PieceType, side: 'w' | 'b'): THREE.Object3D => {
      const tpl = realTemplates[`${side}_${type}`];
      if (tpl) {
        const g = tpl.clone(true);
        if (side === 'b' && type === 'N') g.rotation.y = Math.PI;
        return g;
      }
      const mesh = buildChessPiece(type, side === 'w');
      mesh.scale.setScalar(0.82);
      if (side === 'b' && type === 'N') mesh.rotation.y = Math.PI;
      return mesh;
    };

    const spawn = (type: PieceType, side: 'w' | 'b', r: number, c: number) => {
      const mesh = createNormalizedPiece(type, side);
      const wp = toWorld(r, c);
      mesh.position.set(wp.x, 0.01, wp.z);
      scene.add(mesh);
      units.push({ id: uid++, type, side, r, c, hasMoved: false, mesh });
    };

    const backRank: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
    for (let c = 0; c < 8; c++) {
      spawn(backRank[c], 'b', 0, c);
      spawn('P', 'b', 1, c);
      spawn('P', 'w', 6, c);
      spawn(backRank[c], 'w', 7, c);
    }

    // Load REAL museum-grade Poly Haven CC0 wooden chess set & swap all 32 pieces seamlessly!
    void loadModelGltf('chess_set')
      .then((gltf) => {
        if (!alive) return;
        const suffixes: Record<PieceType, string> = {
          P: '_01',
          R: '_01',
          N: '_01',
          B: '_01',
          Q: '',
          K: '',
        };
        for (const side of ['w', 'b'] as const) {
          const colorWord = side === 'w' ? 'white' : 'black';
          for (const type of ['P', 'R', 'N', 'B', 'Q', 'K'] as PieceType[]) {
            const nodeName = `${GLTF_PIECE_NAMES[type]}_${colorWord}${suffixes[type]}`;
            const found = gltf.scene.getObjectByName(nodeName);
            if (!found) continue;
            const clone = found.clone(true);
            clone.traverse((o) => {
              if ((o as THREE.Mesh).isMesh) {
                o.castShadow = !isSoftwareGl;
                o.receiveShadow = true;
              }
            });
            // Reset transform and normalize piece height based on real chess ratios
            clone.position.set(0, 0, 0);
            clone.rotation.set(0, 0, 0);
            clone.scale.set(1, 1, 1);
            clone.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(clone);
            const size = new THREE.Vector3();
            box.getSize(size);
            const targetH: Record<PieceType, number> = { P: 0.9, R: 1.08, N: 1.18, B: 1.28, Q: 1.44, K: 1.58 };
            const s = size.y > 0.001 ? targetH[type] / size.y : 16;
            clone.scale.setScalar(s);
            clone.updateMatrixWorld(true);
            const sBox = new THREE.Box3().setFromObject(clone);
            const sCenter = new THREE.Vector3();
            sBox.getCenter(sCenter);
            const wrap = new THREE.Group();
            clone.position.set(-sCenter.x, -sBox.min.y, -sCenter.z);
            wrap.add(clone);
            realTemplates[`${side}_${type}`] = wrap;
          }
        }
        // Swap existing pieces on the board
        for (const u of units) {
          const tpl = realTemplates[`${u.side}_${u.type}`];
          if (!tpl) continue;
          const oldPos = u.mesh.position.clone();
          scene.remove(u.mesh);
          const next = tpl.clone(true);
          if (u.side === 'b' && u.type === 'N') next.rotation.y = Math.PI;
          next.position.copy(oldPos);
          scene.add(next);
          u.mesh = next;
        }
      })
      .catch(() => {
        // Fallback procedural sculpted pieces remain visible
      });

    const hlGroup = new THREE.Group();
    scene.add(hlGroup);
    const hlGeo = new THREE.RingGeometry(0.28, 0.44, 24);
    hlGeo.rotateX(-Math.PI / 2);
    const hlMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff, side: THREE.DoubleSide });
    const selMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });

    const unitAt = (r: number, c: number) => units.find((u) => u.r === r && u.c === c) || null;

    const getPseudoMoves = (u: ChessUnit, includeCastle = true): Array<{ r: number; c: number; cap: ChessUnit | null; castleRook?: { rook: ChessUnit; toC: number } }> => {
      const res: Array<{ r: number; c: number; cap: ChessUnit | null; castleRook?: { rook: ChessUnit; toC: number } }> = [];
      const addSlide = (dirs: Array<[number, number]>) => {
        for (const [dr, dc] of dirs) {
          let nr = u.r + dr;
          let nc = u.c + dc;
          while (inBounds(nr, nc)) {
            const occ = unitAt(nr, nc);
            if (!occ) {
              res.push({ r: nr, c: nc, cap: null });
            } else {
              if (occ.side !== u.side) res.push({ r: nr, c: nc, cap: occ });
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      };

      if (u.type === 'P') {
        const dir = u.side === 'w' ? -1 : 1;
        const startRow = u.side === 'w' ? 6 : 1;
        if (inBounds(u.r + dir, u.c) && !unitAt(u.r + dir, u.c)) {
          res.push({ r: u.r + dir, c: u.c, cap: null });
          if (u.r === startRow && !unitAt(u.r + dir * 2, u.c)) {
            res.push({ r: u.r + dir * 2, c: u.c, cap: null });
          }
        }
        for (const dc of [-1, 1]) {
          if (inBounds(u.r + dir, u.c + dc)) {
            const occ = unitAt(u.r + dir, u.c + dc);
            if (occ && occ.side !== u.side) res.push({ r: u.r + dir, c: u.c + dc, cap: occ });
            else if (
              !occ &&
              enPassantTarget &&
              enPassantTarget.r === u.r + dir &&
              enPassantTarget.c === u.c + dc &&
              enPassantTarget.victim.side !== u.side
            ) {
              res.push({ r: u.r + dir, c: u.c + dc, cap: enPassantTarget.victim });
            }
          }
        }
      } else if (u.type === 'N') {
        for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
          const nr = u.r + dr;
          const nc = u.c + dc;
          if (!inBounds(nr, nc)) continue;
          const occ = unitAt(nr, nc);
          if (!occ || occ.side !== u.side) res.push({ r: nr, c: nc, cap: occ });
        }
      } else if (u.type === 'B') {
        addSlide([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
      } else if (u.type === 'R') {
        addSlide([[-1, 0], [1, 0], [0, -1], [0, 1]]);
      } else if (u.type === 'Q') {
        addSlide([[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]);
      } else if (u.type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = u.r + dr;
            const nc = u.c + dc;
            if (!inBounds(nr, nc)) continue;
            const occ = unitAt(nr, nc);
            if (!occ || occ.side !== u.side) res.push({ r: nr, c: nc, cap: occ });
          }
        }
        // Kingside / queenside castling when king and rook haven't moved and path is clear & safe
        if (includeCastle && !u.hasMoved && !isInCheck(u.side)) {
          const backRow = u.side === 'w' ? 7 : 0;
          if (u.r === backRow && u.c === 4) {
            const rookK = unitAt(backRow, 7);
            if (rookK && rookK.type === 'R' && rookK.side === u.side && !rookK.hasMoved && !unitAt(backRow, 5) && !unitAt(backRow, 6)) {
              if (!isSquareAttacked(backRow, 5, u.side === 'w' ? 'b' : 'w') && !isSquareAttacked(backRow, 6, u.side === 'w' ? 'b' : 'w')) {
                res.push({ r: backRow, c: 6, cap: null, castleRook: { rook: rookK, toC: 5 } });
              }
            }
            const rookQ = unitAt(backRow, 0);
            if (rookQ && rookQ.type === 'R' && rookQ.side === u.side && !rookQ.hasMoved && !unitAt(backRow, 1) && !unitAt(backRow, 2) && !unitAt(backRow, 3)) {
              if (!isSquareAttacked(backRow, 3, u.side === 'w' ? 'b' : 'w') && !isSquareAttacked(backRow, 2, u.side === 'w' ? 'b' : 'w')) {
                res.push({ r: backRow, c: 2, cap: null, castleRook: { rook: rookQ, toC: 3 } });
              }
            }
          }
        }
      }
      return res;
    };

    const isSquareAttacked = (r: number, c: number, bySide: 'w' | 'b'): boolean => {
      for (const u of units) {
        if (u.side !== bySide) continue;
        if (u.type === 'P') {
          const dir = bySide === 'w' ? -1 : 1;
          if (u.r + dir === r && Math.abs(u.c - c) === 1) return true;
        } else {
          const pMoves = getPseudoMoves(u, false);
          if (pMoves.some((m) => m.r === r && m.c === c)) return true;
        }
      }
      return false;
    };

    const isInCheck = (side: 'w' | 'b'): boolean => {
      const king = units.find((u) => u.side === side && u.type === 'K');
      if (!king) return false;
      return isSquareAttacked(king.r, king.c, side === 'w' ? 'b' : 'w');
    };

    // Strict legal move filter: never allows leaving own king in check
    const getMoves = (u: ChessUnit) => {
      const pseudo = getPseudoMoves(u, true);
      const legal: typeof pseudo = [];
      const origR = u.r;
      const origC = u.c;
      for (const m of pseudo) {
        const capIdx = m.cap ? units.indexOf(m.cap) : -1;
        if (capIdx >= 0) units.splice(capIdx, 1);
        u.r = m.r;
        u.c = m.c;
        const safe = !isInCheck(u.side);
        u.r = origR;
        u.c = origC;
        if (capIdx >= 0 && m.cap) units.splice(capIdx, 0, m.cap);
        if (safe) legal.push(m);
      }
      return legal;
    };

    const hasAnyLegalMove = (side: 'w' | 'b'): boolean =>
      units.some((u) => u.side === side && getMoves(u).length > 0);

    let selected: ChessUnit | null = null;
    let legalMoves: Array<{ r: number; c: number; cap: ChessUnit | null; castleRook?: { rook: ChessUnit; toC: number } }> = [];
    let enPassantTarget: { r: number; c: number; victim: ChessUnit } | null = null;
    let turn: 'w' | 'b' = 'w';
    let score = 0;
    let aiTimer = 0;
    let finished = false;
    let statusBanner = 'À vous (Blancs)';

    const rebuildHl = () => {
      while (hlGroup.children.length > 0) hlGroup.remove(hlGroup.children[0]);
      if (selected) {
        const wp = toWorld(selected.r, selected.c);
        const s = new THREE.Mesh(hlGeo, selMat);
        s.position.set(wp.x, 0.03, wp.z);
        hlGroup.add(s);
      }
      for (const m of legalMoves) {
        const wp = toWorld(m.r, m.c);
        const h = new THREE.Mesh(hlGeo, hlMat);
        h.position.set(wp.x, 0.03, wp.z);
        hlGroup.add(h);
      }
    };

    const doMove = (
      u: ChessUnit,
      tr: number,
      tc: number,
      cap: ChessUnit | null,
      castleRook?: { rook: ChessUnit; toC: number }
    ) => {
      if (cap) {
        const idx = units.indexOf(cap);
        if (idx >= 0) {
          units.splice(idx, 1);
          scene.remove(cap.mesh);
        }
        const wp = toWorld(tr, tc);
        particles.emit(new THREE.Vector3(wp.x, 0.5, wp.z), 12, 0xfacc15, 4.5, 0.4, -7);
        if (u.side === 'w') score += PIECE_VALUE[cap.type] * 10;
        buzzAudio.pop(2);
      } else {
        buzzAudio.hit(0.65);
      }
      const prevR = u.r;
      u.r = tr;
      u.c = tc;
      u.hasMoved = true;
      // Track en passant eligibility on two-square pawn advances
      enPassantTarget =
        u.type === 'P' && Math.abs(tr - prevR) === 2
          ? { r: (prevR + tr) / 2, c: tc, victim: u }
          : null;
      if (castleRook) {
        castleRook.rook.c = castleRook.toC;
        castleRook.rook.hasMoved = true;
        if (u.side === 'w') score += 60;
      }
      if (u.type === 'P' && ((u.side === 'w' && tr === 0) || (u.side === 'b' && tr === 7))) {
        scene.remove(u.mesh);
        u.type = 'Q';
        u.mesh = createNormalizedPiece('Q', u.side);
        const wp = toWorld(tr, tc);
        u.mesh.position.set(wp.x, 0.01, wp.z);
        scene.add(u.mesh);
        if (u.side === 'w') score += 150;
      }
      selected = null;
      legalMoves = [];
      rebuildHl();
      turn = turn === 'w' ? 'b' : 'w';

      // Check real check / checkmate / stalemate
      const nextInCheck = isInCheck(turn);
      const nextHasMove = hasAnyLegalMove(turn);
      if (!nextHasMove) {
        finished = true;
        if (nextInCheck) {
          const playerWon = turn === 'b';
          if (playerWon) {
            buzzAudio.win();
            onFinishRef.current({ won: true, score: score + 700, statsLabel: 'ÉCHEC ET MAT ! Victoire.' });
          } else {
            buzzAudio.lose();
            onFinishRef.current({ won: false, score, statsLabel: 'Échec et mat…' });
          }
        } else {
          onFinishRef.current({ won: false, score: score + 150, statsLabel: 'PAT (partie nulle).' });
        }
        return;
      }
      statusBanner = nextInCheck
        ? (turn === 'w' ? 'ÉCHEC à votre Roi !' : 'ÉCHEC !')
        : (turn === 'w' ? 'À vous (Blancs)' : 'IA…');
      if (turn === 'b') aiTimer = 0.55;
    };

    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const ndc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      if (finished || pausedRef.current || turn !== 'w') return;
      const rect = container.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, hit)) return;
      const c = Math.floor(hit.x + 4);
      const r = Math.floor(hit.z + 4);
      if (!inBounds(r, c)) return;

      const mv = legalMoves.find((m) => m.r === r && m.c === c);
      if (selected && mv) {
        doMove(selected, mv.r, mv.c, mv.cap, mv.castleRook);
        return;
      }
      const clicked = unitAt(r, c);
      if (clicked && clicked.side === 'w') {
        selected = clicked;
        legalMoves = getMoves(clicked);
        buzzAudio.click();
        rebuildHl();
      }
    };
    container.addEventListener('pointerdown', onPointerDown);

    bindResponsiveCameraFit(
      ctx,
      new THREE.Box3(new THREE.Vector3(-4.6, -0.45, -4.6), new THREE.Vector3(4.6, 1.72, 4.6)),
      new THREE.Vector3(0, 1.05, 0.92),
      { padX: 0.08, padTop: 0.12, padBottom: 0.09 }
    );

    ctx.startLoop((dt) => {
      particles.update(dt);
      for (const u of units) {
        const wp = toWorld(u.r, u.c);
        u.mesh.position.x = THREE.MathUtils.damp(u.mesh.position.x, wp.x, 11, dt);
        u.mesh.position.z = THREE.MathUtils.damp(u.mesh.position.z, wp.z, 11, dt);
        u.mesh.position.y = THREE.MathUtils.damp(u.mesh.position.y, selected === u ? 0.34 : 0.01, 12, dt);
      }

      if (pausedRef.current || finished) return;
      if (turn === 'b') {
        aiTimer -= dt;
        if (aiTimer <= 0) {
          const all: Array<{ u: ChessUnit; r: number; c: number; cap: ChessUnit | null; castleRook?: { rook: ChessUnit; toC: number }; val: number }> = [];
          for (const u of units) {
            if (u.side !== 'b') continue;
            for (const m of getMoves(u)) {
              const val = (m.cap ? PIECE_VALUE[m.cap.type] * 2.2 : 0) + (3.5 - Math.abs(m.c - 3.5)) * 1.4 + (m.r - u.r) * 0.8 + Math.random() * (1 - curve.aiSkill) * 24;
              all.push({ u, ...m, val });
            }
          }
          all.sort((a, b) => b.val - a.val);
          if (all.length > 0) {
            doMove(all[0].u, all[0].r, all[0].c, all[0].cap, all[0].castleRook);
          } else {
            finished = true;
            buzzAudio.win();
            onFinishRef.current({ won: true, score: score + 650, statsLabel: 'Échec et mat !' });
          }
        }
      }

      onHudRef.current({
        score,
        secondaryLabel: 'Pièces',
        secondaryValue: `${units.filter((u) => u.side === 'w').length} vs ${units.filter((u) => u.side === 'b').length}`,
        statusText: statusBanner,
      });
    });

    return () => {
      alive = false;
      container.removeEventListener('pointerdown', onPointerDown);
      frameTex.dispose();
      topTex.dispose();
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
