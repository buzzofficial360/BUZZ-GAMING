import { buildRaceCity, type RaceCityController } from './raceCity';
import * as THREE from 'three';
import {
  createPbrMaterial,
  loadModelClone,
  type HdriKey,
  type ModelKey,
  type PbrTextureKey,
} from './assetLoader';
import { buildOrganicMountainRing } from './terrainBuilder';

export type TrackThemeId =
  | 'alpine'
  | 'coastal'
  | 'city_night'
  | 'desert'
  | 'forest'
  | 'harbor'
  | 'cyber_ring'
  | 'summit';

export type CircuitStyle = 'circuit' | 'speed' | 'drift' | 'city_gp' | 'touge';
export type NosProfile = 'small' | 'standard' | 'large' | 'mixed';

export interface TrackThemeSpec {
  id: TrackThemeId;
  name: string;
  hdri: HdriKey;
  bgHex: number;
  fogHex: number;
  fogNear: number;
  fogFar: number;
  groundPbr: PbrTextureKey;
  groundTint: number;
  mountainPbr: PbrTextureKey;
  mountainTint: number;
  roadWidth: number;
  curbA: number;
  curbB: number;
  shoulderPbr: PbrTextureKey;
  shoulderTint: number;
  landmark?: 'eiffel' | 'ny_skyline' | 'chicago_skyline' | 'tokyo_tower' | 'london_skyline' | 'great_wall' | 'pisa' | 'atomium' | 'sagrada';
  treeModels: ModelKey[];
  hasBuildings?: boolean;
  hasStreetlights?: boolean;
  hasSea?: boolean;
  points: [number, number, number][];
  raceVariant?: number;
  raceMode?: 'car' | 'moto';
  circuitStyle?: CircuitStyle;
  nosProfile?: NosProfile;
  circuitIndex?: number;
  sandIntensity?: number;
}

export const TRACK_THEMES: Record<TrackThemeId, TrackThemeSpec> = {
  alpine: {
    id: 'alpine',
    name: 'Belgique · Bruxelles',
    hdri: 'day_sky',
    landmark: 'atomium',
    hasBuildings: true,
    hasStreetlights: true,
    bgHex: 0x8dbce6,
    fogHex: 0xb7d4ec,
    fogNear: 140,
    fogFar: 580,
    groundPbr: 'grass',
    groundTint: 0x8ea97c,
    shoulderPbr: 'rock',
    shoulderTint: 0xa7a296,
    mountainPbr: 'rock',
    mountainTint: 0x9aa4ad,
    roadWidth: 16.5,
    curbA: 0x888888,
    curbB: 0x888888,
    treeModels: ['pine_tree_1', 'pine_tree_3', 'birch_tree_1'],
    points: [
      [0, 0, 0],
      [0, 0, -145],
      [58, 3, -245],
      [165, 8, -280],
      [275, 13, -210],
      [295, 9, -95],
      [215, 4, -22],
      [270, 2, 92],
      [225, -2, 205],
      [125, -1, 260],
      [18, 0, 235],
      [-72, 1, 185],
      [-95, 0, 95],
      [-45, 0, 42],
    ],
  },
  coastal: {
    id: 'coastal',
    name: 'Espagne · Barcelone',
    hdri: 'sunset',
    landmark: 'sagrada',
    bgHex: 0xe69f70,
    fogHex: 0xe6a87c,
    fogNear: 140,
    fogFar: 580,
    groundPbr: 'sand',
    groundTint: 0xdcc39b,
    shoulderPbr: 'concrete',
    shoulderTint: 0xc8c0b4,
    mountainPbr: 'rock',
    mountainTint: 0xb7997f,
    roadWidth: 17.5,
    curbA: 0x888888,
    curbB: 0x888888,
    treeModels: ['palm_tree_1', 'palm_tree_1', 'bush_1'],
    hasBuildings: true,
    hasStreetlights: true,
    hasSea: true,
    points: [
      [0, 0, 0],
      [0, 0, -165],
      [82, 3, -265],
      [205, 5, -260],
      [310, 1, -175],
      [330, 0, -45],
      [255, 0, 62],
      [300, 2, 175],
      [215, 4, 270],
      [95, 2, 285],
      [-18, 1, 230],
      [-98, 0, 140],
      [-65, 0, 48],
    ],
  },
  city_night: {
    id: 'city_night',
    name: 'New York · Manhattan',
    hdri: 'night_city',
    bgHex: 0x0c1426,
    fogHex: 0x0f192d,
    fogNear: 130,
    fogFar: 520,
    groundPbr: 'concrete',
    groundTint: 0x3b4454,
    shoulderPbr: 'concrete',
    shoulderTint: 0x626b7a,
    mountainPbr: 'brick',
    mountainTint: 0x2a3345,
    roadWidth: 18.0,
    curbA: 0x888888,
    curbB: 0x888888,
    landmark: 'ny_skyline',
    treeModels: ['birch_tree_1'],
    hasBuildings: true,
    hasStreetlights: true,
    points: [
      [0, 0, 0],
      [0, 0, -185],
      [92, 0, -265],
      [225, 0, -265],
      [295, 0, -165],
      [215, 0, -75],
      [285, 0, 28],
      [285, 0, 155],
      [205, 0, 245],
      [85, 0, 245],
      [-28, 0, 195],
      [-78, 0, 95],
    ],
  },
  desert: {
    id: 'desert',
    name: 'Chine · Grande Muraille',
    hdri: 'sunset',
    landmark: 'great_wall',
    bgHex: 0xd98a5b,
    fogHex: 0xd8966b,
    fogNear: 140,
    fogFar: 580,
    groundPbr: 'sand',
    groundTint: 0xcf8c58,
    shoulderPbr: 'sand',
    shoulderTint: 0xb87b52,
    mountainPbr: 'rock',
    mountainTint: 0x9f5d3f,
    roadWidth: 16.5,
    curbA: 0x888888,
    curbB: 0x888888,
    treeModels: ['cactus_1', 'rock_1', 'rock_4'],
    points: [
      [0, 0, 0],
      [18, 0, -155],
      [-48, 3, -265],
      [75, 8, -320],
      [215, 6, -265],
      [295, 1, -145],
      [210, 0, -25],
      [285, 3, 105],
      [220, 5, 225],
      [105, 2, 265],
      [-12, 1, 215],
      [-78, 0, 118],
    ],
  },
  forest: {
    id: 'forest',
    name: 'Paris · Champs & Seine',
    hdri: 'sunset',
    bgHex: 0xc7a389,
    fogHex: 0xd1b39e,
    fogNear: 130,
    fogFar: 560,
    groundPbr: 'concrete',
    groundTint: 0x908b82,
    shoulderPbr: 'concrete',
    shoulderTint: 0xb5afa5,
    mountainPbr: 'brick',
    mountainTint: 0x7c746a,
    roadWidth: 18.0,
    curbA: 0x888888,
    curbB: 0x888888,
    landmark: 'eiffel',
    treeModels: ['birch_tree_1', 'birch_tree_1', 'bush_1'],
    hasBuildings: true,
    hasStreetlights: true,
    hasSea: true,
    points: [
      [0, 0, 0],
      [0, 0, -150],
      [52, 0, -245],
      [172, 0, -278],
      [285, 0, -210],
      [292, 0, -85],
      [225, 0, 12],
      [272, 0, 115],
      [212, 0, 215],
      [96, 0, 248],
      [-15, 0, 205],
      [-72, 0, 105],
    ],
  },
  harbor: {
    id: 'harbor',
    name: 'Italie · Pise',
    hdri: 'sunset',
    bgHex: 0xc98b78,
    fogHex: 0xd19885,
    fogNear: 135,
    fogFar: 560,
    groundPbr: 'concrete',
    groundTint: 0x6f7782,
    shoulderPbr: 'grass',
    shoulderTint: 0x74896c,
    mountainPbr: 'brick',
    mountainTint: 0x5c6370,
    roadWidth: 18.5,
    curbA: 0x888888,
    curbB: 0x888888,
    landmark: 'pisa',
    treeModels: ['birch_tree_1', 'bush_1'],
    hasBuildings: true,
    hasStreetlights: true,
    hasSea: true,
    points: [
      [0, 0, 0],
      [0, 0, -210],
      [110, 0, -285],
      [265, 0, -285],
      [315, 0, -185],
      [315, 0, 15],
      [225, 0, 95],
      [285, 0, 205],
      [165, 0, 290],
      [20, 0, 290],
      [-72, 0, 205],
      [-72, 0, 72],
    ],
  },
  cyber_ring: {
    id: 'cyber_ring',
    name: 'Tokyo · Shuto Express',
    hdri: 'night_city',
    bgHex: 0x070e20,
    fogHex: 0x0a1326,
    fogNear: 130,
    fogFar: 540,
    groundPbr: 'concrete',
    groundTint: 0x263248,
    shoulderPbr: 'concrete',
    shoulderTint: 0x455066,
    mountainPbr: 'brick',
    mountainTint: 0x1f2d45,
    roadWidth: 18.5,
    curbA: 0x888888,
    curbB: 0x888888,
    landmark: 'tokyo_tower',
    treeModels: ['birch_tree_1'],
    hasBuildings: true,
    hasStreetlights: true,
    hasSea: true,
    points: [
      [0, 0, 0],
      [0, 0, -225],
      [78, 3, -330],
      [215, 5, -345],
      [335, 3, -265],
      [355, 0, -95],
      [285, 0, 45],
      [335, 2, 185],
      [245, 3, 305],
      [95, 1, 325],
      [-35, 0, 255],
      [-92, 0, 125],
    ],
  },
  summit: {
    id: 'summit',
    name: 'Londres · Tamise & City',
    hdri: 'day_sky',
    bgHex: 0x98b4cb,
    fogHex: 0xb7c6d4,
    fogNear: 125,
    fogFar: 540,
    groundPbr: 'concrete',
    groundTint: 0x767d84,
    shoulderPbr: 'grass',
    shoulderTint: 0x6f8769,
    mountainPbr: 'brick',
    mountainTint: 0x686e75,
    roadWidth: 17.5,
    curbA: 0x888888,
    curbB: 0x888888,
    landmark: 'london_skyline',
    treeModels: ['birch_tree_1', 'bush_1'],
    hasBuildings: true,
    hasStreetlights: true,
    hasSea: true,
    points: [
      [0, 0, 0],
      [0, 0, -145],
      [95, 2, -230],
      [42, 4, -315],
      [185, 5, -340],
      [285, 3, -245],
      [215, 2, -135],
      [305, 1, -45],
      [265, 0, 105],
      [185, 0, 215],
      [68, 0, 265],
      [-35, 0, 215],
      [-82, 0, 112],
    ],
  },
};

