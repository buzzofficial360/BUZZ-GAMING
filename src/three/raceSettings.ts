export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type DifficultyLevel = 'easy' | 'normal' | 'hard' | 'expert';
export type RaceMode = 'race' | 'drift' | 'drag' | 'timetrial' | 'freeroam' | 'checkpoints';
export type TimeOfDay = 'auto' | 'sunrise' | 'day' | 'sunset' | 'night';
export type WeatherMode = 'clear' | 'rain' | 'fog' | 'aurora';

export type Drivetrain = 'FWD' | 'RWD' | 'AWD';
export type CarCategory =
  | 'Karting'
  | 'Citadine'
  | 'Rallye'
  | 'Sportive'
  | 'Supercar'
  | 'Hypercar'
  | 'Classique'
  | 'Tout-terrain';

export type EngineBlockId = 'i4_turbo' | 'v6_twin' | 'v8_super' | 'v12_na';
export type TurboId = 'none' | 'single' | 'twin' | 'blower';
export type AirFilterId = 'stock' | 'cone_red' | 'dual_blue' | 'carbon_ram';
export type LiveryId = 'none' | 'stripes' | 'flames' | 'drift_tribal' | 'checkers' | 'lightning';

export interface CarSpec {
  id: string;
  label: string;
  category: CarCategory;
  unlockLevel: number;
  speedMult: number;
  accelMult: number;
  gripMult: number;
  brakeMult: number;
  handlingMult: number;
  driftControl: number;
  weightKg: number;
  powerHp: number;
  drivetrain: Drivetrain;
  enginePitch: number;
  engineNote: string;
  defaultPaintIdx: number;
  defaultSpoiler: 'none' | 'sport' | 'gt';
  previewImage?: string;
}

