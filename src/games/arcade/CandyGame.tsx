import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { bindResponsiveCameraFit } from '../../three/cameraFraming';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createParticleSystem } from '../../three/fxHelpers';

const CANDY_COLORS = [0xec4899, 0x06b6d4, 0xf59e0b, 0x10b981, 0x8b5cf6, 0xef4444];
const N = 7;

type SpecialKind = 'none' | 'striped-h' | 'striped-v' | 'bomb';

interface CellData {
  color: number; // -1 empty, 0..5 candy color
  special: SpecialKind;
  ice: number; // 0 none, 1 frosted ice tile to break
  mesh: THREE.Group | null;
}

function buildCandyGeometries(): THREE.BufferGeometry[] {
  // 0: Faceted heart (ExtrudeGeometry)
  const heart = new THREE.Shape();
  heart.moveTo(0, -0.26);
  heart.bezierCurveTo(-0.34, -0.05, -0.36, 0.28, -0.15, 0.28);
  heart.bezierCurveTo(-0.04, 0.28, 0, 0.16, 0, 0.12);
  heart.bezierCurveTo(0, 0.16, 0.04, 0.28, 0.15, 0.28);
  heart.bezierCurveTo(0.36, 0.28, 0.34, -0.05, 0, -0.26);
  const heartGeo = new THREE.ExtrudeGeometry(heart, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  heartGeo.center();
  heartGeo.rotateX(-Math.PI / 2);

  // 1: Glossy macaron / bonbon dome (LatheGeometry)
  const dropGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, -0.24),
      new THREE.Vector2(0.28, -0.2),
      new THREE.Vector2(0.36, -0.06),
      new THREE.Vector2(0.33, 0.08),
      new THREE.Vector2(0.22, 0.22),
      new THREE.Vector2(0, 0.28),
    ],
    22
  );

  // 2: Glazed ring donut
  const donutGeo = new THREE.TorusGeometry(0.25, 0.14, 14, 24);
  donutGeo.rotateX(Math.PI / 2);

  // 3: 5-point star sweet
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? 0.37 : 0.18;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const starGeo = new THREE.ExtrudeGeometry(star, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  starGeo.center();
  starGeo.rotateX(-Math.PI / 2);

  // 4: Cushion crystal gem
  const crystalGeo = new THREE.OctahedronGeometry(0.36, 0);
  crystalGeo.scale(1.0, 0.72, 1.0);

  // 5: Rounded berry pill
  const berryGeo = new THREE.DodecahedronGeometry(0.33, 0);

  return [heartGeo, dropGeo, donutGeo, starGeo, crystalGeo, berryGeo];
}

