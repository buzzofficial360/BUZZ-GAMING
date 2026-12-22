import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve, seededRand } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { buildJigsawPieceGeometry } from '../../three/sharedBuilders';
import { createArtworkTexture } from '../../three/textures';

interface JigsawPiece {
  r: number;
  c: number;
  tx: number;
  tz: number;
  mesh: THREE.Mesh;
  snapped: boolean;
}

export default function PuzzleGame({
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

    const curve = getLevelCurve(level, 209);
    const rand = seededRand(curve.seed);
    const rows = level <= 6 ? 2 : level <= 25 ? 3 : 4;
    const cols = level <= 3 ? 2 : level <= 15 ? 3 : 4;
    const pieceSize = 1.48;

    const ctx = createManagedThree(container, {
      fov: 44,
      bgHex: 0x241d17,
      shadowRange: 16,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.5,
      hdriIntensity: 0.45,
      envIntensity: 1.15,
    });
    const { scene, camera } = ctx;
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'wood',
      y: -0.1,
      radius: 24,
      repeat: 6,
      tint: 0x8a6445,
      roughness: 0.64,
    });

    const artTex = createArtworkTexture(level % 4);
    const boardW = cols * pieceSize;
    const boardH = rows * pieceSize;

    // Wooden workbench guide plate
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(boardW + 0.5, 0.16, boardH + 0.5),
      new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.5 }),
    );
    frame.position.y = -0.1;
    scene.add(frame);

    const ghost = new THREE.Mesh(
      new THREE.PlaneGeometry(boardW, boardH),
      new THREE.MeshBasicMaterial({ map: artTex, transparent: true, opacity: 0.24 }),
    );
    ghost.rotation.x = -Math.PI / 2;
    ghost.position.y = 0.01;
    scene.add(ghost);

    // Build real interlocking bevelled jigsaw pieces
    const hTabs: number[][] = Array.from({ length: rows }, () =>
      Array.from({ length: cols - 1 }, () => (rand() > 0.5 ? 1 : -1)),
    );
    const vTabs: number[][] = Array.from({ length: rows - 1 }, () =>
      Array.from({ length: cols }, () => (rand() > 0.5 ? 1 : -1)),
    );

    const pieces: JigsawPiece[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tabs = {
          top: r === 0 ? 0 : -vTabs[r - 1][c],
          bottom: r === rows - 1 ? 0 : vTabs[r][c],
          left: c === 0 ? 0 : -hTabs[r][c - 1],
          right: c === cols - 1 ? 0 : hTabs[r][c],
        };
        const geo = buildJigsawPieceGeometry(pieceSize, 0.16, tabs);
        // Map UVs cleanly to slice of artwork texture
        const uv = geo.attributes.uv;
        const pos = geo.attributes.position;
        for (let i = 0; i < uv.count; i++) {
          const lx = pos.getX(i);
          const lz = pos.getZ(i);
          const u = (c * pieceSize + lx + pieceSize / 2) / boardW;
          const v = 1 - (r * pieceSize + lz + pieceSize / 2) / boardH;
          uv.setXY(i, u, v);
        }
        uv.needsUpdate = true;

        const mat = new THREE.MeshPhysicalMaterial({ map: artTex, roughness: 0.28, clearcoat: 0.5 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        const tx = (c - (cols - 1) / 2) * pieceSize;
        const tz = (r - (rows - 1) / 2) * pieceSize;
        const side = (r + c) % 2 === 0 ? -1 : 1;
        mesh.position.set(
          side * (boardW / 2 + 1.45 + rand() * 1.4),
          0.06,
          (rand() - 0.5) * boardH * 1.05,
        );
        scene.add(mesh);
        pieces.push({ r, c, tx, tz, mesh, snapped: false });
      }
    }

    let dragging: JigsawPiece | null = null;
    let snappedCount = 0;
    let score = 0;
    let finished = false;
    const totalPieces = pieces.length;

    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1);
    const hitPt = new THREE.Vector3();
    const ndc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      if (finished || pausedRef.current) return;
      const rect = container.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(pieces.filter((p) => !p.snapped).map((p) => p.mesh));
      if (hits.length > 0) {
        const found = pieces.find((p) => p.mesh === hits[0].object);
        if (found) {
          dragging = found;
          dragging.mesh.position.y = 0.42;
          buzzAudio.click();
        }
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const rect = container.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(plane, hitPt)) {
        dragging.mesh.position.x = THREE.MathUtils.clamp(hitPt.x, -7.2, 7.2);
        dragging.mesh.position.z = THREE.MathUtils.clamp(hitPt.z, -5.2, 5.2);
      }
    };
    const onPointerUp = () => {
      if (!dragging) return;
      const p = dragging;
      dragging = null;
      if (Math.hypot(p.mesh.position.x - p.tx, p.mesh.position.z - p.tz) < pieceSize * 0.45) {
        p.mesh.position.set(p.tx, 0.02, p.tz);
        p.snapped = true;
        snappedCount++;
        score += 180;
        buzzAudio.coin();
        if (snappedCount >= totalPieces && !finished) {
          finished = true;
          buzzAudio.win();
          onFinishRef.current({ won: true, score: score + 300, statsLabel: `Puzzle de ${totalPieces} pièces assemblé !` });
        }
      } else {
        p.mesh.position.y = 0.06;
        buzzAudio.hit(0.4);
      }
    };

    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    camera.position.set(0, Math.max(8.8, boardH * 1.9), Math.max(4.4, boardH * 0.72));
    camera.lookAt(0, 0, 0);

    ctx.startLoop(() => {
      onHudRef.current({
        score,
        secondaryLabel: 'Pièces',
        secondaryValue: `${snappedCount}/${totalPieces}`,
        objectiveText: 'Glissez les pièces vers leur emplacement',
      });
    });

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      artTex.dispose();
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />;
}