// Original European & global supercar/compact lineup (zero copyrighted brands)
export const CAR_CATALOG: CarSpec[] = [
  {
    id: 'citadine_gt',
    label: 'GT Compact',
    category: 'Citadine',
    unlockLevel: 1,
    speedMult: 0.90,
    accelMult: 0.94,
    gripMult: 1.06,
    brakeMult: 1.05,
    handlingMult: 1.12,
    driftControl: 1.05,
    weightKg: 1180,
    powerHp: 265,
    drivetrain: 'FWD',
    enginePitch: 1.24,
    engineNote: '4 cyl. Turbo compact agile',
    defaultPaintIdx: 5,
    defaultSpoiler: 'none',
  },
  {
    id: 'berline_elan',
    label: 'Berline Élan',
    category: 'Citadine',
    unlockLevel: 1,
    speedMult: 0.95,
    accelMult: 0.97,
    gripMult: 1.03,
    brakeMult: 1.02,
    handlingMult: 1.02,
    driftControl: 0.98,
    weightKg: 1460,
    powerHp: 340,
    drivetrain: 'AWD',
    enginePitch: 1.06,
    engineNote: '6 cyl. en ligne équilibré',
    defaultPaintIdx: 0,
    defaultSpoiler: 'none',
  },
  {
    id: 'corsa_monza',
    label: 'Monza V12',
    category: 'Supercar',
    unlockLevel: 1,
    speedMult: 1.08,
    accelMult: 1.08,
    gripMult: 1.07,
    brakeMult: 1.10,
    handlingMult: 1.08,
    driftControl: 1.10,
    weightKg: 1410,
    powerHp: 740,
    drivetrain: 'RWD',
    enginePitch: 1.18,
    engineNote: 'V12 atmosphérique aigu',
    defaultPaintIdx: 1,
    defaultSpoiler: 'none',
  },
  {
    id: 'coupe_stuttgart',
    label: 'Stuttgart 6',
    category: 'Sportive',
    unlockLevel: 1,
    speedMult: 1.04,
    accelMult: 1.07,
    gripMult: 1.14,
    brakeMult: 1.16,
    handlingMult: 1.15,
    driftControl: 1.04,
    weightKg: 1350,
    powerHp: 510,
    drivetrain: 'RWD',
    enginePitch: 1.02,
    engineNote: 'Flat-6 arrière chirurgical',
    defaultPaintIdx: 5,
    defaultSpoiler: 'none',
  },
  {
    id: 'rs_turbo_v8',
    label: 'GT V8',
    category: 'Sportive',
    unlockLevel: 1,
    speedMult: 1.10,
    accelMult: 1.11,
    gripMult: 1.10,
    brakeMult: 1.08,
    handlingMult: 1.04,
    driftControl: 1.14,
    weightKg: 1520,
    powerHp: 640,
    drivetrain: 'RWD',
    enginePitch: 0.80,
    engineNote: 'V8 biturbo coupleux',
    defaultPaintIdx: 2,
    defaultSpoiler: 'gt',
  },
  {
    id: 'toro_veloce',
    label: 'Toro Veloce',
    category: 'Supercar',
    unlockLevel: 1,
    speedMult: 1.15,
    accelMult: 1.15,
    gripMult: 1.15,
    brakeMult: 1.14,
    handlingMult: 1.10,
    driftControl: 1.06,
    weightKg: 1475,
    powerHp: 830,
    drivetrain: 'AWD',
    enginePitch: 1.12,
    engineNote: 'V10 rageur à haut régime',
    defaultPaintIdx: 6,
    defaultSpoiler: 'gt',
  },
  {
    id: 'eclair_w16',
    label: 'Éclair W16',
    category: 'Hypercar',
    unlockLevel: 1,
    speedMult: 1.24,
    accelMult: 1.22,
    gripMult: 1.18,
    brakeMult: 1.18,
    handlingMult: 1.05,
    driftControl: 0.96,
    weightKg: 1690,
    powerHp: 1480,
    drivetrain: 'AWD',
    enginePitch: 0.72,
    engineNote: 'W16 quadriturbo monumental',
    defaultPaintIdx: 0,
    defaultSpoiler: 'sport',
  },
  {
    id: 'apex_proto',
    label: 'Apex Prototype',
    category: 'Hypercar',
    unlockLevel: 1,
    speedMult: 1.28,
    accelMult: 1.26,
    gripMult: 1.24,
    brakeMult: 1.26,
    handlingMult: 1.22,
    driftControl: 1.08,
    weightKg: 1090,
    powerHp: 1120,
    drivetrain: 'AWD',
    enginePitch: 1.32,
    engineNote: 'Hybride LMP ultra-aérodynamique',
    defaultPaintIdx: 4,
    defaultSpoiler: 'gt',
  },
  {
    id: 'muscle_500',
    label: 'Detroit 500',
    category: 'Sportive',
    unlockLevel: 1,
    speedMult: 1.09,
    accelMult: 1.15,
    gripMult: 0.96,
    brakeMult: 0.96,
    handlingMult: 0.94,
    driftControl: 1.28,
    weightKg: 1660,
    powerHp: 760,
    drivetrain: 'RWD',
    enginePitch: 0.64,
    engineNote: 'V8 compressé à gros couple',
    defaultPaintIdx: 3,
    defaultSpoiler: 'none',
  },
  {
    id: 'roadster_s',
    label: 'Roadster S',
    category: 'Sportive',
    unlockLevel: 1,
    speedMult: 1.02,
    accelMult: 1.09,
    gripMult: 1.19,
    brakeMult: 1.15,
    handlingMult: 1.24,
    driftControl: 1.16,
    weightKg: 1040,
    powerHp: 420,
    drivetrain: 'RWD',
    enginePitch: 1.16,
    engineNote: 'Châssis léger ouvert ultra-vif',
    defaultPaintIdx: 0,
    defaultSpoiler: 'none',
  },
  // +10 Nouveaux véhicules variés (Kartings, Buggy, Rallye, JDM, Classique, Pickup, SUV, Monoplace)
  {
    id: 'kart_gp',
    label: 'Karting GP',
    category: 'Karting',
    unlockLevel: 1,
    speedMult: 0.78,
    accelMult: 1.14,
    gripMult: 1.32,
    brakeMult: 1.28,
    handlingMult: 1.42,
    driftControl: 1.22,
    weightKg: 175,
    powerHp: 58,
    drivetrain: 'RWD',
    enginePitch: 1.65,
    engineNote: '2 temps nerveux · ultra-agile',
    defaultPaintIdx: 1,
    defaultSpoiler: 'none',
  },
  {
    id: 'kart_turbo',
    label: 'Super Kart 250',
    category: 'Karting',
    unlockLevel: 1,
    speedMult: 0.90,
    accelMult: 1.26,
    gripMult: 1.36,
    brakeMult: 1.32,
    handlingMult: 1.38,
    driftControl: 1.18,
    weightKg: 215,
    powerHp: 115,
    drivetrain: 'RWD',
    enginePitch: 1.52,
    engineNote: 'Shifter 250cc compétition',
    defaultPaintIdx: 5,
    defaultSpoiler: 'sport',
  },
  {
    id: 'buggy_dune',
    label: 'Buggy Dune',
    category: 'Tout-terrain',
    unlockLevel: 1,
    speedMult: 0.92,
    accelMult: 1.08,
    gripMult: 1.15,
    brakeMult: 1.05,
    handlingMult: 1.20,
    driftControl: 1.30,
    weightKg: 760,
    powerHp: 245,
    drivetrain: 'AWD',
    enginePitch: 0.96,
    engineNote: 'Boxer sable à grand débattement',
    defaultPaintIdx: 6,
    defaultSpoiler: 'none',
  },
  {
    id: 'rally_grb',
    label: 'Rallye Gr.B',
    category: 'Rallye',
    unlockLevel: 1,
    speedMult: 1.01,
    accelMult: 1.16,
    gripMult: 1.22,
    brakeMult: 1.16,
    handlingMult: 1.20,
    driftControl: 1.28,
    weightKg: 1020,
    powerHp: 490,
    drivetrain: 'AWD',
    enginePitch: 1.28,
    engineNote: '4 cyl. Turbo Groupe B explosif',
    defaultPaintIdx: 4,
    defaultSpoiler: 'gt',
  },
  {
    id: 'drift_jdm',
    label: 'Drift Coupe S15',
    category: 'Sportive',
    unlockLevel: 1,
    speedMult: 1.04,
    accelMult: 1.10,
    gripMult: 1.00,
    brakeMult: 1.08,
    handlingMult: 1.18,
    driftControl: 1.38,
    weightKg: 1240,
    powerHp: 540,
    drivetrain: 'RWD',
    enginePitch: 1.20,
    engineNote: 'Turbo tuner calibré glisse pure',
    defaultPaintIdx: 7,
    defaultSpoiler: 'gt',
  },
  {
    id: 'classic_gt',
    label: 'Classic 69 GT',
    category: 'Classique',
    unlockLevel: 1,
    speedMult: 1.03,
    accelMult: 1.08,
    gripMult: 0.94,
    brakeMult: 0.92,
    handlingMult: 0.96,
    driftControl: 1.26,
    weightKg: 1580,
    powerHp: 480,
    drivetrain: 'RWD',
    enginePitch: 0.62,
    engineNote: 'V8 carbu vintage grondant',
    defaultPaintIdx: 9,
    defaultSpoiler: 'none',
  },
  {
    id: 'pickup_baja',
    label: 'Baja Pickup',
    category: 'Tout-terrain',
    unlockLevel: 1,
    speedMult: 0.96,
    accelMult: 1.04,
    gripMult: 1.12,
    brakeMult: 0.96,
    handlingMult: 0.95,
    driftControl: 1.24,
    weightKg: 2150,
    powerHp: 620,
    drivetrain: 'AWD',
    enginePitch: 0.68,
    engineNote: 'V8 Trophy Truck indestructible',
    defaultPaintIdx: 6,
    defaultSpoiler: 'none',
  },
  {
    id: 'suv_apex',
    label: 'SUV Apex RS',
    category: 'Tout-terrain',
    unlockLevel: 1,
    speedMult: 1.05,
    accelMult: 1.09,
    gripMult: 1.14,
    brakeMult: 1.06,
    handlingMult: 0.98,
    driftControl: 1.04,
    weightKg: 2040,
    powerHp: 685,
    drivetrain: 'AWD',
    enginePitch: 0.78,
    engineNote: 'V8 biturbo familial musclé',
    defaultPaintIdx: 2,
    defaultSpoiler: 'sport',
  },
  {
    id: 'hot_hatch_rs',
    label: 'Compacte RS',
    category: 'Citadine',
    unlockLevel: 1,
    speedMult: 0.96,
    accelMult: 1.06,
    gripMult: 1.14,
    brakeMult: 1.12,
    handlingMult: 1.22,
    driftControl: 1.16,
    weightKg: 1210,
    powerHp: 325,
    drivetrain: 'AWD',
    enginePitch: 1.22,
    engineNote: 'Compacte rallye-rue nerveuse',
    defaultPaintIdx: 0,
    defaultSpoiler: 'sport',
  },
  {
    id: 'formula_open',
    label: 'Monoplace Track',
    category: 'Hypercar',
    unlockLevel: 1,
    speedMult: 1.30,
    accelMult: 1.32,
    gripMult: 1.38,
    brakeMult: 1.36,
    handlingMult: 1.34,
    driftControl: 1.02,
    weightKg: 740,
    powerHp: 980,
    drivetrain: 'RWD',
    enginePitch: 1.48,
    engineNote: 'V10 hurlant à 18 000 tr/min',
    defaultPaintIdx: 1,
    defaultSpoiler: 'gt',
  },
  // 30 nouveaux modèles aérodynamiques sculptés (50 véhicules libres au total, aucun achat requis)
  { id: 'noir_phantom', label: 'Phantom Noir V12', category: 'Hypercar', unlockLevel: 1, speedMult: 1.26, accelMult: 1.24, gripMult: 1.20, brakeMult: 1.22, handlingMult: 1.16, driftControl: 1.05, weightKg: 1320, powerHp: 1380, drivetrain: 'AWD', enginePitch: 1.20, engineNote: 'V12 carbone furtif biturbo', defaultPaintIdx: 4, defaultSpoiler: 'gt' },
  { id: 'obsidian_gt', label: 'Obsidian GT-R', category: 'Supercar', unlockLevel: 1, speedMult: 1.17, accelMult: 1.18, gripMult: 1.19, brakeMult: 1.18, handlingMult: 1.14, driftControl: 1.12, weightKg: 1380, powerHp: 880, drivetrain: 'AWD', enginePitch: 1.05, engineNote: 'V8 biturbo carbone satiné', defaultPaintIdx: 4, defaultSpoiler: 'sport' },
  { id: 'valkyrie_aero', label: 'Valkyrie Aero', category: 'Hypercar', unlockLevel: 1, speedMult: 1.29, accelMult: 1.27, gripMult: 1.26, brakeMult: 1.28, handlingMult: 1.24, driftControl: 1.04, weightKg: 1120, powerHp: 1420, drivetrain: 'RWD', enginePitch: 1.38, engineNote: 'V12 atmo piste extrême', defaultPaintIdx: 3, defaultSpoiler: 'gt' },
  { id: 'stealth_proto', label: 'Stealth X1', category: 'Hypercar', unlockLevel: 1, speedMult: 1.30, accelMult: 1.28, gripMult: 1.24, brakeMult: 1.25, handlingMult: 1.22, driftControl: 1.08, weightKg: 1160, powerHp: 1520, drivetrain: 'AWD', enginePitch: 1.25, engineNote: 'Hybride V10 quadrimoteur', defaultPaintIdx: 4, defaultSpoiler: 'gt' },
  { id: 'shadow_v8', label: 'Shadow V8', category: 'Supercar', unlockLevel: 1, speedMult: 1.16, accelMult: 1.16, gripMult: 1.14, brakeMult: 1.12, handlingMult: 1.12, driftControl: 1.18, weightKg: 1410, powerHp: 790, drivetrain: 'RWD', enginePitch: 0.84, engineNote: 'V8 compressé à échappement titane', defaultPaintIdx: 4, defaultSpoiler: 'sport' },
  { id: 'mistral_w12', label: 'Mistral W12', category: 'Hypercar', unlockLevel: 1, speedMult: 1.25, accelMult: 1.23, gripMult: 1.18, brakeMult: 1.20, handlingMult: 1.12, driftControl: 1.02, weightKg: 1450, powerHp: 1290, drivetrain: 'AWD', enginePitch: 0.90, engineNote: 'W12 haute pression aérodynamique', defaultPaintIdx: 0, defaultSpoiler: 'sport' },
  { id: 'solaris_rs', label: 'Solaris RS', category: 'Supercar', unlockLevel: 1, speedMult: 1.14, accelMult: 1.15, gripMult: 1.16, brakeMult: 1.15, handlingMult: 1.15, driftControl: 1.08, weightKg: 1365, powerHp: 760, drivetrain: 'RWD', enginePitch: 1.14, engineNote: 'V10 central athlétique', defaultPaintIdx: 7, defaultSpoiler: 'sport' },
  { id: 'vortex_evo', label: 'Vortex Evo', category: 'Sportive', unlockLevel: 1, speedMult: 1.08, accelMult: 1.12, gripMult: 1.17, brakeMult: 1.14, handlingMult: 1.19, driftControl: 1.22, weightKg: 1295, powerHp: 560, drivetrain: 'AWD', enginePitch: 1.16, engineNote: 'Turbo rallye-route ultra vif', defaultPaintIdx: 4, defaultSpoiler: 'gt' },
  { id: 'raven_coupe', label: 'Raven Coupé', category: 'Sportive', unlockLevel: 1, speedMult: 1.11, accelMult: 1.10, gripMult: 1.11, brakeMult: 1.10, handlingMult: 1.10, driftControl: 1.16, weightKg: 1430, powerHp: 620, drivetrain: 'RWD', enginePitch: 0.96, engineNote: 'V8 atmosphérique longue course', defaultPaintIdx: 4, defaultSpoiler: 'none' },
  { id: 'carbon_fury', label: 'Carbon Fury', category: 'Hypercar', unlockLevel: 1, speedMult: 1.27, accelMult: 1.25, gripMult: 1.21, brakeMult: 1.22, handlingMult: 1.17, driftControl: 1.10, weightKg: 1240, powerHp: 1310, drivetrain: 'RWD', enginePitch: 1.08, engineNote: 'Monocoque carbone intégrale', defaultPaintIdx: 4, defaultSpoiler: 'gt' },
  { id: 'monaco_spider', label: 'Monaco Aero', category: 'Supercar', unlockLevel: 1, speedMult: 1.15, accelMult: 1.14, gripMult: 1.16, brakeMult: 1.15, handlingMult: 1.15, driftControl: 1.06, weightKg: 1390, powerHp: 810, drivetrain: 'RWD', enginePitch: 1.22, engineNote: 'V8 biturbo à haut régime', defaultPaintIdx: 2, defaultSpoiler: 'none' },
  { id: 'titan_v10', label: 'Titan V10', category: 'Supercar', unlockLevel: 1, speedMult: 1.18, accelMult: 1.17, gripMult: 1.15, brakeMult: 1.16, handlingMult: 1.11, driftControl: 1.09, weightKg: 1465, powerHp: 905, drivetrain: 'AWD', enginePitch: 1.11, engineNote: 'V10 biturbo de grand tourisme', defaultPaintIdx: 3, defaultSpoiler: 'sport' },
  { id: 'kyoto_drift_s', label: 'Kyoto Drift S', category: 'Sportive', unlockLevel: 1, speedMult: 1.06, accelMult: 1.12, gripMult: 1.04, brakeMult: 1.08, handlingMult: 1.20, driftControl: 1.32, weightKg: 1255, powerHp: 580, drivetrain: 'RWD', enginePitch: 1.15, engineNote: '6 cyl. turbo préparé angle drift', defaultPaintIdx: 4, defaultSpoiler: 'gt' },
  { id: 'tokyo_night_gt', label: 'Tokyo Night GT', category: 'Sportive', unlockLevel: 1, speedMult: 1.09, accelMult: 1.13, gripMult: 1.08, brakeMult: 1.10, handlingMult: 1.18, driftControl: 1.26, weightKg: 1290, powerHp: 640, drivetrain: 'RWD', enginePitch: 1.10, engineNote: 'Twin turbo street racer', defaultPaintIdx: 9, defaultSpoiler: 'gt' },
  { id: 'cobalt_rs', label: 'Cobalt RS', category: 'Supercar', unlockLevel: 1, speedMult: 1.16, accelMult: 1.15, gripMult: 1.18, brakeMult: 1.17, handlingMult: 1.16, driftControl: 1.07, weightKg: 1375, powerHp: 825, drivetrain: 'AWD', enginePitch: 1.04, engineNote: 'Flat-6 biturbo précision', defaultPaintIdx: 1, defaultSpoiler: 'sport' },
  { id: 'emerald_v12', label: 'Emerald V12', category: 'Supercar', unlockLevel: 1, speedMult: 1.18, accelMult: 1.16, gripMult: 1.14, brakeMult: 1.15, handlingMult: 1.12, driftControl: 1.08, weightKg: 1445, powerHp: 895, drivetrain: 'RWD', enginePitch: 1.16, engineNote: 'V12 anglais raffiné & rageur', defaultPaintIdx: 8, defaultSpoiler: 'none' },
  { id: 'glacial_gt', label: 'Glacial GT', category: 'Supercar', unlockLevel: 1, speedMult: 1.15, accelMult: 1.14, gripMult: 1.17, brakeMult: 1.18, handlingMult: 1.15, driftControl: 1.06, weightKg: 1360, powerHp: 780, drivetrain: 'AWD', enginePitch: 1.09, engineNote: 'Coupé GT blanc nacré carbone', defaultPaintIdx: 5, defaultSpoiler: 'sport' },
  { id: 'copper_apex', label: 'Copper Apex', category: 'Sportive', unlockLevel: 1, speedMult: 1.11, accelMult: 1.11, gripMult: 1.13, brakeMult: 1.12, handlingMult: 1.12, driftControl: 1.14, weightKg: 1420, powerHp: 615, drivetrain: 'RWD', enginePitch: 0.88, engineNote: 'V8 bronzé atmosphérique', defaultPaintIdx: 10, defaultSpoiler: 'sport' },
  { id: 'thunder_v8', label: 'Thunder V8', category: 'Sportive', unlockLevel: 1, speedMult: 1.13, accelMult: 1.14, gripMult: 1.07, brakeMult: 1.08, handlingMult: 1.06, driftControl: 1.24, weightKg: 1550, powerHp: 760, drivetrain: 'RWD', enginePitch: 0.76, engineNote: 'Muscle V8 compresseur brutal', defaultPaintIdx: 4, defaultSpoiler: 'sport' },
  { id: 'rally_dakar_x', label: 'Raid Dakar X', category: 'Rallye', unlockLevel: 1, speedMult: 1.05, accelMult: 1.12, gripMult: 1.20, brakeMult: 1.10, handlingMult: 1.15, driftControl: 1.26, weightKg: 1580, powerHp: 690, drivetrain: 'AWD', enginePitch: 0.92, engineNote: 'Châssis désert & sable extrême', defaultPaintIdx: 7, defaultSpoiler: 'sport' },
  { id: 'alpine_rally_rs', label: 'Alpine Rallye RS', category: 'Rallye', unlockLevel: 1, speedMult: 1.06, accelMult: 1.14, gripMult: 1.22, brakeMult: 1.15, handlingMult: 1.22, driftControl: 1.22, weightKg: 1215, powerHp: 495, drivetrain: 'AWD', enginePitch: 1.26, engineNote: '4 cyl. anti-lag spéciale col', defaultPaintIdx: 0, defaultSpoiler: 'gt' },
  { id: 'nordic_snow_gt', label: 'Nordic GT4', category: 'Rallye', unlockLevel: 1, speedMult: 1.07, accelMult: 1.11, gripMult: 1.21, brakeMult: 1.16, handlingMult: 1.18, driftControl: 1.20, weightKg: 1320, powerHp: 530, drivetrain: 'AWD', enginePitch: 1.08, engineNote: 'Intégrale agile tout-temps', defaultPaintIdx: 5, defaultSpoiler: 'sport' },
  { id: 'micro_gt_pro', label: 'Micro GT Pro', category: 'Karting', unlockLevel: 1, speedMult: 0.94, accelMult: 1.18, gripMult: 1.28, brakeMult: 1.26, handlingMult: 1.34, driftControl: 1.20, weightKg: 780, powerHp: 280, drivetrain: 'RWD', enginePitch: 1.44, engineNote: 'Poids plume circuit technique', defaultPaintIdx: 4, defaultSpoiler: 'gt' },
  { id: 'pocket_rocket', label: 'Pocket Rocket', category: 'Karting', unlockLevel: 1, speedMult: 0.96, accelMult: 1.16, gripMult: 1.25, brakeMult: 1.22, handlingMult: 1.30, driftControl: 1.18, weightKg: 860, powerHp: 310, drivetrain: 'AWD', enginePitch: 1.38, engineNote: 'Mini-GT turbo nerveuse', defaultPaintIdx: 2, defaultSpoiler: 'sport' },
  { id: 'city_phantom', label: 'City Phantom', category: 'Citadine', unlockLevel: 1, speedMult: 0.99, accelMult: 1.08, gripMult: 1.15, brakeMult: 1.14, handlingMult: 1.20, driftControl: 1.14, weightKg: 1190, powerHp: 390, drivetrain: 'AWD', enginePitch: 1.19, engineNote: 'Coupé urbain furtif noir', defaultPaintIdx: 4, defaultSpoiler: 'none' },
  { id: 'metro_compact_s', label: 'Metro Compact S', category: 'Citadine', unlockLevel: 1, speedMult: 0.97, accelMult: 1.06, gripMult: 1.14, brakeMult: 1.12, handlingMult: 1.19, driftControl: 1.12, weightKg: 1165, powerHp: 350, drivetrain: 'FWD', enginePitch: 1.23, engineNote: 'Compacte sportive nerveuse', defaultPaintIdx: 3, defaultSpoiler: 'sport' },
  { id: 'heritage_70', label: 'Héritage 70 GT', category: 'Classique', unlockLevel: 1, speedMult: 1.06, accelMult: 1.07, gripMult: 1.05, brakeMult: 1.03, handlingMult: 1.07, driftControl: 1.20, weightKg: 1340, powerHp: 540, drivetrain: 'RWD', enginePitch: 0.86, engineNote: 'Icône rétro V8 restaurée', defaultPaintIdx: 4, defaultSpoiler: 'none' },
  { id: 'riviera_68', label: 'Riviera 68 V12', category: 'Classique', unlockLevel: 1, speedMult: 1.09, accelMult: 1.08, gripMult: 1.08, brakeMult: 1.07, handlingMult: 1.09, driftControl: 1.16, weightKg: 1295, powerHp: 610, drivetrain: 'RWD', enginePitch: 1.12, engineNote: 'Grand Tourisme classique V12', defaultPaintIdx: 2, defaultSpoiler: 'none' },
  { id: 'suv_stealth_rs', label: 'SUV Stealth RS', category: 'Tout-terrain', unlockLevel: 1, speedMult: 1.09, accelMult: 1.12, gripMult: 1.16, brakeMult: 1.10, handlingMult: 1.04, driftControl: 1.10, weightKg: 1960, powerHp: 785, drivetrain: 'AWD', enginePitch: 0.77, engineNote: 'SUV sport noir biturbo', defaultPaintIdx: 4, defaultSpoiler: 'sport' },
  { id: 'raid_canyon_gt', label: 'Canyon Raid GT', category: 'Tout-terrain', unlockLevel: 1, speedMult: 1.06, accelMult: 1.10, gripMult: 1.18, brakeMult: 1.08, handlingMult: 1.06, driftControl: 1.18, weightKg: 1890, powerHp: 720, drivetrain: 'AWD', enginePitch: 0.81, engineNote: 'Cross-GT sable et asphalte', defaultPaintIdx: 6, defaultSpoiler: 'sport' },
];