export default function CandyGame({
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

    const curve = getLevelCurve(level, 301);
    const numColors = 6; // All 6 vibrant candy colors active for richer cascades & color bombs
    const targetScore = level <= 1 ? 5000 : Math.min(10000, 5000 + (level - 1) * 250);
    const maxMoves = Math.max(18, 28 - Math.floor(curve.t * 6));

    const ctx = createManagedThree(container, {
      fov: 42,
      bgHex: 0x79c6f8,
      shadowRange: 14,
      hdri: 'day_sky',
      hdriBackground: true,
      hdriBlur: 0.04,
      envIntensity: 1.25,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(0x9bd7fb, 20, 48);
    let alive = true;

    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'grass',
      y: -0.62,
      radius: 30,
      repeat: 7,
      tint: 0x8be29a,
      roughness: 0.88,
    });

    // Joyful sunlit Candy Land background hills, giant lollipops & candy canes
    const hillMatA = new THREE.MeshStandardMaterial({ color: 0x6ee7a8, roughness: 0.82 });
    const hillMatB = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.78 });
    const frostingMat = new THREE.MeshPhysicalMaterial({ color: 0xfff5f9, roughness: 0.25, clearcoat: 0.65 });
    const stickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const hillPositions: Array<[number, number, number, number, boolean]> = [
      [-9.5, -1.6, -8.5, 5.2, true],
      [9.5, -1.8, -8.2, 5.6, false],
      [-11.5, -1.5, -1.2, 4.4, false],
      [11.5, -1.5, -1.5, 4.5, true],
      [0, -2.1, -11.5, 6.2, true],
    ];
    for (const [hx, hy, hz, hr, isGreen] of hillPositions) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(hr, 22, 14), isGreen ? hillMatA : hillMatB);
      hill.scale.set(1.25, 0.52, 1.0);
      hill.position.set(hx, hy, hz);
      const icing = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.72, 18, 10), frostingMat);
      icing.scale.set(1.2, 0.28, 1.0);
      icing.position.set(hx, hy + hr * 0.36, hz);
      scene.add(hill, icing);
    }

    // Giant glossy lollipops framing the board
    const lolliColors = [0xec4899, 0x06b6d4, 0xf59e0b, 0x8b5cf6];
    const lolliCoords: Array<[number, number, number]> = [
      [-6.0, -0.6, -3.5],
      [6.1, -0.6, -3.2],
      [-5.8, -0.6, 2.2],
      [5.9, -0.6, 2.4],
    ];
    lolliCoords.forEach(([lx, ly, lz], idx) => {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.2, 10), stickMat);
      stick.position.set(lx, ly + 2.1, lz);
      const swirl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.05, 0.28, 22),
        new THREE.MeshPhysicalMaterial({ color: lolliColors[idx % lolliColors.length], roughness: 0.12, clearcoat: 1.0 })
      );
      swirl.rotation.x = Math.PI / 2;
      swirl.position.set(lx, ly + 4.2, lz);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.11, 10, 22),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      ring.position.set(lx, ly + 4.2, lz + 0.16);
      scene.add(stick, swirl, ring);
    });

    // Floating puffy sugar clouds
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    for (const [cx, cy, cz] of [[-7, 5.5, -13], [6.5, 6.2, -14], [0, 7.0, -16]]) {
      for (const ox of [-1.0, 0, 1.0]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(ox === 0 ? 1.25 : 0.92, 12, 10), cloudMat);
        puff.position.set(cx + ox, cy + (ox === 0 ? 0.25 : 0), cz);
        scene.add(puff);
      }
    }

    const spacing = 1.06;
    const traySpan = N * spacing + 0.72;
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(traySpan, 0.36, traySpan),
      new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.22, metalness: 0.08, clearcoat: 0.9 })
    );
    tray.position.y = -0.3;
    tray.receiveShadow = true;
    const trayInner = new THREE.Mesh(
      new THREE.BoxGeometry(traySpan - 0.3, 0.34, traySpan - 0.3),
      new THREE.MeshPhysicalMaterial({ color: 0xfff7fb, roughness: 0.28, clearcoat: 0.6 })
    );
    trayInner.position.y = -0.26;
    scene.add(tray, trayInner);

    const tileGeo = new THREE.BoxGeometry(spacing * 0.94, 0.08, spacing * 0.94);
    const tileMatA = new THREE.MeshStandardMaterial({ color: 0xf4f0ff, roughness: 0.38 });
    const tileMatB = new THREE.MeshStandardMaterial({ color: 0xe3dcf8, roughness: 0.38 });
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.62,
      clearcoat: 1.0,
    });

    const toWorld = (r: number, c: number) => ({
      x: (c - (N - 1) / 2) * spacing,
      z: (r - (N - 1) / 2) * spacing,
    });

    const iceMeshes: Array<Array<THREE.Mesh | null>> = Array.from({ length: N }, () => Array(N).fill(null));
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const wp = toWorld(r, c);
        const tile = new THREE.Mesh(tileGeo, (r + c) % 2 === 0 ? tileMatA : tileMatB);
        tile.position.set(wp.x, -0.09, wp.z);
        tile.receiveShadow = true;
        scene.add(tile);
      }
    }

    const geos = buildCandyGeometries();
    const bombGeo = new THREE.IcosahedronGeometry(0.36, 1);
    const stripeGeo = new THREE.TorusGeometry(0.41, 0.055, 8, 20);
    stripeGeo.rotateX(Math.PI / 2);

    const mats = CANDY_COLORS.map(
      (c) =>
        new THREE.MeshPhysicalMaterial({
          color: c,
          roughness: 0.11,
          metalness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
        })
    );
    const bombMat = new THREE.MeshPhysicalMaterial({
      color: 0x00d9ff,
      emissive: 0x0077ff,
      emissiveIntensity: 0.85,
      metalness: 0.85,
      roughness: 0.1,
      clearcoat: 1.0,
    });
    const stripeRingMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const board: CellData[][] = Array.from({ length: N }, () =>
      Array.from({ length: N }, () => ({ color: 0, special: 'none', ice: 0, mesh: null }))
    );

    const gemGroup = new THREE.Group();
    scene.add(gemGroup);
    const particles = createParticleSystem(120, 0.18);
    scene.add(particles.group);

    const makeCandyGroup = (color: number, special: SpecialKind): THREE.Group => {
      const g = new THREE.Group();
      if (special === 'bomb') {
        const b = new THREE.Mesh(bombGeo, bombMat);
        b.castShadow = true;
        const r1 = new THREE.Mesh(stripeGeo, stripeRingMat);
        const r2 = new THREE.Mesh(stripeGeo, stripeRingMat);
        r2.rotation.x = Math.PI / 2;
        g.add(b, r1, r2);
        return g;
      }
      const m = new THREE.Mesh(geos[color % geos.length], mats[color % mats.length]);
      m.castShadow = true;
      g.add(m);
      if (special === 'striped-h' || special === 'striped-v') {
        const ring = new THREE.Mesh(stripeGeo, stripeRingMat);
        ring.rotation.z = special === 'striped-h' ? 0 : Math.PI / 2;
        ring.rotation.y = special === 'striped-h' ? 0 : Math.PI / 2;
        g.add(ring);
      }
      return g;
    };

    const spawnCandy = (r: number, c: number, color: number, special: SpecialKind = 'none', yOffset = 0.34) => {
      const g = makeCandyGroup(color, special);
      const wp = toWorld(r, c);
      g.position.set(wp.x, yOffset, wp.z);
      gemGroup.add(g);
      board[r][c].color = color;
      board[r][c].special = special;
      board[r][c].mesh = g;
    };

    // Initial board with zero starting matches + frosted ice tiles on higher levels
    const iceTargetCount = level >= 2 ? Math.min(12, 2 + Math.floor(level / 2)) : 0;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        let t = Math.floor(Math.random() * numColors);
        while (
          (c >= 2 && board[r][c - 1].color === t && board[r][c - 2].color === t) ||
          (r >= 2 && board[r - 1][c].color === t && board[r - 2][c].color === t)
        ) {
          t = (t + 1) % numColors;
        }
        spawnCandy(r, c, t, 'none', 0.34);
      }
    }
    let placedIce = 0;
    for (let r = 2; r < N - 1 && placedIce < iceTargetCount; r++) {
      for (let c = 1; c < N - 1 && placedIce < iceTargetCount; c++) {
        if ((r + c) % 2 === 0) {
          board[r][c].ice = 1;
          const im = new THREE.Mesh(new THREE.BoxGeometry(spacing * 0.9, 0.14, spacing * 0.9), iceMat);
          const wp = toWorld(r, c);
          im.position.set(wp.x, 0.01, wp.z);
          scene.add(im);
          iceMeshes[r][c] = im;
          placedIce++;
        }
      }
    }

    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.54, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.visible = false;
    scene.add(selRing);

    let selected: [number, number] | null = null;
    let dragStart: [number, number] | null = null;
    let score = 0;
    let moves = 0;
    let combo = 0;
    let busy = false;
    let finished = false;
    let idleTime = 0;
    let hintPair: Array<[number, number]> | null = null;
    const timers: number[] = [];

    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (alive && !finished) fn();
      }, ms);
      timers.push(id);
    };

    interface MatchGroup {
      cells: Array<[number, number]>;
      orientation: 'h' | 'v';
      color: number;
    }

    const findMatchGroups = (): MatchGroup[] => {
      const groups: MatchGroup[] = [];
      for (let r = 0; r < N; r++) {
        let run = 1;
        for (let c = 1; c <= N; c++) {
          if (c < N && board[r][c].color >= 0 && board[r][c].color === board[r][c - 1].color && board[r][c].special !== 'bomb') {
            run++;
          } else {
            if (run >= 3 && board[r][c - 1].color >= 0) {
              const cells: Array<[number, number]> = [];
              for (let k = c - run; k < c; k++) cells.push([r, k]);
              groups.push({ cells, orientation: 'h', color: board[r][c - 1].color });
            }
            run = 1;
          }
        }
      }
      for (let c = 0; c < N; c++) {
        let run = 1;
        for (let r = 1; r <= N; r++) {
          if (r < N && board[r][c].color >= 0 && board[r][c].color === board[r - 1][c].color && board[r][c].special !== 'bomb') {
            run++;
          } else {
            if (run >= 3 && board[r - 1][c].color >= 0) {
              const cells: Array<[number, number]> = [];
              for (let k = r - run; k < r; k++) cells.push([k, c]);
              groups.push({ cells, orientation: 'v', color: board[r - 1][c].color });
            }
            run = 1;
          }
        }
      }
      return groups;
    };

    const swapCells = (r1: number, c1: number, r2: number, c2: number) => {
      const a = board[r1][c1];
      const b = board[r2][c2];
      const tmpColor = a.color;
      const tmpSpec = a.special;
      const tmpMesh = a.mesh;
      a.color = b.color;
      a.special = b.special;
      a.mesh = b.mesh;
      b.color = tmpColor;
      b.special = tmpSpec;
      b.mesh = tmpMesh;
    };

    const findValidMove = (): Array<[number, number]> | null => {
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          for (const [dr, dc] of [[0, 1], [1, 0]]) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= N || nc >= N) continue;
            if (board[r][c].special === 'bomb' || board[nr][nc].special === 'bomb') {
              return [[r, c], [nr, nc]];
            }
            swapCells(r, c, nr, nc);
            const has = findMatchGroups().length > 0;
            swapCells(r, c, nr, nc);
            if (has) return [[r, c], [nr, nc]];
          }
        }
      }
      return null;
    };

    const shuffleBoard = () => {
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (board[r][c].special === 'bomb') continue;
          if (board[r][c].mesh) gemGroup.remove(board[r][c].mesh!);
          let t = Math.floor(Math.random() * numColors);
          while (
            (c >= 2 && board[r][c - 1].color === t && board[r][c - 2].color === t) ||
            (r >= 2 && board[r - 1][c].color === t && board[r - 2][c].color === t)
          ) {
            t = (t + 1) % numColors;
          }
          spawnCandy(r, c, t, board[r][c].special, 0.9);
        }
      }
      buzzAudio.boost();
    };

    const clearIceAt = (r: number, c: number) => {
      if (board[r][c].ice > 0) {
        board[r][c].ice = 0;
        const im = iceMeshes[r][c];
        if (im) {
          scene.remove(im);
          iceMeshes[r][c] = null;
        }
        const wp = toWorld(r, c);
        particles.emit(new THREE.Vector3(wp.x, 0.2, wp.z), 6, 0x7dd3fc, 2.8, 0.38, -8);
        score += 75;
      }
    };

    const remainingIce = () => {
      let cnt = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cnt += board[r][c].ice;
      return cnt;
    };

    const finishCheck = () => {
      const iceLeft = remainingIce();
      if (score >= targetScore && iceLeft === 0 && !finished) {
        finished = true;
        buzzAudio.win();
        onFinishRef.current({
          won: true,
          score: score + (maxMoves - moves) * 250,
          statsLabel: `Objectif atteint ! Bonus coups : +${(maxMoves - moves) * 250}`,
        });
        return true;
      }
      if (moves >= maxMoves && !finished) {
        finished = true;
        buzzAudio.lose();
        onFinishRef.current({
          won: false,
          score,
          statsLabel: iceLeft > 0 ? `${iceLeft} glace(s) restante(s)` : `${score}/${targetScore} points`,
        });
        return true;
      }
      return false;
    };

    const resolveCascades = (extraToClear?: Set<string>) => {
      const groups = findMatchGroups();
      const toClear = new Set<string>(extraToClear ? Array.from(extraToClear) : []);
      const spawnSpecials: Array<{ r: number; c: number; color: number; kind: SpecialKind }> = [];

      for (const g of groups) {
        g.cells.forEach(([r, c]) => toClear.add(`${r},${c}`));
        if (g.cells.length >= 5) {
          const mid = g.cells[Math.floor(g.cells.length / 2)];
          spawnSpecials.push({ r: mid[0], c: mid[1], color: g.color, kind: 'bomb' });
          score += 1000;
        } else if (g.cells.length === 4) {
          // Match 4 spawns a powerful Color Bomb (clears an entire color on swap!)
          const mid = g.cells[1];
          spawnSpecials.push({ r: mid[0], c: mid[1], color: g.color, kind: 'bomb' });
          score += 400;
        }
      }

      if (toClear.size === 0) {
        busy = false;
        combo = 0;
        hintPair = findValidMove();
        if (!hintPair) {
          shuffleBoard();
          hintPair = findValidMove();
        }
        finishCheck();
        return;
      }

      // Chain-trigger striped candies AND hit bombs inside toClear
      const queue = Array.from(toClear);
      while (queue.length > 0) {
        const key = queue.pop()!;
        const [r, c] = key.split(',').map(Number);
        const sp = board[r][c].special;
        if (sp === 'striped-h') {
          for (let cc = 0; cc < N; cc++) {
            const k = `${r},${cc}`;
            if (!toClear.has(k)) {
              toClear.add(k);
              queue.push(k);
            }
          }
          buzzAudio.boost();
        } else if (sp === 'striped-v') {
          for (let rr = 0; rr < N; rr++) {
            const k = `${rr},${c}`;
            if (!toClear.has(k)) {
              toClear.add(k);
              queue.push(k);
            }
          }
          buzzAudio.boost();
        } else if (sp === 'bomb' && extraToClear === undefined) {
          // Detonated color bomb wipes every candy of the most frequent remaining color!
          const counts = Array(CANDY_COLORS.length).fill(0);
          for (let rr = 0; rr < N; rr++) {
            for (let cc = 0; cc < N; cc++) {
              const col = board[rr][cc].color;
              if (col >= 0 && !toClear.has(`${rr},${cc}`)) counts[col]++;
            }
          }
          const bestCol = counts.indexOf(Math.max(...counts));
          for (let rr = 0; rr < N; rr++) {
            for (let cc = 0; cc < N; cc++) {
              if (board[rr][cc].color === bestCol) {
                const k = `${rr},${cc}`;
                if (!toClear.has(k)) {
                  toClear.add(k);
                  queue.push(k);
                }
              }
            }
          }
          score += 600;
          buzzAudio.boost();
        }
      }

      combo++;
      score += toClear.size * 120 * combo;
      buzzAudio.pop(Math.min(combo, 5));

      toClear.forEach((key) => {
        const [r, c] = key.split(',').map(Number);
        const wp = toWorld(r, c);
        const col = board[r][c].color >= 0 ? CANDY_COLORS[board[r][c].color] : 0x38bdf8;
        particles.emit(new THREE.Vector3(wp.x, 0.35, wp.z), 7, col, 3.2, 0.38, -7);
        clearIceAt(r, c);
        if (board[r][c].mesh) {
          gemGroup.remove(board[r][c].mesh!);
          board[r][c].mesh = null;
        }
        board[r][c].color = -1;
        board[r][c].special = 'none';
      });

      // Spawn earned special candies
      for (const sp of spawnSpecials) {
        if (board[sp.r][sp.c].mesh) gemGroup.remove(board[sp.r][sp.c].mesh!);
        spawnCandy(sp.r, sp.c, sp.color, sp.kind, 0.55);
      }

      // Gravity drop
      for (let c = 0; c < N; c++) {
        let write = N - 1;
        for (let r = N - 1; r >= 0; r--) {
          if (board[r][c].color !== -1) {
            if (write !== r) {
              board[write][c].color = board[r][c].color;
              board[write][c].special = board[r][c].special;
              board[write][c].mesh = board[r][c].mesh;
              board[r][c].color = -1;
              board[r][c].special = 'none';
              board[r][c].mesh = null;
            }
            write--;
          }
        }
        for (let r = write; r >= 0; r--) {
          const nt = Math.floor(Math.random() * numColors);
          spawnCandy(r, c, nt, 'none', 1.8 + (write - r) * 0.45);
        }
      }

      later(() => resolveCascades(), 260);
    };

    const trySwap = (sr: number, sc: number, r: number, c: number) => {
      if (Math.abs(sr - r) + Math.abs(sc - c) !== 1) return;
      idleTime = 0;
      busy = true;
      selected = null;
      selRing.visible = false;

      const a = board[sr][sc];
      const b = board[r][c];
      // Color bomb triggers across the whole board immediately (double-bomb wipes ENTIRE board!)
      if (a.special === 'bomb' || b.special === 'bomb') {
        const extra = new Set<string>([`${sr},${sc}`, `${r},${c}`]);
        if (a.special === 'bomb' && b.special === 'bomb') {
          for (let rr = 0; rr < N; rr++) {
            for (let cc = 0; cc < N; cc++) extra.add(`${rr},${cc}`);
          }
          score += 2500;
        } else {
          const targetColor = a.special === 'bomb' ? b.color : a.color;
          for (let rr = 0; rr < N; rr++) {
            for (let cc = 0; cc < N; cc++) {
              if (board[rr][cc].color === targetColor) extra.add(`${rr},${cc}`);
            }
          }
          score += 600;
        }
        moves++;
        buzzAudio.boost();
        resolveCascades(extra);
        return;
      }

      swapCells(sr, sc, r, c);
      if (findMatchGroups().length > 0) {
        moves++;
        resolveCascades();
      } else {
        // Animated bounce-back on invalid swap
        buzzAudio.bounce(0.5);
        later(() => {
          swapCells(sr, sc, r, c);
          busy = false;
        }, 170);
      }
    };

    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.25);
    const hit = new THREE.Vector3();
    const ndc = new THREE.Vector2();

    const pickCell = (e: PointerEvent): [number, number] | null => {
      const rect = container.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, hit)) return null;
      const c = Math.floor(hit.x / spacing + N / 2);
      const r = Math.floor(hit.z / spacing + N / 2);
      if (r < 0 || r >= N || c < 0 || c >= N) return null;
      return [r, c];
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || finished || busy) return;
      idleTime = 0;
      const cell = pickCell(e);
      if (!cell) return;
      dragStart = cell;
      const [r, c] = cell;
      if (!selected) {
        selected = [r, c];
        const wp = toWorld(r, c);
        selRing.position.set(wp.x, 0.04, wp.z);
        selRing.visible = true;
        buzzAudio.click();
      } else if (selected[0] === r && selected[1] === c) {
        selected = null;
        selRing.visible = false;
      } else if (Math.abs(selected[0] - r) + Math.abs(selected[1] - c) === 1) {
        trySwap(selected[0], selected[1], r, c);
      } else {
        selected = [r, c];
        const wp = toWorld(r, c);
        selRing.position.set(wp.x, 0.04, wp.z);
        selRing.visible = true;
        buzzAudio.click();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragStart || pausedRef.current || finished || busy) return;
      const cell = pickCell(e);
      if (!cell) return;
      if (Math.abs(dragStart[0] - cell[0]) + Math.abs(dragStart[1] - cell[1]) === 1) {
        const [sr, sc] = dragStart;
        dragStart = null;
        trySwap(sr, sc, cell[0], cell[1]);
      }
    };
    const onPointerUp = () => {
      dragStart = null;
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    hintPair = findValidMove();

    bindResponsiveCameraFit(
      ctx,
      new THREE.Box3(
        new THREE.Vector3(-traySpan * 0.52, -0.45, -traySpan * 0.52),
        new THREE.Vector3(traySpan * 0.52, 0.85, traySpan * 0.52)
      ),
      new THREE.Vector3(0, 1.38, 0.62),
      { padX: 0.08, padTop: 0.12, padBottom: 0.09 }
    );

    ctx.startLoop((dt, elapsed) => {
      particles.update(dt);
      if (!busy && !pausedRef.current && !finished) idleTime += dt;

      const showHint = idleTime > 3.5 && hintPair !== null;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const m = board[r][c].mesh;
          if (!m) continue;
          const wp = toWorld(r, c);
          m.position.x = THREE.MathUtils.damp(m.position.x, wp.x, 14, dt);
          m.position.z = THREE.MathUtils.damp(m.position.z, wp.z, 14, dt);
          m.position.y = THREE.MathUtils.damp(m.position.y, 0.34, 11, dt);
          m.rotation.y = elapsed * (board[r][c].special === 'bomb' ? 2.4 : 0.75) + r * 0.6 + c * 0.4;

          const isHint =
            showHint &&
            ((hintPair![0][0] === r && hintPair![0][1] === c) ||
              (hintPair![1][0] === r && hintPair![1][1] === c));
          const targetSc = isHint ? 1 + Math.sin(elapsed * 8) * 0.14 : selected && selected[0] === r && selected[1] === c ? 1.15 : 1;
          m.scale.setScalar(THREE.MathUtils.damp(m.scale.x, targetSc, 14, dt));
        }
      }

      const iceLeft = remainingIce();
      onHudRef.current({
        score,
        secondaryLabel: iceLeft > 0 ? `Glace : ${iceLeft}` : 'Objectif',
        secondaryValue: targetScore,
        combo,
        objectiveText: `Coups restants : ${Math.max(0, maxMoves - moves)}`,
      });
    });

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      alive = false;
      geos.forEach((g) => g.dispose());
      bombGeo.dispose();
      stripeGeo.dispose();
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
