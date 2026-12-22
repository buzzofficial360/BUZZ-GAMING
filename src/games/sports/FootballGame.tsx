import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createAnimatedAthlete, type AnimatedAthlete } from '../../three/athleteRig';
import { createContactShadow, createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { enhanceOutdoorVenue } from '../../three/envEnhancer';
import { createParticleSystem } from '../../three/fxHelpers';
import { createSoccerBallTexture } from '../../three/textures';

const PITCH_W = 54;
const PITCH_L = 82;
const HALF_W = PITCH_W / 2;
const HALF_L = PITCH_L / 2;
const GOAL_W = 10.6;
const GOAL_H = 3.5;
const GOAL_DEPTH = 2.4;
const BALL_R = 0.36;

type Role = 'gk' | 'def' | 'mid' | 'fwd';
interface PlayerEntity {
  id: number;
  team: 'blue' | 'white';
  role: Role;
  holder: THREE.Group;
  ring: THREE.Mesh;
  rig: AnimatedAthlete | null;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  home: THREE.Vector2;
  heading: number;
  stamina: number;
  kickCd: number;
  tackleCd: number;
}

function createPitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1536;
  const g = c.getContext('2d')!;

  // Crisp mowed grass stripes (just like EA Sports FC / eFootball broadcast turf)
  const stripes = 14;
  const sh = c.height / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? '#2f8a3c' : '#267532';
    g.fillRect(0, i * sh, c.width, sh + 1);
  }
  // Subtle natural turf grain
  g.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 4000; i++) {
    g.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 3);
  }

  // Painted white regulation lines
  const padX = 36;
  const padY = 36;
  const pw = c.width - padX * 2;
  const pl = c.height - padY * 2;
  g.strokeStyle = 'rgba(248,250,252,0.92)';
  g.lineWidth = 9;
  g.strokeRect(padX, padY, pw, pl);

  // Halfway line & center circle
  g.beginPath();
  g.moveTo(padX, c.height / 2);
  g.lineTo(padX + pw, c.height / 2);
  g.stroke();
  g.beginPath();
  g.arc(c.width / 2, c.height / 2, 125, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.arc(c.width / 2, c.height / 2, 11, 0, Math.PI * 2);
  g.fill();

  // Penalty boxes (both ends)
  const boxW = pw * 0.68;
  const boxH = 225;
  const sixW = pw * 0.34;
  const sixH = 82;
  // Top box
  g.strokeRect((c.width - boxW) / 2, padY, boxW, boxH);
  g.strokeRect((c.width - sixW) / 2, padY, sixW, sixH);
  g.beginPath();
  g.arc(c.width / 2, padY + 165, 92, 0.2 * Math.PI, 0.8 * Math.PI);
  g.stroke();
  g.beginPath();
  g.arc(c.width / 2, padY + 165, 9, 0, Math.PI * 2);
  g.fill();
  // Bottom box
  g.strokeRect((c.width - boxW) / 2, c.height - padY - boxH, boxW, boxH);
  g.strokeRect((c.width - sixW) / 2, c.height - padY - sixH, sixW, sixH);
  g.beginPath();
  g.arc(c.width / 2, c.height - padY - 165, 92, 1.2 * Math.PI, 1.8 * Math.PI);
  g.stroke();
  g.beginPath();
  g.arc(c.width / 2, c.height - padY - 165, 9, 0, Math.PI * 2);
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGoalNetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= c.width; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();
  }
  for (let y = 0; y <= c.height; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(c.width, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  return tex;
}

interface RadarDot {
  x: number; // 0..100
  y: number; // 0..100
  color: string;
  active?: boolean;
}

export default function FootballGame({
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
  const actionRef = useRef({
    moveX: 0,
    moveZ: 0,
    sprint: false,
    shoot: false,
    pass: false,
    switchOrTackle: false,
  });

  const [radar, setRadar] = useState<{
    dots: RadarDot[];
    ball: { x: number; y: number };
    blueGoals: number;
    whiteGoals: number;
    minute: number;
    banner: string;
  }>({
    dots: [],
    ball: { x: 50, y: 50 },
    blueGoals: 0,
    whiteGoals: 0,
    minute: 0,
    banner: '',
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const curve = getLevelCurve(level, 103);
    const isNight = level % 2 === 1;
    let alive = true;

    const ctx = createManagedThree(container, {
      fov: 46,
      near: 0.4,
      far: 280,
      bgHex: isNight ? 0x0b162c : 0x89c2eb,
      shadowRange: 44,
      hdri: isNight ? 'night_city' : 'day_sky',
      hdriBackground: true,
      hdriBlur: 0.025,
      envIntensity: isNight ? 1.15 : 1.05,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(isNight ? 0x0b162c : 0x9ac9ec, 72, 210);

    enhanceOutdoorVenue(scene, ctx.maxAnisotropy, () => alive, {
      radius: 68,
      groundPbr: 'grass',
      groundTint: 0x4f7842,
      groundY: -0.14,
      treeKey: 'birch_tree_1',
      treeCount: 16,
      withBuildings: true,
    });

    // Regulation mowed grass pitch
    const pitchTex = createPitchTexture();
    pitchTex.anisotropy = ctx.maxAnisotropy;
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_W + 6, PITCH_L + 6),
      new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.9 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    scene.add(pitch);

    // Perimeter LED advertising boards
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0x0b1f3f,
      emissive: 0x004e9e,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    for (const sx of [-(HALF_W + 4.0), HALF_W + 4.0]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.35, PITCH_L + 8), boardMat);
      b.position.set(sx, 0.65, 0);
      scene.add(b);
    }
    for (const sz of [-(HALF_L + 4.0), HALF_L + 4.0]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 8, 1.35, 0.4), boardMat);
      b.position.set(0, 0.65, sz);
      scene.add(b);
    }

    // Stadium stands wrapping both sides & behind both goals
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
    const crowdColors = [0x0ea5e9, 0xf8fafc, 0xef4444, 0xfacc15, 0x10b981, 0x6366f1];
    const crowdList: Array<{ x: number; y: number; z: number; c: number }> = [];

    // Behind both goals
    for (const dir of [-1, 1]) {
      for (let t = 0; t < 4; t++) {
        const tier = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 18, 1.3, 2.2), standMat);
        tier.position.set(0, 0.65 + t * 1.25, dir * (HALF_L + 8.5 + t * 2.1));
        scene.add(tier);
        for (let ix = -26; ix <= 26; ix += 2.2) {
          if ((Math.abs(ix * 3 + t * 7) % 5) === 0) continue;
          crowdList.push({
            x: ix,
            y: 1.7 + t * 1.25,
            z: dir * (HALF_L + 8.2 + t * 2.1),
            c: crowdColors[Math.abs(Math.round(ix + t + dir * 2)) % crowdColors.length],
          });
        }
      }
    }
    // Side stand opposite broadcast camera
    for (let t = 0; t < 5; t++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, PITCH_L + 10), standMat);
      tier.position.set(-(HALF_W + 8.5 + t * 2.1), 0.65 + t * 1.25, 0);
      scene.add(tier);
      for (let iz = -38; iz <= 38; iz += 2.3) {
        if ((Math.abs(iz * 5 + t * 3) % 4) === 0) continue;
        crowdList.push({
          x: -(HALF_W + 8.2 + t * 2.1),
          y: 1.7 + t * 1.25,
          z: iz,
          c: crowdColors[Math.abs(Math.round(iz + t)) % crowdColors.length],
        });
      }
    }
    if (crowdList.length > 0) {
      const seatGeo = new THREE.CapsuleGeometry(0.28, 0.55, 4, 6);
      const inst = new THREE.InstancedMesh(seatGeo, new THREE.MeshStandardMaterial({ roughness: 0.75 }), crowdList.length);
      const dum = new THREE.Object3D();
      const col = new THREE.Color();
      crowdList.forEach((p, idx) => {
        dum.position.set(p.x, p.y, p.z);
        dum.updateMatrix();
        inst.setMatrixAt(idx, dum.matrix);
        inst.setColorAt(idx, col.setHex(p.c));
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      scene.add(inst);
    }

    // Floodlights at all 4 stadium corners
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 });
    const lampMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xfff8dc : 0xe2e8f0 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 24, 8), poleMat);
        tower.position.set(sx * (HALF_W + 10), 12, sz * (HALF_L + 9));
        const bank = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 0.5), lampMat);
        bank.position.set(sx * (HALF_W + 10), 24.4, sz * (HALF_L + 9));
        bank.lookAt(0, 0, 0);
        scene.add(tower, bank);
      }
    }

    // Both goals with woven nets
    const netTex = createGoalNetTexture();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.4, roughness: 0.25 });
    const netMat = new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });
    const buildGoal = (zSign: -1 | 1) => {
      const gz = zSign * HALF_L;
      const g = new THREE.Group();
      const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, GOAL_W + 0.22, 10), postMat);
      cross.rotation.z = Math.PI / 2;
      cross.position.set(0, GOAL_H, gz);
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, GOAL_H, 10), postMat);
      pL.position.set(-GOAL_W / 2, GOAL_H / 2, gz);
      const pR = pL.clone();
      pR.position.x = GOAL_W / 2;
      const backNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_W, GOAL_H), netMat);
      backNet.position.set(0, GOAL_H / 2, gz + zSign * GOAL_DEPTH);
      const topNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_W, GOAL_DEPTH), netMat);
      topNet.rotation.x = -Math.PI / 2;
      topNet.position.set(0, GOAL_H, gz + zSign * GOAL_DEPTH * 0.5);
      const sideNetL = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_H), netMat);
      sideNetL.rotation.y = Math.PI / 2;
      sideNetL.position.set(-GOAL_W / 2, GOAL_H / 2, gz + zSign * GOAL_DEPTH * 0.5);
      const sideNetR = sideNetL.clone();
      sideNetR.position.x = GOAL_W / 2;
      g.add(cross, pL, pR, backNet, topNet, sideNetL, sideNetR);
      scene.add(g);
    };
    buildGoal(-1); // White team's goal (player attacks toward -Z!)
    buildGoal(1);  // Blue team's goal (player defends +Z!)

    // Ball + soft contact shadow
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R, 22, 18),
      new THREE.MeshPhysicalMaterial({ map: createSoccerBallTexture(), roughness: 0.3, clearcoat: 0.45 })
    );
    ball.position.set(0, BALL_R, 0);
    ball.castShadow = !isSoftwareGl;
    scene.add(ball);

    const ballShadow = createContactShadow(0.9, 0.42);
    scene.add(ballShadow);

    const particles = createParticleSystem(120, 0.34);
    scene.add(particles.group);

    // Build two real skeletal 6-a-side teams (1 GK + 5 outfield each = 12 animated athletes!)
    const blueFormation: Array<{ role: Role; x: number; z: number }> = [
      { role: 'gk', x: 0, z: HALF_L - 2.6 },
      { role: 'def', x: -9.5, z: 24 },
      { role: 'def', x: 9.5, z: 24 },
      { role: 'mid', x: -11, z: 8 },
      { role: 'mid', x: 11, z: 8 },
      { role: 'fwd', x: 0, z: 2.2 },
    ];
    const whiteFormation: Array<{ role: Role; x: number; z: number }> = [
      { role: 'gk', x: 0, z: -HALF_L + 2.6 },
      { role: 'def', x: -9.5, z: -24 },
      { role: 'def', x: 9.5, z: -24 },
      { role: 'mid', x: -11, z: -10 },
      { role: 'mid', x: 11, z: -10 },
      { role: 'fwd', x: 0, z: -6.5 },
    ];

    const players: PlayerEntity[] = [];
    let pid = 1;
    const spawnTeam = (team: 'blue' | 'white', formation: typeof blueFormation) => {
      for (const slot of formation) {
        const holder = new THREE.Group();
        holder.position.set(slot.x, 0, slot.z);
        holder.add(createContactShadow(1.05, 0.4));

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.72, 0.94, 24),
          new THREE.MeshBasicMaterial({
            color: team === 'blue' ? 0x38bdf8 : 0xfacc15,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.92,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        ring.visible = false;
        holder.add(ring);
        scene.add(holder);

        const entity: PlayerEntity = {
          id: pid++,
          team,
          role: slot.role,
          holder,
          ring,
          rig: null,
          pos: new THREE.Vector3(slot.x, 0, slot.z),
          vel: new THREE.Vector3(),
          home: new THREE.Vector2(slot.x, slot.z),
          heading: team === 'blue' ? Math.PI : 0,
          stamina: 1,
          kickCd: 0,
          tackleCd: 0,
        };
        players.push(entity);

        const jersey =
          slot.role === 'gk'
            ? team === 'blue'
              ? 0xf59e0b
              : 0x10b981
            : team === 'blue'
              ? 0x0066ff
              : 0xf8fafc;
        const joint = team === 'blue' ? 0x0b162a : 0x1e293b;

        void createAnimatedAthlete({
          jerseyHex: jersey,
          jointHex: joint,
          height: slot.role === 'gk' ? 1.98 : 1.88,
          castShadow: !isSoftwareGl,
        }).then((rig) => {
          if (!alive) {
            rig.dispose();
            return;
          }
          entity.rig = rig;
          holder.add(rig.root);
        });
      }
    };

    spawnTeam('blue', blueFormation);
    spawnTeam('white', whiteFormation);

    // Match state
    const ballPos = new THREE.Vector3(0, BALL_R, 0);
    const ballVel = new THREE.Vector3();
    let carrier: PlayerEntity | null = null;
    let activeBlue: PlayerEntity = players.find((p) => p.team === 'blue' && p.role === 'fwd')!;
    let blueGoals = 0;
    let whiteGoals = 0;
    let matchElapsed = 0;
    const matchDuration = 90; // 90 seconds = 90' match
    let goalResetTimer = 0;
    let finished = false;
    let banner = 'COUP D’ENVOI !';
    let bannerTimer = 1.6;
    let hudTimer = 0;
    let score = 0;

    const resetKickoff = (whoStarts: 'blue' | 'white') => {
      ballPos.set(0, BALL_R, 0);
      ballVel.set(0, 0, 0);
      carrier = null;
      for (const p of players) {
        p.pos.set(p.home.x, 0, p.home.y);
        p.vel.set(0, 0, 0);
        p.heading = p.team === 'blue' ? Math.PI : 0;
        p.kickCd = 0;
        p.holder.position.copy(p.pos);
        p.holder.rotation.y = p.heading;
      }
      const starter = players.find((p) => p.team === whoStarts && p.role === 'fwd');
      if (starter) {
        starter.pos.set(0, 0, whoStarts === 'blue' ? 1.2 : -1.2);
        if (whoStarts === 'blue') activeBlue = starter;
      }
    };
    resetKickoff('blue');

    // Keyboard controls
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      keys[k] = true;
      if (k === ' ' || k === 'j') actionRef.current.shoot = true;
      if (k === 'e' || k === 'k') actionRef.current.pass = true;
      if (k === 'f' || k === 'l') actionRef.current.switchOrTackle = true;
      if (k === 'shift') actionRef.current.sprint = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys[k] = false;
      if (k === 'shift') actionRef.current.sprint = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const kickBall = (from: PlayerEntity, dirX: number, dirZ: number, power: number, loft = 0.25) => {
      const len = Math.hypot(dirX, dirZ) || 1;
      ballVel.set((dirX / len) * power, power * loft, (dirZ / len) * power);
      carrier = null;
      from.kickCd = 0.35;
      from.rig?.triggerSwing(1);
      buzzAudio.hit(power > 20 ? 1.25 : 0.85);
    };

    const switchClosestBlue = () => {
      let best: PlayerEntity | null = null;
      let bestD = Infinity;
      for (const p of players) {
        if (p.team !== 'blue' || p.role === 'gk') continue;
        const d = Math.hypot(p.pos.x - ballPos.x, p.pos.z - ballPos.z);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best) activeBlue = best;
    };

    // Broadcast angled camera tracking ball & play smoothly
    const camTargetPos = new THREE.Vector3(24, 16.5, 16);
    const camLook = new THREE.Vector3(0, 0.8, 0);
    camera.position.copy(camTargetPos);
    camera.lookAt(camLook);

    const pushRadar = () => {
      const dots: RadarDot[] = players.map((p) => ({
        x: ((p.pos.x + HALF_W) / PITCH_W) * 100,
        y: ((p.pos.z + HALF_L) / PITCH_L) * 100,
        color: p.role === 'gk' ? '#facc15' : p.team === 'blue' ? '#38bdf8' : '#ffffff',
        active: p === activeBlue,
      }));
      setRadar({
        dots,
        ball: {
          x: ((ballPos.x + HALF_W) / PITCH_W) * 100,
          y: ((ballPos.z + HALF_L) / PITCH_L) * 100,
        },
        blueGoals,
        whiteGoals,
        minute: Math.min(90, Math.floor((matchElapsed / matchDuration) * 90)),
        banner: bannerTimer > 0 ? banner : '',
      });
    };

    ctx.startLoop((dt) => {
      particles.update(dt);
      if (pausedRef.current || finished) return;

      if (bannerTimer > 0) bannerTimer -= dt;

      if (goalResetTimer > 0) {
        goalResetTimer -= dt;
        for (const p of players) p.rig?.update(dt, 0);
        if (goalResetTimer <= 0) {
          resetKickoff(banner.includes('BUT POUR BUZZ') ? 'white' : 'blue');
        }
        return;
      }

      matchElapsed += dt;
      if (matchElapsed >= matchDuration) {
        finished = true;
        const won = blueGoals > whiteGoals;
        if (won) buzzAudio.win();
        else buzzAudio.lose();
        onFinishRef.current({
          won,
          score: score + blueGoals * 400 + (won ? 500 : 0),
          statsLabel: `Score final : ${blueGoals} – ${whiteGoals}`,
        });
        return;
      }

      // --- 1. Player Input Vector (camera-oriented broadcast angle) ---
      let ix = (keys['arrowright'] || keys['d'] ? 1 : 0) - (keys['arrowleft'] || keys['a'] || keys['q'] ? 1 : 0);
      let iz = (keys['arrowdown'] || keys['s'] ? 1 : 0) - (keys['arrowup'] || keys['w'] || keys['z'] ? 1 : 0);
      if (Math.abs(actionRef.current.moveX) > 0.05 || Math.abs(actionRef.current.moveZ) > 0.05) {
        ix = actionRef.current.moveX;
        iz = actionRef.current.moveZ;
      }
      // Note: broadcast camera sits at +X looking toward -X/ball, so keep intuitive screen-aligned steering!
      const moveX = iz * 0.0 + ix;
      const moveZ = iz;
      const mag = Math.hypot(moveX, moveZ);
      const nx = mag > 0.01 ? moveX / mag : 0;
      const nz = mag > 0.01 ? moveZ / mag : 0;

      // Auto-switch when blue doesn't possess ball and activeBlue is far away
      if (carrier?.team === 'blue') {
        activeBlue = carrier;
      } else if (actionRef.current.switchOrTackle) {
        actionRef.current.switchOrTackle = false;
        if (activeBlue.tackleCd <= 0 && Math.hypot(activeBlue.pos.x - ballPos.x, activeBlue.pos.z - ballPos.z) < 3.6) {
          activeBlue.tackleCd = 0.8;
          const dx = ballPos.x - activeBlue.pos.x;
          const dz = ballPos.z - activeBlue.pos.z;
          const d = Math.hypot(dx, dz) || 1;
          activeBlue.vel.set((dx / d) * 14, 0, (dz / d) * 14);
          buzzAudio.click();
          if (carrier?.team === 'white' && d < 2.2) {
            carrier = activeBlue;
            score += 40;
            banner = 'INTERCEPTION !';
            bannerTimer = 0.9;
            buzzAudio.coin();
          }
        } else {
          switchClosestBlue();
          buzzAudio.click();
        }
      }

      // Handle Pass & Shoot actions for player
      if (actionRef.current.pass) {
        actionRef.current.pass = false;
        if (carrier === activeBlue) {
          let bestMate: PlayerEntity | null = null;
          let bestScore = -Infinity;
          for (const m of players) {
            if (m.team !== 'blue' || m === activeBlue) continue;
            const dx = m.pos.x - activeBlue.pos.x;
            const dz = m.pos.z - activeBlue.pos.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 3 || dist > 38) continue;
            const align = mag > 0.1 ? (dx / dist) * nx + (dz / dist) * nz : -dz / dist;
            const sc = align * 10 - dist * 0.12;
            if (sc > bestScore) {
              bestScore = sc;
              bestMate = m;
            }
          }
          if (bestMate) {
            kickBall(activeBlue, bestMate.pos.x - activeBlue.pos.x, bestMate.pos.z - activeBlue.pos.z, 21, 0.08);
            activeBlue = bestMate;
            score += 20;
          } else {
            kickBall(activeBlue, nx || Math.sin(activeBlue.heading), nz || Math.cos(activeBlue.heading), 20, 0.08);
          }
        } else {
          switchClosestBlue();
        }
      }

      if (actionRef.current.shoot) {
        actionRef.current.shoot = false;
        if (carrier === activeBlue || Math.hypot(activeBlue.pos.x - ballPos.x, activeBlue.pos.z - ballPos.z) < 2.2) {
          const aimX = (Math.random() - 0.5) * 4.5 + nx * 3.8;
          kickBall(activeBlue, aimX - ballPos.x, -HALF_L - ballPos.z, 31, 0.22);
          buzzAudio.boost();
        }
      }

      // --- 2. Update All 12 Players (User + Intelligent Teammates + Opponent AI) ---
      const closestWhite = players
        .filter((p) => p.team === 'white' && p.role !== 'gk')
        .sort((a, b) => a.pos.distanceToSquared(ballPos) - b.pos.distanceToSquared(ballPos))[0];
      const closestBlueAi = players
        .filter((p) => p.team === 'blue' && p.role !== 'gk' && p !== activeBlue)
        .sort((a, b) => a.pos.distanceToSquared(ballPos) - b.pos.distanceToSquared(ballPos))[0];

      for (const p of players) {
        p.kickCd = Math.max(0, p.kickCd - dt);
        p.tackleCd = Math.max(0, p.tackleCd - dt);
        p.ring.visible = p === activeBlue;

        let tx = p.pos.x;
        let tz = p.pos.z;
        let maxSpd = 9.0;

        if (p === activeBlue) {
          const sprinting = actionRef.current.sprint && p.stamina > 0.08;
          p.stamina = sprinting ? Math.max(0, p.stamina - dt * 0.35) : Math.min(1, p.stamina + dt * 0.22);
          maxSpd = sprinting ? 13.4 : 9.8;
          if (carrier === p) maxSpd *= 0.92;
          p.vel.x = THREE.MathUtils.damp(p.vel.x, nx * maxSpd, 10, dt);
          p.vel.z = THREE.MathUtils.damp(p.vel.z, nz * maxSpd, 10, dt);
        } else if (p.role === 'gk') {
          const gz = p.team === 'blue' ? HALF_L - 2.6 : -HALF_L + 2.6;
          tx = THREE.MathUtils.clamp(ballPos.x * 0.65, -GOAL_W * 0.44, GOAL_W * 0.44);
          tz = gz;
          maxSpd = 8.4 + curve.aiSkill * 2.5;
          const dx = tx - p.pos.x;
          const dz = tz - p.pos.z;
          const d = Math.hypot(dx, dz);
          p.vel.x = THREE.MathUtils.damp(p.vel.x, d > 0.2 ? (dx / d) * Math.min(maxSpd, d * 5) : 0, 10, dt);
          p.vel.z = THREE.MathUtils.damp(p.vel.z, d > 0.2 ? (dz / d) * Math.min(maxSpd, d * 5) : 0, 10, dt);
          // Keeper clears or saves ball
          if (p.kickCd <= 0 && Math.hypot(p.pos.x - ballPos.x, p.pos.z - ballPos.z) < 1.55 && ballPos.y < 2.4) {
            kickBall(p, (Math.random() - 0.5) * 18, p.team === 'blue' ? -24 : 24, 24, 0.28);
            banner = p.team === 'blue' ? 'Arrêt !' : 'Parade adverse !';
            bannerTimer = 0.85;
          }
        } else {
          const isBlue = p.team === 'blue';
          const isChaser = p === closestWhite || (!isBlue && false) || (isBlue && p === closestBlueAi && carrier?.team !== 'blue');
          if (carrier === p && !isBlue) {
            // Opponent AI drives toward player's goal, passes or shoots!
            tx = 0;
            tz = HALF_L - 4;
            maxSpd = 8.2 + curve.aiSkill * 2.2;
            if (p.pos.z > HALF_L - 22 && Math.random() < dt * (0.9 + curve.aiSkill)) {
              kickBall(p, (Math.random() - 0.5) * 5.2 - p.pos.x, HALF_L - p.pos.z, 27 + curve.aiSkill * 4, 0.22);
            } else if (Math.random() < dt * 0.45) {
              const mate = players.find((m) => m.team === 'white' && m.role !== 'gk' && m !== p && m.pos.z > p.pos.z - 4);
              if (mate) kickBall(p, mate.pos.x - p.pos.x, mate.pos.z - p.pos.z, 19, 0.08);
            }
          } else if (isChaser) {
            tx = ballPos.x;
            tz = ballPos.z;
            maxSpd = isBlue ? 9.2 : 7.4 + curve.aiSkill * 2.6;
          } else {
            // Tactical formation shift following ball Z
            const zShift = ballPos.z * 0.45;
            tx = p.home.x + ballPos.x * 0.2;
            tz = THREE.MathUtils.clamp(p.home.y + zShift, -HALF_L + 8, HALF_L - 8);
            maxSpd = 8.2;
          }
          const dx = tx - p.pos.x;
          const dz = tz - p.pos.z;
          const d = Math.hypot(dx, dz);
          p.vel.x = THREE.MathUtils.damp(p.vel.x, d > 0.6 ? (dx / d) * maxSpd : 0, 7, dt);
          p.vel.z = THREE.MathUtils.damp(p.vel.z, d > 0.6 ? (dz / d) * maxSpd : 0, 7, dt);
        }

        // Player-to-player soft separation
        for (const o of players) {
          if (o === p) continue;
          const dx = p.pos.x - o.pos.x;
          const dz = p.pos.z - o.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.01 && d < 1.35) {
            const push = (1.35 - d) * 3.5;
            p.pos.x += (dx / d) * push * dt;
            p.pos.z += (dz / d) * push * dt;
          }
        }

        p.pos.x = THREE.MathUtils.clamp(p.pos.x + p.vel.x * dt, -HALF_W + 1, HALF_W - 1);
        p.pos.z = THREE.MathUtils.clamp(p.pos.z + p.vel.z * dt, -HALF_L + 1, HALF_L - 1);

        const spd = Math.hypot(p.vel.x, p.vel.z);
        if (spd > 0.4) {
          const targetH = Math.atan2(p.vel.x, p.vel.z);
          let diff = targetH - p.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.heading += diff * Math.min(1, dt * 11);
        }

        p.holder.position.set(p.pos.x, 0, p.pos.z);
        p.holder.rotation.y = p.heading;
        p.rig?.update(dt, spd);

        // Ball pickup check (dribbling!)
        if (p.kickCd <= 0 && ballPos.y < 1.45 && p.role !== 'gk') {
          const db = Math.hypot(p.pos.x - ballPos.x, p.pos.z - ballPos.z);
          if (db < 1.1 && (!carrier || (carrier.team !== p.team && p.tackleCd <= 0 && Math.random() < 0.14))) {
            carrier = p;
            if (p.team === 'blue') activeBlue = p;
          }
        }
      }

      // --- 3. Ball Physics ---
      if (carrier) {
        const dribbleOff = 0.85;
        const fx = Math.sin(carrier.heading);
        const fz = Math.cos(carrier.heading);
        ballPos.x = THREE.MathUtils.damp(ballPos.x, carrier.pos.x + fx * dribbleOff, 18, dt);
        ballPos.z = THREE.MathUtils.damp(ballPos.z, carrier.pos.z + fz * dribbleOff, 18, dt);
        ballPos.y = BALL_R;
        ballVel.set(carrier.vel.x, 0, carrier.vel.z);
        ball.rotation.x += (carrier.vel.z * dt) / BALL_R;
        ball.rotation.z -= (carrier.vel.x * dt) / BALL_R;
      } else {
        ballVel.y -= 18.5 * dt;
        ballPos.addScaledVector(ballVel, dt);
        if (ballPos.y < BALL_R) {
          ballPos.y = BALL_R;
          if (Math.abs(ballVel.y) > 1.8) {
            ballVel.y = Math.abs(ballVel.y) * 0.56;
            buzzAudio.bounce(0.75);
          } else {
            ballVel.y = 0;
          }
          ballVel.x *= Math.pow(0.42, dt);
          ballVel.z *= Math.pow(0.42, dt);
        }
        ball.rotation.x += (ballVel.z * dt) / BALL_R;
        ball.rotation.z -= (ballVel.x * dt) / BALL_R;
      }

      // Check goal lines
      const inGoalX = Math.abs(ballPos.x) < GOAL_W * 0.48;
      if (inGoalX && ballPos.y < GOAL_H && ballPos.z < -HALF_L) {
        blueGoals++;
        score += 350;
        banner = 'BUT POUR BUZZ FC !';
        bannerTimer = 2.0;
        goalResetTimer = 1.6;
        particles.emit(new THREE.Vector3(0, 2.5, -HALF_L), 24, 0x38bdf8, 8, 3, -6);
        buzzAudio.win();
        return;
      } else if (inGoalX && ballPos.y < GOAL_H && ballPos.z > HALF_L) {
        whiteGoals++;
        banner = 'But adverse !';
        bannerTimer = 2.0;
        goalResetTimer = 1.6;
        particles.emit(new THREE.Vector3(0, 2.5, HALF_L), 20, 0xfacc15, 7, 3, -6);
        buzzAudio.lose();
        return;
      }

      // Side & endline rebound keeps match flowing dynamically
      if (Math.abs(ballPos.x) > HALF_W) {
        ballPos.x = Math.sign(ballPos.x) * HALF_W;
        ballVel.x *= -0.65;
        carrier = null;
      }
      if (Math.abs(ballPos.z) > HALF_L && !inGoalX) {
        ballPos.z = Math.sign(ballPos.z) * HALF_L;
        ballVel.z *= -0.65;
        carrier = null;
      }

      ball.position.copy(ballPos);
      ballShadow.position.set(ballPos.x, 0.03, ballPos.z);
      const bs = Math.max(0.5, 1.15 - (ballPos.y - BALL_R) * 0.14);
      ballShadow.scale.setScalar(bs);

      // Elevated angled stadium camera aligned with attack direction (-Z)
      const focusX = ballPos.x * 0.58 + activeBlue.pos.x * 0.42;
      const focusZ = ballPos.z * 0.68 + activeBlue.pos.z * 0.32;
      camTargetPos.set(
        THREE.MathUtils.clamp(focusX * 0.65 + 7.5, -26, 30),
        19.5,
        THREE.MathUtils.clamp(focusZ + 29, -16, 62)
      );
      camLook.lerp(new THREE.Vector3(focusX * 0.72, 0.8, focusZ * 0.85 - 5.5), Math.min(1, dt * 6.5));
      camera.position.lerp(camTargetPos, Math.min(1, dt * 4.5));
      camera.lookAt(camLook);

      hudTimer += dt;
      if (hudTimer >= 0.09) {
        hudTimer = 0;
        pushRadar();
        onHudRef.current({
          score: score + blueGoals * 400,
          secondaryLabel: `${Math.min(90, Math.floor((matchElapsed / matchDuration) * 90))}'`,
          secondaryValue: `BUZZ ${blueGoals} – ${whiteGoals}`,
          objectiveText: 'ZQSD/Flèches · Espace Tir · E Passe · F Tacle/Changer',
        });
      }
    });

    return () => {
      alive = false;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      players.forEach((p) => p.rig?.dispose());
      pitchTex.dispose();
      netTex.dispose();
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return (
    <div className="relative w-full h-full select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Live goal/action banner */}
      {radar.banner && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-20 px-5 py-1.5 rounded-full bg-[#08101d]/85 border border-sky-400/50 text-sky-300 font-display font-bold text-sm tracking-wide">
          {radar.banner}
        </div>
      )}

      {/* EA Sports FC style tactical radar minimap (bottom-center) */}
      <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 w-24 h-36 sm:w-28 sm:h-40 rounded-lg bg-[#0d3317]/82 border border-white/30 p-1">
        <div className="relative w-full h-full border border-white/45 rounded-sm">
          <div className="absolute left-0 right-0 top-1/2 h-px bg-white/40" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border border-white/40" />
          {radar.dots.map((d, i) => (
            <div
              key={i}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: `${d.x}%`,
                top: `${d.y}%`,
                width: d.active ? '8px' : '6px',
                height: d.active ? '8px' : '6px',
                backgroundColor: d.color,
                border: d.active ? '1.5px solid #ffffff' : 'none',
              }}
            />
          ))}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-amber-300 border border-slate-950"
            style={{ left: `${radar.ball.x}%`, top: `${radar.ball.y}%` }}
          />
        </div>
      </div>

      {/* Tactile Match Action Buttons (desktop & mobile) */}
      <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-1.5">
        <div className="flex gap-1.5">
          <button
            type="button"
            onPointerDown={() => (actionRef.current.pass = true)}
            className="h-11 px-3.5 rounded-xl bg-[#0a1628]/85 border border-sky-300/35 text-xs font-bold text-white cursor-pointer"
          >
            Passe (E)
          </button>
          <button
            type="button"
            onPointerDown={() => (actionRef.current.shoot = true)}
            className="h-11 px-4 rounded-xl bg-[#0077ff] text-xs font-bold text-white cursor-pointer"
          >
            Tir (Espace)
          </button>
        </div>
        <div className="flex gap-1.5 justify-end">
          <button
            type="button"
            onPointerDown={() => (actionRef.current.switchOrTackle = true)}
            className="h-9 px-3 rounded-lg bg-[#0a1628]/80 border border-white/20 text-[11px] font-semibold text-white cursor-pointer"
          >
            Tacle/Joueur (F)
          </button>
          <button
            type="button"
            onPointerDown={() => (actionRef.current.sprint = true)}
            onPointerUp={() => (actionRef.current.sprint = false)}
            onPointerLeave={() => (actionRef.current.sprint = false)}
            className="h-9 px-3 rounded-lg bg-amber-500/85 text-[11px] font-bold text-slate-950 cursor-pointer"
          >
            Sprint
          </button>
        </div>
      </div>
    </div>
  );
}