// Direct mapping of all 25 user-uploaded studio .webp photos to matching vehicles in CAR_CATALOG
export const UPLOADED_CAR_IMAGES: Record<string, string> = {
  // Supercars & Hypercars
  eclair_w16: '/assets/aistudio/hypercar_a71cef04.webp',
  noir_phantom: '/assets/aistudio/wedge-supercar_0b88abb8.webp',
  valkyrie_aero: '/assets/aistudio/gt-race-supercar_c77dd79c.webp',
  stealth_proto: '/assets/aistudio/electric-hypercar_811e4453.webp',
  carbon_fury: '/assets/aistudio/electric-super-gt_3f08989e.webp',
  apex_proto: '/assets/aistudio/endurance-prototype_206d13f3.webp',
  formula_open: '/assets/aistudio/formula-racer_df0b9352.webp',
  mistral_w12: '/assets/aistudio/electric-sports-saloon_69d114fa.webp',
  corsa_monza: '/assets/aistudio/v12-grand-tourer_0293681d.webp',
  toro_veloce: '/assets/aistudio/front-engine-track-supercar_a73619e3.webp',
  rs_turbo_v8: '/assets/aistudio/american-v8-supercar_5918eed2.webp',
  obsidian_gt: '/assets/aistudio/gt-race-car_3542e6d1.webp',
  shadow_v8: '/assets/aistudio/black-sports-car_0b88abb8.webp',
  solaris_rs: '/assets/aistudio/orange-sports-car_7a6a4019.webp',
  emerald_v12: '/assets/aistudio/v12-grand-coupe_9794da4c.webp',
  // Saloons, Muscle, Drag, Rally, SUV, Classic, Kart
  berline_elan: '/assets/aistudio/four-door-super-saloon_64cda9a0.webp',
  city_phantom: '/assets/aistudio/super-saloon_3e539ab6.webp',
  muscle_500: '/assets/aistudio/drag-coupe_4e9145aa.webp',
  classic_gt: '/assets/aistudio/classic-v8-fastback_d35b23bd.webp',
  heritage_70: '/assets/aistudio/classic-formula-racer_095d9b3d.webp',
  citadine_gt: '/assets/aistudio/pocket-rocket-hatch_5aec4ff7.webp',
  rally_grb: '/assets/aistudio/rally-car_2ae8abee.webp',
  alpine_rally_rs: '/assets/aistudio/rally-hatchback_1f986fef.webp',
  suv_apex: '/assets/aistudio/super-suv_bb7fb222.webp',
  kart_gp: '/assets/aistudio/racing-kart_f5814155.webp',
  coupe_stuttgart: '/assets/aistudio/gt-race-car_3542e6d1.webp',
  roadster_s: '/assets/aistudio/v12-grand-tourer_0293681d.webp',
  kart_turbo: '/assets/aistudio/racing-kart_f5814155.webp',
  buggy_dune: '/assets/aistudio/super-suv_bb7fb222.webp',
  drift_jdm: '/assets/aistudio/black-sports-car_0b88abb8.webp',
  pickup_baja: '/assets/aistudio/super-suv_bb7fb222.webp',
  hot_hatch_rs: '/assets/aistudio/pocket-rocket-hatch_5aec4ff7.webp',
  vortex_evo: '/assets/aistudio/rally-hatchback_1f986fef.webp',
  raven_coupe: '/assets/aistudio/four-door-super-saloon_64cda9a0.webp',
  monaco_spider: '/assets/aistudio/orange-sports-car_7a6a4019.webp',
  titan_v10: '/assets/aistudio/front-engine-track-supercar_a73619e3.webp',
  kyoto_drift_s: '/assets/aistudio/drag-coupe_4e9145aa.webp',
  tokyo_night_gt: '/assets/aistudio/black-sports-car_0b88abb8.webp',
  cobalt_rs: '/assets/aistudio/electric-sports-saloon_69d114fa.webp',
  glacial_gt: '/assets/aistudio/super-saloon_3e539ab6.webp',
  copper_apex: '/assets/aistudio/four-door-super-saloon_64cda9a0.webp',
  thunder_v8: '/assets/aistudio/american-v8-supercar_5918eed2.webp',
  rally_dakar_x: '/assets/aistudio/rally-car_2ae8abee.webp',
  nordic_snow_gt: '/assets/aistudio/super-suv_bb7fb222.webp',
  micro_gt_pro: '/assets/aistudio/pocket-rocket-hatch_5aec4ff7.webp',
  pocket_rocket: '/assets/aistudio/pocket-rocket-hatch_5aec4ff7.webp',
  metro_compact_s: '/assets/aistudio/pocket-rocket-hatch_5aec4ff7.webp',
  riviera_68: '/assets/aistudio/classic-v8-fastback_d35b23bd.webp',
  suv_stealth_rs: '/assets/aistudio/super-suv_bb7fb222.webp',
  raid_canyon_gt: '/assets/aistudio/super-suv_bb7fb222.webp',
};

