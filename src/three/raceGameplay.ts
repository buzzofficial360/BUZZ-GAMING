import * as THREE from 'three';
import { obstacleContact, type BuiltSplineTrack, type TrackObstacle } from './trackBuilder';
import { DIFFICULTY_META, type DifficultyLevel } from './raceSettings';

export const NOS_START = 32;
export const NOS_REFILL = 34;
export const NOS_DRAIN = 22;

export function consumeNos(amount: number, requested: boolean, dt: number) {
  const active = requested && amount > 0;
  return { active, amount: active ? Math.max(0, amount - NOS_DRAIN * dt) : amount };
}

export type AiStyle = 'aggressif' | 'propre' | 'défensif' | 'régulier';
export type AiDriverTier = 'debutant' | 'amateur' | 'intermediaire' | 'experimente' | 'pro' | 'expert';

export interface AiDriverProfile {
  tier: AiDriverTier;
  label: string;
  style: AiStyle;
  brakeQuality: number;     // 0.72..1.06
  anticipation: number;     // lookahead distance factor
  precision: number;        // steering accuracy
  reactionSec: number;      // response lag
  aggression: number;       // overtaking courage
  consistency: number;      // lap-to-lap steadiness
  errorChance: number;      // per-second micro-mistake probability in corners
  recoveryRate: number;     // how fast driver recovers from mistakes/bumps
  paceOffset: number;       // base pace offset
}

const AI_PROFILES: AiDriverProfile[] = [
  { tier: 'debutant', label: 'Débutant', style: 'régulier', brakeQuality: 0.78, anticipation: 0.80, precision: 0.76, reactionSec: 0.34, aggression: 0.25, consistency: 0.72, errorChance: 0.045, recoveryRate: 0.65, paceOffset: -0.09 },
  { tier: 'amateur', label: 'Amateur', style: 'défensif', brakeQuality: 0.84, anticipation: 0.86, precision: 0.83, reactionSec: 0.28, aggression: 0.42, consistency: 0.80, errorChance: 0.032, recoveryRate: 0.76, paceOffset: -0.05 },
  { tier: 'intermediaire', label: 'Intermédiaire', style: 'propre', brakeQuality: 0.90, anticipation: 0.92, precision: 0.88, reactionSec: 0.22, aggression: 0.56, consistency: 0.86, errorChance: 0.022, recoveryRate: 0.84, paceOffset: -0.015 },
  { tier: 'experimente', label: 'Expérimenté', style: 'aggressif', brakeQuality: 0.95, anticipation: 0.98, precision: 0.92, reactionSec: 0.17, aggression: 0.72, consistency: 0.91, errorChance: 0.014, recoveryRate: 0.92, paceOffset: 0.018 },
  { tier: 'pro', label: 'Professionnel', style: 'propre', brakeQuality: 1.00, anticipation: 1.05, precision: 0.96, reactionSec: 0.13, aggression: 0.82, consistency: 0.95, errorChance: 0.008, recoveryRate: 0.98, paceOffset: 0.048 },
  { tier: 'expert', label: 'Expert', style: 'aggressif', brakeQuality: 1.05, anticipation: 1.12, precision: 0.99, reactionSec: 0.10, aggression: 0.90, consistency: 0.98, errorChance: 0.004, recoveryRate: 1.05, paceOffset: 0.075 },
];

export function getAiDriverProfile(index: number, level: number = 1, difficulty: DifficultyLevel = 'normal'): AiDriverProfile {
  // Progressive difficulty tiers: Lv 1-10, 11-30, 31-60, 61-100, 100+
  const tierShift = level <= 10 ? 0 : level <= 30 ? 1 : level <= 60 ? 2 : level <= 100 ? 3 : 4;
  const diffShift = difficulty === 'easy' ? -1 : difficulty === 'hard' ? 1 : 0;
  const rawIdx = THREE.MathUtils.clamp((index % 3) + Math.floor(tierShift * 0.85) + diffShift, 0, AI_PROFILES.length - 1);
  return AI_PROFILES[rawIdx];
}

export function getAiStyle(index: number): AiStyle {
  return AI_PROFILES[index % AI_PROFILES.length].style;
}

