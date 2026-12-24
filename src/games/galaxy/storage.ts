import { LEVELS_PER_GALAXY, TOTAL_GALAXIES } from './galaxies';
import {
  BoosterKind,
  CosmicChest,
  GalaxyLang,
  GalaxyProgressSummary,
  GalaxySaveData,
  LeaderboardEntry,
  MissionProgress,
  QualityPreset,
} from './types';

const STORAGE_KEY = 'buzz_galaxy_crush_save_v1';

const ALL_BOOSTERS: BoosterKind[] = ['hammer', 'beam_cross', 'nova_bomb', 'shuffle_vortex', 'black_hole_orb'];

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function emptyGalaxySummary(isFirst: boolean): GalaxyProgressSummary {
  return {
    highestUnlocked: isFirst ? 1 : 0,
    completedCount: 0,
    totalStars: 0,
    bestLevelStars: {},
    bossDefeated: 0,
  };
}

function buildDailyMissions(dateKey: string): MissionProgress[] {
  const seed = dateKey.split('-').reduce((a, p) => a * 17 + Number(p), 5);
  const templates: Array<{
    id: string;
    titleKey: string;
    metric: MissionProgress['metric'];
    target: number;
    dust: number;
    booster?: BoosterKind;
  }> = [
    { id: 'd_lvl', titleKey: 'm_levels', metric: 'levels', target: 3 + (seed % 3), dust: 220, booster: 'hammer' },
    { id: 'd_combo', titleKey: 'm_combos', metric: 'combos', target: 5 + (seed % 5), dust: 260, booster: 'beam_cross' },
    { id: 'd_spec', titleKey: 'm_specials', metric: 'specials', target: 4 + (seed % 4), dust: 300, booster: 'nova_bomb' },
    { id: 'd_obs', titleKey: 'm_obstacles', metric: 'obstacles', target: 15 + (seed % 15), dust: 280, booster: 'shuffle_vortex' },
    { id: 'd_score', titleKey: 'm_score', metric: 'score', target: 12000 + (seed % 4) * 3000, dust: 350, booster: 'black_hole_orb' },
  ];
  return [templates[seed % 5], templates[(seed + 1) % 5], templates[(seed + 3) % 5]].map((t) => ({
    id: `${dateKey}_${t.id}`,
    titleKey: t.titleKey,
    metric: t.metric,
    target: t.target,
    progress: 0,
    claimed: false,
    dustReward: t.dust,
    boosterReward: t.booster,
  }));
}

function createSeedLeaderboard(): LeaderboardEntry[] {
  return [
    { id: 'r1', alias: 'NovaPrime', score: 184500, galaxyId: 12, level: 420, date: Date.now() - 86400000 * 2 },
    { id: 'r2', alias: 'AstraBUZZ', score: 142300, galaxyId: 9, level: 215, date: Date.now() - 86400000 },
    { id: 'r3', alias: 'SiriusX', score: 96400, galaxyId: 6, level: 128, date: Date.now() - 3600000 * 14 },
    { id: 'r4', alias: 'VortexK', score: 68900, galaxyId: 4, level: 75, date: Date.now() - 3600000 * 6 },
    { id: 'r5', alias: 'Luna360', score: 41200, galaxyId: 2, level: 34, date: Date.now() - 3600000 * 2 },
  ];
}

