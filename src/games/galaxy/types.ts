export type GalaxyLang = 'fr' | 'en' | 'es';

export type QualityPreset = 'auto' | 'high' | 'medium' | 'low';

export type SpaceObjectKind =
  | 'planet'
  | 'sun'
  | 'moon'
  | 'star'
  | 'cosmic_crystal'
  | 'meteorite'
  | 'comet'
  | 'satellite'
  | 'energy_sphere'
  | 'dark_matter'
  | 'mini_galaxy'
  | 'black_hole';

export type SpecialKind =
  | 'none'
  | 'beam_h'
  | 'beam_v'
  | 'satellite'
  | 'supernova'
  | 'cosmic_blast'
  | 'multi_lightning'
  | 'black_hole'
  | 'galactic_phenomenon';

export type ObstacleKind =
  | 'none'
  | 'ice'
  | 'shield'
  | 'dark_matter'
  | 'plasma_lock'
  | 'martian'
  | 'astro_bot';

export type ObjectiveKind =
  | 'score'
  | 'collect'
  | 'obstacles'
  | 'boss'
  | 'timed';

export type BoosterKind =
  | 'hammer'
  | 'beam_cross'
  | 'nova_bomb'
  | 'shuffle_vortex'
  | 'black_hole_orb';

export type CosmicPhenomenon =
  | 'aurora_storm'
  | 'electric_arc'
  | 'solar_flare'
  | 'meteor_shower'
  | 'gravity_lens'
  | 'prism_drift'
  | 'antimatter_rift'
  | 'time_vortex'
  | 'nebula_bloom'
  | 'void_pulse';

export type MechanicTwist =
  | 'standard'
  | 'gravity_boost'
  | 'portal_warp'
  | 'shield_regen'
  | 'double_charge'
  | 'time_bonus'
  | 'chain_amp'
  | 'dark_spread';

export interface GalaxyPalette {
  primary: string;
  secondary: string;
  accent: string;
  nebulaA: string;
  nebulaB: string;
  bgHex: string;
  frameHex: string;
  tileA: string;
  tileB: string;
  rimHex: string;
}

export interface GalaxyDefinition {
  id: number; // 1..50
  sector: number; // 1..5
  slug: string;
  names: Record<GalaxyLang, string>;
  taglines: Record<GalaxyLang, string>;
  palette: GalaxyPalette;
  objects: SpaceObjectKind[]; // 6 active object types for crisp readability
  phenomenon: CosmicPhenomenon;
  obstacleFlavor: Exclude<ObstacleKind, 'none'>;
  mechanic: MechanicTwist;
  bossName: Record<GalaxyLang, string>;
  bossArchetype: 'singularity' | 'solar_titan' | 'frost_leviathan' | 'storm_archon' | 'prism_empress' | 'void_sovereign';
  mapX: number; // 0..100 normalized
  mapY: number; // 0..100 normalized
  musicRootHz: number;
  musicMood: 'serene' | 'electric' | 'epic' | 'mystery' | 'radiant';
}

export interface LevelObjective {
  kind: ObjectiveKind;
  target: number;
  objectKind?: SpaceObjectKind;
  obstacleKind?: Exclude<ObstacleKind, 'none'>;
}

export interface PortalPair {
  from: [number, number];
  to: [number, number];
}

export interface LevelSpec {
  galaxyId: number; // 1..50
  levelInGalaxy: number; // 1..2000
  globalLevel: number; // 1..100000
  seed: number;
  rows: number;
  cols: number;
  objectTypes: SpaceObjectKind[];
  moves: number;
  timeLimitSec: number; // 0 = untimed
  starThresholds: [number, number, number];
  objectives: LevelObjective[];
  isBossLevel: boolean;
  bossMaxHp: number;
  bossIntervalMoves: number;
  holes: [number, number][];
  obstacles: Array<{ r: number; c: number; kind: Exclude<ObstacleKind, 'none'>; hp: number }>;
  portals: PortalPair[];
  mechanic: MechanicTwist;
  difficulty: number; // 1..100
}

export interface TileData {
  id: number;
  kind: SpaceObjectKind;
  special: SpecialKind;
  row: number;
  col: number;
  fusedTier: number; // 0=normal, 1=charged, 2=solar, 3=supernova, 4=cosmic vortex
}

export interface ObstacleCell {
  kind: ObstacleKind;
  hp: number;
}

export interface BoardState {
  spec: LevelSpec;
  grid: Array<Array<TileData | null>>;
  obstacles: ObstacleCell[][];
  holes: boolean[][];
  portalMap: Map<string, [number, number]>;
  nextTileId: number;
}

export interface BoardVfxEvent {
  type:
    | 'match'
    | 'lightning'
    | 'beam_h'
    | 'beam_v'
    | 'satellite'
    | 'supernova'
    | 'cosmic_blast'
    | 'black_hole'
    | 'galactic_phenomenon'
    | 'fusion'
    | 'obstacle_hit'
    | 'boss_hit'
    | 'portal'
    | 'meteor_storm'
    | 'shockwave'
    | 'star_rain'
    | 'shuffle';
  cells: Array<[number, number]>;
  origin?: [number, number];
  color?: string;
  secondaryColor?: string;
  label?: string;
  targetKind?: SpaceObjectKind;
}

export interface MatchResolutionResult {
  clearedCount: number;
  scoreGain: number;
  comboStep: number;
  collected: Partial<Record<SpaceObjectKind, number>>;
  obstaclesCleared: Partial<Record<Exclude<ObstacleKind, 'none'>, number>>;
  bossDamage: number;
  createdSpecials: Array<{ r: number; c: number; special: SpecialKind; kind: SpaceObjectKind }>;
  vfx: BoardVfxEvent[];
  fusionLabelKey?: string;
  fusionTitle?: string;
  chainBonus: number;
}

export interface MissionProgress {
  id: string;
  titleKey: string;
  metric: 'levels' | 'combos' | 'specials' | 'score' | 'obstacles' | 'boss';
  target: number;
  progress: number;
  claimed: boolean;
  dustReward: number;
  boosterReward?: BoosterKind;
}

export interface CosmicChest {
  id: string;
  tier: 'bronze' | 'silver' | 'gold' | 'nebula';
  earnedAt: number;
  opened: boolean;
}

export interface LeaderboardEntry {
  id: string;
  alias: string;
  score: number;
  galaxyId: number;
  level: number;
  date: number;
}

export interface GalaxyProgressSummary {
  highestUnlocked: number; // 1..2000
  completedCount: number;
  totalStars: number;
  bestLevelStars: Record<number, 1 | 2 | 3>;
  bossDefeated: number;
}

export interface GalaxySaveData {
  version: number;
  lang: GalaxyLang;
  quality: QualityPreset;
  musicMuted: boolean;
  sfxMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
  playerAlias: string;
  activeGalaxyId: number;
  activeLevel: number;
  cosmicDust: number;
  totalScore: number;
  totalLevelsWon: number;
  totalSpecialsCreated: number;
  totalBossesDefeated: number;
  maxCombo: number;
  totalObstaclesCleared: number;
  boosters: Record<BoosterKind, number>;
  unlockedBoosters: BoosterKind[];
  unlockedTrophies: string[];
  chests: CosmicChest[];
  missionsDate: string;
  missions: MissionProgress[];
  eventScore: number;
  eventDate: string;
  leaderboard: LeaderboardEntry[];
  galaxies: Record<number, GalaxyProgressSummary>;
}