// Genuine pace spread from level tier + driver profile + difficulty — ZERO unfair rubber-banding or teleportation!
export function rivalPace(level: number, index: number, difficulty: DifficultyLevel = 'normal') {
  const d = DIFFICULTY_META[difficulty];
  const profile = getAiDriverProfile(index, level, difficulty);
  const lvlTierBonus =
    level <= 10 ? (level - 1) * 0.0022
    : level <= 30 ? 0.02 + (level - 10) * 0.0016
    : level <= 60 ? 0.052 + (level - 30) * 0.0012
    : level <= 100 ? 0.088 + (level - 60) * 0.0008
    : 0.12 + Math.min(0.05, (level - 100) * 0.0004);
  return THREE.MathUtils.clamp(d.paceMult + profile.paceOffset + lvlTierBonus, 0.62, 1.08);
}

export function racingLine(
  track: BuiltSplineTrack,
  u: number,
  speed: number,
  lane: number,
  top: number,
  skill: number,
  difficulty: DifficultyLevel = 'normal',
  profile?: AiDriverProfile,
) {
  const diffMeta = DIFFICULTY_META[difficulty];
  const ant = profile?.anticipation ?? 1.0;
  const bq = profile?.brakeQuality ?? 1.0;
  const ahead = THREE.MathUtils.clamp((9 + speed * 0.37) * ant, 11, 38);
  const target = track.getFrameAtU((u + ahead / track.length) % 1);
  const point = target.pos.clone().addScaledVector(target.right, lane);
  let desired = top;

  // Anticipatory corner braking based on real lookahead curvature & driver profile
  const gripFactor = 20.5 + skill * 7.8 * diffMeta.cornerSkill * (0.9 + 0.1 * bq);
  const brakeDecel = (24 + 10 * diffMeta.brakePrecision) * bq;
  for (const d of [8, 28, 56, 92]) {
    const a = track.getFrameAtU((u + d / track.length) % 1).tangent;
    const b = track.getFrameAtU((u + (d + 20) / track.length) % 1).tangent;
    const bend = Math.acos(THREE.MathUtils.clamp(a.x * b.x + a.z * b.z, -1, 1)) / 20;
    const curveLimit = Math.sqrt(gripFactor / Math.max(0.0002, bend));
    const brakeLimit = Math.sqrt(curveLimit * curveLimit + 2 * brakeDecel * d);
    desired = Math.min(desired, Math.max(19, brakeLimit));
  }
  return { point, desired, straight: desired > top * 0.92 };
}

/** Match race duration to actual road curvature and mode. */
export function raceLapCount(track: BuiltSplineTrack, level: number, normalTop: number, difficulty: DifficultyLevel = 'normal') {
  const skill = rivalPace(level, 2, difficulty);
  const top = normalTop * skill;
  let estimated = 0;
  for (let i = 0; i < 120; i++) {
    const pace = racingLine(track, i / 120, top, 0, top, skill, difficulty).desired;
    estimated += track.length / 120 / Math.max(14, pace * 0.94);
  }
  return THREE.MathUtils.clamp(Math.round(125 / estimated), 1, 3);
}