export function createDefaultGalaxySave(): GalaxySaveData {
  const galaxies: Record<number, GalaxyProgressSummary> = {};
  for (let i = 1; i <= TOTAL_GALAXIES; i++) {
    galaxies[i] = emptyGalaxySummary(i === 1);
  }
  const date = todayKey();
  return {
    version: 1,
    lang: 'fr',
    quality: 'auto',
    musicMuted: false,
    sfxMuted: false,
    musicVolume: 0.35,
    sfxVolume: 0.72,
    playerAlias: 'Commandant',
    activeGalaxyId: 1,
    activeLevel: 1,
    cosmicDust: 400,
    totalScore: 0,
    totalLevelsWon: 0,
    totalSpecialsCreated: 0,
    totalBossesDefeated: 0,
    maxCombo: 0,
    totalObstaclesCleared: 0,
    boosters: {
      hammer: 3,
      beam_cross: 2,
      nova_bomb: 2,
      shuffle_vortex: 3,
      black_hole_orb: 1,
    },
    unlockedBoosters: [...ALL_BOOSTERS],
    unlockedTrophies: [],
    chests: [{ id: 'starter_chest', tier: 'silver', earnedAt: Date.now(), opened: false }],
    missionsDate: date,
    missions: buildDailyMissions(date),
    eventScore: 0,
    eventDate: date,
    leaderboard: createSeedLeaderboard(),
    galaxies,
  };
}

export function loadGalaxySave(): GalaxySaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultGalaxySave();
    const parsed = JSON.parse(raw) as Partial<GalaxySaveData>;
    const base = createDefaultGalaxySave();
    const today = todayKey();

    const galaxies: Record<number, GalaxyProgressSummary> = {};
    for (let i = 1; i <= TOTAL_GALAXIES; i++) {
      const stored = parsed.galaxies?.[i];
      if (stored) {
        galaxies[i] = {
          highestUnlocked: Math.min(LEVELS_PER_GALAXY, Math.max(i === 1 ? 1 : 0, Number(stored.highestUnlocked) || 0)),
          completedCount: Math.max(0, Number(stored.completedCount) || 0),
          totalStars: Math.max(0, Number(stored.totalStars) || 0),
          bestLevelStars: stored.bestLevelStars && typeof stored.bestLevelStars === 'object' ? stored.bestLevelStars : {},
          bossDefeated: Math.max(0, Number(stored.bossDefeated) || 0),
        };
      } else {
        galaxies[i] = emptyGalaxySummary(i === 1);
      }
    }

    return {
      ...base,
      ...parsed,
      lang: (['fr', 'en', 'es'].includes(parsed.lang ?? '') ? parsed.lang : 'fr') as GalaxyLang,
      quality: (['auto', 'high', 'medium', 'low'].includes(parsed.quality ?? '') ? parsed.quality : 'auto') as QualityPreset,
      galaxies,
      boosters: { ...base.boosters, ...(parsed.boosters ?? {}) },
      missionsDate: parsed.missionsDate === today ? today : today,
      missions:
        parsed.missionsDate === today && Array.isArray(parsed.missions) && parsed.missions.length > 0
          ? parsed.missions
          : buildDailyMissions(today),
      eventDate: parsed.eventDate === today ? today : today,
      eventScore: parsed.eventDate === today ? Number(parsed.eventScore) || 0 : 0,
      leaderboard: Array.isArray(parsed.leaderboard) && parsed.leaderboard.length > 0 ? parsed.leaderboard : base.leaderboard,
      chests: Array.isArray(parsed.chests) ? parsed.chests : base.chests,
      unlockedTrophies: Array.isArray(parsed.unlockedTrophies) ? parsed.unlockedTrophies : [],
    };
  } catch {
    return createDefaultGalaxySave();
  }
}

