import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createAnimatedAthlete, type AnimatedAthlete } from '../../three/athleteRig';
import { bindResponsiveCameraFit } from '../../three/cameraFraming';
import { createContactShadow, createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createParticleSystem } from '../../three/fxHelpers';

function createTableTopTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#0f3d73');
  grad.addColorStop(0.5, '#17549a');
  grad.addColorStop(1, '#0f3d73');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 1024);

  // Subtle matte grain
  g.fillStyle = 'rgba(255,255,255,0.018)';
  for (let i = 0; i < 1600; i++) {
    g.fillRect(Math.random() * 512, Math.random() * 1024, 2, 2);
  }

  // ITTF painted white border & center dividing line
  g.strokeStyle = '#f8fafc';
  g.lineWidth = 10;
  g.strokeRect(10, 10, 492, 1004);
  g.fillStyle = '#f8fafc';
  g.fillRect(253, 10, 6, 1004);
  g.fillRect(10, 509, 492, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNetMeshTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 64);
  g.strokeStyle = 'rgba(226,232,240,0.85)';
  g.lineWidth = 1.5;
  for (let x = 0; x <= 256; x += 8) {
    g.beginPath();
    g.moveTo(x, 8);
    g.lineTo(x, 64);
    g.stroke();
  }
  for (let y = 10; y <= 64; y += 8) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }
  // White top tension tape
  g.fillStyle = '#f8fafc';
  g.fillRect(0, 0, 256, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export default function PingPongGame({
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

    const curve = getLevelCurve(level, 108);
    const ctx = createManagedThree(container, {
      fov: 44,
      bgHex: 0x0b1628,
      shadowRange: 16,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.48,
      hdriIntensity: 0.46,
      envIntensity: 1.15,
    });
    const { scene } = ctx;
    scene.fog = new THREE.Fog(0x0b1628, 22, 54);
    let alive = true;

    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'concrete',
      y: -2.4,
      radius: 26,
      repeat: 7,
      tint: 0x423b4f,
      roughness: 0.72,
    });

    // Tournament court mat + surrounding perimeter barriers
    const mat = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 22),
      new THREE.MeshStandardMaterial({ color: 0x7c2d3b, roughness: 0.88 })
    );
    mat.rotation.x = -Math.PI / 2;
    mat.position.y = -2.37;
    mat.receiveShadow = true;
    scene.add(mat);

    const barrierMat = new THREE.MeshStandardMaterial({ color: 0x0f2544, roughness: 0.55 });
    const trimMat = new THREE.MeshBasicMaterial({ color: 0x00b4ff });
    for (const sx of [-7.1, 7.1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.3, 22), barrierMat);
      b.position.set(sx, -1.72, 0);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 22), trimMat);
      t.position.set(sx, -1.08, 0);
      scene.add(b, t);
    }
    const backBar = new THREE.Mesh(new THREE.BoxGeometry(14.4, 1.3, 0.2), barrierMat);
    backBar.position.set(0, -1.72, -11.0);
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.08, 0.22), trimMat);
    backTrim.position.set(0, -1.08, -11.0);
    scene.add(backBar, backTrim);

    // Overhead arena light beam
    const hallSpot = new THREE.PointLight(0xf8fbff, 18, 28, 1.4);
    hallSpot.position.set(0, 8.2, 0);
    scene.add(hallSpot);

    // Regulation proportions table
    const tW = 6.2;
    const tL = 10.8;
    const tableTex = createTableTopTexture();
    tableTex.anisotropy = ctx.maxAnisotropy;

    const topMat = new THREE.MeshPhysicalMaterial({
      map: tableTex,
      roughness: 0.34,
      metalness: 0.05,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x0b294d, roughness: 0.45 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(tW, 0.24, tL), [
      edgeMat,
      edgeMat,
      topMat,
      edgeMat,
      edgeMat,
      edgeMat,
    ]);
    top.receiveShadow = true;
    top.castShadow = true;
    scene.add(top);

    // Metal apron + folding tubular steel legs
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.3 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(tW - 0.3, 0.28, tL - 0.3), steelMat);
    apron.position.y = -0.25;
    scene.add(apron);

    const legGeo = new THREE.CylinderGeometry(0.11, 0.09, 2.25, 10);
    const footGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 10);
    for (const sx of [-tW * 0.41, tW * 0.41]) {
      for (const sz of [-tL * 0.38, tL * 0.38]) {
        const leg = new THREE.Mesh(legGeo, steelMat);
        leg.position.set(sx, -1.25, sz);
        const foot = new THREE.Mesh(footGeo, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 }));
        foot.position.set(sx, -2.35, sz);
        scene.add(leg, foot);
      }
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, tL * 0.76), steelMat);
      brace.position.set(sx, -1.55, 0);
      scene.add(brace);
    }

    // Woven net + clamp posts
    const netTex = createNetMeshTexture();
    const netH = 0.66;
    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(tW + 0.62, netH),
      new THREE.MeshStandardMaterial({
        map: netTex,
        transparent: true,
        side: THREE.DoubleSide,
        roughness: 0.9,
      })
    );
    net.position.set(0, 0.12 + netH / 2, 0);
    scene.add(net);

    const postMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
    for (const sx of [-(tW / 2 + 0.31), tW / 2 + 0.31]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, netH + 0.22, 10), postMat);
      post.position.set(sx, 0.12 + netH / 2 - 0.05, 0);
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.16), steelMat);
      clamp.position.set(sx * 0.96, 0.08, 0);
      scene.add(post, clamp);
    }

    // Ergonomic sculpted paddles (rubber + sponge + flared wood handle + edge tape)
    const makePaddle = (rubberColor: number, backColor: number) => {
      const pg = new THREE.Group();
      const head = new THREE.Group();
      const front = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 0.055, 24),
        new THREE.MeshStandardMaterial({ color: rubberColor, roughness: 0.52 })
      );
      front.rotation.x = Math.PI / 2;
      front.position.z = 0.032;
      front.scale.set(1.06, 1, 0.94);

      const back = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 0.055, 24),
        new THREE.MeshStandardMaterial({ color: backColor, roughness: 0.52 })
      );
      back.rotation.x = Math.PI / 2;
      back.position.z = -0.032;
      back.scale.set(1.06, 1, 0.94);

      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.635, 0.635, 0.048, 24),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
      );
      core.rotation.x = Math.PI / 2;
      core.scale.set(1.06, 1, 0.94);

      head.add(front, back, core);

      const handleGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.09, 0.0),
          new THREE.Vector2(0.145, -0.06),
          new THREE.Vector2(0.115, -0.35),
          new THREE.Vector2(0.135, -0.68),
          new THREE.Vector2(0.11, -0.78),
          new THREE.Vector2(0.0, -0.79),
        ],
        12
      );
      handleGeo.scale(1.15, 1, 0.72);
      const handle = new THREE.Mesh(
        handleGeo,
        new THREE.MeshStandardMaterial({ color: 0xa47148, roughness: 0.58 })
      );
      handle.position.y = -0.5;
      pg.add(head, handle);
      return pg;
    };

    const pPaddle = makePaddle(0x111827, 0xdc2626);
    pPaddle.position.set(0, 0.92, tL / 2 - 0.15);
    const aiPaddle = makePaddle(0xdc2626, 0x111827);
    aiPaddle.position.set(0, 0.92, -tL / 2 + 0.15);
    scene.add(pPaddle, aiPaddle);

    // Two real rigged skeletal players standing behind both ends of the table!
    const playerHolder = new THREE.Group();
    playerHolder.position.set(-0.5, -2.36, tL / 2 + 1.15);
    playerHolder.rotation.y = Math.PI; // facing the table (-Z)
    playerHolder.add(createContactShadow(1.1, 0.36));
    scene.add(playerHolder);

    const aiHolder = new THREE.Group();
    aiHolder.position.set(0.5, -2.36, -tL / 2 - 1.15);
    aiHolder.rotation.y = 0; // facing the player (+Z)
    aiHolder.add(createContactShadow(1.1, 0.36));
    scene.add(aiHolder);

    let pRig: AnimatedAthlete | null = null;
    let aiRig: AnimatedAthlete | null = null;
    void createAnimatedAthlete({
      jerseyHex: 0x0077ff,
      jointHex: 0x0f172a,
      height: 3.45,
      castShadow: !isSoftwareGl,
    }).then((rig) => {
      if (!alive) {
        rig.dispose();
        return;
      }
      pRig = rig;
      playerHolder.add(rig.root);
    });
    void createAnimatedAthlete({
      jerseyHex: 0xe11d48,
      jointHex: 0x1e293b,
      height: 3.45,
      castShadow: !isSoftwareGl,
    }).then((rig) => {
      if (!alive) {
        rig.dispose();
        return;
      }
      aiRig = rig;
      aiHolder.add(rig.root);
    });

    // Ball + ground contact shadow + motion trail
    const ballR = 0.165;
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(ballR, 20, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, clearcoat: 0.5 })
    );
    ball.castShadow = true;
    scene.add(ball);

    const ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(ballR * 1.15, 18),
      new THREE.MeshBasicMaterial({ color: 0x04101f, transparent: true, opacity: 0.36, depthWrite: false })
    );
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.135;
    scene.add(ballShadow);

    const trailCount = 9;
    const trailMeshes: THREE.Mesh[] = [];
    const trailGeo = new THREE.SphereGeometry(ballR * 0.55, 8, 6);
    for (let i = 0; i < trailCount; i++) {
      const m = new THREE.Mesh(
        trailGeo,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: (i / trailCount) * 0.45,
          depthWrite: false,
        })
      );
      m.visible = false;
      trailMeshes.push(m);
      scene.add(m);
    }
    const trailHistory: THREE.Vector3[] = [];

    const particles = createParticleSystem(64, 0.14);
    scene.add(particles.group);

    // Real 11-point ITTF rules (win by 2, alternating serve every 2 pts / every pt at deuce)
    const targetPoints = 11;
    let pScore = 0;
    let aiScore = 0;
    let score = 0;
    let rally = 0;
    let maxRally = 0;
    let finished = false;
    let waitingServe: 'player' | 'ai' | null = 'player';
    let aiServeTimer = 0;
    let pointerX = 0;
    let pointerY = 0.92;
    let lastPX = 0;
    let keyL = false;
    let keyR = false;
    let bouncedThisHalf: 'none' | 'player' | 'ai' = 'none';
    let spinX = 0;

    const bPos = new THREE.Vector3(0, 0.95, tL / 2 - 0.65);
    const bVel = new THREE.Vector3(0, 0, 0);

    const getServer = (): 'player' | 'ai' => {
      const total = pScore + aiScore;
      if (pScore >= 10 && aiScore >= 10) return total % 2 === 0 ? 'player' : 'ai';
      return Math.floor(total / 2) % 2 === 0 ? 'player' : 'ai';
    };

    const resetPoint = (status?: string) => {
      rally = 0;
      spinX = 0;
      bouncedThisHalf = 'none';
      trailHistory.length = 0;
      trailMeshes.forEach((m) => (m.visible = false));
      const server = getServer();
      waitingServe = server;
      if (server === 'player') {
        bPos.set(pPaddle.position.x, 1.05, tL / 2 - 0.6);
        bVel.set(0, 0, 0);
      } else {
        bPos.set(0, 1.05, -tL / 2 + 0.6);
        bVel.set(0, 0, 0);
        aiServeTimer = 0.72;
      }
      pushHud(status);
    };

    const doPlayerServe = () => {
      if (waitingServe !== 'player' || finished) return;
      waitingServe = null;
      const aimX = THREE.MathUtils.clamp(-pPaddle.position.x * 0.6 + (Math.random() - 0.5) * 1.4, -3.5, 3.5);
      bPos.set(pPaddle.position.x, 0.98, tL / 2 - 0.55);
      bVel.set(aimX, 2.7, -8.8 - curve.t * 2.2);
      spinX = THREE.MathUtils.clamp((pointerX - lastPX) * 0.8, -2.5, 2.5);
      bouncedThisHalf = 'none';
      buzzAudio.hit(1.0);
    };

    const awardPoint = (winner: 'player' | 'ai', reason: string) => {
      if (winner === 'player') {
        pScore++;
        score += 130 + rally * 15;
        buzzAudio.coin();
      } else {
        aiScore++;
        buzzAudio.lose();
      }

      const pWon = pScore >= targetPoints && pScore - aiScore >= 2;
      const aiWon = aiScore >= targetPoints && aiScore - pScore >= 2;
      if (pWon || aiWon) {
        finished = true;
        if (pWon) buzzAudio.win();
        onFinishRef.current({
          won: pWon,
          score: pWon ? score + 350 : score,
          statsLabel: `${pScore} – ${aiScore} · Meilleur échange : ${maxRally}`,
        });
        return;
      }
      resetPoint(reason);
    };

    const pushHud = (status?: string) => {
      const deuce = pScore >= 10 && aiScore >= 10;
      const label = deuce
        ? pScore === aiScore
          ? 'Égalité'
          : pScore > aiScore
            ? 'Avantage Joueur'
            : 'Avantage IA'
        : waitingServe === 'player'
          ? 'Clic ou Espace pour servir'
          : `Série : ${rally}`;
      onHudRef.current({
        score,
        secondaryLabel: 'Set (11 pts)',
        secondaryValue: `${pScore} – ${aiScore}`,
        objectiveText: label,
        statusText: status,
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerX = THREE.MathUtils.clamp(nx * 3.85, -tW / 2 - 0.15, tW / 2 + 0.15);
      pointerY = THREE.MathUtils.clamp(1.0 - ny * 0.45, 0.55, 1.55);
    };
    const onPointerDown = () => {
      if (waitingServe === 'player' && !pausedRef.current && !finished) doPlayerServe();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keyL = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keyR = true;
      if (e.key === ' ') {
        e.preventDefault();
        doPlayerServe();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keyL = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keyR = false;
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    bindResponsiveCameraFit(
      ctx,
      new THREE.Box3(new THREE.Vector3(-4.1, -2.2, -6.9), new THREE.Vector3(4.1, 2.2, 6.9)),
      new THREE.Vector3(0, 0.62, 1.24),
      { padX: 0.06, padTop: 0.09, padBottom: 0.07 }
    );

    resetPoint('Premier à 11 pts (2 pts d’écart)');

    ctx.startLoop((dt) => {
      particles.update(dt);
      if (pausedRef.current || finished) return;

      if (keyL) pointerX = Math.max(-tW / 2 - 0.15, pointerX - dt * 8.4);
      if (keyR) pointerX = Math.min(tW / 2 + 0.15, pointerX + dt * 8.4);

      const pVelX = (pointerX - lastPX) / Math.max(dt, 0.008);
      lastPX = pointerX;

      pPaddle.position.x = THREE.MathUtils.damp(pPaddle.position.x, pointerX, 18, dt);
      pPaddle.position.y = THREE.MathUtils.damp(pPaddle.position.y, pointerY, 14, dt);
      pPaddle.rotation.z = THREE.MathUtils.clamp(-pVelX * 0.045, -0.5, 0.5);
      pPaddle.rotation.x = THREE.MathUtils.damp(pPaddle.rotation.x, -0.18, 12, dt);

      const prevPlX = playerHolder.position.x;
      playerHolder.position.x = THREE.MathUtils.damp(playerHolder.position.x, pPaddle.position.x - 0.5, 11, dt);
      pRig?.update(dt, Math.abs(playerHolder.position.x - prevPlX) / Math.max(dt, 0.008));

      const prevAiX = aiHolder.position.x;
      aiHolder.position.x = THREE.MathUtils.damp(aiHolder.position.x, aiPaddle.position.x + 0.5, 11, dt);
      aiRig?.update(dt, Math.abs(aiHolder.position.x - prevAiX) / Math.max(dt, 0.008));

      if (waitingServe === 'player') {
        bPos.set(pPaddle.position.x, pPaddle.position.y + 0.18, tL / 2 - 0.62);
        ball.position.copy(bPos);
        ballShadow.position.set(bPos.x, 0.135, bPos.z);
        return;
      }

      if (waitingServe === 'ai') {
        aiServeTimer -= dt;
        aiPaddle.position.x = THREE.MathUtils.damp(aiPaddle.position.x, Math.sin(aiServeTimer * 4) * 1.1, 10, dt);
        bPos.set(aiPaddle.position.x, 1.05, -tL / 2 + 0.6);
        ball.position.copy(bPos);
        ballShadow.position.set(bPos.x, 0.135, bPos.z);
        if (aiServeTimer <= 0) {
          waitingServe = null;
          bVel.set((Math.random() - 0.5) * 3.8, 2.75, 8.6 + curve.aiSkill * 2.8);
          spinX = (Math.random() - 0.5) * 2.2;
          bouncedThisHalf = 'none';
          buzzAudio.hit(0.95);
          pushHud();
        }
        return;
      }

      // AI tracking
      const aiMax = 3.8 + curve.aiSkill * 5.8;
      const aiTargetX = bVel.z < 0 ? bPos.x : bPos.x * 0.3;
      const aiDx = aiTargetX - aiPaddle.position.x;
      aiPaddle.position.x += Math.sign(aiDx) * Math.min(Math.abs(aiDx), aiMax * dt);
      aiPaddle.position.x = THREE.MathUtils.clamp(aiPaddle.position.x, -tW / 2 - 0.1, tW / 2 + 0.1);
      aiPaddle.rotation.z = THREE.MathUtils.clamp(-aiDx * 0.15, -0.45, 0.45);

      // Sub-stepped physics with Magnus sidespin & net collision
      const prevZ = bPos.z;
      bVel.x += spinX * dt * 1.15;
      bVel.y -= 10.6 * dt;
      bPos.addScaledVector(bVel, dt);

      // Table bounce
      if (bPos.y <= 0.12 + ballR && Math.abs(bPos.x) <= tW / 2 && Math.abs(bPos.z) <= tL / 2) {
        bPos.y = 0.12 + ballR;
        bVel.y = Math.abs(bVel.y) * 0.88;
        spinX *= 0.82;
        const side: 'player' | 'ai' = bPos.z >= 0 ? 'player' : 'ai';
        bouncedThisHalf = side;
        buzzAudio.bounce(1.35);
      }

      // Net cord tick
      if (prevZ * bPos.z <= 0 && bPos.y < 0.12 + netH + ballR * 0.5 && Math.abs(bPos.x) <= tW / 2 + 0.25) {
        if (bPos.y > 0.12 + netH - 0.12) {
          bVel.y = Math.max(bVel.y, 1.8);
          bVel.z *= 0.82;
          buzzAudio.click();
        } else {
          bVel.z *= -0.35;
          bVel.y = 1.6;
          buzzAudio.hit(0.45);
          particles.emit(bPos.clone(), 5, 0xf8fafc, 2.0, 0.25, -8);
        }
      }

      // Player paddle hit
      if (
        bVel.z > 0 &&
        bPos.z >= tL / 2 - 0.58 &&
        bPos.z <= tL / 2 + 0.42 &&
        Math.abs(bPos.x - pPaddle.position.x) < 1.05 &&
        bPos.y >= 0.12 &&
        bPos.y <= 1.85
      ) {
        const smash = Math.abs(pVelX) > 4.2 ? 1.8 : 0;
        bVel.z = -(8.8 + curve.t * 3.1 + Math.min(rally * 0.32, 3.6) + smash);
        bVel.x = THREE.MathUtils.clamp((bPos.x - pPaddle.position.x) * 4.2 + pVelX * 0.26, -6.4, 6.4);
        bVel.y = smash > 0 ? 2.55 : 3.05;
        spinX = THREE.MathUtils.clamp(pVelX * 0.42, -3.5, 3.5);
        rally++;
        if (rally > maxRally) maxRally = rally;
        score += smash > 0 ? 60 : 30;
        bouncedThisHalf = 'none';
        pRig?.triggerSwing(bPos.x >= playerHolder.position.x ? 1 : -1);
        particles.emit(bPos.clone(), smash > 0 ? 10 : 5, smash > 0 ? 0xfacc15 : 0x38bdf8, 3.4, 0.28, -6);
        buzzAudio.hit(smash > 0 ? 1.35 : 1.05);
        pushHud(smash > 0 ? 'SMASH !' : undefined);
      }

      // AI paddle hit
      if (
        bVel.z < 0 &&
        bPos.z <= -tL / 2 + 0.58 &&
        bPos.z >= -tL / 2 - 0.42 &&
        Math.abs(bPos.x - aiPaddle.position.x) < 1.05 &&
        bPos.y >= 0.12 &&
        bPos.y <= 1.85
      ) {
        bVel.z = 8.4 + curve.aiSkill * 3.1 + Math.min(rally * 0.28, 3.2);
        bVel.x = THREE.MathUtils.clamp((Math.random() - 0.5) * 5.2, -5.6, 5.6);
        bVel.y = 3.05;
        spinX = THREE.MathUtils.clamp((Math.random() - 0.5) * 2.8, -2.5, 2.5);
        rally++;
        if (rally > maxRally) maxRally = rally;
        bouncedThisHalf = 'none';
        aiRig?.triggerSwing(bPos.x <= aiHolder.position.x ? 1 : -1);
        buzzAudio.hit(0.95);
        pushHud();
      }

      // Out of bounds / point end
      if (bPos.z < -tL / 2 - 1.55) {
        awardPoint(bouncedThisHalf === 'ai' ? 'player' : 'ai', bouncedThisHalf === 'ai' ? 'Point joueur !' : 'Faute dehors');
      } else if (bPos.z > tL / 2 + 1.55) {
        awardPoint(bouncedThisHalf === 'player' ? 'ai' : 'player', bouncedThisHalf === 'player' ? 'Point IA' : 'Balle IA dehors !');
      } else if (bPos.y < -1.5) {
        awardPoint(bPos.z < 0 ? 'player' : 'ai', 'Point !');
      }

      // Visual updates
      ball.position.copy(bPos);
      const onTable = Math.abs(bPos.x) <= tW / 2 && Math.abs(bPos.z) <= tL / 2;
      ballShadow.visible = onTable;
      ballShadow.position.set(bPos.x, 0.135, bPos.z);
      const sScale = Math.max(0.55, 1.25 - (bPos.y - 0.28) * 0.35);
      ballShadow.scale.setScalar(sScale);

      trailHistory.unshift(bPos.clone());
      if (trailHistory.length > trailCount) trailHistory.pop();
      for (let i = 0; i < trailMeshes.length; i++) {
        const pt = trailHistory[i];
        if (pt && i > 0) {
          trailMeshes[i].visible = true;
          trailMeshes[i].position.copy(pt);
          trailMeshes[i].scale.setScalar(Math.max(0.35, 1 - i / trailCount));
        } else {
          trailMeshes[i].visible = false;
        }
      }
    });

    return () => {
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      alive = false;
      pRig?.dispose();
      aiRig?.dispose();
      tableTex.dispose();
      netTex.dispose();
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