export function createNosPickups(track: BuiltSplineTrack) {
  const group = new THREE.Group();
  const items: { u: number; pos: THREE.Vector3; visual: THREE.Group; cooldown: number; phase: number; refill: number; scale: number }[] = [];

  // Authentic Nitrous Oxide bottle lathe profile (flat base, straight cylinder tank, curved dome shoulder, narrow brass neck)
  const bottlePts = [
    new THREE.Vector2(0.0, -0.52),
    new THREE.Vector2(0.24, -0.52),
    new THREE.Vector2(0.27, -0.46),
    new THREE.Vector2(0.27, 0.22),
    new THREE.Vector2(0.24, 0.34),
    new THREE.Vector2(0.16, 0.46),
    new THREE.Vector2(0.08, 0.52),
    new THREE.Vector2(0.08, 0.62),
  ];
  const bottleGeo = new THREE.LatheGeometry(bottlePts, 24);
  const strapGeo = new THREE.CylinderGeometry(0.282, 0.282, 0.065, 24);
  const valveStemGeo = new THREE.CylinderGeometry(0.06, 0.075, 0.14, 14);
  const handwheelGeo = new THREE.TorusGeometry(0.09, 0.018, 8, 16);
  const gaugeGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.04, 14);
  const ringGeo = new THREE.TorusGeometry(0.92, 0.05, 8, 36);

  // Curved cylindrical wrap decal texture with iconic blue/white/orange NOS branding
  let bottleMat: THREE.MeshPhysicalMaterial;
  if (typeof document !== 'undefined') {
    const wc = document.createElement('canvas');
    wc.width = 512;
    wc.height = 512;
    const wg = wc.getContext('2d')!;
    wg.fillStyle = '#0759c4';
    wg.fillRect(0, 0, 512, 512);
    // White & amber racing stripes
    wg.fillStyle = '#ffffff';
    wg.fillRect(0, 185, 512, 16);
    wg.fillRect(0, 325, 512, 12);
    wg.fillStyle = '#f97316';
    wg.fillRect(0, 174, 512, 11);
    wg.fillRect(0, 337, 512, 9);
    // Bold NOS lettering repeated front/back so always readable as it spins!
    wg.textAlign = 'center';
    wg.textBaseline = 'middle';
    for (const cx of [128, 384]) {
      wg.fillStyle = '#031c44';
      wg.fillRect(cx - 88, 206, 176, 114);
      wg.strokeStyle = '#38bdf8';
      wg.lineWidth = 6;
      wg.strokeRect(cx - 88, 206, 176, 114);
      wg.fillStyle = '#f8fafc';
      wg.font = 'italic 900 72px Arial';
      wg.fillText('NOS', cx, 265);
    }
    const wrapTex = new THREE.CanvasTexture(wc);
    wrapTex.colorSpace = THREE.SRGBColorSpace;
    bottleMat = new THREE.MeshPhysicalMaterial({
      map: wrapTex,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      emissive: 0x053a8a,
      emissiveIntensity: 0.45,
    });
  } else {
    bottleMat = new THREE.MeshPhysicalMaterial({ color: 0x0759c4, metalness: 0.72, roughness: 0.22, clearcoat: 1 });
  }

  const chrome = new THREE.MeshStandardMaterial({ color: 0xdbe4ec, metalness: 0.92, roughness: 0.18 });
  const redValve = new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.45, roughness: 0.3 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.28 });
  const blackBand = new THREE.MeshStandardMaterial({ color: 0x11151b, metalness: 0.35, roughness: 0.65 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false, transparent: true, opacity: 0.85 });

  let labelMat: THREE.SpriteMaterial | undefined;
  if (typeof document !== 'undefined') {
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 112;
    const c = labelCanvas.getContext('2d')!;
    c.fillStyle = '#07224d';
    c.fillRect(10, 14, 236, 84);
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 7;
    c.strokeRect(10, 14, 236, 84);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'italic 900 52px Arial';
    c.fillStyle = '#ffffff';
    c.fillText('NOS', 128, 57);
    const t = new THREE.CanvasTexture(labelCanvas);
    t.colorSpace = THREE.SRGBColorSpace;
    labelMat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  }

  const profile = track.spec.nosProfile ?? 'mixed';
  const stations = Math.max(4, Math.round(track.length / (track.spec.circuitStyle === 'speed' ? 280 : 340)));
  for (let i = 0; i < stations; i++) {
    const u = (i + 0.45) / stations;
    const f = track.getFrameAtU(u);
    for (const lane of [-1, 1]) {
      const lateral = lane * track.roadHalfWidth * 0.42;
      const pos = f.pos.clone().addScaledVector(f.right, lateral);
      pos.y = track.surfaceHeight(f.pos.y, lateral, pos.x, pos.z);
      const sizeIdx = (i + (lane > 0 ? 1 : 0)) % 4;
      const scale =
        profile === 'small'
          ? 0.72
          : profile === 'large'
            ? 1.52
            : profile === 'standard'
              ? 1.0
              : [0.74, 1.0, 1.38, 1.72][sizeIdx];
      const refill = Math.round(NOS_REFILL * Math.pow(scale, 1.15));
      const visual = new THREE.Group();
      visual.position.copy(pos);

      const bottle = new THREE.Group();
      bottle.position.y = 0.96 * scale;
      bottle.scale.setScalar(scale);
      bottle.rotation.z = -0.22; // Slight iconic angled mount look!
      const tank = new THREE.Mesh(bottleGeo, bottleMat);
      bottle.add(tank);

      // Dual black/chrome mounting bracket straps
      for (const y of [-0.26, 0.14]) {
        const strap = new THREE.Mesh(strapGeo, blackBand);
        strap.position.y = y;
        bottle.add(strap);
      }
      // Brass valve block + red turn wheel + side pressure gauge
      const stem = new THREE.Mesh(valveStemGeo, brass);
      stem.position.y = 0.67;
      bottle.add(stem);
      const wheel = new THREE.Mesh(handwheelGeo, redValve);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.y = 0.77;
      bottle.add(wheel);
      const gauge = new THREE.Mesh(gaugeGeo, chrome);
      gauge.rotation.z = Math.PI / 2;
      gauge.position.set(0.11, 0.65, 0);
      bottle.add(gauge);

      const ring = new THREE.Mesh(ringGeo, glow);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      ring.scale.setScalar(0.8 + scale * 0.28);
      visual.add(ring, bottle);
      if (labelMat) {
        const label = new THREE.Sprite(labelMat);
        label.position.y = 1.65 + 0.68 * scale;
        label.scale.set(1.25 + 0.38 * scale, 0.54 + 0.16 * scale, 1);
        visual.add(label);
      }
      group.add(visual);
      items.push({ u, pos, visual, cooldown: 0, phase: i * 1.8 + lane, refill, scale });
    }
  }

  function collect(from: THREE.Vector3, to: THREE.Vector3, energy: number, radius = 1.85) {
    if (energy > 96) return 0;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const den = dx * dx + dz * dz;
    for (const item of items) {
      if (item.cooldown > 0 || Math.abs(to.y - item.pos.y) > 2.2) continue;
      const t = den > 0 ? THREE.MathUtils.clamp(((item.pos.x - from.x) * dx + (item.pos.z - from.z) * dz) / den, 0, 1) : 0;
      if (Math.hypot(from.x + dx * t - item.pos.x, from.z + dz * t - item.pos.z) > radius + item.scale * 0.4) continue;
      item.cooldown = 18;
      item.visual.visible = false;
      return Math.min(item.refill, 100 - energy);
    }
    return 0;
  }

  return {
    group,
    items,
    collect,
    update(dt: number, elapsed: number) {
      for (const item of items) {
        item.cooldown = Math.max(0, item.cooldown - dt);
        item.visual.visible = item.cooldown === 0;
        if (item.visual.visible) {
          const bottle = item.visual.children[1];
          bottle.rotation.y = elapsed * 1.05 + item.phase;
          bottle.position.y = 0.92 * item.scale + Math.sin(elapsed * 2.7 + item.phase) * 0.12;
        }
      }
    },
    nextDistance(u: number) {
      return Math.round(
        Math.min(...items.filter((i) => i.cooldown === 0).map((i) => ((i.u - u + 1) % 1) * track.length), track.length),
      );
    },
  };
}

