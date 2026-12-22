import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createAnimatedAthlete, type AnimatedAthlete } from '../../three/athleteRig';
import { createContactShadow, createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createParticleSystem } from '../../three/fxHelpers';
import { buildBowlingPin } from '../../three/sharedBuilders';
import { createBowlingLaneTexture } from '../../three/textures';

interface PinState {
  mesh: THREE.Group;
  x: number;
  z: number;
  vx: number;
  vz: number;
  down: boolean;
  fallAngle: number;
  fallAxis: THREE.Vector3;
}

const BALL_COLORS = [
  { name: 'Bleu', hex: 0x0077ff, swatch: '#0077ff' },
  { name: 'Rubis', hex: 0xe11d48, swatch: '#e11d48' },
  { name: 'Émeraude', hex: 0x10b981, swatch: '#10b981' },
  { name: 'Or', hex: 0xf59e0b, swatch: '#f59e0b' },
];

function createMonitorTexture(title: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#071326';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.strokeRect(4, 4, 248, 120);
  g.fillStyle = '#f8fafc';
  g.font = 'bold 28px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(title, 128, 52);
  g.fillStyle = color;
  g.font = 'bold 34px monospace';
  g.fillText('STRIKE!', 128, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function BowlingGame({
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

  const [spinVal, setSpinVal] = useState(0); // -1 (effet gauche) .. +1 (effet droite)
  const spinRef = useRef(spinVal);
  spinRef.current = spinVal;
  const [ballColorIdx, setBallColorIdx] = useState(0);
  const ballMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);

  useEffect(() => {
    if (ballMatRef.current) {
      ballMatRef.current.color.setHex(BALL_COLORS[ballColorIdx].hex);
    }
  }, [ballColorIdx]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const curve = getLevelCurve(level, 105);
    const ctx = createManagedThree(container, {
      fov: 48,
      bgHex: 0x0b1224,
      shadowRange: 22,
      hdri: 'studio',
      hdriBackground: true,
      hdriBlur: 0.45,
      hdriIntensity: 0.5,
      envIntensity: 1.25,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(0x0b1224, 28, 68);
    let alive = true;
    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'wood',
      y: -0.18,
      radius: 30,
      repeat: 10,
      tint: 0x453124,
      roughness: 0.5,
    });

    // Oiled maple center lane (shorter visual feel so pins read MUCH closer!)
    const laneTex = createBowlingLaneTexture();
    laneTex.anisotropy = ctx.maxAnisotropy;
    const laneMat = new THREE.MeshPhysicalMaterial({ map: laneTex, roughness: 0.16, clearcoat: 0.9 });
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 20), laneMat);
    lane.rotation.x = -Math.PI / 2;
    lane.position.z = -5.5;
    lane.receiveShadow = true;
    scene.add(lane);

    // Rich bowling alley decor: neighboring lanes, ball return racks, benches, overhead monitors & neon ribs!
    const gutterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52 });
    const darkWallMat = new THREE.MeshStandardMaterial({ color: 0x111a2e, roughness: 0.72 });
    const neonBlueMat = new THREE.MeshBasicMaterial({ color: 0x00c2ff });
    const neonAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0044aa, emissiveIntensity: 0.45 });

    for (const side of [-1, 1]) {
      // Main lane gutters & glowing LED bumpers
      const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 20), gutterMat);
      gutter.position.set(side * 1.92, -0.05, -5.5);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.45, 20), railMat);
      rail.position.set(side * 2.26, 0.18, -5.5);
      scene.add(gutter, rail);

      // Neighboring wooden bowling lanes left & right for full alley realism
      const sideLane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 20), laneMat);
      sideLane.rotation.x = -Math.PI / 2;
      sideLane.position.set(side * 4.8, 0.01, -5.5);
      sideLane.receiveShadow = true;
      scene.add(sideLane);

      // Side alley decorative pins
      for (const px of [-0.5, 0, 0.5]) {
        const dp = buildBowlingPin();
        dp.position.set(side * 4.8 + px, 0, -13.2 - Math.abs(px) * 0.6);
        scene.add(dp);
      }

      // Ball return machines next to approach
      const returnUnit = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.95, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.3 })
      );
      returnUnit.position.set(side * 2.95, 0.48, 3.6);
      const returnGlow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 1.8), side < 0 ? neonBlueMat : neonAmberMat);
      returnGlow.position.set(side * 2.95, 0.98, 3.6);
      scene.add(returnUnit, returnGlow);

      // Spare bowling balls sitting on ball return rack
      for (let bi = 0; bi < 3; bi++) {
        const sb = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 14, 12),
          new THREE.MeshPhysicalMaterial({ color: BALL_COLORS[(bi + (side > 0 ? 1 : 0)) % BALL_COLORS.length].hex, roughness: 0.12, clearcoat: 1 })
        );
        sb.position.set(side * 2.95, 1.15, 2.9 + bi * 0.65);
        scene.add(sb);
      }

      // Seating booth & table behind approach
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.55, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.65 })
      );
      bench.position.set(side * 4.6, 0.28, 5.8);
      scene.add(bench);

      // Outer bowling hall walls + neon strip accents
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.5, 28), darkWallMat);
      wall.position.set(side * 7.8, 3.6, -4.5);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 24), side < 0 ? neonBlueMat : neonAmberMat);
      strip.position.set(side * 7.55, 3.1, -4.5);
      scene.add(wall, strip);
    }

    // Overhead hanging scoring monitors (left & right lanes)
    const monTexL = createMonitorTexture('PISTE 4', '#38bdf8');
    const monTexR = createMonitorTexture('PISTE 5', '#f59e0b');
    const makeMonitor = (x: number, tex: THREE.CanvasTexture) => {
      const mg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.3, 0.2), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3 }));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.1), new THREE.MeshBasicMaterial({ map: tex }));
      scr.position.z = 0.11;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8 }));
      pole.position.y = 1.6;
      mg.add(body, scr, pole);
      mg.position.set(x, 4.15, -4.2);
      return mg;
    };
    scene.add(makeMonitor(-3.2, monTexL), makeMonitor(3.2, monTexR));

    // Back pin deck wall + illuminated overhead pinsetter mask spanning all 3 lanes
    const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 4.8, 0.5), new THREE.MeshStandardMaterial({ color: 0x080f1f, roughness: 0.6 }));
    deck.position.set(0, 2.2, -15.9);
    const mask = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 1.8, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.25 })
    );
    mask.position.set(0, 3.2, -13.0);
    const maskGlow = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.16, 0.74), neonBlueMat);
    maskGlow.position.set(0, 2.38, -13.0);

    const foulLine = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.14), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    foulLine.rotation.x = -Math.PI / 2;
    foulLine.position.set(0, 0.015, 2.2);

    const warmPinSpot = new THREE.PointLight(0xfff4d6, 16, 16, 1.2);
    warmPinSpot.position.set(0, 3.2, -12.6);
    const particles = createParticleSystem(84, 0.2);
    scene.add(deck, mask, maskGlow, foulLine, warmPinSpot, particles.group);

    // 10-pin triangle rack brought closer (-12.5 instead of -15.6!)
    const pins: PinState[] = [];
    const pinPositions: Array<[number, number]> = [];
    const baseZ = -12.5;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col <= row; col++) {
        pinPositions.push([(col - row / 2) * 0.62, baseZ - row * 0.55]);
      }
    }
    for (const [x, z] of pinPositions) {
      const mesh = buildBowlingPin();
      mesh.position.set(x, 0, z);
      scene.add(mesh);
      pins.push({ mesh, x, z, vx: 0, vz: 0, down: false, fallAngle: 0, fallAxis: new THREE.Vector3(1, 0, 0) });
    }

    // Customizable glossy bowling ball
    const ballMat = new THREE.MeshPhysicalMaterial({
      color: BALL_COLORS[ballColorIdx].hex,
      metalness: 0.48,
      roughness: 0.07,
      clearcoat: 1.0,
    });
    ballMatRef.current = ballMat;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 18), ballMat);
    ball.position.set(0, 0.32, 3.2);
    ball.castShadow = true;
    scene.add(ball);

    // Real skeletal animated Bowler standing behind the approach holding & releasing the ball!
    const bowlerHolder = new THREE.Group();
    bowlerHolder.position.set(-0.55, 0, 4.15);
    bowlerHolder.rotation.y = Math.PI; // facing down the lane (-Z)
    bowlerHolder.add(createContactShadow(1.1, 0.38));
    scene.add(bowlerHolder);
    let bowlerRig: AnimatedAthlete | null = null;
    void createAnimatedAthlete({
      jerseyHex: 0xfacc15,
      jointHex: 0x0f172a,
      height: 1.9,
      castShadow: !isSoftwareGl,
    }).then((rig) => {
      if (!alive) {
        rig.dispose();
        return;
      }
      bowlerRig = rig;
      bowlerHolder.add(rig.root);
    });

    // Curved dotted hook preview line (shows EXACT spin curve!)
    const curveDots: THREE.Mesh[] = [];
    const cDotGeo = new THREE.SphereGeometry(0.08, 8, 6);
    const cDotMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 16; i++) {
      const d = new THREE.Mesh(cDotGeo, cDotMat);
      curveDots.push(d);
      scene.add(d);
    }

    const targetScore = 24 + Math.min(60, Math.floor(level * 0.7));
    const maxFrames = 3 + Math.floor(curve.t * 2);
    let frame = 1;
    let ballInFrame: 1 | 2 = 1;
    let throwsUsed = 0;
    let totalDown = 0;
    let score = 0;
    let rolling = false;
    let releasing = false;
    let releaseTimer = 0;
    let resetTimer = 0;
    let finished = false;
    let aimX = 0;
    let activeSpin = 0;
    let lastStatus = '';
    const ballVel = new THREE.Vector3();

    const resetRack = () => {
      pins.forEach((p, idx) => {
        const [x, z] = pinPositions[idx];
        p.x = x;
        p.z = z;
        p.vx = 0;
        p.vz = 0;
        p.down = false;
        p.fallAngle = 0;
        p.mesh.visible = true;
        p.mesh.position.set(x, 0, z);
        p.mesh.rotation.set(0, 0, 0);
      });
    };

    const throwBall = () => {
      if (rolling || releasing || finished || pausedRef.current) return;
      releasing = true;
      releaseTimer = 0.34;
      throwsUsed++;
      activeSpin = spinRef.current * 4.2;
      bowlerRig?.triggerSwing(1);
      curveDots.forEach((d) => (d.visible = false));
    };

    const onPointerMove = (e: PointerEvent) => {
      if (rolling || releasing) return;
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      aimX = THREE.MathUtils.clamp(nx * 1.45, -1.35, 1.35);
    };
    const onPointerDown = () => throwBall();
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'q') aimX = Math.max(-1.35, aimX - 0.14);
      if (k === 'arrowright' || k === 'd') aimX = Math.min(1.35, aimX + 0.14);
      if (k === 'a' || k === 'z') setSpinVal((s) => Math.max(-1, Number((s - 0.25).toFixed(2))));
      if (k === 'e') setSpinVal((s) => Math.min(1, Number((s + 0.25).toFixed(2))));
      if (k === ' ') {
        e.preventDefault();
        throwBall();
      }
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    camera.position.set(0.35, 2.75, 7.2);
    camera.lookAt(0, 0.7, -10.5);

    ctx.startLoop((dt) => {
      particles.update(dt);
      if (pausedRef.current || finished) return;

      if (bowlerRig) {
        bowlerRig.update(dt, releasing ? 2.5 : 0);
      }

      if (releasing) {
        releaseTimer -= dt;
        bowlerHolder.position.z = THREE.MathUtils.lerp(bowlerHolder.position.z, 2.65, Math.min(1, dt * 8));
        ball.position.set(aimX, 0.36, bowlerHolder.position.z - 0.55);
        if (releaseTimer <= 0) {
          releasing = false;
          rolling = true;
          ballVel.set(activeSpin * 0.22, 0, -14.8 - curve.t * 2);
          buzzAudio.hit(1.1);
        }
        return;
      }

      if (rolling) {
        if (resetTimer > 0) {
          resetTimer -= dt;
          if (resetTimer <= 0) {
            const downNow = pins.filter((p) => p.down).length;
            const isStrike = ballInFrame === 1 && downNow === 10;
            const isSpare = ballInFrame === 2 && downNow === 10;
            if (isStrike) {
              score += 180;
              lastStatus = 'STRIKE ! +180';
              buzzAudio.win();
            } else if (isSpare) {
              score += 110;
              lastStatus = 'SPARE ! +110';
              buzzAudio.coin();
            } else {
              lastStatus = '';
            }

            const endOfFrame = isStrike || ballInFrame === 2;
            if (endOfFrame) {
              frame++;
              ballInFrame = 1;
              resetRack();
            } else {
              ballInFrame = 2;
              pins.forEach((p) => {
                if (p.down) p.mesh.visible = false;
              });
            }

            if (frame > maxFrames || totalDown >= targetScore) {
              finished = true;
              const won = totalDown >= targetScore;
              if (won) buzzAudio.win();
              else buzzAudio.lose();
              onFinishRef.current({ won, score, statsLabel: `${totalDown} quilles abattues (${throwsUsed} lancers)` });
              return;
            }
            rolling = false;
            ball.position.set(aimX, 0.32, 3.2);
            ballVel.set(0, 0, 0);
            bowlerHolder.position.set(aimX - 0.45, 0, 4.15);
            camera.position.set(0.35, 2.75, 7.2);
            camera.lookAt(0, 0.7, -10.5);
          }
        } else {
          // Real hook curve acceleration (stronger down-lane as the ball hits the dry backend!)
          const backendBoost = ball.position.z < -4 ? 1.85 : 0.75;
          ballVel.x += activeSpin * backendBoost * dt;
          ball.position.addScaledVector(ballVel, dt);
          ball.rotation.x -= Math.abs(ballVel.z) * dt * 2.2;
          ball.rotation.z -= activeSpin * dt * 1.4;

          camera.position.z = THREE.MathUtils.damp(camera.position.z, Math.max(-2.8, ball.position.z + 5.6), 3.4, dt);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, ball.position.x * 0.45, 3, dt);
          camera.lookAt(ball.position.x * 0.35, 0.55, Math.min(-8, ball.position.z - 4));

          for (const p of pins) {
            if (Math.hypot(ball.position.x - p.x, ball.position.z - p.z) < 0.58 && !p.down) {
              p.down = true;
              totalDown++;
              score += 20;
              const dx = p.x - ball.position.x;
              const dz = p.z - ball.position.z;
              p.vx = dx * 9.8 + ballVel.x * 0.65;
              p.vz = dz * 7.8 + ballVel.z * 0.68;
              p.fallAxis.set(-dz, 0, dx).normalize();
              particles.emit(new THREE.Vector3(p.x, 0.45, p.z), 5, 0x38bdf8, 4.5, 0.35, -9);
              buzzAudio.hit(1.1);
            }
          }

          if (ball.position.z < -15.2) {
            resetTimer = 1.25;
          }
        }

        for (const p of pins) {
          if (p.down) {
            p.x += p.vx * dt;
            p.z += p.vz * dt;
            p.vx *= 0.94;
            p.vz *= 0.94;
            p.fallAngle = Math.min(Math.PI / 2, p.fallAngle + dt * 6.5);
            p.mesh.position.set(p.x, 0.14, p.z);
            p.mesh.setRotationFromAxisAngle(p.fallAxis, p.fallAngle);
            for (const other of pins) {
              if (!other.down && Math.hypot(p.x - other.x, p.z - other.z) < 0.56) {
                other.down = true;
                totalDown++;
                score += 20;
                other.vx = (other.x - p.x) * 8;
                other.vz = (other.z - p.z) * 8;
                other.fallAxis.set(-(other.z - p.z), 0, other.x - p.x).normalize();
              }
            }
          }
        }
      } else {
        // Position bowler & ball smoothly along approach and show REAL curved hook preview!
        ball.position.set(aimX, 0.32, 3.2);
        bowlerHolder.position.x = THREE.MathUtils.lerp(bowlerHolder.position.x, aimX - 0.48, Math.min(1, dt * 10));
        bowlerHolder.position.z = THREE.MathUtils.lerp(bowlerHolder.position.z, 4.15, Math.min(1, dt * 10));
        const previewSpin = spinRef.current * 4.2;
        let px = aimX;
        let pz = 2.6;
        let vx = previewSpin * 0.22;
        const vz = -14.8 - curve.t * 2;
        for (let i = 0; i < curveDots.length; i++) {
          const sdt = 0.068;
          const bBoost = pz < -4 ? 1.85 : 0.75;
          vx += previewSpin * bBoost * sdt;
          px += vx * sdt;
          pz += vz * sdt;
          curveDots[i].visible = pz > -13.2 && Math.abs(px) < 1.8;
          curveDots[i].position.set(px, 0.06, pz);
          curveDots[i].scale.setScalar(Math.max(0.5, 1.15 - i * 0.03));
        }
      }

      onHudRef.current({
        score,
        secondaryLabel: 'Quilles',
        secondaryValue: `${totalDown}/${targetScore}`,
        objectiveText: `Manche ${Math.min(frame, maxFrames)}/${maxFrames} · Effet ${Math.round(spinRef.current * 100)}%`,
        statusText: lastStatus || undefined,
      });
    });

    return () => {
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      bowlerRig?.dispose();
      monTexL.dispose();
      monTexR.dispose();
      alive = false;
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full cursor-pointer" />

      {/* Compact spin / curve effect & ball color selector (bottom-left) */}
      <div className="absolute bottom-2.5 left-2.5 z-20 flex flex-wrap items-center gap-2 rounded-lg bg-[#08101d]/75 border border-white/12 px-2.5 py-1.5">
        <span className="text-[10px] font-medium text-sky-300">Effet</span>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.1}
          value={spinVal}
          onChange={(e) => setSpinVal(parseFloat(e.target.value))}
          onPointerDown={(e) => e.stopPropagation()}
          className="w-20 h-1.5 accent-sky-400 cursor-pointer"
        />
        <span className="text-[10px] font-mono text-white w-9 text-right">
          {spinVal === 0 ? '0' : `${spinVal > 0 ? '+' : ''}${Math.round(spinVal * 100)}`}
        </span>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            buzzAudio.click();
            setSpinVal(0);
          }}
          className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-white hover:bg-white/20 cursor-pointer"
        >
          Droit
        </button>
        <div className="flex items-center gap-1 pl-1" onPointerDown={(e) => e.stopPropagation()}>
          {BALL_COLORS.map((bc, idx) => (
            <button
              key={bc.name}
              type="button"
              aria-label={`Boule ${bc.name}`}
              onClick={() => {
                buzzAudio.click();
                setBallColorIdx(idx);
              }}
              className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                ballColorIdx === idx ? 'border-white scale-125' : 'border-white/30'
              }`}
              style={{ backgroundColor: bc.swatch }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
