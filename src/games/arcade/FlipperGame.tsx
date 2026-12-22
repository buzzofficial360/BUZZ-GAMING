import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { bindResponsiveCameraFit } from '../../three/cameraFraming';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createParticleSystem } from '../../three/fxHelpers';

function createPlayfieldTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 896;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, 896);
  bg.addColorStop(0, '#10214c');
  bg.addColorStop(0.45, '#0b1633');
  bg.addColorStop(1, '#121b38');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 896);

  // Subtle circuit / starburst graphic rings
  g.strokeStyle = 'rgba(0,194,255,0.22)';
  g.lineWidth = 3;
  for (const r of [75, 130, 195]) {
    g.beginPath();
    g.arc(256, 310, r, 0, Math.PI * 2);
    g.stroke();
  }

  // Multiplier chevrons leading up to bumper cluster
  const chevColors = ['#0ea5e9', '#38bdf8', '#facc15', '#f59e0b'];
  for (let i = 0; i < 4; i++) {
    const y = 610 - i * 44;
    g.strokeStyle = chevColors[i];
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(190, y + 22);
    g.lineTo(256, y);
    g.lineTo(322, y + 22);
    g.stroke();
  }

  // Center electric lightning emblem
  g.fillStyle = 'rgba(0,194,255,0.18)';
  g.beginPath();
  g.moveTo(270, 390);
  g.lineTo(222, 470);
  g.lineTo(256, 470);
  g.lineTo(240, 540);
  g.lineTo(294, 456);
  g.lineTo(260, 456);
  g.closePath();
  g.fill();

  // Launch lane divider stripe
  g.fillStyle = 'rgba(250,204,21,0.22)';
  g.fillRect(438, 180, 54, 680);

  // Outer border neon trim
  g.strokeStyle = '#00c2ff';
  g.lineWidth = 8;
  g.strokeRect(10, 10, 492, 876);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Distance from point (px,pz) to line segment (ax,az)-(bx,bz), plus closest point & normal. */
function closestOnSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { dist: number; cx: number; cz: number; nx: number; nz: number; t: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz || 0.0001;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + abx * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dz = pz - cz;
  const dist = Math.hypot(dx, dz) || 0.0001;
  return { dist, cx, cz, nx: dx / dist, nz: dz / dist, t };
}