export function settleVehicle(
  track: BuiltSplineTrack,
  pos: THREE.Vector3,
  proj: ReturnType<BuiltSplineTrack['projectToTrack']>,
  speed: number,
  vx: number,
  vz: number,
  airV: number,
  dt: number,
) {
  const ground = track.surfaceHeight(proj.pos.y, proj.lateral, pos.x, pos.z);
  const bridge = track.bridgeWidth(proj.pos.y);
  const off = Math.abs(proj.lateral) > track.roadHalfWidth + 0.2;
  const vertical = airV - 16 * dt;
  const predicted = pos.y + vertical * dt;
  const slope = speed * proj.tangent.y * Math.sign(vx * proj.tangent.x + vz * proj.tangent.z);
  if (off && bridge === null) {
    pos.y = ground;
    return { ground, airV: 0 };
  }
  if (predicted > ground + 0.16 && (pos.y > ground + 0.18 || airV > slope + 2.6)) {
    pos.y = predicted;
    return { ground, airV: vertical };
  }
  pos.y = ground;
  return { ground, airV: off ? 0 : slope };
}

export function sweptObstacle(
  from: THREE.Vector3,
  to: THREE.Vector3,
  heading: number,
  o: TrackObstacle,
  pad: number,
  halfLength: number,
) {
  const travel = Math.hypot(to.x - from.x, to.z - from.z);
  if (Math.hypot(to.x - o.x, to.z - o.z) > o.radius + pad + halfLength + travel + 1) return null;
  const steps = Math.max(1, Math.ceil(travel / Math.max(0.35, pad * 0.75)));
  const fwdX = Math.sin(heading);
  const fwdZ = Math.cos(heading);
  const p = new THREE.Vector3();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    for (const d of [halfLength, 0, -halfLength]) {
      p.lerpVectors(from, to, t);
      p.x += fwdX * d;
      p.z += fwdZ * d;
      const contact = obstacleContact(p, o, pad);
      if (contact) return { ...contact, x: contact.x - fwdX * d, z: contact.z - fwdZ * d };
    }
  }
  return null;
}