export const TRACK_ORDER: TrackThemeId[] = [
  'alpine',
  'coastal',
  'city_night',
  'desert',
  'forest',
  'harbor',
  'cyber_ring',
  'summit',
];

export const CAR_TRACK_ORDER: TrackThemeId[] = [
  'city_night',
  'coastal',
  'harbor',
  'alpine',
  'desert',
  'cyber_ring',
  'forest',
  'summit',
];
export const MOTO_TRACK_ORDER: TrackThemeId[] = [
  'alpine',
  'forest',
  'desert',
  'summit',
  'coastal',
  'harbor',
  'city_night',
  'cyber_ring',
];

const CAR_ROUTES: number[][][] = [
  [[-1, -0.38], [-0.98, -0.84], [-0.55, -0.92], [-0.12, -0.92], [0.13, -0.65], [0.42, -0.65], [0.74, -0.90], [1, -0.63], [1, -0.18], [0.81, 0.06], [0.96, 0.41], [0.75, 0.85], [0.35, 0.93], [0.03, 0.69], [-0.41, 0.84], [-0.84, 0.77], [-1, 0.35], [-0.95, 0.00]],
  [[-1, -0.25], [-0.92, -0.62], [-0.58, -0.90], [-0.13, -1], [0.35, -0.84], [0.58, -0.52], [0.88, -0.43], [1, 0.03], [0.89, 0.43], [0.55, 0.65], [0.18, 0.92], [-0.25, 0.78], [-0.48, 0.46], [-0.87, 0.52], [-1, 0.13]],
  [[-1, -0.55], [-0.81, -0.93], [-0.12, -0.93], [0.22, -0.68], [0.73, -0.72], [0.99, -0.48], [0.94, 0.04], [0.58, 0.15], [0.58, 0.52], [0.91, 0.73], [0.55, 0.99], [0.06, 0.87], [-0.25, 0.51], [-0.77, 0.76], [-1, 0.37], [-0.73, 0.03]],
  [[-1, -0.32], [-0.81, -0.72], [-0.53, -0.90], [-0.1, -0.74], [0.15, -0.97], [0.48, -0.77], [0.44, -0.38], [0.81, -0.49], [0.99, -0.02], [0.64, 0.20], [0.85, 0.56], [0.46, 0.90], [0.10, 0.74], [-0.16, 0.94], [-0.49, 0.62], [-0.39, 0.24], [-0.87, 0.39], [-0.97, 0.04]],
];
const MOTO_ROUTES: number[][][] = [
  [[-0.92, -0.29], [-0.98, -0.68], [-0.70, -0.92], [-0.45, -0.66], [-0.24, -0.91], [0.05, -0.76], [0.21, -0.37], [0.50, -0.62], [0.78, -0.84], [0.96, -0.54], [0.74, -0.21], [0.96, 0.09], [0.61, 0.39], [0.82, 0.70], [0.47, 0.96], [0.14, 0.72], [-0.03, 0.37], [-0.31, 0.68], [-0.60, 0.87], [-0.78, 0.53], [-0.54, 0.21], [-0.93, 0.12]],
  [[-0.98, -0.45], [-0.78, -0.88], [-0.42, -0.95], [-0.16, -0.65], [0.08, -0.85], [0.34, -0.67], [0.63, -0.88], [0.96, -0.56], [0.83, -0.24], [0.57, -0.06], [0.89, 0.16], [0.73, 0.48], [0.98, 0.76], [0.52, 0.98], [0.16, 0.78], [-0.09, 0.49], [-0.39, 0.76], [-0.68, 0.64], [-0.97, 0.35], [-0.62, 0.01], [-0.85, -0.16]],
  [[-0.91, -0.15], [-1, -0.59], [-0.63, -0.85], [-0.35, -0.55], [-0.16, -0.9], [0.16, -0.99], [0.47, -0.65], [0.8, -0.81], [0.98, -0.37], [0.69, -0.02], [0.98, 0.33], [0.74, 0.65], [0.43, 0.46], [0.18, 0.9], [-0.16, 0.99], [-0.4, 0.64], [-0.72, 0.92], [-0.96, 0.48], [-0.62, 0.18]],
  [[-0.97, -0.45], [-0.83, -0.83], [-0.49, -0.99], [-0.23, -0.81], [-0.13, -0.39], [0.09, -0.61], [0.28, -0.92], [0.65, -0.84], [0.98, -0.50], [0.76, -0.15], [0.91, 0.16], [0.62, 0.34], [0.88, 0.75], [0.50, 0.98], [0.22, 0.63], [-0.10, 0.82], [-0.45, 0.54], [-0.71, 0.86], [-0.99, 0.53], [-0.75, 0.18], [-0.96, -0.05]],
];

export const TOTAL_CAR_CIRCUITS = 500;

export interface CircuitCatalogMeta {
  index: number; // 1..500
  theme: TrackThemeId;
  style: CircuitStyle;
  nosProfile: NosProfile;
  name: string;
  styleLabel: string;
  approxLengthM: number;
}

const STYLE_LABELS: Record<CircuitStyle, string> = {
  circuit: 'Grand Prix',
  speed: 'Vitesse Max',
  drift: 'Drift Arena',
  city_gp: 'Urbain GP',
  touge: 'Touge / Col',
};

const CIRCUIT_SUFFIXES = [
  'Nord', 'Sud', 'Est', 'Ouest', 'Apex', 'Ring', 'Express', 'Canyon',
  'Port', 'Bay', 'Valley', 'Ridge', 'Loop', 'Sprint', 'Club', 'Pro',
  'GT', 'Turbo', 'Drift', 'Master',
];

