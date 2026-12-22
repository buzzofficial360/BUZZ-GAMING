import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createAnimatedAthlete, type AnimatedAthlete } from '../../three/athleteRig';
import { createContactShadow, createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { enhanceOutdoorVenue } from '../../three/envEnhancer';
import { createTennisCourtTexture } from '../../three/textures';

const POINT_LABELS = ['0', '15', '30', '40'] as const;

export function formatTennisPoint(pPoints: number, aiPoints: number): string {
  if (pPoints >= 3 && aiPoints >= 3) {
    if (pPoints === aiPoints) return '40 – 40 (Ég.)';
    return pPoints > aiPoints ? 'Av – 40' : '40 – Av';
  }
  const pStr = POINT_LABELS[Math.min(3, pPoints)];
  const aStr = POINT_LABELS[Math.min(3, aiPoints)];
  return `${pStr} – ${aStr}`;
}

export function resolveTennisPointWinner(pPoints: number, aiPoints: number): 'player' | 'ai' | null {
  if (pPoints >= 4 && pPoints - aiPoints >= 2) return 'player';
  if (aiPoints >= 4 && aiPoints - pPoints >= 2) return 'ai';
  return null;
}

function createNetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= c.width; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();
  }
  for (let y = 0; y <= c.height; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(c.width, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

export default function TennisGame({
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

    const curve = getLevelCurve(level, 102);
    const surface: 'clay' | 'hard' | 'grass' =
      curve.tier % 3 === 1 ? 'clay' : curve.tier % 3 === 2 ? 'hard' : 'grass';

    const ctx = createManagedThree(container, {
      fov: 48,
      bgHex: 0x8fc4f6,
      shadowRange: 24,
      hdri: 'day_sky',
      hdriBackground: true,
      hdriBlur: 0.02,
      envIntensity: 1.05,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(0x9fc9ef, 44, 138);
    let alive = true;

    enhanceOutdoorVenue(scene, ctx.maxAnisotropy, () => alive, {
      radius: 27,
      groundPbr: surface === 'clay' ? 'sand' : 'grass',
      groundTint: surface === 'clay' ? 0xb87654 : 0x7ea36b,
      groundY: -0.09,
      treeKey: surface === 'clay' ? 'birch_tree_1' : 'pine_tree_1',
      treeCount: 16,
      withBuildings: true,
    });

    // Court floor
    const courtTex = createTennisCourtTexture(surface);
    courtTex.anisotropy = ctx.maxAnisotropy;
    const court = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 30),
      new THREE.MeshStandardMaterial({ map: courtTex, roughness: surface === 'clay' ? 0.92 : 0.72 })
    );
    court.rotation.x = -Math.PI / 2;
    court.receiveShadow = true;
    scene.add(court);

    // Stadium apron
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 56),
      new THREE.MeshStandardMaterial({
        color: surface === 'clay' ? 0x8c472d : surface === 'hard' ? 0x1e4058 : 0x265934,
        roughness: 0.88,
      })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.04;
    apron.receiveShadow = true;
    scene.add(apron);

    // Tiered spectator grandstands with instanced crowd silhouettes
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.35 });
    const seatGeo = new THREE.BoxGeometry(0.62, 0.52, 0.62);
    const crowdColors = [0x0ea5e9, 0xf59e0b, 0xef4444, 0xf8fafc, 0x10b981, 0x8b5cf6];
    const crowdPositions: Array<{ x: number; y: number; z: number; c: number }> = [];

    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 4; tier++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 28), standMat);
        step.position.set(side * (13.2 + tier * 1.55), 0.45 + tier * 0.92, 0);
        step.receiveShadow = true;
        scene.add(step);

        for (let iz = -12; iz <= 12; iz += 1.45) {
          if ((Math.abs(iz * 7 + tier * 3 + side) % 5) === 0) continue; // natural sparse seats
          crowdPositions.push({
            x: side * (13.0 + tier * 1.55),
            y: 1.16 + tier * 0.92,
            z: iz,
            c: crowdColors[Math.floor((Math.abs(iz * 11 + tier * 5) % crowdColors.length))],
          });
        }
      }
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.4, 28.4), standMat);
      backWall.position.set(side * 19.0, 2.2, 0);
      scene.add(backWall);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 28), railMat);
      rail.position.set(side * 12.2, 0.65, 0);
      scene.add(rail);
    }

    if (crowdPositions.length > 0) {
      const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
      const crowdInst = new THREE.InstancedMesh(seatGeo, crowdMat, crowdPositions.length);
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      crowdPositions.forEach((p, idx) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.75, 0.85 + (idx % 3) * 0.08, 0.75);
        dummy.updateMatrix();
        crowdInst.setMatrixAt(idx, dummy.matrix);
        col.setHex(p.c);
        crowdInst.setColorAt(idx, col);
      });
      crowdInst.instanceMatrix.needsUpdate = true;
      if (crowdInst.instanceColor) crowdInst.instanceColor.needsUpdate = true;
      scene.add(crowdInst);
    }

    // Umpire high chair beside the net
    const chairGroup = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.5, roughness: 0.3 });
    for (const [lx, lz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 6), legMat);
      leg.position.set(lx, 1.1, lz);
      chairGroup.add(leg);
    }
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.14, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 })
    );
    seat.position.y = 2.2;
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.12), seat.material);
    backrest.position.set(0, 2.55, -0.38);
    chairGroup.add(seat, backrest);
    chairGroup.position.set(-7.6, 0, 0);
    scene.add(chairGroup);

    // Woven realistic net + tape + metal posts + center strap
    const netTex = createNetTexture();
    const netMat = new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });
    const net = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 0.96), netMat);
    net.position.set(0, 0.49, 0);
    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(12.26, 0.09, 0.10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
    );
    tape.position.set(0, 0.97, 0);
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.96, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    strap.position.set(0, 0.49, 0);
    const postGeo = new THREE.CylinderGeometry(0.085, 0.095, 1.16, 12);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.55, roughness: 0.3 });
    const postL = new THREE.Mesh(postGeo, postMat);
    postL.position.set(-6.18, 0.58, 0);
    const postR = postL.clone();
    postR.position.x = 6.18;
    scene.add(net, tape, strap, postL, postR);

    // Real skeletal animated athletes (Xbot.glb with Mixamo clips & 3D rackets)
    const playerHolder = new THREE.Group();
    playerHolder.position.set(0, 0, 10.6);
    playerHolder.rotation.y = Math.PI; // face net (-Z)
    scene.add(playerHolder);

    const aiHolder = new THREE.Group();
    aiHolder.position.set(0, 0, -10.6);
    scene.add(aiHolder); // faces +Z (toward net)

    const pShadow = createContactShadow(1.1, 0.42);
    const aiShadow = createContactShadow(1.1, 0.42);
    playerHolder.add(pShadow);
    aiHolder.add(aiShadow);

    let playerRig: AnimatedAthlete | null = null;
    let aiRig: AnimatedAthlete | null = null;

    void createAnimatedAthlete({
      jerseyHex: 0x0077ff,
      jointHex: 0x0f172a,
      height: 1.9,
      withRacket: true,
      racketColor: 0x0ea5e9,
      castShadow: !isSoftwareGl,
    }).then((rig) => {
      if (!alive) {
        rig.dispose();
        return;
      }
      playerRig = rig;
      playerHolder.add(rig.root);
    });

    void createAnimatedAthlete({
      jerseyHex: 0xe11d48,
      jointHex: 0x1e293b,
      height: 1.9,
      withRacket: true,
      racketColor: 0xf43f5e,
      castShadow: !isSoftwareGl,
    }).then((rig) => {
      if (!alive) {
        rig.dispose();
        return;
      }
      aiRig = rig;
      aiHolder.add(rig.root);
    });

    // Tennis ball + visible ground bounce shadow ring for crisp depth perception
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 18, 14),
      new THREE.MeshStandardMaterial({
        color: 0xd9f99d,
        emissive: 0x84cc16,
        emissiveIntensity: 0.16,
        roughness: 0.78,
      })
    );
    ball.castShadow = true;
    scene.add(ball);

    const ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
    );
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.025;
    scene.add(ballShadow);

    // Authentic Tennis match scoring: 0/15/30/40/Av + games
    const targetGames = level >= 20 ? 2 : 1;
    let pGames = 0;
    let aiGames = 0;
    let pPoints = 0;
    let aiPoints = 0;
    let playerServes = true;
    let score = 0;
    let rally = 0;
    let bouncesOnSide = 0;
    let lastSide: 'player' | 'ai' = 'player';
    let finished = false;
    let pointerX = 0;
    let playerX = 0;
    let aiX = 0;
    let prevPlayerX = 0;
    let prevAiX = 0;
    let keyLeft = false;
    let keyRight = false;

    const ballPos = new THREE.Vector3(0, 1.45, 9.2);
    const ballVel = new THREE.Vector3(0, 0, 0);
    let waitingServe = true;
    let aiServeDelay = 0;

    const pushHud = (status?: string) => {
      const ptLabel = formatTennisPoint(pPoints, aiPoints);
      onHudRef.current({
        score,
        secondaryLabel: `Jeux ${pGames}–${aiGames}`,
        secondaryValue: ptLabel,
        objectiveText: `${surface === 'clay' ? 'Terre battue' : surface === 'grass' ? 'Gazon' : 'Dur'} · ${targetGames} jeu${targetGames > 1 ? 'x' : ''}`,
        statusText: status,
      });
    };

    const scorePoint = (winner: 'player' | 'ai', reason: string) => {
      if (winner === 'player') {
        pPoints++;
        score += 120 + rally * 20;
        buzzAudio.coin();
        playerRig?.setClip('agree', 0.15);
      } else {
        aiPoints++;
        buzzAudio.lose();
        aiRig?.setClip('agree', 0.15);
      }

      const gameWinner = resolveTennisPointWinner(pPoints, aiPoints);
      if (gameWinner) {
        if (gameWinner === 'player') {
          pGames++;
          score += 450;
          pushHud(`JEU BUZZ ! (${reason})`);
        } else {
          aiGames++;
          pushHud(`Jeu adversaire (${reason})`);
        }
        pPoints = 0;
        aiPoints = 0;
        playerServes = !playerServes;

        if (pGames >= targetGames || aiGames >= targetGames) {
          finished = true;
          const won = pGames >= targetGames;
          if (won) buzzAudio.win();
          onFinishRef.current({
            won,
            score: won ? score + 300 : score,
            statsLabel: `Jeux ${pGames} – ${aiGames} · ${surface === 'clay' ? 'Terre battue' : surface === 'grass' ? 'Gazon' : 'Surface dure'}`,
          });
          return;
        }
      } else {
        pushHud(winner === 'player' ? `Point pour vous · ${reason}` : `Point adversaire · ${reason}`);
      }
      resetPoint(playerServes);
    };

    const resetPoint = (pServes: boolean) => {
      rally = 0;
      bouncesOnSide = 0;
      lastSide = pServes ? 'player' : 'ai';
      waitingServe = pServes;
      aiServeDelay = pServes ? 0 : 0.85;
      ballPos.set(pServes ? playerX + 0.35 : aiX - 0.35, 1.55, pServes ? 9.6 : -9.6);
      ballVel.set(0, 0, 0);
    };

    const hitBall = (smash = false) => {
      if (finished || pausedRef.current) return;
      const swingSide: 1 | -1 = ballPos.x >= playerX ? 1 : -1;
      playerRig?.triggerSwing(swingSide);

      if (waitingServe) {
        waitingServe = false;
        lastSide = 'player';
        bouncesOnSide = 0;
        const aimX = THREE.MathUtils.clamp(-playerX * 0.65 + (Math.random() - 0.5) * 3.0, -4.6, 4.6);
        ballVel.set((aimX - ballPos.x) * 1.15, smash ? 4.4 : 5.4, smash ? -22 : -17.5);
        buzzAudio.hit(smash ? 1.35 : 1.05);
        pushHud(smash ? 'Service canon !' : 'Service engagé');
        return;
      }

      if (ballPos.z > 2.2 && ballPos.z < 13.8 && Math.abs(ballPos.x - playerX) < 3.0 && ballVel.z > 0) {
        const steerX = (ballPos.x - playerX) * 1.9 + (keyRight ? 2.4 : keyLeft ? -2.4 : 0);
        const speedZ = -(15.2 + (smash ? 6.2 : 0) + Math.min(5, rally * 0.45));
        ballVel.set(THREE.MathUtils.clamp(steerX, -5.6, 5.6), smash ? 3.8 : 5.6, speedZ);
        lastSide = 'player';
        bouncesOnSide = 0;
        rally++;
        score += smash ? 45 : 25;
        buzzAudio.hit(smash ? 1.35 : 1.0);
        pushHud(smash ? `SMASH ! Échange ${rally}` : `Échange ${rally}`);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerX = THREE.MathUtils.clamp(nx * 6.5, -5.8, 5.8);
    };
    const onPointerDown = () => hitBall(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keyLeft = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keyRight = true;
      if (e.key === ' ') {
        e.preventDefault();
        hitBall(e.shiftKey);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keyLeft = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keyRight = false;
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    camera.position.set(0, 7.6, 17.8);
    camera.lookAt(0, 0.85, -1.2);
    pushHud('Espace / Clic pour servir · Shift+Espace smash');

    ctx.startLoop((dt, elapsed) => {
      if (pausedRef.current || finished) return;

      if (keyLeft) pointerX = THREE.MathUtils.clamp(pointerX - dt * 11.5, -5.8, 5.8);
      if (keyRight) pointerX = THREE.MathUtils.clamp(pointerX + dt * 11.5, -5.8, 5.8);

      prevPlayerX = playerX;
      playerX = THREE.MathUtils.damp(playerX, pointerX, 11.5, dt);
      playerHolder.position.x = playerX;
      const pSpeed = Math.abs(playerX - prevPlayerX) / Math.max(0.001, dt);
      playerRig?.update(dt, pSpeed);

      prevAiX = aiX;
      const aiMaxSpeed = 4.2 + curve.aiSkill * 5.2;
      const aiTarget = ballVel.z < 0 ? THREE.MathUtils.clamp(ballPos.x, -5.5, 5.5) : 0;
      aiX += Math.sign(aiTarget - aiX) * Math.min(Math.abs(aiTarget - aiX), aiMaxSpeed * dt);
      aiHolder.position.x = aiX;
      const aiSpeed = Math.abs(aiX - prevAiX) / Math.max(0.001, dt);
      aiRig?.update(dt, aiSpeed);

      if (waitingServe) {
        ballPos.set(playerX + 0.42, 1.55 + Math.sin(elapsed * 5.5) * 0.14, 9.6);
        ball.position.copy(ballPos);
        ballShadow.position.set(ballPos.x, 0.025, ballPos.z);
        return;
      }

      if (aiServeDelay > 0) {
        aiServeDelay -= dt;
        ballPos.set(aiX - 0.42, 1.55 + Math.sin(elapsed * 5.5) * 0.14, -9.6);
        ball.position.copy(ballPos);
        ballShadow.position.set(ballPos.x, 0.025, ballPos.z);
        if (aiServeDelay <= 0) {
          aiRig?.triggerSwing(1);
          const targetX = (Math.random() - 0.5) * 7.2;
          ballVel.set((targetX - aiX) * 0.9, 5.3, 14.2 + curve.aiSkill * 4.2);
          lastSide = 'ai';
          bouncesOnSide = 0;
          buzzAudio.hit(0.95);
        }
        return;
      }

      // Physics step + net cord check
      const prevZ = ballPos.z;
      ballVel.y -= 13.8 * dt;
      ballPos.addScaledVector(ballVel, dt);

      if ((prevZ > 0 && ballPos.z <= 0) || (prevZ < 0 && ballPos.z >= 0)) {
        if (ballPos.y < 0.88 && Math.abs(ballPos.x) < 6.1) {
          // Ball hits net!
          buzzAudio.bounce(0.7);
          scorePoint(lastSide === 'player' ? 'ai' : 'player', 'Filet');
          return;
        }
      }

      // Ground bounce & double-bounce fault rule
      if (ballPos.y <= 0.21) {
        ballPos.y = 0.21;
        const bounceRest = surface === 'clay' ? 0.72 : surface === 'grass' ? 0.68 : 0.79;
        ballVel.y = Math.abs(ballVel.y) * bounceRest;
        buzzAudio.bounce(1.05);

        const inPlayerHalf = ballPos.z > 0;
        const isOut = Math.abs(ballPos.x) > 5.8 || Math.abs(ballPos.z) > 13.2;
        if (bouncesOnSide === 0 && isOut) {
          scorePoint(lastSide === 'player' ? 'ai' : 'player', 'Faute');
          return;
        }
        if ((inPlayerHalf && lastSide === 'ai') || (!inPlayerHalf && lastSide === 'player')) {
          bouncesOnSide++;
          if (bouncesOnSide >= 2) {
            scorePoint(inPlayerHalf ? 'ai' : 'player', 'Double rebond');
            return;
          }
        }
      }

      // AI return shot
      if (
        ballVel.z < 0 &&
        ballPos.z <= -9.2 &&
        ballPos.z >= -11.6 &&
        Math.abs(ballPos.x - aiX) < 1.9 + (1 - curve.aiSkill) * 0.45
      ) {
        const missChance = Math.max(0.06, 0.34 - curve.aiSkill * 0.25);
        if (Math.random() >= missChance || rally < 1) {
          aiRig?.triggerSwing(ballPos.x >= aiX ? 1 : -1);
          const aimX = (Math.random() - 0.5) * 7.6;
          ballVel.set((aimX - ballPos.x) * 1.02, 5.5, 14.5 + curve.aiSkill * 5.2 + Math.min(4, rally * 0.32));
          lastSide = 'ai';
          bouncesOnSide = 0;
          buzzAudio.hit(0.95);
        }
      }

      // Deep out / missed ball checks
      if (ballPos.z < -15.5) {
        scorePoint(bouncesOnSide >= 1 ? 'player' : 'ai', bouncesOnSide >= 1 ? 'Coup gagnant !' : 'Longueur');
        return;
      } else if (ballPos.z > 15.5) {
        scorePoint(bouncesOnSide >= 1 ? 'ai' : 'player', bouncesOnSide >= 1 ? 'Ace / Gagnant' : 'Faute fond');
        return;
      }

      ball.position.copy(ballPos);
      ballShadow.position.set(ballPos.x, 0.025, ballPos.z);
      const sScale = Math.max(0.35, 1 - ballPos.y * 0.12);
      ballShadow.scale.setScalar(sScale);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, playerX * 0.32, 4, dt);
      camera.lookAt(ballPos.x * 0.15, 0.7, -1.2);
    });

    return () => {
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      alive = false;
      playerRig?.dispose();
      aiRig?.dispose();
      netTex.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
