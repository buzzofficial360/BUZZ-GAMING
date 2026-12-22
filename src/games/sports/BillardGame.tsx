import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';
import { createPbrMaterial } from '../../three/assetLoader';
import { createManagedThree } from '../../three/coreEngine';
import { enhanceTabletopOrArena } from '../../three/envEnhancer';
import { createParticleSystem } from '../../three/fxHelpers';
import {
  POOL_BALL_SPECS,
  buildRegulationRack,
  evaluatePoolShot,
  getBallGroup,
  type PoolGroup,
} from './poolRules';

interface FeltTheme {
  id: string;
  name: string;
  centerHex: string;
  edgeHex: string;
  cushionHex: number;
  swatch: string;
}

const FELT_THEMES: FeltTheme[] = [
  { id: 'green', name: 'Vert Tournoi', centerHex: '#128a5e', edgeHex: '#074f36', cushionHex: 0x064c34, swatch: '#0f7a53' },
  { id: 'blue', name: 'Bleu Royal', centerHex: '#1e63b8', edgeHex: '#0f3668', cushionHex: 0x0c3464, swatch: '#1d4ed8' },
  { id: 'burgundy', name: 'Bordeaux', centerHex: '#8e2430', edgeHex: '#4b1118', cushionHex: 0x4b1118, swatch: '#881337' },
  { id: 'slate', name: 'Anthracite', centerHex: '#475569', edgeHex: '#1e293b', cushionHex: 0x1e293b, swatch: '#334155' },
  { id: 'emerald', name: 'Émeraude', centerHex: '#0f9b78', edgeHex: '#065f46', cushionHex: 0x065f46, swatch: '#059669' },
];

interface CueTheme {
  id: string;
  name: string;
  shaftHex: number;
  buttHex: number;
  ringHex: number;
  swatch: string;
}

const CUE_THEMES: CueTheme[] = [
  { id: 'maple', name: 'Érable', shaftHex: 0xe9cfa0, buttHex: 0x1e293b, ringHex: 0xd4a24c, swatch: '#d4a373' },
  { id: 'walnut', name: 'Noyer', shaftHex: 0xc29364, buttHex: 0x4a2511, ringHex: 0xf59e0b, swatch: '#78350f' },
  { id: 'carbon', name: 'Carbone', shaftHex: 0x334155, buttHex: 0x0f172a, ringHex: 0x38bdf8, swatch: '#0284c7' },
  { id: 'mahogany', name: 'Acajou', shaftHex: 0xd6b488, buttHex: 0x7f1d1d, ringHex: 0xfef3c7, swatch: '#991b1b' },
];

