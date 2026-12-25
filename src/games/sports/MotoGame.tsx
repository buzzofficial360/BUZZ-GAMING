import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { cloneModelMaterials, loadModelClone } from '../../three/assetLoader';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createContactShadow, createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { createParticleSystem } from '../../three/fxHelpers';
import {
  TRACK_ORDER,
  TRACK_THEMES,
  buildSplineTrack,
  type TrackThemeId,
} from '../../three/trackBuilder';

interface MotoLivery {
  name: string;
  bike: number;
  suit: number;
  helmet: number;
}

const MOTO_LIVERIES: MotoLivery[] = [
  { name: 'Éclair', bike: 0x0077ff, suit: 0x0b4db8, helmet: 0x38bdf8 },
  { name: 'Corsa', bike: 0xe62e3d, suit: 0x991b1b, helmet: 0xfef2f2 },
  { name: 'Sol', bike: 0xf59e0b, suit: 0x92400e, helmet: 0xfef3c7 },
  { name: 'Viper', bike: 0x10b981, suit: 0x065f46, helmet: 0xecfdf5 },
  { name: 'Nocturne', bike: 0x8b5cf6, suit: 0x3b0764, helmet: 0xe9d5ff },
];

interface RiderState {
  id: string;
  isPlayer: boolean;
  name: string;
  livery: MotoLivery;
  mesh: THREE.Group;
  bikePivot: THREE.Group;
  riderGroup: THREE.Group;
  wheels: THREE.Object3D[];
  shadow: THREE.Mesh;
  flame: THREE.Mesh;
  pos: THREE.Vector3;
  heading: number;
  speed: number;
  vx: number;
  vz: number;
  steer: number;
  lean: number;
  boost: number;
  boosting: boolean;
  u: number;
  lap: number;
  progress: number;
  laneOffset: number;
  targetLane: number;
  aiSkill: number;
  aiWaveTimer: number;
  finished: boolean;
  finishTime: number;
  stuckTimer: number;
  crashTimer: number;
  crashDir: number;
  wobble: number;
}

interface ConeState {
  mesh: THREE.Group;
  homePos: THREE.Vector3;
  homeY: number;
  u: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  hit: boolean;
  settleTimer: number;
  lastLapReset: number;
}

function tintBikeFairing(root: THREE.Object3D, hex: number) {
  cloneModelMaterials(root);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const mat = (o as THREE.Mesh).material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        const c = mat.color;
        if (c.r + c.g + c.b > 0.6) {
          mat.color.lerp(new THREE.Color(hex), 0.78);
          mat.roughness = 0.2;
          mat.metalness = 0.42;
        }
      }
    }
  });
}

/**
 * Detailed human-proportioned tucked MotoGP rider (no boxy primitives):
 * aerodynamic suit, racing hump, articulated arms/legs, knee sliders, boots, helmet & visor.
 */
function buildRider(suitHex: number, helmetHex: number): THREE.Group {
  const rg = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: suitHex, roughness: 0.44, metalness: 0.16 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const sliderMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: helmetHex,
    roughness: 0.12,
    metalness: 0.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x020617,
    roughness: 0.06,
    metalness: 0.92,
    clearcoat: 1.0,
  });

  // Tucked pelvis / seat contact
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), darkMat);
  hips.position.set(0, 0.84, -0.22);
  hips.scale.set(1.15, 0.85, 1.0);

  // Leaning torso + aerodynamic speed hump on back
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.4, 8, 12), suitMat);
  torso.position.set(0, 1.09, -0.02);
  torso.rotation.x = 0.78;
  torso.castShadow = !isSoftwareGl;

  const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 6, 8), helmetMat);
  hump.position.set(0, 1.22, -0.18);
  hump.rotation.x = 0.84;

  // Full-face racing helmet + dark visor + rear aero spoiler
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 12), helmetMat);
  helmet.position.set(0, 1.38, 0.26);
  helmet.scale.set(0.95, 0.98, 1.15);
  helmet.castShadow = !isSoftwareGl;

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 12, 8, -Math.PI * 0.45, Math.PI * 0.9, 0.32, Math.PI * 0.34),
    visorMat
  );
  visor.position.set(0, 1.37, 0.32);

  // Articulated arms, gloves, thighs, shins, knee sliders & racing boots
  for (const sx of [-1, 1]) {
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 6, 8), suitMat);
    upperArm.position.set(sx * 0.23, 1.12, 0.16);
    upperArm.rotation.set(0.95, 0, sx * -0.35);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 6, 8), darkMat);
    forearm.position.set(sx * 0.24, 1.0, 0.36);
    forearm.rotation.set(1.38, 0, sx * 0.12);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.28, 6, 8), suitMat);
    thigh.position.set(sx * 0.21, 0.78, -0.06);
    thigh.rotation.set(0.98, 0, sx * 0.28);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.3, 6, 8), darkMat);
    shin.position.set(sx * 0.23, 0.56, -0.2);
    shin.rotation.set(-0.32, 0, sx * 0.12);

    const kneeSlider = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.07), sliderMat);
    kneeSlider.position.set(sx * 0.29, 0.7, 0.04);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.24), darkMat);
    boot.position.set(sx * 0.22, 0.38, -0.27);

    rg.add(upperArm, forearm, thigh, shin, kneeSlider, boot);
  }

  rg.add(hips, torso, hump, helmet, visor);
  return rg;
}