// Apply uploaded studio preview images directly onto CAR_CATALOG entries
for (const car of CAR_CATALOG) {
  const img = UPLOADED_CAR_IMAGES[car.id];
  if (img) car.previewImage = img;
}

// Playable garage catalog: every car with a local GLB mapping and preview image.
export const UPLOADED_CAR_CATALOG: CarSpec[] = CAR_CATALOG.filter((c) => Boolean(UPLOADED_CAR_IMAGES[c.id]));

export const ENGINE_BLOCKS: Array<{
  id: EngineBlockId;
  label: string;
  desc: string;
  hpBonus: number;
  speedBonus: number;
  pitchMult: number;
}> = [
  { id: 'i4_turbo', label: 'I4 Turbo', desc: 'Léger & vif en relance', hpBonus: 0, speedBonus: 0, pitchMult: 1.06 },
  { id: 'v6_twin', label: 'V6 Biturbo', desc: 'Équilibre rue / circuit', hpBonus: 75, speedBonus: 0.03, pitchMult: 1.0 },
  { id: 'v8_super', label: 'V8 Muscle', desc: 'Couple énorme pour drift', hpBonus: 165, speedBonus: 0.055, pitchMult: 0.8 },
  { id: 'v12_na', label: 'V12 Atmo', desc: 'Régimes fous & vitesse max', hpBonus: 260, speedBonus: 0.08, pitchMult: 1.16 },
];

