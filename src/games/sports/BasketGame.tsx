import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createBasketballTexture, createWoodTexture } from '../../three/textures';

export default function BasketGame({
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

    const curve = getLevelCurve(level, 104);
    const ctx = createManagedThree(container, {
      fov: 50,
      bgHex: 0x132033,
      shadowRange: 18,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.45,
      hdriIntensity: 0.42,
      envIntensity: 1.15,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(0x132033, 30, 82);
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'wood',
      y: -0.04,
      radius: 28,
      repeat: 8,
      tint: 0x7e5a3d,
      roughness: 0.55,
      withCornerBarrels: true,
    });

    // Hardwood court
    const court = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 32),
      new THREE.MeshStandardMaterial({ map: createWoodTexture('#c78d52', '#8f5928', 12, 2, 2), roughness: 0.42 }),
    );
    court.rotation.x = -Math.PI / 2;
    court.receiveShadow = true;
    scene.add(court);

    // Hoop assembly
    const hoopGroup = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 4.4, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 }),
    );
    pole.position.set(0, 2.2, -9.2);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.1, 0.12),
      new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.12, transparent: true, opacity: 0.85, clearcoat: 1 }),
    );
    board.position.set(0, 4.2, -8.5);
    const targetSq = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.72, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xea580c, wireframe: true }),
    );
    targetSq.position.set(0, 3.88, -8.48);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.055, 12, 28),
      new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.65, roughness: 0.25 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 3.45, -7.85);
    const net = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.34, 0.8, 12, 2, true),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, wireframe: true, side: THREE.DoubleSide }),
    );
    net.position.set(0, 3.04, -7.85);
    hoopGroup.add(pole, board, targetSq, rim, net);
    scene.add(hoopGroup);

    // Basketball
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 22, 18),
      new THREE.MeshStandardMaterial({ map: createBasketballTexture(), roughness: 0.7 }),
    );
    ball.castShadow = true;
    ball.position.set(0, 1.5, 2.6);
    scene.add(ball);

    // Aim trajectory dots
    const dotGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff });
    const dots: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const d = new THREE.Mesh(dotGeo, dotMat);
      d.visible = false;
      dots.push(d);
      scene.add(d);
    }

    const goalScore = 3 + Math.floor(curve.t * 9);
    const timeLimit = Math.max(35, 70 - Math.floor(curve.t * 25));
    let made = 0;
    let score = 0;
    let combo = 0;
    let timer = timeLimit;
    let inFlight = false;
    let scoredThisShot = false;
    let finished = false;
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let aimX = 0;
    let power = 11.4;
    const ballVel = new THREE.Vector3();

    const resetBall = () => {
      inFlight = false;
      scoredThisShot = false;
      ball.position.set(0, 1.5, 2.6);
      ballVel.set(0, 0, 0);
    };

    const launch = (vx: number, vy: number, vz: number) => {
      if (inFlight || finished || pausedRef.current) return;
      inFlight = true;
      scoredThisShot = false;
      ballVel.set(vx, vy, vz);
      dots.forEach((d) => (d.visible = false));
      buzzAudio.hit(1.0);
    };

    const updatePreview = (vx: number, vy: number, vz: number) => {
      let px = 0;
      let py = 1.5;
      let pz = 2.6;
      for (let i = 0; i < dots.length; i++) {
        const t = (i + 1) * 0.085;
        px = vx * t;
        py = 1.5 + vy * t - 0.5 * 11.5 * t * t;
        pz = 2.6 + vz * t;
        dots[i].position.set(px, Math.max(0.2, py), pz);
        dots[i].visible = true;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (inFlight || finished || pausedRef.current) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = (e.clientX - startX) * 0.015;
      const dy = Math.max(40, startY - e.clientY);
      aimX = THREE.MathUtils.clamp(dx, -3.5, 3.5);
      power = THREE.MathUtils.clamp(9.2 + dy * 0.018, 9.2, 13.8);
      updatePreview(aimX, power * 0.88, -power * 0.82);
    };
    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      launch(aimX, power * 0.88, -power * 0.82);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        launch(0, 10.6, -9.85);
      }
    };
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    camera.position.set(0, 3.4, 7.6);
    camera.lookAt(0, 2.8, -8);

    ctx.startLoop((dt, elapsed) => {
      if (pausedRef.current || finished) return;
      timer -= dt;
      if (level >= 4) {
        hoopGroup.position.x = Math.sin(elapsed * (0.7 + curve.t * 1.3)) * Math.min(3.0, 0.8 + curve.t * 2.2);
      }

      if (inFlight) {
        ballVel.y -= 11.5 * dt;
        ball.position.addScaledVector(ballVel, dt);
        ball.rotation.x -= dt * 8;

        // Backboard bounce
        if (ball.position.z <= -8.15 && ball.position.z >= -8.8 && Math.abs(ball.position.x - hoopGroup.position.x) < 1.7 && ball.position.y > 3.1 && ball.position.y < 5.3) {
          ballVel.z = Math.abs(ballVel.z) * 0.55;
          buzzAudio.bounce(0.9);
        }

        // Rim score check
        const dx = ball.position.x - hoopGroup.position.x;
        const dz = ball.position.z + 7.85;
        if (!scoredThisShot && ballVel.y < 0 && Math.abs(ball.position.y - 3.45) < 0.35 && Math.hypot(dx, dz) < 0.54) {
          scoredThisShot = true;
          made++;
          combo++;
          score += 100 * combo;
          buzzAudio.coin();
          if (made >= goalScore) {
            finished = true;
            buzzAudio.win();
            onFinishRef.current({ won: true, score: score + Math.floor(timer * 15), statsLabel: `${made} paniers inscrits` });
          }
        }

        if (ball.position.y < 0.35 || ball.position.z < -12) {
          if (!scoredThisShot) combo = 0;
          resetBall();
        }
      }

      onHudRef.current({
        score,
        secondaryLabel: 'Paniers',
        secondaryValue: `${made}/${goalScore}`,
        timerSeconds: timer,
        combo,
        objectiveText: 'Glissez vers le haut pour tirer',
      });

      if (timer <= 0 && !finished) {
        finished = true;
        buzzAudio.lose();
        onFinishRef.current({ won: false, score, statsLabel: `${made}/${goalScore} paniers réussis` });
      }
    });

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-pointer" />;
}