function seededRng(seedInit: number) {
  let seed = seedInit >>> 0;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const FAMOUS_CIRCUITS: Array<{
  name: string;
  country: string;
  theme: TrackThemeId;
  style: CircuitStyle;
  approxLengthM: number;
  laps: number;
}> = [
  { name: 'Circuit de Spa-Francorchamps', country: 'Belgique', theme: 'forest', style: 'circuit', approxLengthM: 2800, laps: 2 },
  { name: 'Autodromo Nazionale Monza', country: 'Italie', theme: 'alpine', style: 'speed', approxLengthM: 2950, laps: 2 },
  { name: 'Silverstone Circuit', country: 'Royaume-Uni', theme: 'harbor', style: 'circuit', approxLengthM: 2700, laps: 2 },
  { name: 'Nürburgring GP-Strecke', country: 'Allemagne', theme: 'summit', style: 'touge', approxLengthM: 2650, laps: 2 },
  { name: 'Suzuka International Racing Course', country: 'Japon', theme: 'city_night', style: 'circuit', approxLengthM: 2680, laps: 2 },
  { name: 'Circuit de Barcelona-Catalunya', country: 'Espagne', theme: 'coastal', style: 'circuit', approxLengthM: 2450, laps: 2 },
  { name: 'Autodromo Enzo e Dino Ferrari · Imola', country: 'Italie', theme: 'alpine', style: 'touge', approxLengthM: 2380, laps: 2 },
  { name: 'Circuit Zandvoort', country: 'Pays-Bas', theme: 'coastal', style: 'drift', approxLengthM: 2150, laps: 2 },
  { name: 'Circuit de la Sarthe · Le Mans', country: 'France', theme: 'harbor', style: 'speed', approxLengthM: 3200, laps: 1 },
];

export function getCircuitMeta(index: number): CircuitCatalogMeta {
  const n = Math.max(1, Math.min(TOTAL_CAR_CIRCUITS, Math.floor(index)));
  if (n <= FAMOUS_CIRCUITS.length) {
    const fc = FAMOUS_CIRCUITS[n - 1];
    return {
      index: n,
      theme: fc.theme,
      style: fc.style,
      nosProfile: fc.style === 'speed' ? 'large' : 'standard',
      name: `${fc.name} (${fc.country})`,
      styleLabel: STYLE_LABELS[fc.style],
      approxLengthM: fc.approxLengthM,
    };
  }
  const theme = CAR_TRACK_ORDER[(n - 1) % CAR_TRACK_ORDER.length];
  const base = TRACK_THEMES[theme];
  const rng = seededRng(n * 4999 + 137);
  const stylePick = n % 5;
  const style: CircuitStyle =
    stylePick === 0
      ? 'speed'
      : stylePick === 1
        ? 'circuit'
        : stylePick === 2
          ? 'drift'
          : theme === 'alpine' || theme === 'summit' || theme === 'forest'
            ? 'touge'
            : 'city_gp';
  const nosProfiles: NosProfile[] = ['small', 'standard', 'large', 'mixed'];
  const nosProfile = nosProfiles[(n + Math.floor(n / 7)) % nosProfiles.length];
  const suffix = CIRCUIT_SUFFIXES[(n * 3 + Math.floor(n / 10)) % CIRCUIT_SUFFIXES.length];
  const baseLen =
    style === 'drift' ? 920 : style === 'speed' ? 2850 : style === 'touge' ? 2050 : style === 'city_gp' ? 1680 : 2150;
  const approxLengthM = Math.round(baseLen * (0.78 + rng() * 0.48));
  return {
    index: n,
    theme,
    style,
    nosProfile,
    name: `${base.name} · ${STYLE_LABELS[style]} ${suffix} #${n}`,
    styleLabel: STYLE_LABELS[style],
    approxLengthM,
  };
}

export function raceTrackSpec(theme: TrackThemeId, level: number, mode: 'car' | 'moto'): TrackThemeSpec {
  const base = TRACK_THEMES[theme];
  const maxN = mode === 'car' ? TOTAL_CAR_CIRCUITS : 100;
  const n = Math.max(1, Math.min(maxN, Math.floor(level)));
  const random = seededRng(n * 7919 + (mode === 'car' ? 12345 : 98765));

  if (mode === 'moto') {
    const layout = MOTO_ROUTES[(n - 1) % 4];
    const city = theme === 'city_night' || theme === 'cyber_ring' || theme === 'harbor';
    const mountain = theme === 'alpine' || theme === 'summit' || theme === 'forest';
    const radius = 392 * (1 + 0.045 * Math.floor((n - 1) / 20));
    const rotation = Math.floor((n - 1) / 4) * 0.123 + 0.47;
    const sx = 1 + (random() - 0.5) * 0.24;
    const sz = 1 + (random() - 0.5) * 0.24;
    const phase = random() * Math.PI * 2;
    const points: TrackThemeSpec['points'] = layout.map(([x, z], i) => {
      const a = (i / layout.length) * Math.PI * 2;
      const px = x * sx + (random() - 0.5) * 0.035;
      const pz = z * sz + (random() - 0.5) * 0.035;
      const h = city
        ? 0.12 + 0.65 * Math.sin(a + phase) ** 2 + 1.4 * Math.sin(2 * a + phase) ** 2
        : 0.4 + (mountain ? 4.8 : 2.8) * (0.5 + 0.5 * Math.sin(2 * a + phase)) + 1.6 * (0.5 + 0.5 * Math.sin(3 * a + phase));
      return [115 + radius * (px * Math.cos(rotation) - pz * Math.sin(rotation)), Math.max(0.05, h), radius * (px * Math.sin(rotation) + pz * Math.cos(rotation))];
    });
    return { ...base, points, raceVariant: n, raceMode: mode, roadWidth: mountain ? 9.8 : 10.8, name: `${base.name} · Moto ${n}` };
  }

  // Car circuits: 500 genuinely distinct non-oval motorsport layouts built from 8 real racing archetypes
  // (long straights, heavy-braking hairpins, left-right chicanes, tight technical loops, sweeping S-curves, progressive Easy -> Expert!)
  const meta = getCircuitMeta(n);
  const city = theme === 'city_night' || theme === 'cyber_ring' || theme === 'harbor' || base.hasBuildings;
  const mountain = theme === 'alpine' || theme === 'summit' || theme === 'forest';
  const style = meta.style;

  // 8 authentic closed-loop normalized track archetypes [x, z] in roughly [-1, 1] (zero boring ovals!)
  const CIRCUIT_ARCHETYPES: number[][][] = [
    // 0: Long Straight + Heavy Braking Hairpin + Chicane (Monza / Baku style — Easy/Fast)
    [
      [-1.00, 0.00], [-0.40, 0.00], [0.25, 0.00], [0.85, 0.00],
      [1.08, 0.14], [1.02, 0.36], [0.76, 0.32], [0.62, 0.56],
      [0.88, 0.78], [0.46, 0.94], [-0.08, 0.72], [-0.28, 0.94],
      [-0.78, 0.88], [-0.94, 0.62], [-0.52, 0.42], [-0.74, 0.22],
      [-1.08, 0.18],
    ],
    // 1: Double Hairpin Switchback Complex (Technical — Hard)
    [
      [-0.98, -0.10], [-0.22, -0.10], [0.55, -0.10], [1.02, -0.10],
      [1.06, 0.14], [0.68, 0.22], [0.36, 0.08], [0.22, 0.30],
      [0.64, 0.42], [0.96, 0.58], [0.76, 0.88], [0.30, 0.72],
      [0.10, 0.96], [-0.34, 0.88], [-0.14, 0.52], [-0.56, 0.44],
      [-0.86, 0.74], [-1.06, 0.48], [-0.74, 0.20], [-1.04, 0.08],
    ],
    // 2: Sweeping S-Curves + Tight Inner Loop (Suzuka-inspired — Medium/Hard)
    [
      [-0.96, -0.24], [-0.38, -0.28], [0.18, -0.08], [0.58, -0.34],
      [0.98, -0.14], [0.92, 0.24], [0.52, 0.16], [0.32, 0.44],
      [0.72, 0.68], [0.52, 0.96], [0.06, 0.82], [-0.18, 0.48],
      [-0.46, 0.78], [-0.88, 0.68], [-0.94, 0.36], [-0.52, 0.22],
      [-0.78, -0.02], [-1.04, -0.08],
    ],
    // 3: High-Speed Club Track with Chicane (Easy / Flowing)
    [
      [-0.95, 0.00], [-0.25, 0.00], [0.45, 0.00], [0.96, 0.10],
      [1.02, 0.44], [0.68, 0.68], [0.22, 0.52], [0.06, 0.82],
      [-0.38, 0.88], [-0.78, 0.66], [-0.98, 0.34],
    ],
    // 4: Tight Hairpin Ladder (Drift / Touge / Expert)
    [
      [-0.96, -0.68], [-0.18, -0.72], [0.58, -0.68], [0.98, -0.48],
      [0.54, -0.26], [-0.08, -0.36], [-0.36, -0.12], [0.24, 0.04],
      [0.86, 0.12], [0.94, 0.40], [0.42, 0.42], [0.16, 0.64],
      [0.64, 0.84], [0.14, 0.98], [-0.46, 0.84], [-0.92, 0.58],
      [-0.58, 0.34], [-0.96, 0.10], [-0.66, -0.24], [-1.02, -0.44],
    ],
    // 5: Asymmetric Grand Prix (Fast back straight + slow technical stadium)
    [
      [-0.94, -0.14], [-0.32, -0.18], [0.36, -0.18], [0.92, -0.18],
      [1.04, 0.08], [0.76, 0.28], [0.92, 0.56], [0.62, 0.86],
      [0.24, 0.72], [0.06, 0.46], [-0.16, 0.74], [-0.54, 0.90],
      [-0.86, 0.64], [-0.58, 0.36], [-0.98, 0.20],
    ],
    // 6: Triple Chicane Sprint (Balanced Left-Right rhythm — Medium)
    [
      [-0.98, 0.00], [-0.36, 0.00], [-0.18, 0.22], [0.16, 0.02],
      [0.54, 0.24], [0.96, 0.06], [1.06, 0.36], [0.80, 0.70],
      [0.36, 0.84], [0.02, 0.54], [-0.28, 0.86], [-0.74, 0.80],
      [-0.96, 0.48], [-0.64, 0.28], [-1.02, 0.20],
    ],
    // 7: Ultra-Tight Technical Loop & Hairpin Circuit (Expert)
    [
      [-0.98, -0.32], [-0.24, -0.36], [0.46, -0.34], [0.94, -0.18],
      [0.72, 0.06], [0.98, 0.32], [0.68, 0.56], [0.42, 0.30],
      [0.18, 0.62], [0.38, 0.92], [-0.12, 0.98], [-0.38, 0.66],
      [-0.14, 0.34], [-0.58, 0.38], [-0.88, 0.70], [-1.04, 0.38],
      [-0.70, 0.14], [-1.04, -0.06],
    ],
  ];

  // Pick archetype scaled by circuit index & style so easy/flowing and hard/hairpin circuits both shine
  const archPool =
    style === 'drift'
      ? [4, 7, 1, 2]
      : style === 'touge'
        ? [4, 1, 7, 2]
        : style === 'speed'
          ? [0, 3, 5, 6]
          : n <= 20
            ? [3, 0, 6, 5, 2, 1, 4, 7]
            : [0, 1, 2, 3, 4, 5, 6, 7];
  const baseShape = CIRCUIT_ARCHETYPES[archPool[(n + Math.floor(n / 8)) % archPool.length]];

  const baseRadius =
    style === 'drift'
      ? 210 + random() * 90
      : style === 'speed'
        ? 440 + random() * 140
        : style === 'city_gp'
          ? 310 + random() * 115
          : style === 'touge'
            ? 320 + random() * 125
            : 340 + random() * 135;

  const stretchX = style === 'speed' ? 1.18 + random() * 0.25 : 0.92 + random() * 0.32;
  const stretchZ = style === 'speed' ? 0.86 + random() * 0.20 : 0.92 + random() * 0.32;
  const flipX = random() < 0.5 ? -1 : 1;
  const flipZ = random() < 0.5 ? -1 : 1;
  const rot = random() * Math.PI * 2;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const elevPhase = random() * Math.PI * 2;
  const elevAmp = style === 'drift' || style === 'speed' ? 0.75 + random() * 1.2 : mountain ? 3.8 + random() * 4.2 : 1.3 + random() * 2.2;

  const points: TrackThemeSpec['points'] = [];
  const total = baseShape.length;
  for (let i = 0; i < total; i++) {
    const theta = (i / total) * Math.PI * 2;
    const jitterX = (random() - 0.5) * 0.06;
    const jitterZ = (random() - 0.5) * 0.06;
    const lx = (baseShape[i][0] * flipX + jitterX) * baseRadius * stretchX;
    const lz = (baseShape[i][1] * flipZ + jitterZ) * baseRadius * stretchZ;
    const wx = 115 + lx * cosR - lz * sinR;
    const wz = lx * sinR + lz * cosR;
    const hasBridge = style === 'city_gp' || style === 'speed';
    const bridgeLift = hasBridge && theta > Math.PI * 0.7 && theta < Math.PI * 1.16
      ? Math.pow(Math.sin(((theta - Math.PI * 0.7) / (Math.PI * 0.46)) * Math.PI), 1.4) * 12.5
      : 0;
    const h = city
      ? 0.08 + Math.min(1.4, elevAmp * 0.35) * (0.5 + 0.5 * Math.sin(2 * theta + elevPhase)) + bridgeLift
      : 0.15 + elevAmp * (0.5 + 0.5 * Math.sin(2 * theta + elevPhase)) + (style === 'touge' ? 1.8 * Math.sin(3 * theta + elevPhase) ** 2 : 0) + bridgeLift * 0.65;
    points.push([wx, Math.max(0.05, h), wz]);
  }

  const dedicatedCircuit = style === 'circuit' || style === 'speed';
  const roadWidth =
    style === 'drift' ? 17.5 + random() * 3.0 : style === 'speed' ? 15.8 + random() * 2.4 : city && !dedicatedCircuit ? 13.6 + random() * 2.2 : 14.5 + random() * 2.5;

  return {
    ...base,
    points,
    raceVariant: n,
    raceMode: mode,
    roadWidth,
    hasBuildings: dedicatedCircuit ? false : base.hasBuildings,
    name: meta.name,
    circuitStyle: style,
    nosProfile: meta.nosProfile,
    circuitIndex: n,
    sandIntensity: style === 'drift' ? 1.0 : theme === 'desert' ? 0.9 : 0.45,
  };
}

export interface TrackObstacle {
  x: number;
  z: number;
  y: number;
  radius: number;
  kind: 'tree' | 'rock' | 'lamp' | 'building';
  halfX?: number;
  halfZ?: number;
  angle?: number;
  height?: number;
}

export function obstacleContact(p: THREE.Vector3, o: TrackObstacle, pad: number) {
  if (p.y > o.y + (o.height ?? 3.5) + 0.2 || p.y + 1.5 < o.y) return null;
  const dx = p.x - o.x;
  const dz = p.z - o.z;
  if (o.halfX !== undefined && o.halfZ !== undefined) {
    const c = Math.cos(o.angle ?? 0);
    const s = Math.sin(o.angle ?? 0);
    const x = c * dx - s * dz;
    const z = s * dx + c * dz;
    const hx = o.halfX + pad;
    const hz = o.halfZ + pad;
    if (Math.abs(x) >= hx || Math.abs(z) >= hz) return null;
    const px = hx - Math.abs(x);
    const pz = hz - Math.abs(z);
    const nx = px < pz ? Math.sign(x) || 1 : 0;
    const nz = px < pz ? 0 : Math.sign(z) || 1;
    const amount = Math.min(px, pz) + 0.035;
    return { nx: c * nx + s * nz, nz: -s * nx + c * nz, x: p.x + (c * nx + s * nz) * amount, z: p.z + (-s * nx + c * nz) * amount };
  }
  const r = o.radius + pad;
  const d = Math.hypot(dx, dz);
  if (d >= r) return null;
  const nx = d > 0.001 ? dx / d : 1;
  const nz = d > 0.001 ? dz / d : 0;
  return { nx, nz, x: o.x + nx * (r + 0.05), z: o.z + nz * (r + 0.05) };
}

export interface BuiltSplineTrack {
  spec: TrackThemeSpec;
  curve: THREE.CatmullRomCurve3;
  length: number;
  group: THREE.Group;
  roadHalfWidth: number;
  roadMaterial: THREE.MeshStandardMaterial;
  obstacles: TrackObstacle[];
  samples: Array<{
    u: number;
    pos: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
  }>;
  getFrameAtU: (u: number) => {
    pos: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
  };
  projectToTrack: (worldPos: THREE.Vector3, hintU?: number) => {
    u: number;
    lateral: number;
    distSq: number;
    pos: THREE.Vector3;
    tangent: THREE.Vector3;
    right: THREE.Vector3;
  };
  surfaceHeight: (centerY: number, lateral: number, x?: number, z?: number) => number;
  bridgeWidth: (centerY: number) => number | null;
  isSandAtU: (u: number) => boolean;
  updateDecor?: (dt: number, elapsed: number, playerPos?: THREE.Vector3, playerSpeed?: number) => void;
  svgPath: string;
  worldToMap: (x: number, z: number) => [number, number];
}

export function buildSplineTrack(
  spec: TrackThemeSpec,
  anisotropy: number,
  isAlive: () => boolean,
  isSoftwareGl: boolean,
): BuiltSplineTrack {
  const vectors = spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vectors, true, spec.raceMode ? 'centripetal' : 'catmullrom', 0.45);
  if (spec.raceMode) curve.arcLengthDivisions = 2400;
  const length = curve.getLength();
  const roadHalfWidth = spec.roadWidth / 2;
  const urbanRace = !!spec.raceMode && (spec.id === 'city_night' || spec.id === 'cyber_ring' || spec.id === 'harbor');
  const terrainY = urbanRace ? -0.38 : -4.2;

  const group = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  const sampleCount = spec.raceMode ? Math.max(900, Math.ceil(length / 2.5)) : 460;
  const samples: BuiltSplineTrack['samples'] = [];
  for (let i = 0; i < sampleCount; i++) {
    const u = i / sampleCount;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    samples.push({ u, pos, tangent, right });
  }

  const segs = spec.raceMode ? sampleCount : 380;
  const roadPos: number[] = [];
  const roadUv: number[] = [];
  const roadIdx: number[] = [];
  const shoulderPos: number[] = [];
  const shoulderUv: number[] = [];
  const shoulderIdx: number[] = [];
  const obstacles: TrackObstacle[] = [];
  const shoulderW = 28;

  const deckBlend = (y: number) => (spec.raceMode ? THREE.MathUtils.smoothstep(y, 5.2, 7.6) : 0);
  const widthAt = (y: number) => THREE.MathUtils.lerp(shoulderW, 2.2, deckBlend(y));
  const outerHeight = (y: number) => THREE.MathUtils.lerp(terrainY, y - 0.35, deckBlend(y));
  const bridgeWidth = (y: number) => (spec.raceMode && y >= 6.8 ? roadHalfWidth + 1.55 : null);

  const mountainous = !!spec.raceMode && (spec.id === 'alpine' || spec.id === 'summit' || spec.id === 'forest' || spec.id === 'desert');
  const terrainAt = (x: number, z: number) => {
    if (!mountainous) return terrainY;
    let dist = Infinity;
    for (let i = 0; i < sampleCount; i += 8) {
      const p = samples[i].pos;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < dist) dist = d;
    }
    const rise = THREE.MathUtils.smoothstep(Math.sqrt(dist), roadHalfWidth + 36, roadHalfWidth + 145);
    const noise = 0.52 + 0.20 * Math.sin(x * 0.012 + Math.cos(z * 0.009)) + 0.18 * Math.cos(z * 0.013 + x * 0.006);
    return terrainY + rise * (spec.id === 'desert' ? 28 : 39) * noise;
  };

  const sandFactorAtU = (u: number) => {
    const nu = ((u % 1) + 1) % 1;
    const isDrift = spec.circuitStyle === 'drift';
    const z1 = THREE.MathUtils.smoothstep(nu, 0.14, 0.18) * (1 - THREE.MathUtils.smoothstep(nu, isDrift ? 0.34 : 0.27, isDrift ? 0.38 : 0.30));
    const z2 = THREE.MathUtils.smoothstep(nu, 0.56, 0.60) * (1 - THREE.MathUtils.smoothstep(nu, isDrift ? 0.78 : 0.71, isDrift ? 0.82 : 0.74));
    const z3 = isDrift ? THREE.MathUtils.smoothstep(nu, 0.86, 0.89) * (1 - THREE.MathUtils.smoothstep(nu, 0.94, 0.97)) : 0;
    return Math.max(z1, z2, z3) * (spec.sandIntensity ?? 1);
  };
  const isSandAtU = (u: number) => sandFactorAtU(u) > 0.35;

  const APRON_W = 2.6; // Flat flush verge beside road edge so tires NEVER sink on shoulders!
  const isUrban = !!spec.hasBuildings || spec.id === 'city_night' || spec.id === 'cyber_ring' || spec.id === 'harbor';
  const surfaceHeight = (centerY: number, lateral: number, x?: number, z?: number) => {
    const d = Math.abs(lateral) - roadHalfWidth;
    if (d <= 0.15) return centerY + 0.04;
    if (d <= APRON_W) return centerY + 0.036;
    const width = widthAt(centerY);
    if (d >= width) return x !== undefined && z !== undefined ? terrainAt(x, z) : terrainY;
    // Exact linear interpolation matching the rendered shoulder triangles!
    const t = (d - APRON_W) / Math.max(0.5, width - APRON_W);
    const y = THREE.MathUtils.lerp(centerY + 0.036, outerHeight(centerY), t);
    return isUrban && d >= 0.55 && d <= 4.0 ? Math.max(y, centerY + 0.045) : y;
  };

  const roadColors: number[] = [];
  const asphaltCol = new THREE.Color(urbanRace ? 0x7c828c : 0x8f96a0);
  const sandCol = new THREE.Color(0xe6c17e);
  const tmpCol = new THREE.Color();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = curve.getPointAt(u % 1);
    const tan = curve.getTangentAt(u % 1).normalize();
    const r = new THREE.Vector3().crossVectors(tan, up).normalize();

    const pL = p.clone().addScaledVector(r, -roadHalfWidth);
    const pR = p.clone().addScaledVector(r, roadHalfWidth);
    roadPos.push(pL.x, pL.y + 0.04, pL.z, pR.x, pR.y + 0.04, pR.z);
    roadUv.push(0, u * (length / (spec.raceMode ? 10 : 18)), 1, u * (length / (spec.raceMode ? 10 : 18)));
    const sf = sandFactorAtU(u);
    tmpCol.copy(asphaltCol).lerp(sandCol, sf);
    roadColors.push(tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b);

    const localShoulder = spec.raceMode ? widthAt(p.y) : shoulderW;
    const apron = Math.min(APRON_W, localShoulder * 0.45);
    const pLApron = p.clone().addScaledVector(r, -roadHalfWidth - apron);
    const pRApron = p.clone().addScaledVector(r, roadHalfWidth + apron);
    const sLOuter = p.clone().addScaledVector(r, -roadHalfWidth - localShoulder);
    const sROuter = p.clone().addScaledVector(r, roadHalfWidth + localShoulder);
    const yOut = spec.raceMode ? outerHeight(p.y) : Math.min(-3.8, p.y - 0.65);
    // 6 vertices per cross-section: outerL, apronL, roadEdgeL, roadEdgeR, apronR, outerR
    shoulderPos.push(
      sLOuter.x, yOut, sLOuter.z,
      pLApron.x, p.y + 0.034, pLApron.z,
      pL.x, pL.y + 0.034, pL.z,
      pR.x, pR.y + 0.034, pR.z,
      pRApron.x, p.y + 0.034, pRApron.z,
      sROuter.x, yOut, sROuter.z,
    );
    const sv = u * (length / 26);
    shoulderUv.push(0, sv, 0.25, sv, 0.5, sv, 0.5, sv, 0.75, sv, 1, sv);

    if (i < segs) {
      const b = i * 2;
      roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      const sb = i * 6;
      // Left outer-to-apron & apron-to-road
      shoulderIdx.push(sb, sb + 1, sb + 6, sb + 1, sb + 7, sb + 6);
      shoulderIdx.push(sb + 1, sb + 2, sb + 7, sb + 2, sb + 8, sb + 7);
      // Right road-to-apron & apron-to-outer
      shoulderIdx.push(sb + 3, sb + 4, sb + 9, sb + 4, sb + 10, sb + 9);
      shoulderIdx.push(sb + 4, sb + 5, sb + 10, sb + 5, sb + 11, sb + 10);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
  roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(roadColors, 3));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();
  const roadMat = createPbrMaterial('asphalt', {
    repeatX: 5,
    repeatY: 5,
    normalScale: 0.68,
    fallbackColor: 0x3b4048,
    tint: 0xffffff,
    roughness: 0.86,
    metalness: 0.08,
    anisotropy,
    isAlive,
  });
  roadMat.vertexColors = true;
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const markCanvas = document.createElement('canvas');
  markCanvas.width = 256;
  markCanvas.height = 512;
  const mg = markCanvas.getContext('2d')!;
  mg.clearRect(0, 0, 256, 512);
  const grooveGrad = mg.createLinearGradient(0, 0, 256, 0);
  grooveGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  grooveGrad.addColorStop(0.24, 'rgba(0,0,0,0.22)');
  grooveGrad.addColorStop(0.36, 'rgba(0,0,0,0.06)');
  grooveGrad.addColorStop(0.64, 'rgba(0,0,0,0.06)');
  grooveGrad.addColorStop(0.76, 'rgba(0,0,0,0.22)');
  grooveGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  mg.fillStyle = grooveGrad;
  mg.fillRect(0, 0, 256, 512);
  mg.fillStyle = 'rgba(248,250,252,0.92)';
  mg.fillRect(5, 0, 4, 512);
  mg.fillRect(247, 0, 4, 512);
  mg.fillStyle = !spec.raceMode && (spec.id === 'city_night' || spec.id === 'cyber_ring') ? 'rgba(56,189,248,0.92)' : 'rgba(248,250,252,0.92)';
  mg.fillRect(126, 30, 4, 220);
  const markTex = new THREE.CanvasTexture(markCanvas);
  markTex.colorSpace = THREE.SRGBColorSpace;
  markTex.wrapS = THREE.ClampToEdgeWrapping;
  markTex.wrapT = THREE.RepeatWrapping;
  markTex.anisotropy = anisotropy;
  const markMat = new THREE.MeshBasicMaterial({
    map: markTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const markMesh = new THREE.Mesh(roadGeo, markMat);
  markMesh.position.y = 0.008;
  group.add(markMesh);

  const shoulderGeo = new THREE.BufferGeometry();
  shoulderGeo.setAttribute('position', new THREE.Float32BufferAttribute(shoulderPos, 3));
  shoulderGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shoulderUv, 2));
  shoulderGeo.setIndex(shoulderIdx);
  shoulderGeo.computeVertexNormals();
  const shoulderMat = createPbrMaterial(spec.shoulderPbr, {
    repeatX: 2,
    repeatY: 1,
    normalScale: 0.8,
    fallbackColor: spec.shoulderTint,
    tint: spec.shoulderTint,
    roughness: 0.94,
    metalness: 0.02,
    anisotropy,
    isAlive,
  });
  const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulderMesh.receiveShadow = true;
  group.add(shoulderMesh);

  if (spec.raceMode) {
    const concrete = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.86 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.72 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const beam = new THREE.BoxGeometry(1, 1, 1);
    const addBeam = (a: THREE.Vector3, b: THREE.Vector3, width: number, mat: THREE.Material) => {
      const len = a.distanceTo(b);
      if (len < 0.05) return;
      const mesh = new THREE.Mesh(beam, mat);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.scale.set(width, len, width);
      mesh.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    const step = Math.max(1, Math.round((sampleCount * 10) / length));
    let pierCounter = 0;
    for (let i = 0; i < sampleCount; i += step) {
      const a = samples[i];
      const b = samples[(i + step) % sampleCount];
      if (a.pos.y < 6.4 && b.pos.y < 6.4) continue;
      // Solid concrete deck underside slab so the bridge has realistic thickness
      const deckA = a.pos.clone().addScaledVector(up, -0.58);
      const deckB = b.pos.clone().addScaledVector(up, -0.58);
      const deckMesh = new THREE.Mesh(beam, concrete);
      deckMesh.position.copy(deckA).add(deckB).multiplyScalar(0.5);
      deckMesh.scale.set((roadHalfWidth + 1.5) * 2, 1.15, deckA.distanceTo(deckB) + 0.35);
      deckMesh.rotation.y = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z);
      group.add(deckMesh);

      for (const side of [-1, 1]) {
        const x = a.pos.clone().addScaledVector(a.right, side * (roadHalfWidth + 1.45));
        const y = b.pos.clone().addScaledVector(b.right, side * (roadHalfWidth + 1.45));
        // Concrete parapet curb + upper steel guardrail
        addBeam(x.clone().addScaledVector(up, 0.45), y.clone().addScaledVector(up, 0.45), 0.44, concrete);
        addBeam(x.clone().addScaledVector(up, 1.18), y.clone().addScaledVector(up, 1.18), 0.18, steel);
        addBeam(x.clone().addScaledVector(up, 0.1), x.clone().addScaledVector(up, 1.25), 0.18, steel);
        // Suspension arch / overhead truss posts + bridge lights
        if (pierCounter % 3 === 0) {
          addBeam(x.clone().addScaledVector(up, 1.2), x.clone().addScaledVector(up, 5.2), 0.22, steel);
          const bulb = new THREE.Mesh(beam, lampMat);
          bulb.position.copy(x).addScaledVector(up, 5.2).addScaledVector(a.right, -side * 0.6);
          bulb.scale.set(0.95, 0.16, 0.28);
          group.add(bulb);
        }
      }
      // Twin concrete support piers anchored strictly BELOW terrainY so bridge never floats!
      if (pierCounter % 3 === 0) {
        for (const side of [-0.55, 0.55]) {
          const top = a.pos.clone().addScaledVector(a.right, side * roadHalfWidth).addScaledVector(up, -0.8);
          const bottom = top.clone();
          bottom.y = terrainY - 2.5;
          addBeam(bottom, top, 1.65, concrete);
        }
        // Crosshead girder beam beneath deck
        const leftTop = a.pos.clone().addScaledVector(a.right, -(roadHalfWidth + 0.6)).addScaledVector(up, -1.1);
        const rightTop = a.pos.clone().addScaledVector(a.right, roadHalfWidth + 0.6).addScaledVector(up, -1.1);
        addBeam(leftTop, rightTop, 1.25, concrete);
      }
      pierCounter++;
    }
  }

  const groundMat = createPbrMaterial(spec.groundPbr, {
    repeatX: 28,
    repeatY: 28,
    normalScale: 1.0,
    fallbackColor: spec.groundTint,
    tint: spec.groundTint,
    roughness: 0.95,
    anisotropy,
    isAlive,
  });
  const groundGeometry = new THREE.PlaneGeometry(spec.raceMode ? 2500 : 1800, spec.raceMode ? 2500 : 1800, mountainous ? 120 : 1, mountainous ? 120 : 1);
  if (mountainous) {
    groundGeometry.rotateX(-Math.PI / 2);
    const a = groundGeometry.getAttribute('position');
    for (let i = 0; i < a.count; i++) a.setY(i, terrainAt(a.getX(i), a.getZ(i)));
    groundGeometry.computeVertexNormals();
  }
  const ground = new THREE.Mesh(groundGeometry, groundMat);
  if (!mountainous) {
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = terrainY;
  }
  ground.receiveShadow = true;
  group.add(ground);

  if (spec.id === 'coastal' || spec.hasSea) {
    const seaMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f7fb8,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1500, 900), seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(spec.raceMode ? 1370 : 580, -2.0, 0);
    group.add(sea);
  }

  const mountainRing = buildOrganicMountainRing({
    innerRadius: spec.raceMode ? 720 : spec.id === 'city_night' || spec.id === 'cyber_ring' ? 395 : 375,
    outerRadius: spec.raceMode ? 1050 : spec.id === 'city_night' || spec.id === 'cyber_ring' ? 680 : 660,
    maxHeight: spec.id === 'city_night' || spec.id === 'cyber_ring' ? 48 : spec.id === 'alpine' || spec.id === 'summit' ? 145 : spec.id === 'desert' ? 98 : 82,
    centerX: 115,
    centerZ: 0,
    baseY: -4.2,
    segmentsRadial: isSoftwareGl ? 64 : 112,
    segmentsRing: isSoftwareGl ? 10 : 18,
    seed: spec.raceMode ? spec.raceVariant! * 31 + (spec.raceMode === 'moto' ? 5000 : 0) : 11,
    theme: spec.id === 'city_night' || spec.id === 'cyber_ring' ? 'city' : spec.id === 'forest' || spec.id === 'summit' ? 'alpine' : spec.id === 'harbor' ? 'coastal' : spec.id,
    pbr: spec.mountainPbr,
    anisotropy,
    isAlive,
  });
  group.add(mountainRing);

  const isNightCity = spec.id === 'city_night' || spec.id === 'cyber_ring';
  if (spec.landmark) {
    if (spec.landmark === 'eiffel') {
      const ironMat = new THREE.MeshStandardMaterial({ color: 0x6b5a4e, metalness: 0.55, roughness: 0.55 });
      const tower = new THREE.Group();
      const baseLegGeo = new THREE.CylinderGeometry(3, 8, 52, 4);
      for (const [lx, lz] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) {
        const leg = new THREE.Mesh(baseLegGeo, ironMat);
        leg.position.set(lx * 0.72, 24, lz * 0.72);
        leg.rotation.z = lx > 0 ? 0.19 : -0.19;
        leg.rotation.x = lz > 0 ? -0.19 : 0.19;
        tower.add(leg);
      }
      const deck1 = new THREE.Mesh(new THREE.BoxGeometry(26, 4.5, 26), ironMat);
      deck1.position.y = 46;
      const midShaft = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 11.5, 58, 4), ironMat);
      midShaft.position.y = 75;
      midShaft.rotation.y = Math.PI / 4;
      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(14, 3.5, 14), ironMat);
      deck2.position.y = 102;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 6.2, 68, 4), ironMat);
      spire.position.y = 136;
      spire.rotation.y = Math.PI / 4;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
      beacon.position.y = 172;
      tower.add(deck1, midShaft, deck2, spire, beacon);
      tower.position.set(125, -4, -35);
      group.add(tower);
    } else if (spec.landmark === 'tokyo_tower') {
      const redMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.45, metalness: 0.35 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.3 });
      const t = new THREE.Group();
      t.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(9, 22, 62, 4), redMat), { position: new THREE.Vector3(0, 30, 0) }));
      t.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(22, 6, 22), whiteMat), { position: new THREE.Vector3(0, 62, 0) }));
      t.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(5, 9, 55, 4), whiteMat), { position: new THREE.Vector3(0, 92, 0) }));
      t.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 4.5, 48, 4), redMat), { position: new THREE.Vector3(0, 142, 0) }));
      t.position.set(125, -4, 0);
      group.add(t);
    } else if (spec.landmark === 'atomium') {
      // Belgique · Atomium (9 gleaming stainless spheres + connecting diagonal steel tubes)
      const chrome = new THREE.MeshStandardMaterial({ color: 0xdbe4ec, metalness: 0.94, roughness: 0.14 });
      const atom = new THREE.Group();
      const sGeo = new THREE.SphereGeometry(12, 22, 16);
      const pts: [number, number, number][] = [
        [0, 58, 0],
        [0, 12, 0],
        [0, 104, 0],
        [34, 40, 20],
        [-34, 40, 20],
        [0, 40, -38],
        [34, 78, -20],
        [-34, 78, -20],
        [0, 78, 38],
      ];
      pts.forEach(([x, y, z]) => {
        const sp = new THREE.Mesh(sGeo, chrome);
        sp.position.set(x, y, z);
        atom.add(sp);
      });
      const addTube = (a: [number, number, number], b: [number, number, number]) => {
        const va = new THREE.Vector3(...a);
        const vb = new THREE.Vector3(...b);
        const d = vb.clone().sub(va);
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, d.length(), 12), chrome);
        tube.position.copy(va).addScaledVector(d, 0.5);
        tube.quaternion.setFromUnitVectors(up, d.normalize());
        atom.add(tube);
      };
      addTube(pts[1], pts[2]);
      for (let i = 3; i < pts.length; i++) addTube(pts[0], pts[i]);
      addTube(pts[3], pts[4]);
      addTube(pts[4], pts[5]);
      addTube(pts[5], pts[3]);
      addTube(pts[6], pts[7]);
      addTube(pts[7], pts[8]);
      addTube(pts[8], pts[6]);
      for (const i of [3, 4, 5]) addTube(pts[1], pts[i]);
      for (const i of [6, 7, 8]) addTube(pts[2], pts[i]);
      atom.position.set(125, -4, -10);
      group.add(atom);
    } else if (spec.landmark === 'pisa') {
      // Italie · Tour de Pise (tilted white marble tower with tiered colonnade rings)
      const marble = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.42, metalness: 0.08 });
      const archDark = new THREE.MeshStandardMaterial({ color: 0x6b6760, roughness: 0.78 });
      const pisa = new THREE.Group();
      for (let tier = 0; tier < 7; tier++) {
        const r = tier === 6 ? 9.5 : 13.5 - tier * 0.15;
        const h = tier === 0 ? 18 : 11;
        const y = tier === 0 ? 9 : 18 + (tier - 1) * 11 + 5.5;
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), marble);
        drum.position.y = y;
        pisa.add(drum);
        const cornice = new THREE.Mesh(new THREE.TorusGeometry(r + 0.7, 0.75, 8, 28), archDark);
        cornice.rotation.x = Math.PI / 2;
        cornice.position.y = y + h * 0.5;
        pisa.add(cornice);
      }
      pisa.rotation.z = -0.14; // Authentic famous lean!
      pisa.position.set(125, -4, -15);
      group.add(pisa);
    } else if (spec.landmark === 'great_wall') {
      // Chine · Grande Muraille de Chine (winding crenellated stone rampart + square watchtowers)
      const stone = new THREE.MeshStandardMaterial({ color: 0xb9aa96, roughness: 0.88 });
      const darkStone = new THREE.MeshStandardMaterial({ color: 0x7c6f60, roughness: 0.92 });
      const wallGroup = new THREE.Group();
      for (let i = 0; i < 16; i++) {
        const t = (i - 7.5) * 44;
        const wz = -110 + Math.sin(i * 0.55) * 32;
        const wy = 4 + Math.abs(Math.cos(i * 0.4)) * 18;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(46, wy + 18, 12), stone);
        seg.position.set(115 + t, (wy + 18) * 0.5 - 4, wz);
        seg.rotation.y = Math.cos(i * 0.55) * 0.25;
        wallGroup.add(seg);
        if (i % 3 === 0) {
          const tower = new THREE.Mesh(new THREE.BoxGeometry(20, wy + 34, 20), darkStone);
          tower.position.set(115 + t, (wy + 34) * 0.5 - 4, wz);
          wallGroup.add(tower);
        }
      }
      group.add(wallGroup);
    } else if (spec.landmark === 'sagrada') {
      // Espagne · Cathédrale / Sagrada spires
      const sand = new THREE.MeshStandardMaterial({ color: 0xd4b08a, roughness: 0.72 });
      const trim = new THREE.MeshStandardMaterial({ color: 0x8f6b47, roughness: 0.65 });
      const sag = new THREE.Group();
      sag.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(58, 34, 34), sand), { position: new THREE.Vector3(0, 17, 0) }));
      for (const [sx, sz, h] of [[-22, -10, 96], [-8, -10, 114], [8, -10, 114], [22, -10, 96], [0, 8, 138]]) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 5.2, h, 8), sand);
        spire.position.set(sx, 26 + h * 0.5, sz);
        sag.add(spire);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 8), trim);
        cap.position.set(sx, 26 + h + 4, sz);
        sag.add(cap);
      }
      sag.position.set(125, -4, -10);
      group.add(sag);
    } else if (spec.landmark === 'london_skyline') {
      // Royaume-Uni · Big Ben + Grande Roue
      const stone = new THREE.MeshStandardMaterial({ color: 0xc2b299, roughness: 0.72 });
      const roof = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.5 });
      const clock = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.28 });
      const bigBen = new THREE.Group();
      bigBen.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(16, 108, 16), stone), { position: new THREE.Vector3(0, 54, 0) }));
      bigBen.add(Object.assign(new THREE.Mesh(new THREE.ConeGeometry(12, 32, 4), roof), { position: new THREE.Vector3(0, 124, 0), rotation: new THREE.Euler(0, Math.PI / 4, 0) }));
      for (const [dx, dz, ry] of [[0, 8.2, 0], [0, -8.2, 0], [8.2, 0, Math.PI / 2], [-8.2, 0, Math.PI / 2]]) {
        const face = new THREE.Mesh(new THREE.CircleGeometry(5.2, 18), clock);
        face.position.set(dx, 92, dz);
        face.rotation.y = ry;
        bigBen.add(face);
      }
      bigBen.position.set(95, -4, -15);
      group.add(bigBen);
      const eye = new THREE.Mesh(new THREE.TorusGeometry(42, 2.2, 10, 36), wheelMat);
      eye.position.set(175, 48, 25);
      group.add(eye);
    }
  }

  // Start/finish checkered line & base gantry (RacingGame augments with animated 5-light start sequence!)
  const startP = curve.getPointAt(0);
  const startT = curve.getTangentAt(0).normalize();
  const gantry = new THREE.Group();
  gantry.position.copy(startP);
  gantry.rotation.y = Math.atan2(startT.x, startT.z);

  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.72, roughness: 0.28 });
  const pillarGeo = new THREE.BoxGeometry(0.9, 9.2, 0.9);
  const pL = new THREE.Mesh(pillarGeo, gantryMat);
  pL.position.set(-roadHalfWidth - 1.8, 4.6, 0);
  pL.castShadow = !isSoftwareGl;
  const pR = pL.clone();
  pR.position.x = roadHalfWidth + 1.8;
  const bannerGeo = new THREE.BoxGeometry((roadHalfWidth + 2.2) * 2, 1.9, 1.1);
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0x0066ff,
    emissive: 0x0077ff,
    emissiveIntensity: 0.7,
    metalness: 0.3,
    roughness: 0.25,
  });
  if (spec.raceMode) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#0e1b2d';
    g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#28a9ff';
    g.fillRect(0, 0, 1024, 7);
    g.fillRect(0, 121, 1024, 7);
    g.fillStyle = '#ffffff';
    g.font = 'bold 58px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(spec.raceMode === 'car' ? 'BUZZ MOTORSPORT' : 'BUZZ MOTO RACING', 512, 65);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    bannerMat.map = t;
    bannerMat.color.set(0xffffff);
    bannerMat.emissive.set(0x10213d);
  }
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.y = 8.4;
  gantry.add(pL, pR, banner);

  const chkCanvas = document.createElement('canvas');
  chkCanvas.width = 256;
  chkCanvas.height = 64;
  const ctx2 = chkCanvas.getContext('2d')!;
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 4; y++) {
      ctx2.fillStyle = (x + y) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx2.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  const chkTex = new THREE.CanvasTexture(chkCanvas);
  chkTex.colorSpace = THREE.SRGBColorSpace;
  const lineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.roadWidth - 0.5, 3.2),
    new THREE.MeshStandardMaterial({ map: chkTex, roughness: 0.7 }),
  );
  lineMesh.rotation.x = -Math.PI / 2;
  lineMesh.position.y = 0.08;
  gantry.add(lineMesh);
  group.add(gantry);

  let cityController: RaceCityController | null = null;
  if (spec.raceMode) {
    const dedicatedCircuit = spec.circuitStyle === 'circuit' || spec.circuitStyle === 'speed';
    const urban = !dedicatedCircuit && (spec.hasBuildings || spec.id === 'city_night' || spec.id === 'cyber_ring' || spec.id === 'harbor');
    const dummy = new THREE.Object3D();
    const matrix = (x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      return dummy.matrix;
    };
    if (urban) {
      cityController = buildRaceCity(group, samples, length, roadHalfWidth, spec.raceVariant ?? 0, isNightCity, terrainY, surfaceHeight, obstacles, isAlive, isSoftwareGl);
    } else {
      // Starting gantry 5 red FIA lights
      const lightBarGeo = new THREE.BoxGeometry(5.6, 0.95, 0.45);
      const lightBarMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.65 });
      const lightBar = new THREE.Mesh(lightBarGeo, lightBarMat);
      lightBar.position.set(0, 6.75, 0.45);
      gantry.add(lightBar);
      const bulbGeo = new THREE.CircleGeometry(0.26, 12);
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      for (let li = 0; li < 5; li++) {
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(-1.9 + li * 0.95, 6.75, 0.69);
        gantry.add(bulb);
      }

      if (dedicatedCircuit) {
        // Dedicated Grand Prix motorsport infrastructure: pit lane building, covered grandstands with spectators, sponsor boards & tire barriers!
        const startR = new THREE.Vector3().crossVectors(startT, up).normalize();
        const startYaw = Math.atan2(startT.x, startT.z);
        const concreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85, metalness: 0.08 });
        const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.72 });
        const pitDoorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.48 });
        const accentMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.38, metalness: 0.3 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.25 });
        const crowdPalette = [0xe11d48, 0x2563eb, 0xfacc15, 0x10b981, 0xf8fafc, 0xf97316, 0x7c3aed];

        // Pit Lane Building with 8 garage bays (right side of main straight)
        const pitGroup = new THREE.Group();
        const pitLen = 68;
        const pitBase = new THREE.Mesh(new THREE.BoxGeometry(10, 6.4, pitLen), concreteMat);
        pitBase.position.y = 3.2;
        const pitRoof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.7, pitLen + 2), roofMat);
        pitRoof.position.set(-0.6, 6.75, 0);
        const pitStripe = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.45, pitLen + 2.1), accentMat);
        pitStripe.position.set(-0.6, 6.25, 0);
        pitGroup.add(pitBase, pitRoof, pitStripe);
        // Garage doors facing track + hospitality glass upper deck
        for (let b = 0; b < 8; b++) {
          const bz = -pitLen * 0.42 + b * (pitLen * 0.84 / 7);
          const door = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.1, 6.2), pitDoorMat);
          door.position.set(-5.05, 1.55, bz);
          pitGroup.add(door);
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.4, 5.4), darkMetalMat);
          win.position.set(-5.05, 4.8, bz);
          pitGroup.add(win);
        }
        // Pit lane apron + concrete pit wall
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(8.5, pitLen + 26), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(-9.2, 0.05, 0);
        const pitWall = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, pitLen + 14), concreteMat);
        pitWall.position.set(-13.2, 0.58, 0);
        pitGroup.add(apron, pitWall);
        const pitPos = startP.clone().addScaledVector(startR, roadHalfWidth + 14.5);
        pitPos.y = surfaceHeight(startP.y, roadHalfWidth + 14.5);
        pitGroup.position.copy(pitPos);
        pitGroup.rotation.y = startYaw + Math.PI;
        group.add(pitGroup);

        // Covered Main Spectator Grandstand (left side of main straight) + secondary corner grandstands
        const buildGrandstand = (center: THREE.Vector3, yaw: number, standLen: number, tiers = 6) => {
          const gs = new THREE.Group();
          gs.position.copy(center);
          gs.rotation.y = yaw;
          for (let t = 0; t < tiers; t++) {
            const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, standLen), concreteMat);
            step.position.set(-t * 1.35, 0.55 + t * 0.72, 0);
            gs.add(step);
            // Spectator color dots seated along each tier
            const seatCount = Math.floor(standLen / 1.9);
            for (let s = 0; s < seatCount; s++) {
              if ((s + t * 3) % 4 === 0) continue;
              const col = crowdPalette[(s * 7 + t * 3) % crowdPalette.length];
              const specDot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.45), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }));
              specDot.position.set(-t * 1.35, 1.25 + t * 0.72, -standLen * 0.47 + (s / Math.max(1, seatCount - 1)) * standLen * 0.94);
              gs.add(specDot);
            }
          }
          // Canopy roof & steel support columns
          const roof = new THREE.Mesh(new THREE.BoxGeometry(tiers * 1.55 + 1.5, 0.38, standLen + 1), roofMat);
          roof.position.set(-(tiers * 1.35) * 0.5, tiers * 0.72 + 3.4, 0);
          roof.rotation.z = -0.09;
          gs.add(roof);
          for (const cz of [-standLen * 0.46, 0, standLen * 0.46]) {
            const colP = new THREE.Mesh(new THREE.BoxGeometry(0.32, tiers * 0.72 + 3.4, 0.32), darkMetalMat);
            colP.position.set(-tiers * 1.32, (tiers * 0.72 + 3.4) * 0.5, cz);
            gs.add(colP);
          }
          group.add(gs);
        };
        const gsMainPos = startP.clone().addScaledVector(startR, -(roadHalfWidth + 11));
        gsMainPos.y = surfaceHeight(startP.y, roadHalfWidth + 11);
        buildGrandstand(gsMainPos, startYaw, 58, 7);

        for (const uPos of [0.16, 0.34, 0.58, 0.82]) {
          const sf = samples[Math.floor(uPos * sampleCount)];
          if (sf.pos.y > 14) continue;
          const side = uPos === 0.34 || uPos === 0.82 ? 1 : -1;
          const gPos = sf.pos.clone().addScaledVector(sf.right, side * (roadHalfWidth + 12));
          gPos.y = surfaceHeight(sf.pos.y, roadHalfWidth + 12);
          const gYaw = Math.atan2(sf.tangent.x, sf.tangent.z) + (side > 0 ? Math.PI : 0);
          buildGrandstand(gPos, gYaw, 34, 5);
        }

        // Sponsor billboards + FIA safety barriers & tire stacks around the track
        const boardMatA = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45 });
        const boardMatB = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
        const boardMatC = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 });
        const boardGeo = new THREE.BoxGeometry(0.35, 1.35, 6.2);
        const barrierGeo = new THREE.BoxGeometry(0.45, 0.95, 7.2);
        const barrierCount = Math.floor(length / 18) * 2;
        const barriers = new THREE.InstancedMesh(barrierGeo, concreteMat, barrierCount);
        const tires = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.65, 8), darkMetalMat, Math.floor(length / 26) * 2);
        let bUsed = 0;
        let tUsed = 0;
        for (let i = 0; i < barrierCount; i++) {
          const f = samples[Math.floor(((i >> 1) / (barrierCount >> 1)) * sampleCount)];
          if (f.pos.y > 26) continue;
          const side = i % 2 ? 1 : -1;
          const off = roadHalfWidth + 4.4;
          const p = f.pos.clone().addScaledVector(f.right, side * off);
          const gy = surfaceHeight(f.pos.y, off);
          const ang = Math.atan2(f.tangent.x, f.tangent.z);
          barriers.setMatrixAt(bUsed++, matrix(p.x, gy + 0.48, p.z, 1, 1, 1, ang));
          if (i % 6 === 0) {
            const bm = new THREE.Mesh(boardGeo, (i / 6) % 3 === 0 ? boardMatA : (i / 6) % 3 === 1 ? boardMatB : boardMatC);
            bm.position.set(p.x, gy + 1.55, p.z);
            bm.rotation.y = ang;
            group.add(bm);
          }
          if (i % 3 === 0 && tUsed < tires.count) {
            const tp = f.pos.clone().addScaledVector(f.right, side * (roadHalfWidth + 3.4));
            tires.setMatrixAt(tUsed++, matrix(tp.x, gy + 0.32, tp.z, 1, 1, 1, ang));
          }
        }
        barriers.count = bUsed;
        tires.count = tUsed;
        barriers.computeBoundingSphere();
        tires.computeBoundingSphere();
        group.add(barriers, tires);
      } else {
        const count = Math.floor(length / 15) * 2;
        const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.78, 0.10), new THREE.MeshStandardMaterial({ color: 0xe6e1d3, roughness: 0.85 }), count);
        const reflector = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.15, 0.11), new THREE.MeshStandardMaterial({ color: 0xffd26b, emissive: 0x392300, roughness: 0.4 }), count);
        let used = 0;
        for (let i = 0; i < count; i++) {
          const f = samples[Math.floor(((i >> 1) / (count >> 1)) * sampleCount)];
          if (f.pos.y > 26) continue;
          const side = i % 2 ? 1 : -1;
          const offset = roadHalfWidth + 0.8;
          const p = f.pos.clone().addScaledVector(f.right, side * offset);
          const gy = surfaceHeight(f.pos.y, offset);
          post.setMatrixAt(used, matrix(p.x, gy + 0.39, p.z, 1, 1, 1));
          reflector.setMatrixAt(used, matrix(p.x, gy + 0.67, p.z, 1, 1, 1));
          used++;
        }
        post.count = reflector.count = used;
        post.computeBoundingSphere();
        reflector.computeBoundingSphere();
        group.add(post, reflector);
      }
    }
  }

  const scatterProps = async () => {
    try {
      const tents = await loadModelClone('paddock_tents', { targetSize: 12, castShadow: !isSoftwareGl });
      if (!isAlive()) return;
      const startR = new THREE.Vector3().crossVectors(startT, up).normalize();
      tents.root.position.copy(startP).addScaledVector(startR, roadHalfWidth + 14);
      tents.root.position.y = spec.raceMode ? surfaceHeight(startP.y, roadHalfWidth + 14) : tents.root.position.y - 0.15;
      tents.root.rotation.y = Math.atan2(startT.x, startT.z);
      group.add(tents.root);
    } catch {
      // optional prop
    }

    const uniqueTrees = Array.from(new Set(spec.treeModels));
    const treeTemplates: Array<{ root: THREE.Group; kind: 'tree' | 'rock' }> = [];
    for (const key of uniqueTrees) {
      try {
        const res = await loadModelClone(key, {
          targetHeight: key === 'rock_1' || key === 'rock_4' ? 3.4 : key === 'bush_1' ? 2.2 : 11,
          castShadow: !isSoftwareGl,
        });
        if (!isAlive()) return;
        treeTemplates.push({ root: res.root, kind: key === 'rock_1' || key === 'rock_4' ? 'rock' : 'tree' });
      } catch {
        // skip
      }
    }

    if (treeTemplates.length > 0) {
      const wideDesktop = typeof window !== 'undefined' && window.innerWidth > 1000;
      const count = spec.raceMode ? (isSoftwareGl ? (wideDesktop ? 76 : 55) : wideDesktop ? 190 : 130) : isSoftwareGl ? 32 : 90;
      for (let i = 0; i < count; i++) {
        const u = (i / count + ((i * 37) % 100) * 0.0005) % 1;
        const p = curve.getPointAt(u);
        const t = curve.getTangentAt(u).normalize();
        const r = new THREE.Vector3().crossVectors(t, up).normalize();
        const side = i % 2 === 0 ? 1 : -1;
        const offset = roadHalfWidth + 10 + ((i * 19) % 34);
        const pos = p.clone().addScaledVector(r, side * offset);
        if (spec.raceMode && p.y > 26) continue;
        if (spec.raceMode) {
          let clear = true;
          for (let j = 0; j < samples.length; j += 3) {
            const q = samples[j].pos;
            if (Math.hypot(q.x - pos.x, q.z - pos.z) < roadHalfWidth + 3.0) {
              clear = false;
              break;
            }
          }
          if (!clear || obstacles.some((o) => o.kind === 'building' && Math.hypot(o.x - pos.x, o.z - pos.z) < o.radius + 1.5)) continue;
        }
        const tplMeta = treeTemplates[i % treeTemplates.length];
        const tpl = tplMeta.root.clone(true);
        const sc = 0.78 + ((i * 23) % 10) * 0.07;
        tpl.scale.setScalar(sc);
        tpl.position.set(pos.x, spec.raceMode ? surfaceHeight(p.y, offset, pos.x, pos.z) : Math.max(-3.6, p.y - 0.8), pos.z);
        tpl.rotation.y = (i * 1.9) % (Math.PI * 2);
        group.add(tpl);
        if (offset < roadHalfWidth + 24) {
          obstacles.push({ x: pos.x, z: pos.z, y: tpl.position.y, radius: tplMeta.kind === 'rock' ? 1.8 * sc : 1.05, kind: tplMeta.kind });
        }
      }
    }

    if (mountainous && treeTemplates.length) {
      const wideDesktop = typeof window !== 'undefined' && window.innerWidth > 1000;
      const total = isSoftwareGl ? (wideDesktop ? 130 : 80) : wideDesktop ? 300 : 180;
      const transforms: THREE.Matrix4[][] = treeTemplates.map(() => []);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < total; i++) {
        const f = samples[Math.floor((((i * 97) % total) / total) * sampleCount)];
        const side = i % 2 ? 1 : -1;
        const offset = roadHalfWidth + 48 + ((i * 29) % 100);
        const pos = f.pos.clone().addScaledVector(f.right, side * offset);
        let safe = true;
        for (let j = 0; j < sampleCount; j += 6) {
          const q = samples[j].pos;
          if (Math.hypot(q.x - pos.x, q.z - pos.z) < roadHalfWidth + 35) {
            safe = false;
            break;
          }
        }
        if (!safe) continue;
        dummy.position.set(pos.x, terrainAt(pos.x, pos.z) - 0.38, pos.z);
        dummy.rotation.set(0, i * 1.67, 0);
        dummy.scale.setScalar(0.68 + ((i * 31) % 100) * 0.008);
        dummy.updateMatrix();
        transforms[i % treeTemplates.length].push(dummy.matrix.clone());
      }
      treeTemplates.forEach((tpl, ti) => {
        const list = transforms[ti];
        if (!list.length) return;
        tpl.root.updateMatrixWorld(true);
        tpl.root.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const instance = new THREE.InstancedMesh(o.geometry, o.material, list.length);
          instance.userData.__sharedGeo = true;
          for (let k = 0; k < list.length; k++) instance.setMatrixAt(k, list[k].clone().multiply(o.matrixWorld));
          instance.computeBoundingSphere();
          instance.receiveShadow = true;
          instance.castShadow = false;
          group.add(instance);
        });
      });
    }
  };
  void scatterProps();

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of samples) {
    if (s.pos.x < minX) minX = s.pos.x;
    if (s.pos.x > maxX) maxX = s.pos.x;
    if (s.pos.z < minZ) minZ = s.pos.z;
    if (s.pos.z > maxZ) maxZ = s.pos.z;
  }
  const pad = 22;
  const spanX = Math.max(1, maxX - minX + pad * 2);
  const spanZ = Math.max(1, maxZ - minZ + pad * 2);
  const mapScale = 92 / Math.max(spanX, spanZ);
  const offX = (100 - spanX * mapScale) * 0.5;
  const offZ = (100 - spanZ * mapScale) * 0.5;
  const worldToMap = (x: number, z: number): [number, number] => [
    offX + (x - minX + pad) * mapScale,
    offZ + (z - minZ + pad) * mapScale,
  ];
  const svgPath =
    samples
      .filter((_, i) => i % 4 === 0)
      .map((s, i) => {
        const [mx, my] = worldToMap(s.pos.x, s.pos.z);
        return `${i === 0 ? 'M' : 'L'}${mx.toFixed(1)},${my.toFixed(1)}`;
      })
      .join(' ') + ' Z';

  const getFrameAtU = (u: number) => {
    const nu = ((u % 1) + 1) % 1;
    const pos = curve.getPointAt(nu);
    const tangent = curve.getTangentAt(nu).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    return { pos, tangent, right };
  };

  const projectToTrack = (worldPos: THREE.Vector3, hintU?: number) => {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    const searchAll = () => {
      for (let i = 0; i < sampleCount; i++) {
        const s = samples[i];
        const dx = worldPos.x - s.pos.x;
        const dz = worldPos.z - s.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    };
    if (hintU !== undefined) {
      const centerIdx = Math.floor((((hintU % 1) + 1) % 1) * sampleCount);
      for (let off = -28; off <= 28; off++) {
        const idx = (centerIdx + off + sampleCount) % sampleCount;
        const s = samples[idx];
        const dx = worldPos.x - s.pos.x;
        const dz = worldPos.z - s.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      const maxLocalDist = roadHalfWidth + 28;
      if (bestDistSq > maxLocalDist * maxLocalDist) {
        bestDistSq = Infinity;
        searchAll();
      }
    } else {
      searchAll();
    }
    if (spec.raceMode) {
      let best = { d: Infinity, u: 0, pos: new THREE.Vector3(), tangent: new THREE.Vector3(), right: new THREE.Vector3() };
      for (const j of [(bestIdx - 1 + sampleCount) % sampleCount, bestIdx]) {
        const a = samples[j];
        const b = samples[(j + 1) % sampleCount];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const t = THREE.MathUtils.clamp(((worldPos.x - a.pos.x) * dx + (worldPos.z - a.pos.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const pos = a.pos.clone().lerp(b.pos, t);
        const d = (worldPos.x - pos.x) ** 2 + (worldPos.z - pos.z) ** 2;
        if (d < best.d) {
          const tangent = a.tangent.clone().lerp(b.tangent, t).normalize();
          best = { d, u: ((j + t) / sampleCount) % 1, pos, tangent, right: new THREE.Vector3().crossVectors(tangent, up).normalize() };
        }
      }
      return { u: best.u, lateral: (worldPos.x - best.pos.x) * best.right.x + (worldPos.z - best.pos.z) * best.right.z, distSq: best.d, pos: best.pos, tangent: best.tangent, right: best.right };
    }
    const s = samples[bestIdx];
    const diffX = worldPos.x - s.pos.x;
    const diffZ = worldPos.z - s.pos.z;
    const lateral = diffX * s.right.x + diffZ * s.right.z;
    return { u: s.u, lateral, distSq: bestDistSq, pos: s.pos, tangent: s.tangent, right: s.right };
  };

  return {
    spec,
    curve,
    length,
    group,
    roadHalfWidth,
    roadMaterial: roadMat,
    obstacles,
    samples,
    getFrameAtU,
    projectToTrack,
    surfaceHeight,
    bridgeWidth,
    isSandAtU,
    updateDecor: cityController ? cityController.update : undefined,
    svgPath,
    worldToMap,
  };
}