export const TURBO_OPTIONS: Array<{
  id: TurboId;
  label: string;
  desc: string;
  hpBonus: number;
  accelBonus: number;
}> = [
  { id: 'none', label: 'Origine', desc: 'Montage atmosphérique propre', hpBonus: 0, accelBonus: 0 },
  { id: 'single', label: 'Turbo GT35', desc: 'Escargot chrome + dump valve', hpBonus: 85, accelBonus: 0.05 },
  { id: 'twin', label: 'Twin Turbo', desc: 'Double turbine haute pression', hpBonus: 180, accelBonus: 0.095 },
  { id: 'blower', label: 'Compresseur', desc: 'Blower chromé style Drag', hpBonus: 240, accelBonus: 0.12 },
];

export const AIR_FILTERS: Array<{
  id: AirFilterId;
  label: string;
  desc: string;
  hpBonus: number;
  respBonus: number;
}> = [
  { id: 'stock', label: 'Boîte série', desc: 'Filtration d’origine', hpBonus: 0, respBonus: 0 },
  { id: 'cone_red', label: 'Cône Rouge', desc: 'Admission directe sport', hpBonus: 22, respBonus: 0.02 },
  { id: 'dual_blue', label: 'Double Cône', desc: 'Double flux froid bleu', hpBonus: 48, respBonus: 0.038 },
  { id: 'carbon_ram', label: 'Carbone RAM', desc: 'Boîte dynamique carbone', hpBonus: 72, respBonus: 0.055 },
];

