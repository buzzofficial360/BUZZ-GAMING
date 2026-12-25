import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve, seededRand } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createPbrMaterial, loadModelClone } from '../../three/assetLoader';
import { createAnimatedAthlete, type AnimatedAthlete } from '../../three/athleteRig';
import { createContactShadow, createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { enhanceOutdoorVenue } from '../../three/envEnhancer';
import { createGrassTexture } from '../../three/textures';

function buildGolfClub(): THREE.Group {
  const club = new THREE.Group();
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.22 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const headMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.18, clearcoat: 0.9 });

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.28, 8), gripMat);
  grip.position.y = -0.14;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, 0.92, 8), shaftMat);
  shaft.position.y = -0.72;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.095), headMat);
  head.position.set(0.055, -1.18, 0.03);
  club.add(grip, shaft, head);
  return club;
}

export default function GolfGame({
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

    const curve = getLevelCurve(level, 107);
    const rand = seededRand(curve.seed);
    const ctx = createManagedThree(container, {
      fov: 48,
      bgHex: 0x9bd1f7,
      shadowRange: 26,
      hdri: 'day_sky',
      hdriBackground: true,
      hdriBlur: 0.02,
      envIntensity: 1.05,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(0xaed7f5, 42, 130);
    let alive = true;
    const venue = enhanceOutdoorVenue(scene, ctx.maxAnisotropy, () => alive, {
      radius: 28,
      groundPbr: 'grass',
      groundTint: 0x7da868,
      groundY: -0.08,
      treeKey: 'pine_tree_1',
      treeCount: 18,
      withBirds: true,
    });

    // Fairway ground
    const fairway = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 62),
      new THREE.MeshStandardMaterial({ map: createGrassTexture(6, 8, '#2b8a3e', '#349948'), roughness: 0.92 })
    );
    fairway.rotation.x = -Math.PI / 2;
    fairway.receiveShadow = true;
    scene.add(fairway);

    // Hole placement — parcours 9 trous, chaque trou a sa propre graine
    const totalHoles = 9;
    let holeIndex = 0;
    let holeX = (rand() - 0.5) * 9.5;
    let holeZ = -10 - rand() * 8;
    const green = new THREE.Mesh(
      new THREE.CircleGeometry(4.4, 30),
      new THREE.MeshStandardMaterial({ color: 0x45b357, roughness: 0.85 })
    );
    green.rotation.x = -Math.PI / 2;
    green.position.set(holeX, 0.02, holeZ);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.05, 18),
      new THREE.MeshBasicMaterial({ color: 0x0b1220 })
    );
    cup.position.set(holeX, 0.03, holeZ);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 3.1, 8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.6 })
    );
    pole.position.set(holeX, 1.55, holeZ);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.55, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.5 })
    );
    flag.position.set(holeX + 0.55, 2.75, holeZ);
    scene.add(green, cup, pole, flag);

    // Sand bunkers with real Poly Haven PBR sand material
    const bunkerMat = createPbrMaterial('sand', {
      repeatX: 2,
      repeatY: 2,
      normalScale: 0.9,
      fallbackColor: 0xe7d29b,
      tint: 0xf4e3b8,
      roughness: 0.95,
      isAlive: () => alive,
    });
    const bunkers: Array<{ x: number; z: number; r: number }> = [];
    const bunkerCount = Math.min(4, 1 + Math.floor(curve.tier / 2));
    for (let i = 0; i < bunkerCount; i++) {
      const bx = (rand() - 0.5) * 14;
      const bz = -2 - rand() * 14;
      const br = 1.6 + rand() * 1.1;
      if (Math.hypot(bx - holeX, bz - holeZ) < br + 2.2) continue;
      const bm = new THREE.Mesh(new THREE.CircleGeometry(br, 24), bunkerMat);
      bm.rotation.x = -Math.PI / 2;
      bm.position.set(bx, 0.02, bz);
      bm.receiveShadow = true;
      scene.add(bm);
      bunkers.push({ x: bx, z: bz, r: br });
    }

    // Real Quaternius pine trees lining the fairway
    void loadModelClone('pine_tree_1', { targetHeight: 7.2, castShadow: !isSoftwareGl }).then(({ root }) => {
      if (!alive) return;
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const tree = root.clone(true);
        tree.position.set(side * (12 + rand() * 6), 0, 10 - i * 2.3);
        tree.scale.setScalar(0.85 + (i % 3) * 0.14);
        tree.rotation.y = i * 1.7;
        scene.add(tree);
      }
    });

    // Golf ball
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 18, 14),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 0.7 })
    );
    ball.position.set(0, 0.24, 9);
    ball.castShadow = true;
    scene.add(ball);

    // Real skeletal animated Golfer standing beside the ball holding a 3D golf club!
    const golferHolder = new THREE.Group();
    golferHolder.add(createContactShadow(1.15, 0.4));
    scene.add(golferHolder);
    let golferRig: AnimatedAthlete | null = null;
    void createAnimatedAthlete({
      jerseyHex: 0xdc2626,
      jointHex: 0x1e293b,
      height: 1.92,
      castShadow: !isSoftwareGl,
    }).then((rig) => {
      if (!alive) {
        rig.dispose();
        return;
      }
      golferRig = rig;
      if (rig.rightHand) {
        const club = buildGolfClub();
        const s = rig.root.scale.x || 1;
        club.scale.setScalar(1 / Math.max(0.01, s));
        club.rotation.set(0.25, 0, 0.18);
        rig.rightHand.add(club);
      }
      golferHolder.add(rig.root);
    });

    // Parabolic dotted trajectory preview arc
    const arcDots: THREE.Mesh[] = [];
    const arcDotGeo = new THREE.SphereGeometry(0.11, 10, 8);
    const arcDotMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 14; i++) {
      const d = new THREE.Mesh(arcDotGeo, arcDotMat);
      d.visible = false;
      arcDots.push(d);
      scene.add(d);
    }

    let windStrength = Math.round((rand() * 3.5 + curve.t * 3.0) * 10) / 10;
    let windDir = rand() < 0.5 ? -1 : 1;
    let windX = windDir * windStrength * 0.42;

    let par = 3 + (Math.hypot(holeX, holeZ - 9) > 22 ? 1 : 0);
    let maxStrokes = par + 2;
    let strokes = 0;
    let totalStrokes = 0;
    let totalPar = 0;
    let bx = 0;
    let by = 0.24;
    let bz = 9;
    let vx = 0;
    let vy = 0;
    let vz = 0;
    let aimAngle = Math.atan2(holeZ - bz, holeX - bx);
    let charging = false;
    let power = 0;
    let finished = false;
    let keyL = false;
    let keyR = false;
    let followThrough = 0;

    const isMoving = () => Math.hypot(vx, vz) > 0.08 || by > 0.26;

    const shoot = (p: number) => {
      if (finished || pausedRef.current || isMoving()) return;
      const spd = 6 + p * 18;
      vx = Math.cos(aimAngle) * spd;
      vz = Math.sin(aimAngle) * spd;
      vy = 2.8 + p * 6.5;
      strokes++;
      followThrough = 0.55;
      golferRig?.triggerSwing(1);
      buzzAudio.hit(0.7 + p * 0.6);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isMoving()) return;
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      aimAngle = -Math.PI / 2 + nx * 0.9;
    };
    const onPointerDown = () => {
      if (finished || pausedRef.current || isMoving()) return;
      charging = true;
      power = 0.15;
    };
    const onPointerUp = () => {
      if (!charging) return;
      charging = false;
      shoot(power);
      power = 0;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'q') keyL = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keyR = true;
      if (e.key === ' ' && !charging && !isMoving()) {
        e.preventDefault();
        charging = true;
        power = 0.15;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'q') keyL = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keyR = false;
      if (e.key === ' ' && charging) {
        charging = false;
        shoot(power);
        power = 0;
      }
    };

    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    ctx.startLoop((dt, elapsed) => {
      venue.update(dt, elapsed);
      if (pausedRef.current || finished) return;
      if (keyL) aimAngle -= dt * 1.4;
      if (keyR) aimAngle += dt * 1.4;
      if (charging) power = Math.min(1, power + dt * 0.9);

      const moving = isMoving();
      flag.rotation.y = Math.sin(elapsed * 5.5) * 0.18 + (windDir > 0 ? 0 : Math.PI);
      flag.position.x = holeX + windDir * 0.55;

      // Keep golfer positioned realistically next to the ball when addressing & swinging
      if (!moving) {
        const sideX = Math.sin(aimAngle);
        const sideZ = -Math.cos(aimAngle);
        golferHolder.position.set(bx - sideX * 0.85, 0, bz - sideZ * 0.85);
        golferHolder.rotation.y = Math.atan2(sideX, sideZ);
      }
      if (golferRig) {
        golferRig.update(dt, 0);
        if (charging) {
          // Smooth backswing rotation proportional to power charge
          golferHolder.rotation.y += power * 0.45;
          if (golferRig.rightArm) {
            golferRig.rightArm.rotation.x = THREE.MathUtils.lerp(golferRig.rightArm.rotation.x, -power * 1.35, Math.min(1, dt * 8));
          }
        } else if (followThrough > 0) {
          followThrough = Math.max(0, followThrough - dt);
          golferHolder.rotation.y -= 0.55 * (1 - followThrough / 0.55);
        }
      }

      if (!moving) {
        const previewP = charging ? power : 0.45;
        const pSpd = 6 + previewP * 18;
        const pvx = Math.cos(aimAngle) * pSpd;
        const pvz = Math.sin(aimAngle) * pSpd;
        const pvy = 2.8 + previewP * 6.5;
        for (let i = 0; i < arcDots.length; i++) {
          const t = (i + 1) * 0.1;
          const ax = bx + pvx * t + 0.5 * windX * t * t;
          const ay = by + pvy * t - 0.5 * 12.5 * t * t;
          const az = bz + pvz * t;
          if (ay >= 0.12) {
            arcDots[i].visible = true;
            arcDots[i].position.set(ax, ay, az);
            arcDots[i].scale.setScalar(Math.max(0.55, 1.15 - i * 0.045));
          } else {
            arcDots[i].visible = false;
          }
        }
      } else {
        arcDots.forEach((d) => (d.visible = false));
        vy -= 12.5 * dt;
        if (by > 0.3) vx += windX * dt;
        bx += vx * dt;
        by += vy * dt;
        bz += vz * dt;
        if (by <= 0.24) {
          by = 0.24;
          if (Math.abs(vy) > 1.2) {
            vy = Math.abs(vy) * 0.48;
            buzzAudio.bounce(0.9);
          } else {
            vy = 0;
          }
          const inSand = bunkers.some((bk) => Math.hypot(bx - bk.x, bz - bk.z) < bk.r);
          const drag = Math.pow(inSand ? 0.08 : 0.35, dt);
          vx *= drag;
          vz *= drag;
          if (Math.hypot(vx, vz) < 0.08 && by <= 0.25) {
            vx = 0;
            vz = 0;
          }
        }
        if (Math.abs(bx) > 20) vx *= -0.6;
        if (bz > 16 || bz < -26) vz *= -0.6;
        ball.position.set(bx, by, bz);

        const dHole = Math.hypot(bx - holeX, bz - holeZ);
        if (dHole < 0.56 && by < 0.6 && Math.hypot(vx, vz) < 10) {
          totalStrokes += strokes;
          totalPar += par;
          if (holeIndex < totalHoles - 1) {
            holeIndex++;
            holeX = (rand() - 0.5) * 9.5;
            holeZ = -10 - rand() * 8 - holeIndex * 0.35;
            green.position.set(holeX, 0.02, holeZ);
            cup.position.set(holeX, 0.03, holeZ);
            pole.position.set(holeX, 1.55, holeZ);
            flag.position.set(holeX + 0.55, 2.75, holeZ);
            windStrength = Math.round((rand() * 3.5 + curve.t * 3.0) * 10) / 10;
            windDir = rand() < 0.5 ? -1 : 1;
            windX = windDir * windStrength * 0.42;
            par = 3 + (Math.hypot(holeX, holeZ - 9) > 22 ? 1 : 0);
            maxStrokes = par + 2;
            strokes = 0;
            bx = 0; by = 0.24; bz = 9;
            vx = 0; vy = 0; vz = 0;
            ball.position.set(bx, by, bz);
            aimAngle = Math.atan2(holeZ - bz, holeX - bx);
            buzzAudio.coin();
            return;
          }
          finished = true;
          const score = Math.max(150, 2400 - Math.max(0, totalStrokes - totalPar) * 90);
          buzzAudio.win();
          onFinishRef.current({
            won: totalStrokes <= totalPar + totalHoles * 2,
            score,
            statsLabel: `Parcours 9 trous : ${totalStrokes} coups (Par ${totalPar})`,
          });
          return;
        }
      }

      if (!moving && strokes >= maxStrokes && !finished) {
        finished = true;
        buzzAudio.lose();
        onFinishRef.current({ won: false, score: 100, statsLabel: `Limite atteinte (${strokes} coups)` });
      }

      // Dynamic close behind-the-golfer camera (just like PGA 2K!)
      camera.position.x = THREE.MathUtils.damp(camera.position.x, bx - 2.2, 4, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 4.4, 4, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, bz + 8.6, 4, dt);
      camera.lookAt((bx + holeX) * 0.45, 0.85, (bz + holeZ) * 0.52);

      const distM = Math.max(0, Math.round(Math.hypot(holeX - bx, holeZ - bz) * 4));
      const windLabel = `${windDir > 0 ? '→' : '←'} ${windStrength.toFixed(1)} m/s`;
      onHudRef.current({
        score: Math.max(0, 600 - strokes * 80),
        secondaryLabel: `Vent ${windLabel}`,
        secondaryValue: `Trou ${holeIndex + 1}/${totalHoles} · ${strokes}/${maxStrokes} (Par ${par})`,
        objectiveText: charging ? `Puissance ${Math.round(power * 100)}%` : `Drapeau à ${distM} m`,
      });
    });

    return () => {
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      golferRig?.dispose();
      alive = false;
      ctx.dispose();
    };
  }, [level, restartKey]);

  return <div ref={mountRef} className="w-full h-full cursor-crosshair" />;
}