export default function FlipperGame({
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
  const inputRef = useRef({ left: false, right: false, plunge: false });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const curve = getLevelCurve(level, 302);
    const targetScore = 1000 + level * 220;
    const ctx = createManagedThree(container, {
      fov: 44,
      bgHex: 0x090e1c,
      shadowRange: 18,
      hdri: 'night_city',
      hdriBackground: true,
      hdriBlur: 0.35,
      hdriIntensity: 0.58,
      envIntensity: 1.35,
    });
    const { scene } = ctx;
    let alive = true;

    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'concrete',
      y: -0.95,
      radius: 26,
      repeat: 7,
      tint: 0x263248,
      roughness: 0.65,
    });

    const w = 9.0;
    const h = 15.2;
    const laneX = 3.65; // inner divider for right-side plunger lane

    const cabinetGroup = new THREE.Group();
    scene.add(cabinetGroup);

    const pfTex = createPlayfieldTexture();
    pfTex.anisotropy = ctx.maxAnisotropy;
    const playfield = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.4, h),
      new THREE.MeshPhysicalMaterial({
        map: pfTex,
        roughness: 0.24,
        metalness: 0.16,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      })
    );
    playfield.position.y = -0.2;
    playfield.receiveShadow = true;
    cabinetGroup.add(playfield);

    // Outer walnut cabinet cheeks + brushed chrome trim
    const woodRailMat = new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.42, metalness: 0.12 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.18 });
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0x00b4ff,
      emissive: 0x0077ff,
      emissiveIntensity: 0.75,
    });

    for (const sx of [-w / 2 - 0.22, w / 2 + 0.22]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, h + 0.8), woodRailMat);
      cheek.position.set(sx, 0.25, 0);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, h + 0.82), chromeMat);
      rail.position.set(sx, 0.95, 0);
      cabinetGroup.add(cheek, rail);
    }
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(w + 0.86, 1.35, 0.42), woodRailMat);
    topWall.position.set(0, 0.25, -h / 2 - 0.2);
    const topGlow = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, 0.14), neonMat);
    topGlow.position.set(0, 0.4, -h / 2 + 0.04);
    const bottomApron = new THREE.Mesh(new THREE.BoxGeometry(w + 0.86, 1.0, 0.42), woodRailMat);
    bottomApron.position.set(0, 0.08, h / 2 + 0.2);
    cabinetGroup.add(topWall, topGlow, bottomApron);

    // Plunger lane divider wall (stops before upper arch so ball feeds over top)
    const laneDivider = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 10.6), chromeMat);
    laneDivider.position.set(laneX - 0.35, 0.36, 2.3);
    cabinetGroup.add(laneDivider);

    // Spring plunger visual inside right lane
    const plungerHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.2 })
    );
    plungerHead.rotation.x = Math.PI / 2;
    plungerHead.position.set(laneX + 0.22, 0.34, 6.2);
    const plungerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 10), chromeMat);
    plungerRod.rotation.x = Math.PI / 2;
    plungerRod.position.set(laneX + 0.22, 0.34, 7.0);
    cabinetGroup.add(plungerHead, plungerRod);

    // Sculpted upper deflector curves (guide ball from launch lane into bumpers)
    const topArch = [
      { ax: 4.45, az: -4.2, bx: 3.1, bz: -7.1 },
      { ax: 3.1, az: -7.1, bx: -3.1, bz: -7.1 },
      { ax: -3.1, az: -7.1, bx: -4.45, bz: -4.2 },
    ];

    // Lower inlanes guiding ball smoothly onto flippers
    const inlanes: Array<{ ax: number; az: number; bx: number; bz: number; kick?: number }> = [
      { ax: -4.35, az: 3.6, bx: -2.4, bz: 5.55 },
      { ax: 3.2, az: 3.6, bx: 1.85, bz: 5.55 },
    ];
    for (const seg of inlanes) {
      const len = Math.hypot(seg.bx - seg.ax, seg.bz - seg.az);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.45, 0.18), chromeMat);
      bar.position.set((seg.ax + seg.bx) / 2, 0.26, (seg.az + seg.bz) / 2);
      bar.rotation.y = -Math.atan2(seg.bz - seg.az, seg.bx - seg.ax);
      cabinetGroup.add(bar);
    }

    // Twin elastic slingshots above the flippers
    const slings: Array<{ ax: number; az: number; bx: number; bz: number; kick: number }> = [
      { ax: -3.45, az: 1.9, bx: -2.15, bz: 3.9, kick: 11.5 },
      { ax: 2.3, az: 1.9, bx: 1.15, bz: 3.9, kick: 11.5 },
    ];
    const slingMeshes: THREE.Mesh[] = [];
    for (const sl of slings) {
      const len = Math.hypot(sl.bx - sl.ax, sl.bz - sl.az);
      const sm = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.5, 0.2),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.65 })
      );
      sm.position.set((sl.ax + sl.bx) / 2, 0.28, (sl.az + sl.bz) / 2);
      sm.rotation.y = -Math.atan2(sl.bz - sl.az, sl.bx - sl.ax);
      slingMeshes.push(sm);
      cabinetGroup.add(sm);
    }

    // 5 Illuminated LED Pop Bumpers
    const bumpers = [
      { x: -1.85, z: -3.6, r: 0.72, color: 0xf59e0b, flash: 0 },
      { x: 1.15, z: -3.6, r: 0.72, color: 0xec4899, flash: 0 },
      { x: -0.35, z: -1.65, r: 0.82, color: 0x00c2ff, flash: 0 },
      { x: -2.75, z: -0.75, r: 0.56, color: 0x10b981, flash: 0 },
      { x: 1.85, z: -0.75, r: 0.56, color: 0x8b5cf6, flash: 0 },
    ];
    const bumperMeshes: THREE.Group[] = [];
    const bumperMats: THREE.MeshPhysicalMaterial[] = [];
    for (const b of bumpers) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 1.12, b.r * 1.2, 0.28, 22), chromeMat);
      base.position.y = 0.14;
      const mat = new THREE.MeshPhysicalMaterial({
        color: b.color,
        emissive: b.color,
        emissiveIntensity: 0.45,
        roughness: 0.16,
        clearcoat: 1.0,
      });
      bumperMats.push(mat);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.92, b.r, 0.42, 22), mat);
      cap.position.y = 0.42;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.55, 16, 10), mat);
      dome.scale.y = 0.4;
      dome.position.y = 0.62;
      g.add(base, cap, dome);
      g.position.set(b.x, 0, b.z);
      bumperMeshes.push(g);
      cabinetGroup.add(g);
    }

    // 3 Drop targets on left wall (knock all 3 down to boost multiplier!)
    const dropTargets = [
      { x: -3.95, z: -2.4, down: false },
      { x: -3.95, z: -1.45, down: false },
      { x: -3.95, z: -0.5, down: false },
    ];
    const dtMeshes = dropTargets.map((t) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.62, 0.65),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xa16207, emissiveIntensity: 0.5 })
      );
      m.position.set(t.x, 0.31, t.z);
      cabinetGroup.add(m);
      return m;
    });

    // Top 3 rollover multiplier lanes
    const rollovers = [
      { x: -1.75, z: -5.8, lit: false },
      { x: -0.35, z: -5.8, lit: false },
      { x: 1.05, z: -5.8, lit: false },
    ];
    const rollMats = rollovers.map((ro) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), mat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(ro.x, 0.02, ro.z);
      cabinetGroup.add(disc);
      return mat;
    });

    // Twin Flippers (left centered around -0.35 offset because of right launch lane)
    const flipLen = 1.95;
    const flipR = 0.22;
    const lPivot = { x: -2.35, z: 5.55 };
    const rPivot = { x: 1.65, z: 5.55 };
    const flipMat = new THREE.MeshPhysicalMaterial({ color: 0x00d9ff, roughness: 0.16, clearcoat: 0.95 });

    const buildFlipper = (dir: 1 | -1) => {
      const g = new THREE.Group();
      const capPivot = new THREE.Mesh(new THREE.CylinderGeometry(flipR * 1.18, flipR * 1.18, 0.44, 14), chromeMat);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(flipLen, 0.4, flipR * 1.7), flipMat);
      bar.position.x = dir * (flipLen * 0.5);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(flipR * 0.85, flipR * 0.85, 0.4, 12), flipMat);
      tip.position.x = dir * flipLen;
      g.add(capPivot, bar, tip);
      return g;
    };

    const leftFlip = buildFlipper(1);
    leftFlip.position.set(lPivot.x, 0.26, lPivot.z);
    const rightFlip = buildFlipper(-1);
    rightFlip.position.set(rPivot.x, 0.26, rPivot.z);
    cabinetGroup.add(leftFlip, rightFlip);

    // Chrome steel pinball
    const ballR = 0.31;
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(ballR, 24, 18),
      new THREE.MeshStandardMaterial({ color: 0xe8edf4, metalness: 0.98, roughness: 0.06 })
    );
    cabinetGroup.add(ball);

    const particles = createParticleSystem(90, 0.16);
    cabinetGroup.add(particles.group);

    let bx = laneX + 0.22;
    let bz = 5.6;
    let vx = 0;
    let vz = 0;
    let inLane = true;
    let plungePower = 0;
    let ballsLeft = 3;
    let score = 0;
    let multiplier = 1;
    let finished = false;
    let lAngle = 0.42;
    let rAngle = -0.42;
    let prevLAngle = 0.42;
    let prevRAngle = -0.42;
    let nudgeShake = 0;
    let nudgeCooldown = 0;

    const releasePlunger = () => {
      if (!inLane || finished) return;
      const strength = Math.max(0.55, plungePower);
      plungePower = 0;
      vz = -(19.5 + strength * 8.5 + curve.t * 2.0);
      vx = -0.25;
      buzzAudio.boost();
    };

    const doNudge = () => {
      if (inLane || finished || nudgeCooldown > 0) return;
      nudgeCooldown = 1.0;
      nudgeShake = 0.26;
      vx += (Math.random() - 0.5) * 4.5;
      vz -= 2.2;
      buzzAudio.hit(0.6);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowLeft' || k === 'a' || k === 'z') inputRef.current.left = true;
      if (e.key === 'ArrowRight' || k === 'd' || k === 'm') inputRef.current.right = true;
      if (e.key === ' ') {
        e.preventDefault();
        inputRef.current.plunge = true;
      }
      if (e.key === 'Shift') doNudge();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowLeft' || k === 'a' || k === 'z') inputRef.current.left = false;
      if (e.key === 'ArrowRight' || k === 'd' || k === 'm') inputRef.current.right = false;
      if (e.key === ' ') {
        inputRef.current.plunge = false;
        releasePlunger();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    bindResponsiveCameraFit(
      ctx,
      new THREE.Box3(new THREE.Vector3(-4.95, -0.5, -8.1), new THREE.Vector3(4.95, 1.15, 8.1)),
      new THREE.Vector3(0, 1.32, 0.92),
      { padX: 0.07, padTop: 0.12, padBottom: 0.16 }
    );

    ctx.startLoop((dt) => {
      particles.update(dt);
      if (pausedRef.current || finished) return;

      nudgeCooldown = Math.max(0, nudgeCooldown - dt);
      nudgeShake = THREE.MathUtils.damp(nudgeShake, 0, 12, dt);
      cabinetGroup.position.x = nudgeShake > 0.01 ? Math.sin(performance.now() * 0.08) * nudgeShake : 0;

      // Spring plunger animation while charging
      if (inLane) {
        if (inputRef.current.plunge) plungePower = Math.min(1, plungePower + dt * 1.15);
        plungerHead.position.z = 6.2 + plungePower * 1.1;
        plungerRod.position.z = 7.0 + plungePower * 0.6;
        if (vz === 0) {
          bx = laneX + 0.22;
          bz = 5.6 + plungePower * 1.1;
        }
      } else {
        plungerHead.position.z = THREE.MathUtils.damp(plungerHead.position.z, 6.2, 16, dt);
        plungerRod.position.z = THREE.MathUtils.damp(plungerRod.position.z, 7.0, 16, dt);
      }

      prevLAngle = lAngle;
      prevRAngle = rAngle;
      lAngle = THREE.MathUtils.damp(lAngle, inputRef.current.left ? -0.52 : 0.42, 28, dt);
      rAngle = THREE.MathUtils.damp(rAngle, inputRef.current.right ? 0.52 : -0.42, 28, dt);
      leftFlip.rotation.y = -lAngle;
      rightFlip.rotation.y = -rAngle;

      const lOmega = (lAngle - prevLAngle) / Math.max(dt, 0.008);
      const rOmega = (rAngle - prevRAngle) / Math.max(dt, 0.008);

      // Sub-stepped physics to prevent tunneling
      const subSteps = 6;
      const sdt = dt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        if (inLane && vz === 0) break;
        vz += 11.8 * sdt;
        bx += vx * sdt;
        bz += vz * sdt;

        // Slight air drag to keep shots readable
        vx *= 1 - 0.04 * sdt;
        vz *= 1 - 0.04 * sdt;

        // Exit launch lane once ball climbs past divider
        if (inLane && bz < -3.2) inLane = false;

        // Outer side walls & top arch
        if (bx < -w / 2 + ballR) {
          bx = -w / 2 + ballR;
          vx = Math.abs(vx) * 0.85;
        }
        if (bx > w / 2 - ballR) {
          bx = w / 2 - ballR;
          vx = -Math.abs(vx) * 0.85;
        }
        if (bz < -h / 2 + ballR) {
          bz = -h / 2 + ballR;
          vz = Math.abs(vz) * 0.84;
          if (vx > -1.2 && bx > 2.2) vx -= 3.8; // guide out of top right curve
        }

        // Launch lane divider wall
        if (bz > -3.0 && bz < 7.6) {
          const divX = laneX - 0.35;
          if (Math.abs(bx - divX) < ballR + 0.09) {
            if (bx > divX) {
              bx = divX + ballR + 0.09;
              vx = Math.abs(vx) * 0.65;
            } else {
              bx = divX - ballR - 0.09;
              vx = -Math.abs(vx) * 0.82;
            }
          }
        }

        // Upper arch segments
        for (const seg of topArch) {
          const hit = closestOnSegment(bx, bz, seg.ax, seg.az, seg.bx, seg.bz);
          if (hit.dist < ballR + 0.08) {
            bx = hit.cx + hit.nx * (ballR + 0.08);
            bz = hit.cz + hit.nz * (ballR + 0.08);
            const vn = vx * hit.nx + vz * hit.nz;
            if (vn < 0) {
              vx -= hit.nx * vn * 1.82;
              vz -= hit.nz * vn * 1.82;
            }
          }
        }

        // Inlane guides
        for (const seg of inlanes) {
          const hit = closestOnSegment(bx, bz, seg.ax, seg.az, seg.bx, seg.bz);
          if (hit.dist < ballR + 0.1) {
            bx = hit.cx + hit.nx * (ballR + 0.1);
            bz = hit.cz + hit.nz * (ballR + 0.1);
            const vn = vx * hit.nx + vz * hit.nz;
            if (vn < 0) {
              vx -= hit.nx * vn * 1.55;
              vz -= hit.nz * vn * 1.55;
            }
          }
        }

        // Elastic slingshots
        for (let i = 0; i < slings.length; i++) {
          const sl = slings[i];
          const hit = closestOnSegment(bx, bz, sl.ax, sl.az, sl.bx, sl.bz);
          if (hit.dist < ballR + 0.11) {
            bx = hit.cx + hit.nx * (ballR + 0.11);
            bz = hit.cz + hit.nz * (ballR + 0.11);
            vx = hit.nx * sl.kick;
            vz = hit.nz * sl.kick;
            score += 45 * multiplier;
            slingMeshes[i].scale.setScalar(1.16);
            particles.emit(new THREE.Vector3(hit.cx, 0.35, hit.cz), 6, 0xf43f5e, 3.0, 0.25, -8);
            buzzAudio.bounce(1.2);
          }
        }

        // LED Pop Bumpers
        for (let i = 0; i < bumpers.length; i++) {
          const b = bumpers[i];
          const dx = bx - b.x;
          const dz = bz - b.z;
          const dist = Math.hypot(dx, dz);
          const minD = b.r + ballR;
          if (dist < minD && dist > 0.001) {
            const nx = dx / dist;
            const nz = dz / dist;
            bx = b.x + nx * minD;
            bz = b.z + nz * minD;
            vx = nx * 13.8;
            vz = nz * 13.8;
            b.flash = 1;
            score += 100 * multiplier;
            bumperMeshes[i].scale.setScalar(1.24);
            particles.emit(new THREE.Vector3(b.x + nx * b.r, 0.45, b.z + nz * b.r), 8, b.color, 3.6, 0.32, -8);
            buzzAudio.pop(1.5 + multiplier * 0.1);
          }
        }

        // Drop targets bank
        for (let i = 0; i < dropTargets.length; i++) {
          const t = dropTargets[i];
          if (t.down) continue;
          if (Math.abs(bx - t.x) < ballR + 0.14 && Math.abs(bz - t.z) < 0.38) {
            t.down = true;
            dtMeshes[i].position.y = -0.18;
            vx = Math.abs(vx) * 0.9 + 5.0;
            score += 180 * multiplier;
            particles.emit(new THREE.Vector3(t.x + 0.2, 0.35, t.z), 8, 0xfacc15, 3.2, 0.35, -8);
            buzzAudio.coin();
            if (dropTargets.every((d) => d.down)) {
              multiplier = Math.min(5, multiplier + 1);
              score += 300 * multiplier;
              buzzAudio.boost();
              window.setTimeout(() => {
                if (!alive) return;
                dropTargets.forEach((d, idx) => {
                  d.down = false;
                  dtMeshes[idx].position.y = 0.31;
                });
              }, 700);
            }
          }
        }

        // Top rollover multiplier lanes
        for (let i = 0; i < rollovers.length; i++) {
          const ro = rollovers[i];
          if (!ro.lit && Math.hypot(bx - ro.x, bz - ro.z) < 0.48) {
            ro.lit = true;
            rollMats[i].color.setHex(0xfacc15);
            score += 75 * multiplier;
            buzzAudio.click();
            if (rollovers.every((r) => r.lit)) {
              multiplier = Math.min(5, multiplier + 1);
              buzzAudio.boost();
              rollovers.forEach((r, idx) => {
                r.lit = false;
                rollMats[idx].color.setHex(0x1e293b);
              });
            }
          }
        }

        // Segment-based Left Flipper physics
        const lTipX = lPivot.x + Math.cos(lAngle) * flipLen;
        const lTipZ = lPivot.z + Math.sin(lAngle) * flipLen;
        const lHit = closestOnSegment(bx, bz, lPivot.x, lPivot.z, lTipX, lTipZ);
        if (lHit.dist < ballR + flipR) {
          bx = lHit.cx + lHit.nx * (ballR + flipR);
          bz = lHit.cz + lHit.nz * (ballR + flipR);
          const vn = vx * lHit.nx + vz * lHit.nz;
          if (vn < 0) {
            vx -= lHit.nx * vn * 1.45;
            vz -= lHit.nz * vn * 1.45;
          }
          if (lOmega < -1.5) {
            const kick = Math.min(22, 11.5 + lHit.t * 10.5);
            vx += lHit.nx * kick * 0.65;
            vz = -kick;
            buzzAudio.hit(1.2);
          }
        }

        // Segment-based Right Flipper physics
        const rTipX = rPivot.x - Math.cos(rAngle) * flipLen;
        const rTipZ = rPivot.z - Math.sin(rAngle) * flipLen;
        const rHit = closestOnSegment(bx, bz, rPivot.x, rPivot.z, rTipX, rTipZ);
        if (rHit.dist < ballR + flipR) {
          bx = rHit.cx + rHit.nx * (ballR + flipR);
          bz = rHit.cz + rHit.nz * (ballR + flipR);
          const vn = vx * rHit.nx + vz * rHit.nz;
          if (vn < 0) {
            vx -= rHit.nx * vn * 1.45;
            vz -= rHit.nz * vn * 1.45;
          }
          if (rOmega > 1.5) {
            const kick = Math.min(22, 11.5 + rHit.t * 10.5);
            vx += rHit.nx * kick * 0.65;
            vz = -kick;
            buzzAudio.hit(1.2);
          }
        }
      }

      // Clamp runaway velocity
      const spd = Math.hypot(vx, vz);
      if (spd > 28) {
        vx = (vx / spd) * 28;
        vz = (vz / spd) * 28;
      }

      // Smooth bumper & slingshot animations
      for (let i = 0; i < bumpers.length; i++) {
        bumpers[i].flash = Math.max(0, bumpers[i].flash - dt * 5);
        bumperMats[i].emissiveIntensity = 0.45 + bumpers[i].flash * 1.65;
        const sc = THREE.MathUtils.damp(bumperMeshes[i].scale.x, 1, 14, dt);
        bumperMeshes[i].scale.setScalar(sc);
      }
      for (const sm of slingMeshes) {
        const sc = THREE.MathUtils.damp(sm.scale.x, 1, 16, dt);
        sm.scale.setScalar(sc);
      }

      // Drain check
      if (!inLane && bz > h / 2 + 0.8) {
        ballsLeft--;
        multiplier = 1;
        inLane = true;
        vx = 0;
        vz = 0;
        bx = laneX + 0.22;
        bz = 5.6;
        buzzAudio.lose();
        if (ballsLeft <= 0) {
          finished = true;
          const won = score >= targetScore;
          onFinishRef.current({ won, score, statsLabel: `${score} pts (objectif ${targetScore})` });
        }
      }

      if (score >= targetScore && !finished) {
        finished = true;
        buzzAudio.win();
        onFinishRef.current({ won: true, score, statsLabel: `Score cible ${targetScore} dépassé !` });
      }

      ball.position.set(bx, ballR, bz);
      onHudRef.current({
        score,
        secondaryLabel: `Multi x${multiplier}`,
        secondaryValue: `${targetScore}`,
        lives: ballsLeft,
        maxLives: 3,
        statusText: inLane && vz === 0 ? 'Maintenez Espace ou Lancer' : undefined,
      });
    });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      alive = false;
      pfTex.dispose();
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
        <button
          type="button"
          onPointerDown={() => (inputRef.current.left = true)}
          onPointerUp={() => (inputRef.current.left = false)}
          onPointerLeave={() => (inputRef.current.left = false)}
          className="h-11 px-5 rounded-xl bg-[#0a1322]/90 border border-white/20 text-xs font-bold text-white cursor-pointer"
        >
          ◀ Gauche
        </button>
        <button
          type="button"
          onPointerDown={() => (inputRef.current.plunge = true)}
          onPointerUp={() => {
            inputRef.current.plunge = false;
            window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' }));
          }}
          className="h-11 px-4 rounded-xl bg-[#0077ff] text-xs font-bold text-white cursor-pointer"
        >
          Lancer
        </button>
        <button
          type="button"
          onPointerDown={() => (inputRef.current.right = true)}
          onPointerUp={() => (inputRef.current.right = false)}
          onPointerLeave={() => (inputRef.current.right = false)}
          className="h-11 px-5 rounded-xl bg-[#0a1322]/90 border border-white/20 text-xs font-bold text-white cursor-pointer"
        >
          Droite ▶
        </button>
      </div>
    </div>
  );
}