export const LIVERIES: Array<{
  id: LiveryId;
  label: string;
  desc: string;
}> = [
  { id: 'none', label: 'Pure', desc: 'Carrosserie lisse' },
  { id: 'stripes', label: 'Bandes GT', desc: 'Doubles bandes course' },
  { id: 'flames', label: 'Flammes', desc: 'Flamme Street Fast' },
  { id: 'drift_tribal', label: 'Drift JDM', desc: 'Graphismes latéraux' },
  { id: 'checkers', label: 'Damier GP', desc: 'Déco drapeau à damier' },
  { id: 'lightning', label: 'Éclair', desc: 'Éclair néon latéral' },
];

export const DIFFICULTY_META: Record<
  DifficultyLevel,
  {
    label: string;
    paceMult: number;
    cornerSkill: number;
    brakePrecision: number;
    defenseChance: number;
    overtakeGain: number;
    nitroUse: number;
    rewardMult: number;
    description: string;
  }
> = {
  easy: {
    label: 'Facile',
    paceMult: 0.84,
    cornerSkill: 0.55,
    brakePrecision: 0.72,
    defenseChance: 0.12,
    overtakeGain: 0.55,
    nitroUse: 0.25,
    rewardMult: 0.9,
    description: 'Adversaires souples, freinages précoces.',
  },
  normal: {
    label: 'Normal',
    paceMult: 0.95,
    cornerSkill: 0.78,
    brakePrecision: 0.86,
    defenseChance: 0.35,
    overtakeGain: 0.80,
    nitroUse: 0.55,
    rewardMult: 1.0,
    description: 'Rythme équilibré et dépassements propres.',
  },
  hard: {
    label: 'Difficile',
    paceMult: 1.03,
    cornerSkill: 0.94,
    brakePrecision: 0.95,
    defenseChance: 0.65,
    overtakeGain: 1.0,
    nitroUse: 0.82,
    rewardMult: 1.25,
    description: 'Trajectoires tendues et défense active.',
  },
  expert: {
    label: 'Expert',
    paceMult: 1.09,
    cornerSkill: 1.06,
    brakePrecision: 1.0,
    defenseChance: 0.85,
    overtakeGain: 1.18,
    nitroUse: 1.0,
    rewardMult: 1.5,
    description: 'Pilotes précis exploitant chaque corde.',
  },
};

