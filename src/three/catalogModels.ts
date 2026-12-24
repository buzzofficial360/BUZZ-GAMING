import * as THREE from 'three';
import { GameId } from '../core/types';
import {
  buildAthleteModel,
  buildBowlingPin,
  buildChessPiece,
  buildHandModel,
  buildJigsawPieceGeometry,
  buildKart,
  buildSuperbike,
  buildSupercar,
} from './sharedBuilders';
import {
  createBasketballTexture,
  createCardBackTexture,
  createCardFaceTexture,
  createCheckerTexture,
  createNumberTileTexture,
  createPoolBallTexture,
  createSoccerBallTexture,
  createTargetTexture,
} from './textures';

/**
 * Construit un véritable objet 3D sculpté multi-pièces et texturé PBR
 * pour chacun des 30 jeux du catalogue BUZZ Gaming.
 */
export function buildCatalogSculpture(gameId: GameId): THREE.Group {
  const g = new THREE.Group();

  switch (gameId) {
    case 'racing': {
      const car = buildSupercar(0xe11d48, 0x00b4ff);
      car.scale.setScalar(0.56);
      car.rotation.y = Math.PI * 0.78;
      car.position.y = -0.35;
      g.add(car);
      break;
    }

    case 'tennis': {
      const racket = new THREE.Group();
      const frameMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.25, clearcoat: 0.8 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x00aaff, metalness: 0.5, roughness: 0.3 });
      const gripMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.85 });
      const head = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.065, 14, 34), frameMat);
      head.scale.set(0.84, 1.12, 1);
      head.position.y = 0.55;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.025, 8, 30), accentMat);
      trim.scale.set(0.84, 1.12, 1);
      trim.position.y = 0.55;
      // Strings
      const strMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.2 });
      for (let i = -4; i <= 4; i++) {
        const v = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.25 - Math.abs(i) * 0.12, 6), strMat);
        v.position.set(i * 0.095, 0.55, 0);
        racket.add(v);
        const h = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.98 - Math.abs(i) * 0.09, 6), strMat);
        h.rotation.z = Math.PI / 2;
        h.position.set(0, 0.55 + i * 0.115, 0);
        racket.add(h);
      }
      const throatL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.65, 8), frameMat);
      throatL.position.set(-0.18, -0.25, 0);
      throatL.rotation.z = -0.35;
      const throatR = throatL.clone();
      throatR.position.x = 0.18;
      throatR.rotation.z = 0.35;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.088, 0.72, 12), gripMat);
      handle.position.y = -0.82;
      racket.add(head, trim, throatL, throatR, handle);
      racket.rotation.set(-0.18, 0.42, -0.52);
      racket.position.set(-0.18, 0.05, 0);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 22, 18),
        new THREE.MeshStandardMaterial({ color: 0xd4f128, roughness: 0.88 }),
      );
      ball.position.set(0.7, -0.45, 0.48);
      const seam = new THREE.Mesh(
        new THREE.TorusGeometry(0.275, 0.016, 8, 28),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
      );
      seam.position.copy(ball.position);
      seam.rotation.set(0.8, 0.4, 0.2);
      g.add(racket, ball, seam);
      break;
    }

    case 'football': {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.88, 28, 22),
        new THREE.MeshPhysicalMaterial({ map: createSoccerBallTexture(), roughness: 0.34, clearcoat: 0.5 }),
      );
      ball.position.set(0, 0.08, 0);
      ball.rotation.set(0.3, 0.5, 0.1);
      // Curved goal frame accent behind
      const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.25 });
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 12), postMat);
      topBar.rotation.z = Math.PI / 2;
      topBar.position.set(0, 1.0, -0.85);
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.75, 12), postMat);
      pL.position.set(-1.1, 0.15, -0.85);
      const pR = pL.clone();
      pR.position.x = 1.1;
      const turf = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.0, 0.16, 24),
        new THREE.MeshStandardMaterial({ color: 0x2d8a42, roughness: 0.9 }),
      );
      turf.position.y = -0.78;
      g.add(ball, topBar, pL, pR, turf);
      break;
    }

    case 'basket': {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.92, 30, 24),
        new THREE.MeshStandardMaterial({ map: createBasketballTexture(), roughness: 0.72 }),
      );
      ball.position.set(0, 0.12, 0.18);
      ball.rotation.set(0.25, -0.5, 0.2);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.98, 0.075, 12, 32),
        new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.6, roughness: 0.28 }),
      );
      rim.rotation.x = Math.PI / 2 + 0.2;
      rim.position.set(0, -0.35, -0.05);
      g.add(ball, rim);
      break;
    }

    case 'bowling': {
      const pin1 = buildBowlingPin();
      pin1.position.set(-0.36, -0.85, -0.25);
      pin1.scale.setScalar(1.32);
      const pin2 = buildBowlingPin();
      pin2.position.set(0.45, -0.85, -0.55);
      pin2.scale.setScalar(1.25);
      pin2.rotation.z = -0.18;
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 28, 22),
        new THREE.MeshPhysicalMaterial({ color: 0x0b52c9, metalness: 0.45, roughness: 0.1, clearcoat: 1 }),
      );
      ball.position.set(0.28, -0.25, 0.55);
      const holeMat = new THREE.MeshStandardMaterial({ color: 0x08101c, roughness: 0.9 });
      for (const [hx, hy] of [[0, 0.18], [-0.14, 0.04], [0.14, 0.04]]) {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 10), holeMat);
        hole.position.set(0.28 + hx, 0.26 + hy * 0.4, 0.55 + 0.34);
        hole.rotation.x = 0.85;
        g.add(hole);
      }
      g.add(pin1, pin2, ball);
      break;
    }

    case 'billard': {
      const b8 = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 26, 20),
        new THREE.MeshPhysicalMaterial({ map: createPoolBallTexture(8, '#14181f', false), roughness: 0.08, clearcoat: 1 }),
      );
      b8.position.set(-0.35, -0.25, 0.2);
      b8.rotation.y = -Math.PI / 2;
      const b7 = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 26, 20),
        new THREE.MeshPhysicalMaterial({ map: createPoolBallTexture(7, '#b91c1c', true), roughness: 0.08, clearcoat: 1 }),
      );
      b7.position.set(0.52, -0.32, -0.22);
      b7.rotation.y = -Math.PI * 0.42;
      const cue = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.075, 2.7, 14),
        new THREE.MeshStandardMaterial({ color: 0x9c6633, roughness: 0.32 }),
      );
      cue.rotation.set(0.28, 0.2, -0.82);
      cue.position.set(0.08, 0.24, 0.32);
      const feltBase = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 1.24, 0.16, 6),
        new THREE.MeshStandardMaterial({ color: 0x0f764e, roughness: 0.92 }),
      );
      feltBase.position.y = -0.88;
      g.add(feltBase, b8, b7, cue);
      break;
    }

    case 'golf': {
      const tee = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.035, 0.44, 12),
        new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.6 }),
      );
      tee.position.set(-0.2, -0.52, 0.2);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 24, 18),
        new THREE.MeshPhysicalMaterial({ color: 0xf9fafb, roughness: 0.28, clearcoat: 0.65 }),
      );
      ball.position.set(-0.2, 0.1, 0.2);
      // Flag pin
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 2.0, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.2 }),
      );
      pole.position.set(0.55, 0.2, -0.35);
      const flagShape = new THREE.Shape();
      flagShape.moveTo(0, 0);
      flagShape.lineTo(0.85, 0.24);
      flagShape.lineTo(0, 0.48);
      flagShape.closePath();
      const flag = new THREE.Mesh(
        new THREE.ExtrudeGeometry(flagShape, { depth: 0.04, bevelEnabled: false }),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.55 }),
      );
      flag.position.set(0.55, 0.72, -0.37);
      const turf = new THREE.Mesh(
        new THREE.CylinderGeometry(1.12, 1.0, 0.2, 24),
        new THREE.MeshStandardMaterial({ color: 0x229944, roughness: 0.9 }),
      );
      turf.position.y = -0.82;
      g.add(turf, tee, ball, pole, flag);
      break;
    }

    case 'pingpong': {
      const paddle = new THREE.Group();
      const blade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.76, 0.12, 28),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62 }),
      );
      blade.rotation.x = Math.PI / 2;
      blade.scale.set(0.95, 1.05, 1);
      blade.position.y = 0.24;
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.75, 0.055, 10, 28),
        new THREE.MeshStandardMaterial({ color: 0xd6b07c, roughness: 0.5 }),
      );
      rim.scale.set(0.95, 1.05, 1);
      rim.position.y = 0.24;
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.82, 0.18),
        new THREE.MeshStandardMaterial({ color: 0xa46c3a, roughness: 0.45 }),
      );
      handle.position.y = -0.78;
      paddle.add(blade, rim, handle);
      paddle.rotation.set(-0.2, 0.35, -0.45);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 22, 18),
        new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, clearcoat: 0.4 }),
      );
      ball.position.set(0.68, 0.25, 0.48);
      g.add(paddle, ball);
      break;
    }

    case 'peche': {
      // Sculpted leaping fish
      const fish = new THREE.Group();
      const fishMat = new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        metalness: 0.65,
        roughness: 0.2,
        clearcoat: 1,
      });
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.55, 22, 16), fishMat);
      belly.scale.set(1.55, 0.78, 0.46);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.58, 4), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 }));
      tail.rotation.z = Math.PI / 2;
      tail.position.x = -0.95;
      tail.scale.set(1, 1, 0.25);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.45, 4), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 }));
      fin.position.set(-0.08, 0.52, 0);
      fin.scale.set(1, 1, 0.2);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2 }));
      eye.position.set(0.52, 0.14, 0.18);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      pupil.position.set(0.55, 0.14, 0.24);
      fish.add(belly, tail, fin, eye, pupil);
      fish.rotation.set(0, -0.3, 0.45);
      fish.position.set(0.08, 0.15, 0);
      // Fishing bobber
      const bobTop = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 }));
      const bobBot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }));
      bobTop.position.set(0.72, -0.58, 0.38);
      bobBot.position.copy(bobTop.position);
      g.add(fish, bobTop, bobBot);
      break;
    }

    case 'moto': {
      const bike = buildSuperbike(0x0088ff);
      bike.scale.setScalar(0.82);
      bike.rotation.y = Math.PI * 0.72;
      bike.position.y = -0.68;
      g.add(bike);
      break;
    }

    case 'dames': {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.22, 2.1),
        new THREE.MeshStandardMaterial({ map: createCheckerTexture('#4e2a17', '#ebd2b5', 4), roughness: 0.38 }),
      );
      board.position.y = -0.55;
      board.rotation.y = 0.42;
      const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf4ebd9, roughness: 0.18, clearcoat: 0.8 });
      const dark = new THREE.MeshPhysicalMaterial({ color: 0x7c2d12, roughness: 0.18, clearcoat: 0.8 });
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.22, 26), dark);
      p1.position.set(-0.32, -0.32, 0.18);
      const p2 = p1.clone();
      p2.position.set(-0.32, -0.09, 0.18);
      const p3 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.22, 26), ivory);
      p3.position.set(0.45, -0.32, -0.22);
      const p4 = p3.clone();
      p4.position.set(0.45, -0.09, -0.22);
      g.add(board, p1, p2, p3, p4);
      break;
    }

    case 'echecs': {
      const king = buildChessPiece('K', true);
      king.position.set(-0.36, -0.82, 0.12);
      king.scale.setScalar(1.08);
      const knight = buildChessPiece('N', false);
      knight.position.set(0.45, -0.82, -0.18);
      knight.rotation.y = -0.5;
      knight.scale.setScalar(1.04);
      g.add(king, knight);
      break;
    }

    case 'puissance4': {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 1.55, 0.22),
        new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, roughness: 0.22, clearcoat: 0.65 }),
      );
      const redMat = new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.2, clearcoat: 0.8 });
      const yelMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.2, clearcoat: 0.8 });
      const discGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.26, 20);
      discGeo.rotateX(Math.PI / 2);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const disc = new THREE.Mesh(discGeo, (r + c) % 2 === 0 ? redMat : yelMat);
          disc.position.set(-0.75 + c * 0.5, -0.45 + r * 0.52, 0);
          g.add(disc);
        }
      }
      g.add(frame);
      g.rotation.set(0.08, -0.35, 0);
      break;
    }

    case 'oxo': {
      const xMat = new THREE.MeshPhysicalMaterial({ color: 0x0077ff, metalness: 0.72, roughness: 0.16, clearcoat: 0.9 });
      const oMat = new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, metalness: 0.82, roughness: 0.18, clearcoat: 0.9 });
      const xGroup = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.28, 0.28), xMat);
      b1.rotation.z = Math.PI / 4;
      const b2 = b1.clone();
      b2.rotation.z = -Math.PI / 4;
      xGroup.add(b1, b2);
      xGroup.position.set(-0.46, 0.24, 0.22);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.16, 16, 32), oMat);
      ring.position.set(0.48, -0.22, -0.18);
      g.add(xGroup, ring);
      break;
    }

    case 'sudoku': {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(1.88, 1.88, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.35, metalness: 0.2 }),
      );
      const vals = ['9', '3', '7', '1', '5', '8', '4', '2', '6'];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const tile = new THREE.Mesh(
            new THREE.BoxGeometry(0.52, 0.52, 0.12),
            new THREE.MeshPhysicalMaterial({
              map: createNumberTileTexture(vals[r * 3 + c], (r + c) % 2 === 0 ? '#f8fafc' : '#e2f1ec', '#0f172a'),
              roughness: 0.22,
              clearcoat: 0.5,
            }),
          );
          tile.position.set(-0.58 + c * 0.58, 0.58 - r * 0.58, 0.16);
          g.add(tile);
        }
      }
      g.add(slab);
      g.rotation.set(-0.22, 0.38, 0);
      break;
    }

    case 'game2048': {
      const specs = [
        { label: '2048', color: '#f59e0b', pos: [0.1, 0.36, 0.12], s: 1.02 },
        { label: '512', color: '#0ea5e9', pos: [-0.52, -0.32, -0.18], s: 0.78 },
        { label: '256', color: '#ec4899', pos: [0.62, -0.36, -0.12], s: 0.72 },
      ];
      for (const sp of specs) {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(sp.s, sp.s, sp.s * 0.45),
          new THREE.MeshPhysicalMaterial({
            map: createNumberTileTexture(sp.label, sp.color, '#ffffff'),
            roughness: 0.18,
            clearcoat: 0.85,
          }),
        );
        block.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
        g.add(block);
      }
      g.rotation.set(-0.14, 0.36, 0);
      break;
    }

    case 'memory': {
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 1.62, 0.08),
        new THREE.MeshPhysicalMaterial({ map: createCardBackTexture('#4f46e5'), roughness: 0.25, clearcoat: 0.7 }),
      );
      back.position.set(-0.34, 0, -0.16);
      back.rotation.z = 0.22;
      const front = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 1.62, 0.08),
        new THREE.MeshPhysicalMaterial({ map: createCardBackTexture('#0077ff'), roughness: 0.25, clearcoat: 0.7 }),
      );
      front.position.set(0.32, 0.08, 0.14);
      front.rotation.z = -0.16;
      g.add(back, front);
      g.rotation.y = -0.22;
      break;
    }

    case 'solitaire': {
      const c1 = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 1.56, 0.06),
        new THREE.MeshPhysicalMaterial({ map: createCardFaceTexture('A', '♠', false), roughness: 0.24, clearcoat: 0.6 }),
      );
      c1.position.set(-0.28, 0.02, -0.1);
      c1.rotation.z = 0.18;
      const c2 = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 1.56, 0.06),
        new THREE.MeshPhysicalMaterial({ map: createCardFaceTexture('Q', '♥', true), roughness: 0.24, clearcoat: 0.6 }),
      );
      c2.position.set(0.32, 0.08, 0.14);
      c2.rotation.z = -0.14;
      g.add(c1, c2);
      g.rotation.y = -0.18;
      break;
    }

    case 'puzzle': {
      const p1 = new THREE.Mesh(
        buildJigsawPieceGeometry(0.95, 0.18, { top: 1, right: 1, bottom: 0, left: 0 }),
        new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.26, clearcoat: 0.7 }),
      );
      p1.position.set(-0.42, 0.05, 0);
      p1.rotation.set(Math.PI / 2 - 0.18, 0, 0.15);
      const p2 = new THREE.Mesh(
        buildJigsawPieceGeometry(0.95, 0.18, { top: 0, right: 0, bottom: -1, left: -1 }),
        new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.26, clearcoat: 0.7 }),
      );
      p2.position.set(0.45, -0.05, 0.14);
      p2.rotation.set(Math.PI / 2 - 0.18, 0, -0.2);
      g.add(p1, p2);
      break;
    }

    case 'labyrinthe': {
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.65 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 2.0), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }));
      base.position.y = -0.6;
      const walls = [
        [0, -0.2, -0.88, 2.0, 0.65, 0.22],
        [0, -0.2, 0.88, 2.0, 0.65, 0.22],
        [-0.88, -0.2, 0, 0.22, 0.65, 1.8],
        [0.88, -0.2, 0, 0.22, 0.65, 1.8],
        [-0.25, -0.2, -0.25, 0.9, 0.65, 0.2],
        [0.28, -0.2, 0.3, 0.86, 0.65, 0.2],
      ];
      for (const [x, y, z, w, h, d] of walls) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
        m.position.set(x, y, z);
        g.add(m);
      }
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 20, 16),
        new THREE.MeshPhysicalMaterial({ color: 0x00d9ff, emissive: 0x0077ff, emissiveIntensity: 0.8, roughness: 0.1, clearcoat: 1 }),
      );
      orb.position.set(-0.32, -0.18, 0.32);
      g.add(base, orb);
      g.rotation.set(0.32, 0.65, 0);
      break;
    }

    case 'candy': {
      const gems = [
        { pos: [-0.46, 0.26, 0.1], color: 0xec4899, geo: new THREE.OctahedronGeometry(0.46, 0) },
        { pos: [0.44, 0.18, -0.1], color: 0x06b6d4, geo: new THREE.OctahedronGeometry(0.42, 1) },
        { pos: [0.02, -0.45, 0.22], color: 0xf59e0b, geo: new THREE.TorusGeometry(0.34, 0.16, 14, 24) },
      ];
      for (const gm of gems) {
        const mesh = new THREE.Mesh(
          gm.geo,
          new THREE.MeshPhysicalMaterial({ color: gm.color, roughness: 0.1, metalness: 0.15, clearcoat: 1 }),
        );
        mesh.position.set(gm.pos[0], gm.pos[1], gm.pos[2]);
        mesh.rotation.set(0.35, 0.55, 0.12);
        g.add(mesh);
      }
      break;
    }

    case 'flipper': {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(2.05, 0.22, 1.85),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.5 }),
      );
      plate.position.y = -0.35;
      const bumper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.48, 0.42, 20),
        new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.35, clearcoat: 0.9 }),
      );
      bumper.position.set(0, 0, -0.32);
      const flipperL = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.22, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x00b4ff, roughness: 0.25 }),
      );
      flipperL.position.set(-0.46, -0.1, 0.55);
      flipperL.rotation.y = -0.35;
      const flipperR = flipperL.clone();
      flipperR.position.x = 0.46;
      flipperR.rotation.y = 0.35;
      const steel = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 22, 18),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.96, roughness: 0.06 }),
      );
      steel.position.set(0.16, 0.08, 0.26);
      g.add(plate, bumper, flipperL, flipperR, steel);
      g.rotation.set(0.48, -0.3, 0);
      break;
    }

    case 'snake': {
      const snakeMat = new THREE.MeshPhysicalMaterial({ color: 0x10b981, roughness: 0.22, metalness: 0.25, clearcoat: 0.85 });
      for (let i = 0; i < 11; i++) {
        const a = i * 0.56;
        const r = 0.85 - i * 0.04;
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.26 + (i === 0 ? 0.08 : -i * 0.012), 16, 12), snakeMat);
        seg.position.set(Math.cos(a) * r, -0.38 + i * 0.08, Math.sin(a) * r);
        g.add(seg);
      }
      const apple = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 20, 16),
        new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.16, clearcoat: 1 }),
      );
      apple.position.set(0, -0.05, 0);
      g.add(apple);
      break;
    }

    case 'runner': {
      const hero = buildAthleteModel(0x0077ff);
      hero.scale.setScalar(0.95);
      hero.position.y = -0.9;
      hero.rotation.y = 0.5;
      const legL = hero.getObjectByName('leg_l');
      const legR = hero.getObjectByName('leg_r');
      const armL = hero.getObjectByName('arm_l');
      const armR = hero.getObjectByName('arm_r');
      if (legL) legL.rotation.x = 0.72;
      if (legR) legR.rotation.x = -0.65;
      if (armL) armL.rotation.x = -0.6;
      if (armR) armR.rotation.x = 0.65;
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.07, 20),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.15 }),
      );
      coin.rotation.x = Math.PI / 2;
      coin.position.set(0.68, 0.45, 0.2);
      g.add(hero, coin);
      break;
    }

    case 'cassebriques': {
      const cols = [0xef4444, 0xf59e0b, 0x00aaff];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const brick = new THREE.Mesh(
            new THREE.BoxGeometry(0.58, 0.28, 0.34),
            new THREE.MeshPhysicalMaterial({ color: cols[(r + c) % cols.length], roughness: 0.22, clearcoat: 0.7 }),
          );
          brick.position.set(-0.62 + c * 0.64, 0.45 - r * 0.34, 0);
          g.add(brick);
        }
      }
      const paddle = new THREE.Mesh(
        new THREE.BoxGeometry(1.38, 0.2, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.2 }),
      );
      paddle.position.set(0, -0.68, 0.2);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 20, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x00c2ff, emissiveIntensity: 0.9 }),
      );
      ball.position.set(0.22, -0.24, 0.28);
      g.add(paddle, ball);
      g.rotation.y = -0.24;
      break;
    }

    case 'bubble': {
      const items = [
        { pos: [-0.38, 0.32, 0.05], r: 0.5, color: 0x0ea5e9 },
        { pos: [0.42, 0.25, -0.08], r: 0.46, color: 0xec4899 },
        { pos: [0.02, -0.32, 0.22], r: 0.44, color: 0xfacc15 },
        { pos: [-0.52, -0.42, -0.1], r: 0.32, color: 0x10b981 },
      ];
      for (const b of items) {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(b.r, 26, 20),
          new THREE.MeshPhysicalMaterial({ color: b.color, roughness: 0.05, metalness: 0.1, clearcoat: 1, iridescence: 0.8 }),
        );
        mesh.position.set(b.pos[0], b.pos[1], b.pos[2]);
        g.add(mesh);
      }
      break;
    }

    case 'reflexes': {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 0.18, 36),
        new THREE.MeshPhysicalMaterial({ map: createTargetTexture(), roughness: 0.22, clearcoat: 0.8 }),
      );
      disc.rotation.x = Math.PI / 2 - 0.16;
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.98, 0.07, 12, 36),
        new THREE.MeshStandardMaterial({ color: 0x00b4ff, emissive: 0x0077ff, emissiveIntensity: 0.7 }),
      );
      rim.rotation.x = -0.16;
      g.add(disc, rim);
      g.rotation.y = -0.25;
      break;
    }

    case 'quiz': {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.86, 0.98, 0.36, 28),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.25 }),
      );
      base.position.y = -0.35;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshPhysicalMaterial({
          color: 0x0077ff,
          emissive: 0x0066dd,
          emissiveIntensity: 0.65,
          roughness: 0.12,
          clearcoat: 1,
        }),
      );
      dome.position.y = -0.22;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.82, 0.06, 12, 32),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.18;
      g.add(base, dome, ring);
      g.rotation.x = 0.22;
      break;
    }

    case 'chifoumi': {
      const hand = buildHandModel(0xf0dfd0);
      hand.setPose('scissors');
      hand.group.scale.setScalar(1.15);
      hand.group.rotation.set(0.12, -0.35, 0.08);
      hand.group.position.y = -0.05;
      g.add(hand.group);
      break;
    }

    case 'kart': {
      const kart = buildKart(0xea580c, 0x00b4ff);
      kart.scale.setScalar(0.95);
      kart.rotation.y = Math.PI * 0.78;
      kart.position.y = -0.58;
      g.add(kart);
      break;
    }

    case 'galaxy_crush': {
      const planet = new THREE.Mesh(
        new THREE.SphereGeometry(0.66, 28, 22),
        new THREE.MeshPhysicalMaterial({
          color: 0x0284c7,
          emissive: 0x0c4a6e,
          emissiveIntensity: 0.45,
          roughness: 0.22,
          metalness: 0.18,
          clearcoat: 0.85,
        }),
      );
      const ringA = new THREE.Mesh(
        new THREE.TorusGeometry(1.06, 0.06, 12, 42),
        new THREE.MeshStandardMaterial({ color: 0x00d9ff, emissive: 0x0099ff, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.2 }),
      );
      ringA.rotation.set(Math.PI * 0.42, 0.35, 0.12);
      const ringB = new THREE.Mesh(
        new THREE.TorusGeometry(1.24, 0.032, 10, 42),
        new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 0.75, metalness: 0.5, roughness: 0.2 }),
      );
      ringB.rotation.set(Math.PI * 0.55, -0.45, -0.2);
      const starOrb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshPhysicalMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.15 }),
      );
      starOrb.position.set(0.86, 0.66, 0.25);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshPhysicalMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.7, clearcoat: 1 }),
      );
      gem.position.set(-0.9, -0.5, 0.32);
      g.add(planet, ringA, ringB, starOrb, gem);
      break;
    }
  }

  return g;
}