export default function MotoGame({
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

  const defaultTrackId: TrackThemeId = TRACK_ORDER[(level - 1) % TRACK_ORDER.length];
  const [selectedTrack, setSelectedTrack] = useState<TrackThemeId>(defaultTrackId);
  const [liveryIdx, setLiveryIdx] = useState(0);
  const [camMode, setCamMode] = useState<'chase' | 'dynamic' | 'cockpit'>('chase');
  const camModeRef = useRef(camMode);
  camModeRef.current = camMode;

  const touchCtrlRef = useRef({ left: false, right: false, gas: false, brake: false, boost: false });
  const [gauge, setGauge] = useState({
    speedKmh: 0,
    gear: 1,
    leanDeg: 0,
    boost: 100,
    svgPath: '',
    dots: [] as Array<{ x: number; y: number; color: string; isPlayer: boolean }>,
  });

  useEffect(() => {
    setSelectedTrack(TRACK_ORDER[(level - 1) % TRACK_ORDER.length]);
  }, [level]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const spec = TRACK_THEMES[selectedTrack];
    const curveCfg = getLevelCurve(level, 110);
    const totalLaps = Math.min(3, 2 + Math.floor((level - 1) / 50));
    const rivalCount = Math.min(5, 3 + Math.floor((level - 1) / 28));
    let alive = true;

    const ctx = createManagedThree(container, {
      fov: 64,
      near: 0.2,
      far: 980,
      bgHex: spec.bgHex,
      shadowRange: 40,
      exposure: spec.id === 'city_night' || spec.id === 'cyber_ring' ? 1.24 : 1.06,
      hdri: spec.hdri,
      hdriBackground: true,
      hdriBlur: 0.015,
      hdriIntensity: spec.id === 'city_night' || spec.id === 'cyber_ring' ? 0.9 : 1.0,
      envIntensity: spec.id === 'city_night' || spec.id === 'cyber_ring' ? 1.3 : 1.0,
    });
    ctx.setBackground(spec.bgHex, spec.fogNear, spec.fogFar);

    if (spec.id === 'city_night' || spec.id === 'cyber_ring') {
      ctx.keyLight.intensity = 1.05;
      ctx.keyLight.color.setHex(0xa8ccff);
      ctx.hemiLight.intensity = 0.58;
      ctx.hemiLight.color.setHex(0x3a6aa8);
      ctx.hemiLight.groundColor.setHex(0x0b1220);
    } else if (spec.id === 'coastal' || spec.id === 'desert' || spec.id === 'harbor') {
      ctx.keyLight.intensity = 2.25;
      ctx.keyLight.color.setHex(0xffd09b);
      ctx.keyLight.position.set(80, 48, 35);
      ctx.hemiLight.intensity = 0.9;
    } else {
      ctx.keyLight.intensity = 2.1;
      ctx.keyLight.color.setHex(0xfff5e2);
      ctx.keyLight.position.set(55, 78, 42);
      ctx.hemiLight.intensity = 0.95;
    }

    const track = buildSplineTrack(spec, ctx.maxAnisotropy, () => alive, isSoftwareGl);
    ctx.scene.add(track.group);

    // Dual-layer soft radial spark + smoke/dust puff system (zero squares!)
    const particles = createParticleSystem(isSoftwareGl ? 140 : 420, 0.34);
    ctx.scene.add(particles.group);

    // Starting grid of motorcycles (player + AI rivals)
    const riders: RiderState[] = [];
    const totalRiders = 1 + rivalCount;
    const startFrame = track.getFrameAtU(0.99);

    for (let i = 0; i < totalRiders; i++) {
      const isPlayer = i === 0;
      const livery = isPlayer
        ? MOTO_LIVERIES[liveryIdx % MOTO_LIVERIES.length]
        : MOTO_LIVERIES[(i + (liveryIdx === i ? 1 : 0)) % MOTO_LIVERIES.length];

      const mesh = new THREE.Group();
      const bikePivot = new THREE.Group();
      const riderGroup = buildRider(livery.suit, livery.helmet);
      bikePivot.add(riderGroup);
      mesh.add(bikePivot);

      // Exhaust boost flame
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 1.35, 10),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        })
      );
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(0.14, 0.42, -1.75);
      flame.visible = false;
      bikePivot.add(flame);

      const shadow = createContactShadow(1.6, 0.52);
      shadow.scale.set(0.9, 1.9, 1.0);
      mesh.add(shadow);

      // Grid formation behind checkered line
      const row = Math.floor((totalRiders - 1 - i) / 2);
      const col = i % 2 === 0 ? -1 : 1;
      const startU = (0.996 - row * 0.008 + 1) % 1;
      const sf = track.getFrameAtU(startU);
      const startPos = sf.pos.clone().addScaledVector(sf.right, col * 2.4);
      const heading = Math.atan2(sf.tangent.x, sf.tangent.z);

      mesh.position.copy(startPos);
      mesh.rotation.y = heading;
      ctx.scene.add(mesh);

      riders.push({
        id: isPlayer ? 'player' : `ai_${i}`,
        isPlayer,
        name: livery.name,
        livery,
        mesh,
        bikePivot,
        riderGroup,
        wheels: [],
        shadow,
        flame,
        pos: startPos.clone(),
        heading,
        speed: 0,
        vx: 0,
        vz: 0,
        steer: 0,
        lean: 0,
        boost: 100,
        boosting: false,
        u: startU,
        lap: 0,
        progress: startU - 1,
        laneOffset: col * 2.4,
        targetLane: col * 2.4,
        aiSkill: 0.8 + curveCfg.aiSkill * 0.34 + (i * 0.025 - 0.04),
        aiWaveTimer: 1.4 + i * 0.65,
        finished: false,
        finishTime: 0,
        stuckTimer: 0,
        crashTimer: 0,
        crashDir: 1,
        wobble: 0,
      });
    }

    // Load Kenney bike plus local Vinish/BUZZ motorcycle GLBs and clone per rider
    const bikeUrls = [
      '/assets/models/motorcycle.glb',
      '/assets/models/BUZZ-GLB-FINAL/09%20-%20Motos%20et%20velos/sport-motorcycle.glb',
      '/assets/models/BUZZ-GLB-FINAL/09%20-%20Motos%20et%20velos/race-sport-bike%20(1).glb',
      '/assets/models/BUZZ-GLB-FINAL/09%20-%20Motos%20et%20velos/enduro-motorcycle.glb',
    ];
    const bikeLoader = new GLTFLoader();
    void Promise.allSettled(bikeUrls.map((url) => bikeLoader.loadAsync(url))).then((results) => {
      if (!alive) return;
      const bikes = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value.scene] : []));
      if (!bikes.length) {
        void loadModelClone('motorcycle', { targetLength: 2.85, castShadow: !isSoftwareGl }).then(({ root }) => {
          if (!alive) return;
          riders.forEach((r) => {
            const cl = root.clone(true);
            tintBikeFairing(cl, r.livery.bike);
            r.bikePivot.add(cl);
            ['wheel-front', 'wheel-back', 'Wheel_Front', 'Wheel_Rear'].forEach((n) => {
              const w = cl.getObjectByName(n);
              if (w) r.wheels.push(w);
            });
          });
        });
        return;
      }
      riders.forEach((r, idx) => {
        const src = bikes[idx % bikes.length];
        const cl = src.clone(true);
        cl.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(cl);
        const size = box.getSize(new THREE.Vector3());
        const scale = 2.85 / Math.max(size.x, size.z, 0.001);
        cl.scale.setScalar(scale);
        cl.position.y -= box.min.y * scale;
        tintBikeFairing(cl, r.livery.bike);
        r.bikePivot.add(cl);
        ['wheel-front', 'wheel-back', 'Wheel_Front', 'Wheel_Rear'].forEach((n) => {
          const w = cl.getObjectByName(n);
          if (w) r.wheels.push(w);
        });
      });
    });

    // Physical tumbling/bouncing chicane & apex cones placed along the circuit
    const cones: ConeState[] = [];
    const coneCount = isSoftwareGl ? 10 : 18;
    for (let i = 0; i < coneCount; i++) {
      const u = (0.06 + (i / coneCount) * 0.88) % 1;
      const fr = track.getFrameAtU(u);
      const side = i % 2 === 0 ? 1 : -1;
      // Place near curbs/apexes so racing stays clean and dynamic
      const lat = side * (track.roadHalfWidth - 1.3 - (i % 3) * 0.7);
      const homePos = fr.pos.clone().addScaledVector(fr.right, lat);
      const g = new THREE.Group();
      g.position.copy(homePos);
      ctx.scene.add(g);
      cones.push({
        mesh: g,
        homePos,
        homeY: fr.pos.y,
        u,
        pos: homePos.clone(),
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        hit: false,
        settleTimer: 0,
        lastLapReset: 0,
      });
    }

    void loadModelClone('cone', { targetHeight: 1.0, castShadow: !isSoftwareGl }).then(({ root }) => {
      if (!alive) return;
      cones.forEach((c) => c.mesh.add(root.clone(true)));
    });

    // Input state (AZERTY ZQSD + QWERTY WASD + Arrows)
    const keys = { up: false, down: false, left: false, right: false, boost: false };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w' || k === 'z') keys.up = true;
      if (k === 'arrowdown' || k === 's') keys.down = true;
      if (k === 'arrowleft' || k === 'a' || k === 'q') keys.left = true;
      if (k === 'arrowright' || k === 'd') keys.right = true;
      if (k === ' ' || k === 'shift') {
        e.preventDefault();
        keys.boost = true;
      }
      if (k === 'c') {
        setCamMode((m) => (m === 'chase' ? 'dynamic' : m === 'dynamic' ? 'cockpit' : 'chase'));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w' || k === 'z') keys.up = false;
      if (k === 'arrowdown' || k === 's') keys.down = false;
      if (k === 'arrowleft' || k === 'a' || k === 'q') keys.left = false;
      if (k === 'arrowright' || k === 'd') keys.right = false;
      if (k === ' ' || k === 'shift') keys.boost = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raceTime = 0;
    let countdown = 2.4;
    let ended = false;
    let overtakes = 0;
    let prevRank = totalRiders;
    let shake = 0;
    let score = 0;
    let hudTimer = 0;
    let statusBanner = spec.name;
    let statusTimer = 2.2;

    const camPos = startFrame.pos.clone().addScaledVector(startFrame.tangent, -8.5).add(new THREE.Vector3(0, 3.6, 0));
    const camLook = startFrame.pos.clone().add(new THREE.Vector3(0, 1.15, 0));

    onHudRef.current({
      score: 0,
      objectiveText: `${spec.name} · ${totalLaps} tours`,
      secondaryLabel: 'Pos',
      secondaryValue: `${totalRiders}/${totalRiders}`,
      statusText: statusBanner,
    });

    ctx.startLoop((dt, elapsed) => {
      particles.update(dt);

      if (pausedRef.current || ended) {
        ctx.camera.position.lerp(camPos, 0.08);
        ctx.camera.lookAt(camLook);
        return;
      }

      if (countdown > 0) {
        countdown -= dt;
        const p = riders[0];
        const behind = new THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading));
        const orbit = countdown * 0.7;
        const desired = p.pos
          .clone()
          .addScaledVector(behind, -7.2 - Math.cos(orbit) * 1.5)
          .add(new THREE.Vector3(Math.sin(orbit) * 3.1, 2.9 + countdown * 0.45, 0));
        camPos.lerp(desired, Math.min(1, dt * 4));
        camLook.lerp(p.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), Math.min(1, dt * 5));
        ctx.camera.position.copy(camPos);
        ctx.camera.lookAt(camLook);
        if (hudTimer <= 0) {
          hudTimer = 0.2;
          onHudRef.current({
            score: 0,
            objectiveText: `${spec.name} · ${totalLaps} tours`,
            secondaryLabel: 'Pos',
            secondaryValue: `${prevRank}/${totalRiders}`,
            statusText: countdown > 0 ? `Départ dans ${Math.ceil(countdown)}` : 'GO !',
          });
        }
        hudTimer -= dt;
        if (countdown <= 0) {
          buzzAudio.boost();
          statusBanner = '';
        }
        return;
      }

      raceTime += dt;
      if (statusTimer > 0) {
        statusTimer -= dt;
        if (statusTimer <= 0) statusBanner = '';
      }

      // Update physical tumbling/bouncing cones
      for (const c of cones) {
        if (!c.hit) continue;
        c.vel.y -= 24 * dt; // gravity
        c.pos.addScaledVector(c.vel, dt);
        c.mesh.rotation.x += c.angVel.x * dt;
        c.mesh.rotation.y += c.angVel.y * dt;
        c.mesh.rotation.z += c.angVel.z * dt;

        if (c.pos.y <= c.homeY + 0.08) {
          c.pos.y = c.homeY + 0.08;
          if (Math.abs(c.vel.y) > 1.8) {
            c.vel.y = -c.vel.y * 0.42; // realistic bounce restitution
            c.angVel.multiplyScalar(0.76);
            c.vel.x *= 0.72;
            c.vel.z *= 0.72;
          } else {
            c.vel.y = 0;
            c.vel.x *= Math.max(0, 1 - dt * 5.2);
            c.vel.z *= Math.max(0, 1 - dt * 5.2);
            c.angVel.multiplyScalar(Math.max(0, 1 - dt * 5.0));
          }
        }
        c.mesh.position.copy(c.pos);
        c.settleTimer -= dt;
        if (c.settleTimer <= 0) {
          c.hit = false;
          c.pos.copy(c.homePos);
          c.vel.set(0, 0, 0);
          c.angVel.set(0, 0, 0);
          c.mesh.position.copy(c.homePos);
          c.mesh.rotation.set(0, 0, 0);
        }
      }

      // Update each motorcycle + rider
      for (const r of riders) {
        const proj = track.projectToTrack(r.pos, r.u);
        const prevU = r.u;
        r.u = proj.u;

        // Lap detection
        const deltaU = r.u - prevU;
        if (deltaU < -0.65) {
          r.lap += 1;
          if (r.isPlayer && r.lap >= 1 && r.lap <= totalLaps) {
            buzzAudio.coin();
            score += 450;
            statusBanner = r.lap === totalLaps ? 'Dernier tour !' : `Tour ${r.lap + 1}/${totalLaps}`;
            statusTimer = 2.0;
          }
        } else if (deltaU > 0.65) {
          r.lap -= 1;
        }
        r.progress = r.lap + r.u;

        // If crashing / sliding on track, skip normal steering until safe upright recovery
        if (r.crashTimer > 0) {
          r.crashTimer = Math.max(0, r.crashTimer - dt);
          const prog = 1 - r.crashTimer / 1.3;
          r.vx *= Math.max(0, 1 - dt * 1.85);
          r.vz *= Math.max(0, 1 - dt * 1.85);
          r.pos.x += r.vx * dt;
          r.pos.z += r.vz * dt;
          const cp = track.projectToTrack(r.pos, r.u);
          const wallEdge = track.roadHalfWidth + 1.25;
          if (Math.abs(cp.lateral) > wallEdge) {
            const s = Math.sign(cp.lateral);
            r.pos.x = cp.pos.x + cp.right.x * s * (wallEdge - 0.1);
            r.pos.z = cp.pos.z + cp.right.z * s * (wallEdge - 0.1);
          }
          r.pos.y = THREE.MathUtils.lerp(r.pos.y, cp.pos.y, Math.min(1, dt * 14));
          r.mesh.position.copy(r.pos);
          r.mesh.rotation.y = r.heading + prog * 0.8 * r.crashDir;
          // Bike leans flat sliding on asphalt while rider slides gracefully beside it
          r.bikePivot.rotation.z = THREE.MathUtils.lerp(r.bikePivot.rotation.z, r.crashDir * 1.28, Math.min(1, dt * 11));
          r.riderGroup.position.set(r.crashDir * Math.sin(prog * Math.PI) * 0.85, Math.sin(prog * Math.PI) * 0.25, -Math.sin(prog * Math.PI) * 0.65);
          r.riderGroup.rotation.z = r.crashDir * Math.sin(prog * Math.PI) * 0.65;

          if (r.isPlayer && Math.random() < 0.45) {
            const pt = r.pos.clone().add(new THREE.Vector3(0, 0.22, 0));
            particles.emitSparks(pt, 2, 0.55);
            particles.emitSmoke(pt, 1, 0xcbd5e1, 0.85, 1.1);
          }

          if (r.crashTimer <= 0) {
            r.bikePivot.rotation.z = 0;
            r.riderGroup.position.set(0, 0, 0);
            r.riderGroup.rotation.z = 0;
            r.pos.copy(cp.pos);
            r.heading = Math.atan2(cp.tangent.x, cp.tangent.z);
            r.vx = cp.tangent.x * 18;
            r.vz = cp.tangent.z * 18;
            r.speed = 18;
            r.lean = 0;
            if (r.isPlayer) {
              statusBanner = 'Reprise en piste';
              statusTimer = 1.4;
            }
          }
          continue;
        }

        // Control inputs
        let throttle = 0;
        let brake = 0;
        let steerInput = 0;
        let wantBoost = false;

        if (r.isPlayer) {
          const tc = touchCtrlRef.current;
          throttle = keys.up || tc.gas ? 1 : 0;
          brake = keys.down || tc.brake ? 1 : 0;
          steerInput = (keys.left || tc.left ? 1 : 0) - (keys.right || tc.right ? 1 : 0);
          wantBoost = (keys.boost || tc.boost) && r.boost > 4;
        } else {
          // Intelligent AI racing line & corner braking (tuned for ~2x longer circuits)
          const aimFrame = track.getFrameAtU((r.u + 0.026) % 1);
          r.aiWaveTimer -= dt;
          if (r.aiWaveTimer <= 0) {
            r.aiWaveTimer = 1.6 + Math.random() * 2.1;
            r.targetLane = (Math.random() - 0.5) * (track.roadHalfWidth * 1.15);
          }
          for (const other of riders) {
            if (other === r) continue;
            const du = (other.u - r.u + 1) % 1;
            if (du > 0.004 && du < 0.032) {
              const op = track.projectToTrack(other.pos, other.u);
              if (Math.abs(op.lateral - r.targetLane) < 2.6) {
                r.targetLane = op.lateral > 0 ? -track.roadHalfWidth * 0.55 : track.roadHalfWidth * 0.55;
              }
            }
          }
          r.laneOffset = THREE.MathUtils.lerp(r.laneOffset, r.targetLane, Math.min(1, dt * 2.0));
          const aim = aimFrame.pos.clone().addScaledVector(aimFrame.right, r.laneOffset);
          const toAim = aim.sub(r.pos);
          let diff = Math.atan2(toAim.x, toAim.z) - r.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          steerInput = THREE.MathUtils.clamp(diff * 2.4, -1, 1);

          const nextTan = track.getFrameAtU((r.u + 0.044) % 1).tangent;
          const corner = 1 - Math.max(0, proj.tangent.dot(nextTan));
          throttle = corner > 0.3 ? 0.55 : 1.0;
          brake = corner > 0.48 && r.speed > 44 ? 0.55 : 0;
          wantBoost = r.boost > 72 && corner < 0.06 && r.progress < riders[0].progress + 0.06;
        }

        // Boost management
        if (wantBoost && throttle > 0) {
          r.boosting = true;
          r.boost = Math.max(0, r.boost - dt * 38);
        } else {
          r.boosting = false;
          r.boost = Math.min(100, r.boost + dt * (Math.abs(r.lean) > 0.35 ? 16 : 6.5));
        }

        // Slipstream behind a bike ahead
        let slipstream = false;
        if (r.isPlayer && r.speed > 26) {
          const fwd = new THREE.Vector3(Math.sin(r.heading), 0, Math.cos(r.heading));
          for (const o of riders) {
            if (o === r) continue;
            const d = o.pos.clone().sub(r.pos);
            const len = d.length();
            if (len > 3.5 && len < 16 && d.normalize().dot(fwd) > 0.94) {
              slipstream = true;
              break;
            }
          }
        }

        // Motorcycle lean, counter-steer & traction physics
        const maxSpeed = r.isPlayer
          ? (r.boosting ? 92 : slipstream ? 78 : 70)
          : 58 * r.aiSkill * (r.boosting ? 1.12 : 1.0);
        const accel = r.isPlayer ? (r.boosting ? 56 : 38) : 32 * r.aiSkill;

        r.steer = THREE.MathUtils.lerp(r.steer, steerInput, Math.min(1, dt * 8.2));
        const speedNorm = THREE.MathUtils.clamp(r.speed / 68, 0.25, 1.0);
        const targetLean = -r.steer * (0.28 + speedNorm * 0.44);
        r.lean = THREE.MathUtils.lerp(r.lean, targetLean, Math.min(1, dt * 7.5));

        const turnFactor = THREE.MathUtils.clamp(r.speed / 10, 0, 1);
        const turnRate = 2.45 * (1 - Math.min(0.42, Math.abs(r.speed) / 160));
        r.heading += r.steer * turnRate * turnFactor * dt;

        const fwdX = Math.sin(r.heading);
        const fwdZ = Math.cos(r.heading);
        const rightX = Math.cos(r.heading);
        const rightZ = -Math.sin(r.heading);

        let fwdVel = r.vx * fwdX + r.vz * fwdZ;
        let latVel = r.vx * rightX + r.vz * rightZ;

        if (throttle > 0) fwdVel += accel * throttle * dt;
        if (brake > 0) fwdVel -= (fwdVel > 1 ? 56 : 18) * brake * dt;
        fwdVel *= Math.max(0, 1 - dt * (fwdVel > maxSpeed ? 2.5 : 0.4));
        fwdVel = THREE.MathUtils.clamp(fwdVel, -10, maxSpeed * 1.1);
        latVel *= Math.max(0, 1 - dt * 9.5);

        // Slight curb wobble & soft dust haze off-track
        const absLat = Math.abs(proj.lateral);
        const curbEdge = track.roadHalfWidth + 0.45;
        const wallEdge = track.roadHalfWidth + 1.45;
        if (absLat > curbEdge && absLat < wallEdge) {
          r.wobble = Math.min(1, r.wobble + dt * 4);
          fwdVel *= Math.max(0.25, 1 - dt * 0.65);
          if (r.isPlayer && Math.random() < 0.2 && r.speed > 12) {
            particles.emitSmoke(r.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 1, 0xc2a378, 0.75, 1.0);
          }
        } else {
          r.wobble = Math.max(0, r.wobble - dt * 4);
        }

        r.vx = fwdX * fwdVel + rightX * latVel;
        r.vz = fwdZ * fwdVel + rightZ * latVel;
        r.speed = Math.hypot(r.vx, r.vz);
        r.pos.x += r.vx * dt;
        r.pos.z += r.vz * dt;

        // Guardrail sliding / impact scaling / high-speed crash
        const newProj = track.projectToTrack(r.pos, r.u);
        r.pos.y = THREE.MathUtils.lerp(r.pos.y, newProj.pos.y, Math.min(1, dt * 15));
        if (Math.abs(newProj.lateral) > wallEdge) {
          const sign = Math.sign(newProj.lateral);
          r.pos.x = newProj.pos.x + newProj.right.x * sign * (wallEdge - 0.14);
          r.pos.z = newProj.pos.z + newProj.right.z * sign * (wallEdge - 0.14);

          const vTan = r.vx * newProj.tangent.x + r.vz * newProj.tangent.z;
          const vRight = r.vx * newProj.right.x + r.vz * newProj.right.z;
          const impactMag = Math.abs(vRight);
          r.vx = newProj.tangent.x * vTan * 0.88 - newProj.right.x * sign * Math.min(6, impactMag * 0.3 + 1.2);
          r.vz = newProj.tangent.z * vTan * 0.88 - newProj.right.z * sign * Math.min(6, impactMag * 0.3 + 1.2);

          const trackHeading = Math.atan2(newProj.tangent.x, newProj.tangent.z);
          let hDiff = trackHeading - r.heading;
          while (hDiff > Math.PI) hDiff -= Math.PI * 2;
          while (hDiff < -Math.PI) hDiff += Math.PI * 2;
          r.heading += hDiff * (r.isPlayer ? 0.3 : 0.7);

          if (r.isPlayer && r.speed > 10) {
            const intensity = Math.min(1.5, Math.max(0.25, impactMag / 11));
            const sparkPt = r.pos.clone().add(new THREE.Vector3(0, 0.45, 0));
            const wallNormal = newProj.right.clone().multiplyScalar(-sign);
            particles.emitSparks(sparkPt, Math.round(3 + intensity * 6), intensity, wallNormal);
            shake = Math.min(0.42, shake + intensity * 0.14);
            buzzAudio.hit(0.45 + intensity * 0.45);

            if (impactMag > 11 && r.speed > 30) {
              // High-speed bike crash slide + graceful auto-recovery (+1.5s penalty)
              r.crashTimer = 1.3;
              r.crashDir = sign;
              raceTime += 1.5;
              statusBanner = 'CHUTE ! +1.5s pénalité';
              statusTimer = 2.0;
              particles.emitSmoke(sparkPt, 3, 0x94a3b8, 1.1, 1.8);
              buzzAudio.crash();
            }
          }
        }

        // Physical cone collisions (launch & tumble realistically instead of disappearing!)
        for (const c of cones) {
          if (c.hit) continue;
          const dx = c.pos.x - r.pos.x;
          const dz = c.pos.z - r.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.35) {
            c.hit = true;
            c.settleTimer = 6.5;
            const nx = dist > 0.01 ? dx / dist : Math.sin(r.heading);
            const nz = dist > 0.01 ? dz / dist : Math.cos(r.heading);
            const launch = Math.max(8, r.speed * 0.55);
            c.vel.set(r.vx * 0.45 + nx * launch, 4.5 + Math.min(6, r.speed * 0.12), r.vz * 0.45 + nz * launch);
            c.angVel.set((Math.random() - 0.5) * 16 + nz * 6, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 16 - nx * 6);
            r.vx *= 0.88;
            r.vz *= 0.88;
            if (r.isPlayer) {
              buzzAudio.hit(0.5);
              shake = Math.min(0.25, shake + 0.08);
              particles.emitSmoke(c.pos.clone().add(new THREE.Vector3(0, 0.35, 0)), 2, 0xe2e8f0, 0.7, 1.2);
              particles.emitSparks(c.pos.clone().add(new THREE.Vector3(0, 0.35, 0)), 3, 0.45);
            }
          }
        }

        // AI unstuck recovery
        if (!r.isPlayer && raceTime > 3.0) {
          if (r.speed < 8) {
            r.stuckTimer += dt;
            if (r.stuckTimer > 1.1) {
              r.pos.copy(newProj.pos).addScaledVector(newProj.right, THREE.MathUtils.clamp(r.targetLane, -track.roadHalfWidth * 0.5, track.roadHalfWidth * 0.5));
              r.heading = Math.atan2(newProj.tangent.x, newProj.tangent.z);
              r.vx = newProj.tangent.x * 24;
              r.vz = newProj.tangent.z * 24;
              r.speed = 24;
              r.stuckTimer = 0;
            }
          } else {
            r.stuckTimer = Math.max(0, r.stuckTimer - dt * 2);
          }
        }

        // Apply visual transform, bike lean, rider hang-off, wobble & wheel spin
        const wob = r.wobble * Math.sin(elapsed * 32) * 0.05;
        r.mesh.position.copy(r.pos);
        r.mesh.rotation.y = r.heading;
        r.bikePivot.rotation.z = r.lean + wob;
        r.bikePivot.rotation.x = brake > 0 ? 0.08 : r.boosting ? -0.1 : throttle > 0 ? -0.04 : 0;
        // Rider shifts body weight toward the inside of the turn like MotoGP!
        r.riderGroup.position.set(r.lean * 0.24, -Math.abs(r.lean) * 0.04, 0);
        r.riderGroup.rotation.z = r.lean * 0.26;

        const spinDelta = (fwdVel * dt) / 0.32;
        r.wheels.forEach((w) => {
          w.rotation.x += spinDelta;
        });

        r.flame.visible = r.boosting;
        if (r.boosting) {
          r.flame.scale.set(1, 0.8 + Math.random() * 0.55, 1);
          if (r.isPlayer && Math.random() < 0.45) {
            const tail = r.pos.clone().addScaledVector(new THREE.Vector3(fwdX, 0, fwdZ), -1.7);
            tail.y += 0.4;
            particles.emit(tail, 1, 0x38bdf8, 4.0, 0.2, -1);
          }
        }

        if (!r.finished && r.lap >= totalLaps) {
          r.finished = true;
          r.finishTime = raceTime;
        }
      }

      // Bike-to-bike side bump collisions with soft sparks
      for (let i = 0; i < riders.length; i++) {
        for (let j = i + 1; j < riders.length; j++) {
          const a = riders[i];
          const b = riders[j];
          const dx = b.pos.x - a.pos.x;
          const dz = b.pos.z - a.pos.z;
          const dist = Math.hypot(dx, dz);
          const minDist = 1.65;
          if (dist > 0.01 && dist < minDist) {
            const nx = dx / dist;
            const nz = dz / dist;
            const push = (minDist - dist) * 0.55;
            a.pos.x -= nx * push;
            a.pos.z -= nz * push;
            b.pos.x += nx * push;
            b.pos.z += nz * push;
            const rvx = b.vx - a.vx;
            const rvz = b.vz - a.vz;
            const rel = rvx * nx + rvz * nz;
            if (rel < 0) {
              const imp = -rel * 0.65;
              a.vx -= nx * imp;
              a.vz -= nz * imp;
              b.vx += nx * imp;
              b.vz += nz * imp;
              if (a.isPlayer || b.isPlayer) {
                const intensity = Math.min(1.2, Math.max(0.25, Math.abs(rel) / 12));
                buzzAudio.hit(0.5 + intensity * 0.4);
                shake = Math.min(0.32, shake + intensity * 0.1);
                const hit = a.pos.clone().lerp(b.pos, 0.5);
                hit.y += 0.65;
                particles.emitSparks(hit, Math.round(3 + intensity * 5), intensity);
              }
            }
          }
        }
      }

      // Ranking & overtakes
      const ranked = [...riders].sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.progress - a.progress;
      });
      const player = riders[0];
      const rank = ranked.findIndex((r) => r.isPlayer) + 1;
      if (rank < prevRank && raceTime > 3.0) {
        overtakes += prevRank - rank;
        score += 220 * (prevRank - rank);
        statusBanner = `Dépassement ! #${rank}`;
        statusTimer = 1.6;
        buzzAudio.click();
      }
      prevRank = rank;

      if (player.finished && !ended) {
        ended = true;
        const won = rank <= Math.max(1, Math.min(3, Math.ceil(totalRiders / 2) + (level > 60 ? 0 : 1)));
        const rankBonus = (totalRiders - rank + 1) * 500;
        const finalScore = Math.round(score + rankBonus + Math.max(0, 2200 - raceTime * 12) + overtakes * 150);
        if (won) buzzAudio.win();
        else buzzAudio.lose();
        onFinishRef.current({
          won,
          score: finalScore,
          statsLabel: `${spec.name} · ${rank}e/${totalRiders} · ${raceTime.toFixed(1)}s`,
        });
        return;
      }

      // 3 Camera Views (3e chase / low Dyn / onboard Guidon)
      const fwd = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
      const mode = camModeRef.current;
      let desiredCam: THREE.Vector3;
      let desiredLook: THREE.Vector3;
      if (mode === 'cockpit') {
        desiredCam = player.pos.clone().addScaledVector(fwd, 0.35).add(new THREE.Vector3(0, 1.46, 0));
        desiredLook = player.pos.clone().addScaledVector(fwd, 32).add(new THREE.Vector3(0, 1.15, 0));
      } else if (mode === 'dynamic') {
        const d = 5.0 + (player.boosting ? 0.9 : 0);
        desiredCam = player.pos.clone().addScaledVector(fwd, -d).add(new THREE.Vector3(0, 1.95, 0));
        desiredLook = player.pos.clone().addScaledVector(fwd, 14).add(new THREE.Vector3(0, 1.05, 0));
      } else {
        const d = 6.8 + (player.boosting ? 1.1 : 0) + Math.min(1.0, player.speed * 0.014);
        desiredCam = player.pos.clone().addScaledVector(fwd, -d).add(new THREE.Vector3(0, 2.95, 0));
        desiredLook = player.pos.clone().addScaledVector(fwd, 12).add(new THREE.Vector3(0, 1.1, 0));
      }

      const snap = mode === 'cockpit' ? 28 : 9.5;
      camPos.lerp(desiredCam, Math.min(1, dt * snap));
      camLook.lerp(desiredLook, Math.min(1, dt * (mode === 'cockpit' ? 30 : 12)));
      if (shake > 0.01) {
        ctx.camera.position.set(
          camPos.x + (Math.random() - 0.5) * shake,
          camPos.y + (Math.random() - 0.5) * shake * 0.6,
          camPos.z + (Math.random() - 0.5) * shake
        );
        shake = Math.max(0, shake - dt * 1.4);
      } else {
        ctx.camera.position.copy(camPos);
      }
      ctx.camera.lookAt(camLook);
      // Roll camera into corners proportionally to lean angle
      ctx.camera.rotation.z += mode === 'cockpit' ? player.lean * 0.45 : player.lean * 0.12;

      const targetFov = 62 + Math.min(18, (player.speed / 80) * 15) + (player.boosting ? 8 : 0);
      if (Math.abs(ctx.camera.fov - targetFov) > 0.15) {
        ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, targetFov, Math.min(1, dt * 5));
        ctx.camera.updateProjectionMatrix();
      }

      // Move sun shadow frustum smoothly with player bike
      ctx.keyLight.position.set(player.pos.x + 36, player.pos.y + 56, player.pos.z + 28);
      ctx.keyLight.target.position.copy(player.pos);
      ctx.keyLight.target.updateMatrixWorld();

      hudTimer -= dt;
      if (hudTimer <= 0) {
        hudTimer = 0.08;
        const speedKmh = Math.round(player.speed * 3.85);
        const gear = Math.min(6, Math.max(1, Math.floor(speedKmh / 48) + 1));
        score = Math.round(Math.max(score, player.progress * 1200 + overtakes * 220));
        onHudRef.current({
          score,
          timerSeconds: raceTime,
          secondaryLabel: 'Pos',
          secondaryValue: `${rank}/${totalRiders} · T${Math.min(totalLaps, Math.max(1, player.lap + 1))}/${totalLaps}`,
          statusText: statusBanner || (player.boosting ? 'BOOST' : undefined),
        });
        setGauge({
          speedKmh,
          gear,
          leanDeg: Math.round(Math.abs(THREE.MathUtils.radToDeg(player.lean))),
          boost: Math.round(player.boost),
          svgPath: track.svgPath,
          dots: riders.map((r) => {
            const [x, y] = track.worldToMap(r.pos.x, r.pos.z);
            return {
              x,
              y,
              color: r.isPlayer ? '#38bdf8' : `#${r.livery.bike.toString(16).padStart(6, '0')}`,
              isPlayer: r.isPlayer,
            };
          }),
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
  }, [level, restartKey, selectedTrack, liveryIdx]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />

      {/* Compact circuit dropdown, camera & livery customization (bottom-left) */}
      <div className="absolute bottom-14 left-2.5 sm:bottom-2.5 z-20 flex items-center gap-1.5">
        <select
          aria-label="Choisir le circuit"
          value={selectedTrack}
          onChange={(e) => {
            buzzAudio.click();
            setSelectedTrack(e.target.value as TrackThemeId);
          }}
          className="px-2 py-1 rounded-md text-[10px] font-semibold bg-[#08101d]/82 border border-white/15 text-white cursor-pointer outline-none"
        >
          {TRACK_ORDER.map((tid) => (
            <option key={tid} value={tid} className="bg-[#0b1322] text-white">
              {TRACK_THEMES[tid].name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            buzzAudio.click();
            setCamMode((m) => (m === 'chase' ? 'dynamic' : m === 'dynamic' ? 'cockpit' : 'chase'));
          }}
          className="hidden sm:inline-flex px-2 py-1 rounded-md text-[10px] font-semibold bg-[#08101d]/82 border border-white/15 text-sky-300 hover:text-white cursor-pointer"
        >
          Cam: {camMode === 'chase' ? '3e' : camMode === 'dynamic' ? 'Dyn' : 'Guidon'}
        </button>
        <div className="flex items-center gap-1 pl-1">
          {MOTO_LIVERIES.map((liv, idx) => (
            <button
              key={liv.name}
              type="button"
              aria-label={`Livrée ${liv.name}`}
              onClick={() => {
                buzzAudio.click();
                setLiveryIdx(idx);
              }}
              className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                liveryIdx === idx ? 'border-white scale-125' : 'border-white/30'
              }`}
              style={{ backgroundColor: `#${liv.bike.toString(16).padStart(6, '0')}` }}
            />
          ))}
        </div>
      </div>

      {/* Multitouch Mobile Steering & Pedals */}
      <div className="absolute bottom-2.5 left-2.5 z-20 flex sm:hidden items-center gap-1.5">
        <button
          type="button"
          onPointerDown={() => (touchCtrlRef.current.left = true)}
          onPointerUp={() => (touchCtrlRef.current.left = false)}
          onPointerLeave={() => (touchCtrlRef.current.left = false)}
          onPointerCancel={() => (touchCtrlRef.current.left = false)}
          className="w-11 h-11 rounded-xl bg-[#08101d]/80 border border-white/20 text-white font-bold"
        >
          ◀
        </button>
        <button
          type="button"
          onPointerDown={() => (touchCtrlRef.current.right = true)}
          onPointerUp={() => (touchCtrlRef.current.right = false)}
          onPointerLeave={() => (touchCtrlRef.current.right = false)}
          onPointerCancel={() => (touchCtrlRef.current.right = false)}
          className="w-11 h-11 rounded-xl bg-[#08101d]/80 border border-white/20 text-white font-bold"
        >
          ▶
        </button>
      </div>
      <div className="absolute bottom-14 right-2.5 z-20 flex sm:hidden items-center gap-1.5">
        <button
          type="button"
          onPointerDown={() => (touchCtrlRef.current.brake = true)}
          onPointerUp={() => (touchCtrlRef.current.brake = false)}
          onPointerLeave={() => (touchCtrlRef.current.brake = false)}
          onPointerCancel={() => (touchCtrlRef.current.brake = false)}
          className="h-10 px-2.5 rounded-xl bg-rose-600/85 text-white text-[10px] font-bold"
        >
          Frein
        </button>
        <button
          type="button"
          onPointerDown={() => (touchCtrlRef.current.boost = true)}
          onPointerUp={() => (touchCtrlRef.current.boost = false)}
          onPointerLeave={() => (touchCtrlRef.current.boost = false)}
          onPointerCancel={() => (touchCtrlRef.current.boost = false)}
          className="h-10 px-2.5 rounded-xl bg-sky-500/90 text-white text-[10px] font-bold"
        >
          Boost
        </button>
        <button
          type="button"
          onPointerDown={() => (touchCtrlRef.current.gas = true)}
          onPointerUp={() => (touchCtrlRef.current.gas = false)}
          onPointerLeave={() => (touchCtrlRef.current.gas = false)}
          onPointerCancel={() => (touchCtrlRef.current.gas = false)}
          className="h-10 px-3 rounded-xl bg-emerald-500/90 text-slate-950 text-[10px] font-bold"
        >
          Gaz
        </button>
      </div>

      {/* Compact Mini-map SVG (top-right) */}
      {gauge.svgPath && (
        <div className="pointer-events-none absolute top-12 right-2.5 z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-lg bg-[#08101d]/62 border border-white/12 p-1">
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d={gauge.svgPath} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="6" strokeLinejoin="round" />
            <path d={gauge.svgPath} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeLinejoin="round" />
            {gauge.dots.map((d, i) => (
              <circle
                key={i}
                cx={d.x}
                cy={d.y}
                r={d.isPlayer ? 4.4 : 3.2}
                fill={d.color}
                stroke={d.isPlayer ? '#ffffff' : 'none'}
                strokeWidth={d.isPlayer ? 1.5 : 0}
              />
            ))}
          </svg>
        </div>
      )}

      {/* Compact bottom-right Speedometer / Gear / Lean angle / Boost */}
      <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 rounded-lg bg-[#08101d]/68 border border-white/12 px-2.5 py-1.5 min-w-[122px]">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-mono text-xl font-bold leading-none text-white tabular-nums">
            {gauge.speedKmh}
          </span>
          <span className="text-[10px] font-mono text-slate-300">
            km/h · <span className="text-sky-300 font-semibold">V{gauge.gear}</span>
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between gap-1.5 text-[9px] font-mono text-slate-300">
          <span className="text-amber-300">{gauge.leanDeg}°</span>
          <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full bg-sky-400 transition-all duration-75" style={{ width: `${gauge.boost}%` }} />
          </div>
          <span className="text-sky-300">B</span>
        </div>
      </div>
    </div>
  );
}