export function saveGalaxyData(data: GalaxySaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function resetGalaxySave(): GalaxySaveData {
  const fresh = createDefaultGalaxySave();
  saveGalaxyData(fresh);
  return fresh;
}

export interface RunOutcomeUpdate {
  next: GalaxySaveData;
  dustEarned: number;
  newTrophies: string[];
  newChest: CosmicChest | null;
  unlockedNextGalaxy: boolean;
}

function checkTrophies(data: GalaxySaveData): string[] {
  const unlocked: string[] = [];
  const tryUnlock = (id: string, cond: boolean) => {
    if (cond && !data.unlockedTrophies.includes(id)) {
      data.unlockedTrophies.push(id);
      unlocked.push(id);
    }
  };
  const openGalaxies = Object.values(data.galaxies).filter((g) => g.highestUnlocked >= 1).length;
  tryUnlock('first_star', data.totalLevelsWon >= 1);
  tryUnlock('combo_5', data.maxCombo >= 5);
  tryUnlock('combo_8', data.maxCombo >= 8);
  tryUnlock('special_15', data.totalSpecialsCreated >= 15);
  tryUnlock('boss_1', data.totalBossesDefeated >= 1);
  tryUnlock('boss_10', data.totalBossesDefeated >= 10);
  tryUnlock('levels_25', data.totalLevelsWon >= 25);
  tryUnlock('levels_100', data.totalLevelsWon >= 100);
  tryUnlock('galaxy_5', openGalaxies >= 5);
  tryUnlock('dust_5000', data.cosmicDust >= 5000);
  return unlocked;
}

export function recordGalaxyLevelOutcome(
  current: GalaxySaveData,
  params: {
    galaxyId: number;
    level: number;
    score: number;
    won: boolean;
    stars: 0 | 1 | 2 | 3;
    isBoss: boolean;
    maxCombo: number;
    specialsCreated: number;
    obstaclesCleared: number;
  },
): RunOutcomeUpdate {
  const next: GalaxySaveData = {
    ...current,
    boosters: { ...current.boosters },
    unlockedTrophies: [...current.unlockedTrophies],
    chests: [...current.chests],
    missions: current.missions.map((m) => ({ ...m })),
    leaderboard: [...current.leaderboard],
    galaxies: { ...current.galaxies },
  };
  const gSum: GalaxyProgressSummary = {
    ...(next.galaxies[params.galaxyId] ?? emptyGalaxySummary(params.galaxyId === 1)),
    bestLevelStars: { ...(next.galaxies[params.galaxyId]?.bestLevelStars ?? {}) },
  };

  next.totalScore += params.score;
  next.eventScore += params.score;
  next.maxCombo = Math.max(next.maxCombo, params.maxCombo);
  next.totalSpecialsCreated += params.specialsCreated;
  next.totalObstaclesCleared += params.obstaclesCleared;

  let dustEarned = params.won ? 90 + params.stars * 45 + (params.isBoss ? 220 : 0) : Math.min(35, Math.floor(params.score / 120));
  let newChest: CosmicChest | null = null;
  let unlockedNextGalaxy = false;

  if (params.won) {
    next.totalLevelsWon += 1;
    const prevStars: number = gSum.bestLevelStars[params.level] ?? 0;
    if (prevStars === 0) gSum.completedCount += 1;
    if (params.stars > prevStars) {
      gSum.totalStars += params.stars - prevStars;
      gSum.bestLevelStars[params.level] = (params.stars || 1) as 1 | 2 | 3;
    }
    if (params.level >= gSum.highestUnlocked && params.level < LEVELS_PER_GALAXY) {
      gSum.highestUnlocked = params.level + 1;
    }
    if (params.isBoss) {
      gSum.bossDefeated += 1;
      next.totalBossesDefeated += 1;
      newChest = {
        id: `chest_${Date.now()}_neb`,
        tier: 'nebula',
        earnedAt: Date.now(),
        opened: false,
      };
      next.chests.unshift(newChest);
    } else if (next.totalLevelsWon % 5 === 0) {
      const tier: CosmicChest['tier'] = params.stars === 3 ? 'gold' : params.stars === 2 ? 'silver' : 'bronze';
      newChest = {
        id: `chest_${Date.now()}`,
        tier,
        earnedAt: Date.now(),
        opened: false,
      };
      next.chests.unshift(newChest);
    }

    // Unlock the next galaxy cleanly every 10 levels conquered OR defeating a boss
    if (
      params.galaxyId < TOTAL_GALAXIES &&
      (next.galaxies[params.galaxyId + 1]?.highestUnlocked ?? 0) === 0 &&
      (gSum.completedCount >= 10 || params.isBoss)
    ) {
      next.galaxies[params.galaxyId + 1] = {
        ...emptyGalaxySummary(false),
        highestUnlocked: 1,
      };
      unlockedNextGalaxy = true;
      dustEarned += 300;
    }
  }

  next.galaxies[params.galaxyId] = gSum;
  next.cosmicDust += dustEarned;

  // Advance daily missions
  for (const m of next.missions) {
    if (m.claimed) continue;
    if (m.metric === 'levels' && params.won) m.progress = Math.min(m.target, m.progress + 1);
    if (m.metric === 'combos' && params.maxCombo >= 2) m.progress = Math.min(m.target, m.progress + 1);
    if (m.metric === 'specials') m.progress = Math.min(m.target, m.progress + params.specialsCreated);
    if (m.metric === 'obstacles') m.progress = Math.min(m.target, m.progress + params.obstaclesCleared);
    if (m.metric === 'score') m.progress = Math.min(m.target, m.progress + params.score);
    if (m.metric === 'boss' && params.won && params.isBoss) m.progress = Math.min(m.target, m.progress + 1);
  }

  // Update leaderboard
  if (params.score > 0) {
    next.leaderboard.push({
      id: `p_${Date.now()}`,
      alias: next.playerAlias || 'Commandant',
      score: params.score,
      galaxyId: params.galaxyId,
      level: params.level,
      date: Date.now(),
    });
    next.leaderboard.sort((a, b) => b.score - a.score);
    next.leaderboard = next.leaderboard.slice(0, 12);
  }

  const newTrophies = checkTrophies(next);
  saveGalaxyData(next);

  return { next, dustEarned, newTrophies, newChest, unlockedNextGalaxy };
}

export function openCosmicChest(
  current: GalaxySaveData,
  chestId: string,
): { next: GalaxySaveData; dust: number; booster: BoosterKind; boosterQty: number } | null {
  const chest = current.chests.find((c) => c.id === chestId && !c.opened);
  if (!chest) return null;
  const mult = chest.tier === 'nebula' ? 4 : chest.tier === 'gold' ? 2.5 : chest.tier === 'silver' ? 1.5 : 1;
  const dust = Math.round(180 * mult);
  const booster = ALL_BOOSTERS[Math.floor(Math.random() * ALL_BOOSTERS.length)];
  const boosterQty = chest.tier === 'nebula' ? 3 : chest.tier === 'gold' ? 2 : 1;

  const next: GalaxySaveData = {
    ...current,
    cosmicDust: current.cosmicDust + dust,
    boosters: {
      ...current.boosters,
      [booster]: (current.boosters[booster] ?? 0) + boosterQty,
    },
    chests: current.chests.map((c) => (c.id === chestId ? { ...c, opened: true } : c)),
  };
  saveGalaxyData(next);
  return { next, dust, booster, boosterQty };
}

export function claimDailyMission(current: GalaxySaveData, missionId: string): GalaxySaveData {
  const m = current.missions.find((x) => x.id === missionId);
  if (!m || m.claimed || m.progress < m.target) return current;
  const next: GalaxySaveData = {
    ...current,
    cosmicDust: current.cosmicDust + m.dustReward,
    boosters: { ...current.boosters },
    missions: current.missions.map((x) => (x.id === missionId ? { ...x, claimed: true } : x)),
  };
  if (m.boosterReward) {
    next.boosters[m.boosterReward] = (next.boosters[m.boosterReward] ?? 0) + 1;
  }
  saveGalaxyData(next);
  return next;
}

export function getTotalConqueredLevels(data: GalaxySaveData): number {
  return Object.values(data.galaxies).reduce((s, g) => s + g.completedCount, 0);
}

export function getUnlockedGalaxiesCount(data: GalaxySaveData): number {
  return Object.values(data.galaxies).filter((g) => g.highestUnlocked >= 1).length;
}