export const RACE_MODE_META: Record<RaceMode, { label: string; description: string }> = {
  race: { label: 'Course', description: 'Départ sur grille contre 3 à 5 pilotes IA.' },
  drift: { label: 'Drift', description: 'Enchaînez les glissades pour exploser le score.' },
  drag: { label: 'Drag 400m', description: 'Duel départ arrêté sur ligne droite turbo.' },
  timetrial: { label: 'Chrono', description: 'Tour rapide seul contre votre record.' },
  freeroam: { label: 'Balade', description: 'Roulez librement sans limite de tours.' },
  checkpoints: { label: 'Portes', description: 'Franchissez les portiques avant la fin du chrono.' },
};

export const GRAPHICS_META: Record<GraphicsQuality, { label: string; description: string }> = {
  auto: { label: 'Auto', description: 'Optimisé automatiquement selon votre écran et appareil.' },
  low: { label: 'Fluide', description: 'Idéal smartphone modeste / lent (FPS max, léger).' },
  medium: { label: 'Moyen', description: 'Équilibre netteté et fluidité sur smartphone.' },
  high: { label: 'Élevé', description: 'Smartphone performant ou PC : ombres et détails riches.' },
  ultra: { label: 'Ultra PC', description: 'Résolution et effets maximaux pour PC puissant.' },
};

export const TIME_META: Record<TimeOfDay, string> = {
  auto: 'Circuit',
  sunrise: 'Aube',
  day: 'Jour',
  sunset: 'Crépuscule',
  night: 'Nuit',
};

export const WEATHER_META: Record<WeatherMode, string> = {
  clear: 'Sec',
  rain: 'Pluie',
  fog: 'Brume',
  aurora: 'Aurore',
};

export interface ResolvedGraphics {
  tier: 'low' | 'medium' | 'high' | 'ultra';
  pixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
  detailedRivals: boolean;
  crowdCount: number;
  rainCount: number;
  fogScale: number;
  enableHdri: boolean;
  enableHeadlightSpot: boolean;
  maxParticles: number;
}

export function resolveGraphics(pref: GraphicsQuality, isSoftwareGl: boolean): ResolvedGraphics {
  const isTouch =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 760);
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  let tier: ResolvedGraphics['tier'];
  if (pref === 'auto') {
    if (isSoftwareGl) tier = 'low';
    else if (isTouch && cores <= 6) tier = 'medium';
    else if (isTouch) tier = 'medium';
    else if (cores >= 8) tier = 'high';
    else tier = 'medium';
  } else {
    tier = pref;
  }

  switch (tier) {
    case 'low':
      return {
        tier,
        pixelRatio: isSoftwareGl ? 0.72 : Math.min(dpr, 1.0),
        shadows: false,
        shadowMapSize: 512,
        detailedRivals: false,
        crowdCount: 28,
        rainCount: 260,
        fogScale: 0.9,
        enableHdri: false,
        enableHeadlightSpot: false,
        maxParticles: 160,
      };
    case 'medium':
      return {
        tier,
        pixelRatio: isSoftwareGl ? 0.85 : Math.min(dpr, 1.25),
        shadows: !isSoftwareGl,
        shadowMapSize: 1024,
        detailedRivals: true,
        crowdCount: 64,
        rainCount: 520,
        fogScale: 1.0,
        enableHdri: !isSoftwareGl,
        enableHeadlightSpot: true,
        maxParticles: 340,
      };
    case 'high':
      return {
        tier,
        pixelRatio: isSoftwareGl ? 0.95 : Math.min(dpr, 1.5),
        shadows: !isSoftwareGl,
        shadowMapSize: 2048,
        detailedRivals: true,
        crowdCount: 112,
        rainCount: 860,
        fogScale: 1.15,
        enableHdri: !isSoftwareGl,
        enableHeadlightSpot: true,
        maxParticles: 560,
      };
    case 'ultra':
      return {
        tier,
        pixelRatio: isSoftwareGl ? 1.0 : Math.min(dpr, 2.0),
        shadows: !isSoftwareGl,
        shadowMapSize: 2048,
        detailedRivals: true,
        crowdCount: 170,
        rainCount: 1200,
        fogScale: 1.32,
        enableHdri: !isSoftwareGl,
        enableHeadlightSpot: true,
        maxParticles: 760,
      };
  }
}