function createPoolBallTexture(color: string, label: string, isStripe: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (isStripe) {
    ctx.fillStyle = '#f8f6ee';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = color;
    ctx.fillRect(0, 56, c.width, 144);
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, c.height);
  }

  if (label) {
    for (const cx of [128, 384]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, 128, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 48px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, 130);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFeltTexture(centerHex: string, edgeHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 24, 256, 256, 360);
  grad.addColorStop(0, centerHex);
  grad.addColorStop(1, edgeHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = 'rgba(255,255,255,0.032)';
  for (let i = 0; i < 2400; i++) {
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface PoolBall {
  id: number;
  mesh: THREE.Mesh;
  tex: THREE.CanvasTexture;
  x: number;
  z: number;
  vx: number;
  vz: number;
  potted: boolean;
}

export default function BillardGame({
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

  const [feltIdx, setFeltIdx] = useState(0);
  const [cueIdx, setCueIdx] = useState(0);
  const [camMode, setCamMode] = useState<'cue' | 'table'>('cue');

  const feltMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const cushionMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const feltTexRef = useRef<THREE.CanvasTexture | null>(null);
  const cueMatsRef = useRef<{
    shaft: THREE.MeshStandardMaterial | null;
    butt: THREE.MeshStandardMaterial | null;
    ring: THREE.MeshStandardMaterial | null;
  }>({ shaft: null, butt: null, ring: null });
  const camModeRef = useRef(camMode);
  camModeRef.current = camMode;

  // Live felt theme swap without resetting the match
  useEffect(() => {
    const theme = FELT_THEMES[feltIdx];
    if (!feltMatRef.current || !cushionMatRef.current) return;
    const nextTex = createFeltTexture(theme.centerHex, theme.edgeHex);
    const oldTex = feltTexRef.current;
    feltTexRef.current = nextTex;
    feltMatRef.current.map = nextTex;
    feltMatRef.current.needsUpdate = true;
    cushionMatRef.current.color.setHex(theme.cushionHex);
    oldTex?.dispose();
  }, [feltIdx]);

  // Live cue stick style swap without resetting the match
  useEffect(() => {
    const theme = CUE_THEMES[cueIdx];
    if (cueMatsRef.current.shaft) cueMatsRef.current.shaft.color.setHex(theme.shaftHex);
    if (cueMatsRef.current.butt) cueMatsRef.current.butt.color.setHex(theme.buttHex);
    if (cueMatsRef.current.ring) cueMatsRef.current.ring.color.setHex(theme.ringHex);
  }, [cueIdx]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const curve = getLevelCurve(level, 106);
    const ctx = createManagedThree(container, {
      fov: 46,
      near: 0.15,
      far: 90,
      bgHex: 0x1a130e,
      shadowRange: 18,
      hdri: 'studio',
      hdriBackground: false,
      envIntensity: 1.05,
    });
    const { scene, camera } = ctx;
    scene.fog = new THREE.Fog(0x18110c, 22, 58);
    let alive = true;

    enhanceTabletopOrArena(scene, ctx.maxAnisotropy, () => alive, {
      pbr: 'wood',
      y: -4.2,
      radius: 26,
      repeat: 6,
      tint: 0x6b4a33,
      roughness: 0.72,
    });

    // Warm lounge room enclosure walls (gives real billiard-room depth)
    const wallMat = createPbrMaterial('wood', {
      repeatX: 6,
      repeatY: 2,
      normalScale: 0.6,
      fallbackColor: 0x2c1d14,
      tint: 0x3b2619,
      roughness: 0.88,
      anisotropy: ctx.maxAnisotropy,
      isAlive: () => alive,
    });
    const room = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 18, 28, 1, true), wallMat);
    wallMat.side = THREE.BackSide;
    room.position.y = 4.6;
    scene.add(room);

    // Overhead hanging brass & green-glass 3-shade billiard chandelier
    const lampGroup = new THREE.Group();
    lampGroup.position.set(0, 5.4, 0);
    const brassLampMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.9, roughness: 0.22 });
    const shadeMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b5d3b,
      emissive: 0x052e1e,
      emissiveIntensity: 0.6,
      roughness: 0.22,
      clearcoat: 0.85,
      side: THREE.DoubleSide,
    });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 7.6, 12), brassLampMat);
    bar.rotation.x = Math.PI / 2;
    lampGroup.add(bar);
    for (const lz of [-2.8, 0, 2.8]) {
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.68, 20, 1, true), shadeMat);
      shade.position.set(0, -0.35, lz);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff7dc })
      );
      bulb.position.set(0, -0.52, lz);
      const ptLight = new THREE.PointLight(0xffe9c2, 14, 18, 1.35);
      ptLight.position.set(0, -0.65, lz);
      lampGroup.add(shade, bulb, ptLight);
    }
    scene.add(lampGroup);

    // Regulation 2:1 playfield dimensions
    const tableW = 8.4;
    const tableL = 16.2;
    const halfW = tableW / 2 - 0.34;
    const halfL = tableL / 2 - 0.34;
    const ballR = 0.265;

    // Felt surface (live customizable!)
    const initFelt = FELT_THEMES[feltIdx];
    const feltTex = createFeltTexture(initFelt.centerHex, initFelt.edgeHex);
    feltTexRef.current = feltTex;
    const feltMat = new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.9, metalness: 0.02 });
    feltMatRef.current = feltMat;
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(tableW, tableL), feltMat);
    felt.rotation.x = -Math.PI / 2;
    felt.receiveShadow = true;
    scene.add(felt);

    // Head string & foot spot markings
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.28 });
    const headString = new THREE.Mesh(new THREE.PlaneGeometry(tableW - 0.5, 0.045), lineMat);
    headString.rotation.x = -Math.PI / 2;
    headString.position.set(0, 0.008, 4.4);
    const headSpot = new THREE.Mesh(new THREE.CircleGeometry(0.085, 14), lineMat);
    headSpot.rotation.x = -Math.PI / 2;
    headSpot.position.set(0, 0.009, 4.4);
    const footSpot = headSpot.clone();
    footSpot.position.set(0, 0.009, -3.4);
    scene.add(headString, headSpot, footSpot);

    // Rich mahogany PBR rails, cabinet apron & turned wooden legs with brass claw feet
    const woodMat = createPbrMaterial('wood', {
      repeatX: 2,
      repeatY: 1,
      normalScale: 0.95,
      fallbackColor: 0x4b2615,
      tint: 0x7c4527,
      roughness: 0.32,
      anisotropy: ctx.maxAnisotropy,
      isAlive: () => alive,
    });
    const cushionMat = new THREE.MeshStandardMaterial({ color: initFelt.cushionHex, roughness: 0.84 });
    cushionMatRef.current = cushionMat;
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a74a, metalness: 0.9, roughness: 0.22 });
    const pearlMat = new THREE.MeshStandardMaterial({ color: 0xfef9e7, roughness: 0.18, metalness: 0.25 });

    const sideFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.78, tableL + 1.5), woodMat);
    sideFrameL.position.set(-(tableW / 2 + 0.44), 0.16, 0);
    const sideFrameR = sideFrameL.clone();
    sideFrameR.position.x = tableW / 2 + 0.44;
    const endFrameT = new THREE.Mesh(new THREE.BoxGeometry(tableW + 1.8, 0.78, 0.92), woodMat);
    endFrameT.position.set(0, 0.16, -(tableL / 2 + 0.44));
    const endFrameB = endFrameT.clone();
    endFrameB.position.z = tableL / 2 + 0.44;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(tableW + 1.9, 1.15, tableL + 1.9), woodMat);
    apron.position.y = -0.68;
    scene.add(sideFrameL, sideFrameR, endFrameT, endFrameB, apron);

    // Turned carved table legs reaching the hardwood floor
    const legProfile = [
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.32, 0.4),
      new THREE.Vector2(0.5, 1.1),
      new THREE.Vector2(0.36, 1.9),
      new THREE.Vector2(0.55, 2.7),
      new THREE.Vector2(0.48, 3.1),
    ];
    const legGeo = new THREE.LatheGeometry(legProfile, 16);
    for (const sx of [-3.9, 3.9]) {
      for (const sz of [-7.4, 7.4]) {
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(sx, -4.2, sz);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 0.18, 16), brassMat);
        foot.position.set(sx, -4.11, sz);
        scene.add(leg, foot);
      }
    }

    // Blue chalk cube resting on the rail for tactile realism
    const chalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.24, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.96 })
    );
    chalk.position.set(tableW / 2 + 0.44, 0.67, 5.2);
    scene.add(chalk);

    // Cushions
    const cushL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.46, tableL - 0.8), cushionMat);
    cushL.position.set(-(tableW / 2 - 0.1), 0.19, 0);
    const cushR = cushL.clone();
    cushR.position.x = tableW / 2 - 0.1;
    const cushT = new THREE.Mesh(new THREE.BoxGeometry(tableW - 0.8, 0.46, 0.26), cushionMat);
    cushT.position.set(0, 0.19, -(tableL / 2 - 0.1));
    const cushB = cushT.clone();
    cushB.position.z = tableL / 2 - 0.1;
    scene.add(cushL, cushR, cushT, cushB);

    // 18 white pearl diamond sights inset along the wooden rails
    const diamondGeo = new THREE.OctahedronGeometry(0.08, 0);
    diamondGeo.scale(1, 0.25, 1);
    for (const sx of [-1, 1]) {
      for (const dz of [-6.0, -4.0, -2.0, 2.0, 4.0, 6.0]) {
        const d = new THREE.Mesh(diamondGeo, pearlMat);
        d.position.set(sx * (tableW / 2 + 0.44), 0.56, dz);
        scene.add(d);
      }
    }
    for (const sz of [-1, 1]) {
      for (const dx of [-2.1, 0, 2.1]) {
        const d = new THREE.Mesh(diamondGeo, pearlMat);
        d.position.set(dx, 0.56, sz * (tableL / 2 + 0.44));
        scene.add(d);
      }
    }

    // 6 recessed leather pockets + polished brass castings
    const pockets: Array<{ x: number; z: number; r: number }> = [
      { x: -halfW - 0.08, z: -halfL - 0.08, r: 0.55 },
      { x: halfW + 0.08, z: -halfL - 0.08, r: 0.55 },
      { x: -halfW - 0.14, z: 0, r: 0.53 },
      { x: halfW + 0.14, z: 0, r: 0.53 },
      { x: -halfW - 0.08, z: halfL + 0.08, r: 0.55 },
      { x: halfW + 0.08, z: halfL + 0.08, r: 0.55 },
    ];
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.8 });
    for (const pk of pockets) {
      const hole = new THREE.Mesh(new THREE.CircleGeometry(pk.r, 24), new THREE.MeshBasicMaterial({ color: 0x05070a }));
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(pk.x, 0.015, pk.z);
      const liner = new THREE.Mesh(new THREE.TorusGeometry(pk.r + 0.03, 0.065, 8, 22), leatherMat);
      liner.rotation.x = Math.PI / 2;
      liner.position.set(pk.x, 0.28, pk.z);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(pk.r + 0.09, 0.048, 8, 22), brassMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(pk.x, 0.24, pk.z);
      scene.add(hole, liner, rim);
    }

    // Full 16-ball glossy regulation American 8-Ball rack
    const sphereGeo = new THREE.SphereGeometry(ballR, 28, 22);
    const rack = buildRegulationRack(ballR, -3.4, 4.4);
    const balls: PoolBall[] = rack.map(({ id, x, z }) => {
      const spec = POOL_BALL_SPECS[id];
      const tex = createPoolBallTexture(spec.color, spec.label, spec.isStripe);
      const mat = new THREE.MeshPhysicalMaterial({
        map: tex,
        roughness: 0.08,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(x, ballR, z);
      mesh.castShadow = true;
      mesh.rotation.y = Math.PI * 0.5;
      scene.add(mesh);
      return { id, mesh, tex, x, z, vx: 0, vz: 0, potted: false };
    });
    const cue = balls[0];

    // Detailed customizable 3D cue stick (blue chalk tip + ivory ferrule + shaft + brass ring + butt)
    const initCue = CUE_THEMES[cueIdx];
    const shaftMat = new THREE.MeshStandardMaterial({ color: initCue.shaftHex, roughness: 0.32 });
    const buttMat = new THREE.MeshStandardMaterial({ color: initCue.buttHex, roughness: 0.42 });
    const ringMat = new THREE.MeshStandardMaterial({ color: initCue.ringHex, metalness: 0.86, roughness: 0.24 });
    cueMatsRef.current = { shaft: shaftMat, butt: buttMat, ring: ringMat };

    const cueStick = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.058, 4.4, 14), shaftMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 2.52;
    const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.14, 14), ringMat);
    joint.rotation.x = Math.PI / 2;
    joint.position.z = 4.78;
    const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.078, 2.3, 14), buttMat);
    butt.rotation.x = Math.PI / 2;
    butt.position.z = 6.0;
    const ferrule = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.032, 0.15, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18 })
    );
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.z = 0.26;
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.03, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.92 })
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.17;
    cueStick.add(shaft, joint, butt, ferrule, tip);
    scene.add(cueStick);

    // Ghost-ball aiming guide + target trajectory vector
    const aimLineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -4)]);
    const aimLine = new THREE.Line(
      aimLineGeo,
      new THREE.LineDashedMaterial({ color: 0x38bdf8, dashSize: 0.2, gapSize: 0.14, transparent: true, opacity: 0.9 })
    );
    scene.add(aimLine);

    const ghostBall = new THREE.Mesh(
      new THREE.RingGeometry(ballR * 0.72, ballR * 1.0, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ghostBall.rotation.x = -Math.PI / 2;
    ghostBall.position.y = 0.025;
    ghostBall.visible = false;
    scene.add(ghostBall);

    const targetDirGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    const targetDirLine = new THREE.Line(
      targetDirGeo,
      new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 })
    );
    targetDirLine.visible = false;
    scene.add(targetDirLine);

    const particles = createParticleSystem(80, 0.16);
    scene.add(particles.group);

    let aimAngle = 0; // 0 shoots toward -Z (the rack)
    let charging = false;
    let power = 0;
    let moving = false;
    let finished = false;
    let turn: 'player' | 'ai' = 'player';
    let aiThinkTimer = 0;
    let playerGroup: PoolGroup | null = null;
    let shotPocketed: number[] = [];
    let score = 0;

    // Close cinematic camera targets (never pushed back to 25 units!)
    const camPos = new THREE.Vector3(0, 2.75, 10.6);
    const camLook = new THREE.Vector3(0, 0.35, -1.8);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    const pushHud = (status?: string) => {
      const pCount =
        playerGroup === null
          ? 7
          : balls.filter((b) => !b.potted && getBallGroup(b.id) === playerGroup).length;
      const grpLabel =
        playerGroup === null ? 'Table ouverte' : playerGroup === 'solids' ? 'Pleines (1–7)' : 'Rayées (9–15)';
      onHudRef.current({
        score,
        secondaryLabel: grpLabel,
        secondaryValue: playerGroup === null ? '16 billes' : `Reste ${pCount}`,
        objectiveText: charging
          ? `Puissance ${Math.round(power * 100)}%`
          : turn === 'player'
            ? 'Glissez pour viser · Maintenez pour tirer'
            : "Tour de l'IA...",
        statusText: status,
      });
    };
    pushHud('8-Ball américain — Cassez !');

    const updateAimPreview = () => {
      const dx = Math.sin(aimAngle);
      const dz = -Math.cos(aimAngle);

      let bestT = 13.5;
      let hitBall: PoolBall | null = null;
      const hitDist = ballR * 2;
      for (const b of balls) {
        if (b.id === 0 || b.potted) continue;
        const ox = b.x - cue.x;
        const oz = b.z - cue.z;
        const proj = ox * dx + oz * dz;
        if (proj <= 0) continue;
        const perpSq = ox * ox + oz * oz - proj * proj;
        if (perpSq < hitDist * hitDist) {
          const t = proj - Math.sqrt(hitDist * hitDist - perpSq);
          if (t > 0 && t < bestT) {
            bestT = t;
            hitBall = b;
          }
        }
      }

      const endX = cue.x + dx * bestT;
      const endZ = cue.z + dz * bestT;
      const posAttr = aimLineGeo.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, cue.x, 0.14, cue.z);
      posAttr.setXYZ(1, endX, 0.14, endZ);
      posAttr.needsUpdate = true;
      aimLine.computeLineDistances();

      if (hitBall) {
        ghostBall.visible = true;
        ghostBall.position.set(endX, 0.025, endZ);
        const nx = hitBall.x - endX;
        const nz = hitBall.z - endZ;
        const len = Math.max(0.001, Math.hypot(nx, nz));
        const tAttr = targetDirGeo.attributes.position as THREE.BufferAttribute;
        tAttr.setXYZ(0, hitBall.x, 0.14, hitBall.z);
        tAttr.setXYZ(1, hitBall.x + (nx / len) * 2.5, 0.14, hitBall.z + (nz / len) * 2.5);
        tAttr.needsUpdate = true;
        targetDirLine.visible = true;
      } else {
        ghostBall.visible = false;
        targetDirLine.visible = false;
      }
    };

    const fireShot = (angle: number, strength: number) => {
      const speed = 7.8 + strength * 20.5;
      cue.vx = Math.sin(angle) * speed;
      cue.vz = -Math.cos(angle) * speed;
      moving = true;
      shotPocketed = [];
      buzzAudio.hit(0.75 + strength * 0.65);
    };

    const takeAiShot = () => {
      const aiGroup: PoolGroup | null =
        playerGroup === null ? null : playerGroup === 'solids' ? 'stripes' : 'solids';
      const candidates = balls.filter((b) => {
        if (b.id === 0 || b.potted) return false;
        const g = getBallGroup(b.id);
        if (aiGroup === null) return b.id !== 8;
        const ownLeft = balls.some((x) => !x.potted && getBallGroup(x.id) === aiGroup);
        return ownLeft ? g === aiGroup : b.id === 8;
      });
      if (candidates.length === 0) {
        fireShot((Math.random() - 0.5) * 0.3, 0.75);
        return;
      }
      let bestScore = -Infinity;
      let bestAngle = 0;
      for (const b of candidates) {
        for (const pk of pockets) {
          const b2px = pk.x - b.x;
          const b2pz = pk.z - b.z;
          const b2pLen = Math.hypot(b2px, b2pz);
          if (b2pLen < 0.2) continue;
          const ghostX = b.x - (b2px / b2pLen) * ballR * 2;
          const ghostZ = b.z - (b2pz / b2pLen) * ballR * 2;
          const c2gx = ghostX - cue.x;
          const c2gz = ghostZ - cue.z;
          const c2gLen = Math.hypot(c2gx, c2gz);
          const dot = (c2gx / c2gLen) * (b2px / b2pLen) + (c2gz / c2gLen) * (b2pz / b2pLen);
          if (dot > 0.25) {
            const sc = dot * 10 - b2pLen * 0.4;
            if (sc > bestScore) {
              bestScore = sc;
              bestAngle = Math.atan2(c2gx, -c2gz);
            }
          }
        }
      }
      if (bestScore === -Infinity) {
        const t = candidates[0];
        bestAngle = Math.atan2(t.x - cue.x, -(t.z - cue.z));
      }
      const jitter = (1 - curve.aiSkill) * 0.14;
      fireShot(bestAngle + (Math.random() - 0.5) * jitter, 0.58 + Math.random() * 0.28);
    };

    const raycaster = new THREE.Raycaster();
    const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ballR);
    const aimHit = new THREE.Vector3();
    const ptrNdc = new THREE.Vector2();
    let lastClientX = 0;
    let pointerIn = false;

    const onPointerMove = (e: PointerEvent) => {
      if (moving || turn !== 'player') return;
      if (camModeRef.current === 'table') {
        const rect = container.getBoundingClientRect();
        ptrNdc.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(ptrNdc, camera);
        if (raycaster.ray.intersectPlane(tablePlane, aimHit)) {
          const dx = aimHit.x - cue.x;
          const dz = aimHit.z - cue.z;
          if (Math.hypot(dx, dz) > 0.15) aimAngle = Math.atan2(dx, -dz);
        }
      } else {
        // Intuitive close-up over-the-cue aiming: horizontal movement rotates around the cue ball
        if (!pointerIn) {
          pointerIn = true;
          lastClientX = e.clientX;
          return;
        }
        const dx = e.clientX - lastClientX;
        lastClientX = e.clientX;
        aimAngle += dx * 0.0048;
      }
    };
    const onPointerLeave = () => {
      pointerIn = false;
    };
    const onPointerDown = (e: PointerEvent) => {
      lastClientX = e.clientX;
      pointerIn = true;
      if (moving || finished || pausedRef.current || turn !== 'player') return;
      charging = true;
      power = 0.25;
    };
    const onPointerUp = () => {
      if (!charging) return;
      charging = false;
      fireShot(aimAngle, power);
      power = 0;
    };

    const keys = { left: false, right: false };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'q' || k === 'a') keys.left = true;
      if (k === 'arrowright' || k === 'd') keys.right = true;
      if (k === 'c') setCamMode((m) => (m === 'cue' ? 'table' : 'cue'));
      if (k === ' ' && !moving && !finished && turn === 'player') {
        e.preventDefault();
        if (!charging) {
          charging = true;
          power = 0.25;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'q' || k === 'a') keys.left = false;
      if (k === 'arrowright' || k === 'd') keys.right = false;
      if (k === ' ' && charging) {
        charging = false;
        fireShot(aimAngle, power);
        power = 0;
      }
    };

    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    ctx.startLoop((dt) => {
      particles.update(dt);
      if (pausedRef.current || finished) return;

      if (!moving && turn === 'player') {
        if (keys.left) aimAngle -= dt * 1.4;
        if (keys.right) aimAngle += dt * 1.4;
      }

      // Smooth close cinematic camera (balls stay BIG & crisp!)
      const desiredCam = new THREE.Vector3();
      const desiredLook = new THREE.Vector3();
      const aspect = camera.aspect || 16 / 9;
      if (camModeRef.current === 'cue' && !moving && turn === 'player') {
        const backDist = aspect < 0.9 ? 6.6 : 5.4;
        desiredCam.set(
          cue.x - Math.sin(aimAngle) * backDist,
          aspect < 0.9 ? 3.2 : 2.35,
          cue.z + Math.cos(aimAngle) * backDist
        );
        desiredLook.set(
          cue.x + Math.sin(aimAngle) * 5.2,
          0.32,
          cue.z - Math.cos(aimAngle) * 5.2
        );
      } else {
        // Tight angled table view — MUCH closer than before so every ball is easy to read
        const isPortrait = aspect < 0.9;
        desiredCam.set(0, isPortrait ? 16.5 : 10.6, isPortrait ? 12.8 : 11.4);
        desiredLook.set(0, 0.05, -1.1);
      }
      camPos.lerp(desiredCam, Math.min(1, dt * (moving ? 3.2 : 5.8)));
      camLook.lerp(desiredLook, Math.min(1, dt * (moving ? 3.5 : 6.5)));
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      if (!moving) {
        if (turn === 'ai') {
          cueStick.visible = false;
          aimLine.visible = false;
          ghostBall.visible = false;
          targetDirLine.visible = false;
          aiThinkTimer -= dt;
          if (aiThinkTimer <= 0) takeAiShot();
          return;
        }

        if (charging) {
          power = Math.min(1, power + dt * 0.92);
          pushHud();
        }
        cueStick.visible = true;
        aimLine.visible = true;
        const pullback = charging ? 0.35 + power * 1.45 : 0.28;
        cueStick.position.set(
          cue.x - Math.sin(aimAngle) * pullback,
          ballR + 0.14,
          cue.z + Math.cos(aimAngle) * pullback
        );
        cueStick.rotation.set(-0.08, -aimAngle, 0);
        updateAimPreview();
        return;
      }

      cueStick.visible = false;
      aimLine.visible = false;
      ghostBall.visible = false;
      targetDirLine.visible = false;

      // Sub-stepped physics for zero ball tunneling
      const subSteps = 4;
      const sdt = dt / subSteps;
      let anyMoving = false;

      for (let step = 0; step < subSteps; step++) {
        for (const b of balls) {
          if (b.potted) continue;
          b.x += b.vx * sdt;
          b.z += b.vz * sdt;

          if (b.x < -halfW + ballR) {
            b.x = -halfW + ballR;
            b.vx = Math.abs(b.vx) * 0.84;
            if (Math.abs(b.vx) > 1.2) buzzAudio.bounce(0.45);
          } else if (b.x > halfW - ballR) {
            b.x = halfW - ballR;
            b.vx = -Math.abs(b.vx) * 0.84;
            if (Math.abs(b.vx) > 1.2) buzzAudio.bounce(0.45);
          }
          if (b.z < -halfL + ballR) {
            b.z = -halfL + ballR;
            b.vz = Math.abs(b.vz) * 0.84;
            if (Math.abs(b.vz) > 1.2) buzzAudio.bounce(0.45);
          } else if (b.z > halfL - ballR) {
            b.z = halfL - ballR;
            b.vz = -Math.abs(b.vz) * 0.84;
            if (Math.abs(b.vz) > 1.2) buzzAudio.bounce(0.45);
          }

          for (const pk of pockets) {
            if (Math.hypot(b.x - pk.x, b.z - pk.z) < pk.r + 0.06) {
              b.potted = true;
              b.vx = 0;
              b.vz = 0;
              b.mesh.visible = false;
              shotPocketed.push(b.id);
              particles.emit(new THREE.Vector3(pk.x, 0.35, pk.z), 8, b.id === 0 ? 0xf8fafc : 0xfacc15, 3.0, 0.4, -9);
              if (b.id === 0) buzzAudio.lose();
              else {
                buzzAudio.coin();
                if (turn === 'player') score += 180;
              }
              break;
            }
          }
        }

        for (let i = 0; i < balls.length; i++) {
          const a = balls[i];
          if (a.potted) continue;
          for (let j = i + 1; j < balls.length; j++) {
            const b = balls[j];
            if (b.potted) continue;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const dist = Math.hypot(dx, dz);
            const minD = ballR * 2;
            if (dist > 0.0001 && dist < minD) {
              const nx = dx / dist;
              const nz = dz / dist;
              const ov = (minD - dist) * 0.501;
              a.x -= nx * ov;
              a.z -= nz * ov;
              b.x += nx * ov;
              b.z += nz * ov;
              const dvx = a.vx - b.vx;
              const dvz = a.vz - b.vz;
              const vn = dvx * nx + dvz * nz;
              if (vn > 0) {
                const imp = vn * 0.96;
                a.vx -= nx * imp;
                a.vz -= nz * imp;
                b.vx += nx * imp;
                b.vz += nz * imp;
                if (vn > 1.5 && step === 0) buzzAudio.click();
              }
            }
          }
        }
      }

      const drag = Math.pow(0.28, dt);
      for (const b of balls) {
        if (b.potted) continue;
        b.vx *= drag;
        b.vz *= drag;
        const spd = Math.hypot(b.vx, b.vz);
        if (spd < 0.06) {
          b.vx = 0;
          b.vz = 0;
        } else {
          anyMoving = true;
          b.mesh.rotation.x += (b.vz * dt) / ballR;
          b.mesh.rotation.z -= (b.vx * dt) / ballR;
        }
        b.mesh.position.set(b.x, ballR, b.z);
      }

      if (!anyMoving) {
        moving = false;
        const remainingIds = balls.filter((b) => !b.potted).map((b) => b.id);
        const evalRes = evaluatePoolShot({
          shooter: turn,
          pocketedIds: shotPocketed,
          remainingIds,
          playerGroup,
        });
        playerGroup = evalRes.newPlayerGroup;

        if (cue.potted) {
          cue.potted = false;
          cue.x = 0;
          cue.z = 4.4;
          cue.vx = 0;
          cue.vz = 0;
          cue.mesh.position.set(0, ballR, 4.4);
          cue.mesh.visible = true;
        }

        if (evalRes.winner) {
          finished = true;
          const won = evalRes.winner === 'player';
          if (won) buzzAudio.win();
          else buzzAudio.lose();
          onFinishRef.current({
            won,
            score: won ? score + 500 : score,
            statsLabel: evalRes.reason,
          });
          return;
        }

        if (!evalRes.keepTurn) {
          turn = turn === 'player' ? 'ai' : 'player';
          if (turn === 'ai') aiThinkTimer = 0.85;
        } else if (turn === 'ai') {
          aiThinkTimer = 0.85;
        }
        pushHud(evalRes.reason);
      }
    });

    return () => {
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      alive = false;
      feltTexRef.current?.dispose();
      balls.forEach((b) => b.tex.dispose());
      particles.dispose();
      ctx.dispose();
    };
  }, [level, restartKey]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full cursor-crosshair" />

      {/* Compact customization & camera bar (bottom-left) */}
      <div className="absolute bottom-2.5 left-2.5 z-20 flex flex-wrap items-center gap-1.5 rounded-lg bg-[#08101d]/72 border border-white/12 px-2 py-1">
        <button
          type="button"
          onClick={() => {
            buzzAudio.click();
            setCamMode((m) => (m === 'cue' ? 'table' : 'cue'));
          }}
          className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#0077ff] text-white cursor-pointer"
        >
          Cam: {camMode === 'cue' ? 'Visée' : 'Table'}
        </button>

        <span className="text-[9px] text-white/60 pl-1">Tapis</span>
        <div className="flex items-center gap-1">
          {FELT_THEMES.map((t, i) => (
            <button
              key={t.id}
              type="button"
              title={`Tapis ${t.name}`}
              aria-label={`Tapis ${t.name}`}
              onClick={() => {
                buzzAudio.click();
                setFeltIdx(i);
              }}
              className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                feltIdx === i ? 'border-white scale-125' : 'border-white/30'
              }`}
              style={{ backgroundColor: t.swatch }}
            />
          ))}
        </div>

        <span className="text-[9px] text-white/60 pl-1">Queue</span>
        <div className="flex items-center gap-1">
          {CUE_THEMES.map((c, i) => (
            <button
              key={c.id}
              type="button"
              title={`Queue ${c.name}`}
              aria-label={`Queue ${c.name}`}
              onClick={() => {
                buzzAudio.click();
                setCueIdx(i);
              }}
              className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                cueIdx === i ? 'border-white scale-125' : 'border-white/30'
              }`}
              style={{ backgroundColor: c.swatch }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
