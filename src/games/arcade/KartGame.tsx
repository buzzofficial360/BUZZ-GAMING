import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { loadModelClone, type ModelKey } from '../../three/assetLoader';
import { createContactShadow, createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { createParticleSystem } from '../../three/fxHelpers';
import { TRACK_ORDER, TRACK_THEMES, buildSplineTrack } from '../../three/trackBuilder';

interface KartState {
  isPlayer: boolean;
  mesh: THREE.Group;
  wheels: THREE.Object3D[];
  pos: THREE.Vector3;
  heading: number;
  speed: number;
  vx: number;
  vz: number;
  steer: number;
  u: number;
  lap: number;
  progress: number;
  lane: number;
  targetLane: number;
  aiSkill: number;
  turbo: number;
  hasItem: boolean;
  finished: boolean;
  finishTime: number;
  color: string;
}

const KART_MODELS: ModelKey[] = ['kart_oobi', 'kart_oodi', 'kart_ooli', 'kart_oopi'];
const KART_COLORS = ['#00a8ff', '#ef4444', '#10b981', '#f59e0b'];

export default function KartGame({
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
  const inputRef = useRef({ left: false, right: false, boost: false });
  const [speedKmh, setSpeedKmh] = useState(0);
  const [hasItemUI, setHasItemUI] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const curveCfg = getLevelCurve(level, 310);
    const trackId = TRACK_ORDER[(level - 1) % TRACK_ORDER.length];
    const spec = { ...TRACK_THEMES[trackId], roadWidth: 18 };
    const totalLaps = Math.min(3, 2 + Math.floor((level - 1) / 50));

    const ctx = createManagedThree(container, {
      fov: 62,
      near: 0.2,
      far: 550,
      bgHex: spec.bgHex,
      shadowRange: 38,
      hdri: spec.hdri,
      hdriBackground: true,
      hdriBlur: 0.02,
      envIntensity: 1.05,
    });
    ctx.setBackground(spec.bgHex, spec.fogNear, spec.fogFar);

    let alive = true;
    const track = buildSplineTrack(spec, ctx.maxAnisotropy, () => alive, isSoftwareGl);
    ctx.scene.add(track.group);

    const particles = createParticleSystem(isSoftwareGl ? 100 : 280, 0.34);
    ctx.scene.add(particles.group);

    // Floating turbo item crates along the circuit
    const crates: Array<{ mesh: THREE.Mesh; u: number; lat: number; cooldown: number }> = [];
    const crateGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    const crateMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.4,
      clearcoat: 1,
    });
    for (let i = 0; i < 8; i++) {
      const u = (i * 0.12 + 0.08) % 1;
      const lat = ((i % 3) - 1) * 4.2;
      const f = track.getFrameAtU(u);
      const m = new THREE.Mesh(crateGeo, crateMat);
      m.position.copy(f.pos).addScaledVector(f.right, lat).add(new THREE.Vector3(0, 1.25, 0));
      m.castShadow = !isSoftwareGl;
      ctx.scene.add(m);
      crates.push({ mesh: m, u, lat, cooldown: 0 });
    }

    // Spawn 4 karts using REAL Kenney CC0 kart GLBs
    const karts: KartState[] = [];
    for (let i = 0; i < 4; i++) {
      const isPlayer = i === 0;
      const mesh = new THREE.Group();
      const shadow = createContactShadow(1.6, 0.5);
      mesh.add(shadow);

      const startU = (0.992 - Math.floor(i / 2) * 0.012 + 1) % 1;
      const col = i % 2 === 0 ? -2.8 : 2.8;
      const sf = track.getFrameAtU(startU);
      const pos = sf.pos.clone().addScaledVector(sf.right, col);
      const heading = Math.atan2(sf.tangent.x, sf.tangent.z);
      mesh.position.copy(pos);
      mesh.rotation.y = heading;
      ctx.scene.add(mesh);

      const k: KartState = {
        isPlayer,
        mesh,
        wheels: [],
        pos,
        heading,
        speed: 0,
        vx: 0,
        vz: 0,
        steer: 0,
        u: startU,
        lap: 0,
        progress: startU - 1,
        lane: col,
        targetLane: col,
        aiSkill: 0.78 + curveCfg.aiSkill * 0.34 + i * 0.03,
        turbo: 0,
        hasItem: false,
        finished: false,
        finishTime: 0,
        color: KART_COLORS[i],
      };
      karts.push(k);

      void loadModelClone(KART_MODELS[i], {
        targetLength: 2.9,
        castShadow: !isSoftwareGl,
      }).then(({ root }) => {
        if (!alive) return;
        mesh.add(root);
        ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right'].forEach((n) => {
          const w = root.getObjectByName(n);
          if (w) k.wheels.push(w);
        });
      });
    }

    const triggerTurbo = () => {
      const p = karts[0];
      if (p.hasItem) {
        p.hasItem = false;
        p.turbo = 2.4;
        setHasItemUI(false);
        buzzAudio.boost();
        particles.emit(p.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 14, 0xfacc15, 9, 0.6, -5);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'arrowleft' || key === 'a' || key === 'q') inputRef.current.left = true;
      if (key === 'arrowright' || key === 'd') inputRef.current.right = true;
      if (key === ' ' || key === 'shift') {
        e.preventDefault();
        triggerTurbo();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'arrowleft' || key === 'a' || key === 'q') inputRef.current.left = false;
      if (key === 'arrowright' || key === 'd') inputRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raceTime = 0;
    let score = 0;
    let finished = false;
    let hudT = 0;
    const camPos = karts[0].pos.clone().add(new THREE.Vector3(0, 5, 10));
    const camLook = karts[0].pos.clone();

    ctx.startLoop((dt, elapsed) => {
      particles.update(dt);
      if (pausedRef.current || finished) return;
      raceTime += dt;

      // Spin crates & check pickup
      for (const c of crates) {
        if (c.cooldown > 0) {
          c.cooldown -= dt;
          c.mesh.visible = c.cooldown <= 0;
          continue;
        }
        c.mesh.rotation.y = elapsed * 2.2;
        c.mesh.position.y = track.getFrameAtU(c.u).pos.y + 1.2 + Math.sin(elapsed * 3.5 + c.u * 12) * 0.2;
        for (const k of karts) {
          if (k.pos.distanceTo(c.mesh.position) < 2.6) {
            c.cooldown = 6;
            c.mesh.visible = false;
            if (k.isPlayer) {
              k.hasItem = true;
              setHasItemUI(true);
              score += 120;
              buzzAudio.coin();
            } else {
              k.turbo = 1.4;
            }
          }
        }
      }

      for (const k of karts) {
        const proj = track.projectToTrack(k.pos, k.u);
        const prevU = k.u;
        k.u = proj.u;
        if (k.u - prevU < -0.65) {
          k.lap += 1;
          if (k.isPlayer && k.lap <= totalLaps) {
            score += 350;
            buzzAudio.coin();
          }
        }
        k.progress = k.lap + k.u;

        if (k.turbo > 0) k.turbo -= dt;

        let steerIn = 0;
        if (k.isPlayer) {
          steerIn = (inputRef.current.left ? 1 : 0) - (inputRef.current.right ? 1 : 0);
        } else {
          const aimF = track.getFrameAtU((k.u + 0.04) % 1);
          const aim = aimF.pos.clone().addScaledVector(aimF.right, k.targetLane);
          const toAim = aim.sub(k.pos);
          let diff = Math.atan2(toAim.x, toAim.z) - k.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          steerIn = THREE.MathUtils.clamp(diff * 2.4, -1, 1);
        }

        const maxSpd = k.isPlayer
          ? k.turbo > 0 ? 64 : 47
          : 38 * k.aiSkill * (k.turbo > 0 ? 1.2 : 1);
        k.steer = THREE.MathUtils.damp(k.steer, steerIn, 9, dt);
        k.heading += k.steer * 2.35 * THREE.MathUtils.clamp(k.speed / 10, 0.2, 1) * dt;

        const fx = Math.sin(k.heading);
        const fz = Math.cos(k.heading);
        const rx = Math.cos(k.heading);
        const rz = -Math.sin(k.heading);

        let fwdVel = k.vx * fx + k.vz * fz;
        let latVel = k.vx * rx + k.vz * rz;
        fwdVel += (k.turbo > 0 ? 48 : 30) * dt;
        fwdVel = Math.min(maxSpd, fwdVel * Math.max(0, 1 - dt * 0.35));
        latVel *= Math.max(0, 1 - dt * 6.5);

        k.vx = fx * fwdVel + rx * latVel;
        k.vz = fz * fwdVel + rz * latVel;
        k.speed = Math.hypot(k.vx, k.vz);
        k.pos.x += k.vx * dt;
        k.pos.z += k.vz * dt;

        const np = track.projectToTrack(k.pos, k.u);
        k.pos.y = THREE.MathUtils.lerp(k.pos.y, np.pos.y, Math.min(1, dt * 14));
        const edge = track.roadHalfWidth + 0.8;
        if (Math.abs(np.lateral) > edge) {
          const sign = Math.sign(np.lateral);
          const cl = sign * (edge - 0.12);
          k.pos.x = np.pos.x + np.right.x * cl;
          k.pos.z = np.pos.z + np.right.z * cl;
          const vTan = k.vx * np.tangent.x + k.vz * np.tangent.z;
          const vRight = k.vx * np.right.x + k.vz * np.right.z;
          const bounceR = -sign * Math.min(6, Math.abs(vRight) * 0.3 + 1.2);
          k.vx = np.tangent.x * vTan * 0.92 + np.right.x * bounceR;
          k.vz = np.tangent.z * vTan * 0.92 + np.right.z * bounceR;
          const tH = Math.atan2(np.tangent.x, np.tangent.z);
          let hDiff = tH - k.heading;
          while (hDiff > Math.PI) hDiff -= Math.PI * 2;
          while (hDiff < -Math.PI) hDiff += Math.PI * 2;
          k.heading += hDiff * (k.isPlayer ? 0.2 : 0.6);
        }

        k.mesh.position.copy(k.pos);
        k.mesh.rotation.y = k.heading;
        for (const w of k.wheels) w.rotation.x += fwdVel * dt * 2.5;
        if (k.turbo > 0 && Math.random() < 0.45) {
          particles.emit(k.pos.clone().add(new THREE.Vector3(-fx * 1.4, 0.4, -fz * 1.4)), 1, 0xfacc15, 4, 0.3, -1);
        }

        if (!k.finished && k.lap >= totalLaps) {
          k.finished = true;
          k.finishTime = raceTime;
        }
      }

      // Rank
      const ranked = [...karts].sort((a, b) => (a.finished !== b.finished ? (a.finished ? -1 : 1) : b.progress - a.progress));
      const p = karts[0];
      const rank = ranked.findIndex((k) => k.isPlayer) + 1;

      const fwd = new THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading));
      const desired = p.pos.clone().addScaledVector(fwd, -7.8).add(new THREE.Vector3(0, 3.6, 0));
      camPos.lerp(desired, Math.min(1, dt * 8));
      camLook.lerp(p.pos.clone().addScaledVector(fwd, 9).add(new THREE.Vector3(0, 1.0, 0)), Math.min(1, dt * 10));
      ctx.camera.position.copy(camPos);
      ctx.camera.lookAt(camLook);
      ctx.camera.fov = THREE.MathUtils.damp(ctx.camera.fov, p.turbo > 0 ? 74 : 62, 5, dt);
      ctx.camera.updateProjectionMatrix();

      if (p.finished && !finished) {
        finished = true;
        const won = rank <= 2;
        if (won) buzzAudio.win();
        else buzzAudio.lose();
        onFinishRef.current({
          won,
          score: Math.round(score + (5 - rank) * 400),
          statsLabel: `${spec.name} · ${rank}e / 4`,
        });
        return;
      }

      hudT += dt;
      if (hudT >= 0.09) {
        hudT = 0;
        setSpeedKmh(Math.round(p.speed * 3.4));
        onHudRef.current({
          score: Math.round(Math.max(score, p.progress * 900)),
          secondaryLabel: 'Pos.',
          secondaryValue: `${rank}/4 · T${Math.min(totalLaps, Math.max(1, p.lap + 1))}/${totalLaps}`,
          statusText: p.hasItem ? 'TURBO prêt (Espace)' : undefined,
        });
      }
    });

    return () => {
      alive = false;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 rounded-lg bg-[#08101d]/68 border border-white/12 px-2.5 py-1 text-right">
        <span className="font-mono text-lg font-bold text-white tabular-nums">{speedKmh}</span>
        <span className="ml-1 text-[10px] font-mono text-sky-300">km/h</span>
        {hasItemUI && <div className="text-[9px] font-semibold text-amber-300">⚡ TURBO</div>}
      </div>
      <div className="absolute bottom-2.5 right-24 z-20 flex items-center gap-1.5 sm:hidden">
        <button type="button" onPointerDown={() => (inputRef.current.left = true)} onPointerUp={() => (inputRef.current.left = false)} className="w-10 h-10 rounded-lg bg-[#08101d]/75 border border-white/20 text-white font-bold">◀</button>
        <button type="button" onPointerDown={() => (inputRef.current.right = true)} onPointerUp={() => (inputRef.current.right = false)} className="w-10 h-10 rounded-lg bg-[#08101d]/75 border border-white/20 text-white font-bold">▶</button>
      </div>
    </div>
  );
}