export interface RacingRecord {
  bestRaceSec?: number;
  bestLapSec?: number;
  bestScore?: number;
  wins?: number;
}

export interface RacingMetaSettings {
  difficulty: DifficultyLevel;
  mode: RaceMode;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  graphics: GraphicsQuality;
  records: Record<string, RacingRecord>;
  totalRaces: number;
  totalWins: number;
  championshipPoints: number;
}

const META_KEY = 'buzz_racing_meta_v2';

const DEFAULT_META: RacingMetaSettings = {
  difficulty: 'normal',
  mode: 'race',
  timeOfDay: 'auto',
  weather: 'clear',
  graphics: 'auto',
  records: {},
  totalRaces: 0,
  totalWins: 0,
  championshipPoints: 0,
};

export function loadRacingMeta(): RacingMetaSettings {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return { ...DEFAULT_META, records: {} };
    const parsed = JSON.parse(raw) as Partial<RacingMetaSettings>;
    return {
      difficulty: ['easy', 'normal', 'hard', 'expert'].includes(parsed.difficulty ?? '')
        ? (parsed.difficulty as DifficultyLevel)
        : 'normal',
      mode: ['race', 'drift', 'drag', 'timetrial', 'freeroam', 'checkpoints'].includes(parsed.mode ?? '')
        ? (parsed.mode as RaceMode)
        : 'race',
      timeOfDay: ['auto', 'sunrise', 'day', 'sunset', 'night'].includes(parsed.timeOfDay ?? '')
        ? (parsed.timeOfDay as TimeOfDay)
        : 'auto',
      weather: ['clear', 'rain', 'fog', 'aurora'].includes(parsed.weather ?? '')
        ? (parsed.weather as WeatherMode)
        : 'clear',
      graphics: ['auto', 'low', 'medium', 'high', 'ultra'].includes(parsed.graphics ?? '')
        ? (parsed.graphics as GraphicsQuality)
        : 'auto',
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      totalRaces: Number(parsed.totalRaces) || 0,
      totalWins: Number(parsed.totalWins) || 0,
      championshipPoints: Number(parsed.championshipPoints) || 0,
    };
  } catch {
    return { ...DEFAULT_META, records: {} };
  }
}

export function saveRacingMeta(meta: RacingMetaSettings): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordRaceResult(
  meta: RacingMetaSettings,
  trackKey: string,
  raceSec: number,
  bestLapSec: number | null,
  score: number,
  won: boolean,
  rank: number,
): { next: RacingMetaSettings; isNewBestTime: boolean; isNewBestLap: boolean } {
  const prev = meta.records[trackKey] ?? {};
  const isNewBestTime = won && (prev.bestRaceSec === undefined || raceSec < prev.bestRaceSec);
  const isNewBestLap = bestLapSec !== null && (prev.bestLapSec === undefined || bestLapSec < prev.bestLapSec);
  const pts = rank === 1 ? 25 : rank === 2 ? 18 : rank === 3 ? 15 : rank === 4 ? 12 : rank === 5 ? 10 : 8;
  const next: RacingMetaSettings = {
    ...meta,
    totalRaces: meta.totalRaces + 1,
    totalWins: meta.totalWins + (won && rank === 1 ? 1 : 0),
    championshipPoints: meta.championshipPoints + Math.round(pts * DIFFICULTY_META[meta.difficulty].rewardMult),
    records: {
      ...meta.records,
      [trackKey]: {
        bestRaceSec: isNewBestTime ? raceSec : prev.bestRaceSec,
        bestLapSec: isNewBestLap && bestLapSec !== null ? bestLapSec : prev.bestLapSec,
        bestScore: Math.max(prev.bestScore ?? 0, score),
        wins: (prev.wins ?? 0) + (won && rank === 1 ? 1 : 0),
      },
    },
  };
  saveRacingMeta(next);
  return { next, isNewBestTime, isNewBestLap };
}

export function computeCarStats(
  car: CarSpec,
  engineTier: number,
  tireTier: number,
  brakeTier: number,
  suspensionTier: number,
  nitroTier: number,
  engineBlock: EngineBlockId = 'i4_turbo',
  turbo: TurboId = 'none',
  airFilter: AirFilterId = 'stock',
) {
  const eb = ENGINE_BLOCKS.find((e) => e.id === engineBlock) ?? ENGINE_BLOCKS[0];
  const tb = TURBO_OPTIONS.find((t) => t.id === turbo) ?? TURBO_OPTIONS[0];
  const af = AIR_FILTERS.find((a) => a.id === airFilter) ?? AIR_FILTERS[0];

  const engineBoost = 1 + engineTier * 0.055 + eb.speedBonus + af.respBonus * 0.5;
  const accelBoost = engineBoost + tb.accelBonus + af.respBonus * 0.6;
  const tireBoost = 1 + tireTier * 0.095;
  const brakeBoost = 1 + brakeTier * 0.09;
  const suspBoost = 1 + suspensionTier * 0.075;
  const nitroBoost = 1 + nitroTier * 0.1;

  const powerHp = Math.round((car.powerHp + eb.hpBonus * 0.45 + tb.hpBonus * 0.45 + af.hpBonus * 0.5) * (1 + engineTier * 0.12));
  const topSpeedKmh = Math.round(52 * car.speedMult * engineBoost * 3.6);
  const accelScore = Math.min(100, Math.round(car.accelMult * accelBoost * 66));
  const brakeScore = Math.min(100, Math.round(car.brakeMult * brakeBoost * 72));
  const handlingScore = Math.min(100, Math.round(((car.gripMult + car.handlingMult) * 0.5) * tireBoost * suspBoost * 68));
  const nitroScore = Math.min(100, Math.round(56 * nitroBoost));
  const zeroToHundred = Math.max(1.6, Number((4.9 / (car.accelMult * accelBoost)).toFixed(1)));

  return {
    powerHp,
    topSpeedKmh,
    accelScore,
    brakeScore,
    handlingScore,
    nitroScore,
    zeroToHundred,
  };
}
