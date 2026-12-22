import { ACTIVE_GAMES_CATALOG, GAMES_CATALOG } from './catalog';
import { BuzzSaveState, DailyChallenge, GameId, GameProgress } from './types';

const STORAGE_KEY = 'buzz_gaming_save_v1';

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createEmptyProgress(gameId: GameId): GameProgress {
  return {
    gameId,
    highestUnlocked: 1,
    completedLevels: [],
    bestScore: 0,
    bestLevelScores: {},
    playCount: 0,
    lastPlayedAt: null,
  };
}

export function createDefaultSave(): BuzzSaveState {
  const games = {} as Record<GameId, GameProgress>;
  for (const g of GAMES_CATALOG) {
    games[g.id] = createEmptyProgress(g.id);
  }
  return {
    version: 1,
    coins: 0,
    muted: false,
    unlockedRewards: [],
    games,
    completedDailyDate: getTodayKey(),
    completedDailyIds: [],
  };
}

export function loadSaveState(): BuzzSaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<BuzzSaveState>;
    const base = createDefaultSave();
    base.coins = typeof parsed.coins === 'number' ? parsed.coins : 0;
    base.muted = typeof parsed.muted === 'boolean' ? parsed.muted : false;
    base.unlockedRewards = Array.isArray(parsed.unlockedRewards) ? parsed.unlockedRewards : [];
    const today = getTodayKey();
    if (parsed.completedDailyDate === today && Array.isArray(parsed.completedDailyIds)) {
      base.completedDailyDate = today;
      base.completedDailyIds = parsed.completedDailyIds;
    } else {
      base.completedDailyDate = today;
      base.completedDailyIds = [];
    }
    if (parsed.games && typeof parsed.games === 'object') {
      for (const g of GAMES_CATALOG) {
        const stored = parsed.games[g.id];
        if (stored) {
          base.games[g.id] = {
            gameId: g.id,
            highestUnlocked: Math.min(100, Math.max(1, Number(stored.highestUnlocked) || 1)),
            completedLevels: Array.isArray(stored.completedLevels)
              ? Array.from(new Set(stored.completedLevels.filter((n) => n >= 1 && n <= 100))).sort((a, b) => a - b)
              : [],
            bestScore: Number(stored.bestScore) || 0,
            bestLevelScores: stored.bestLevelScores && typeof stored.bestLevelScores === 'object' ? stored.bestLevelScores : {},
            playCount: Number(stored.playCount) || 0,
            lastPlayedAt: typeof stored.lastPlayedAt === 'number' ? stored.lastPlayedAt : null,
          };
        }
      }
    }
    return base;
  } catch {
    return createDefaultSave();
  }
}

export function saveSaveState(state: BuzzSaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors silently
  }
}

export interface FinishUpdateResult {
  nextState: BuzzSaveState;
  coinsEarned: number;
  isNewBest: boolean;
  newlyUnlockedRewards: string[];
  dailyCompletedId: string | null;
}

export function recordGameOutcome(
  current: BuzzSaveState,
  gameId: GameId,
  level: number,
  score: number,
  won: boolean,
): FinishUpdateResult {
  const next: BuzzSaveState = {
    ...current,
    unlockedRewards: [...current.unlockedRewards],
    completedDailyIds: [...current.completedDailyIds],
    games: { ...current.games },
  };
  const prog: GameProgress = {
    ...next.games[gameId],
    completedLevels: [...next.games[gameId].completedLevels],
    bestLevelScores: { ...next.games[gameId].bestLevelScores },
  };

  prog.playCount += 1;
  prog.lastPlayedAt = Date.now();
  const isNewBest = score > prog.bestScore;
  if (isNewBest) {
    prog.bestScore = score;
  }
  const prevLvlScore = prog.bestLevelScores[level] || 0;
  if (score > prevLvlScore) {
    prog.bestLevelScores[level] = score;
  }

  let coinsEarned = won ? 20 + Math.floor(level * 1.5) : Math.min(10, Math.floor(score / 100));
  const newlyUnlockedRewards: string[] = [];

  if (won) {
    if (!prog.completedLevels.includes(level)) {
      prog.completedLevels.push(level);
      prog.completedLevels.sort((a, b) => a - b);
      coinsEarned += 15;
    }
    if (level >= prog.highestUnlocked && level < 100) {
      prog.highestUnlocked = level + 1;
    }
    const gameDef = GAMES_CATALOG.find((g) => g.id === gameId);
    if (gameDef) {
      for (const reward of gameDef.rewards) {
        if (prog.completedLevels.length >= reward.unlockLevel && !next.unlockedRewards.includes(reward.id)) {
          next.unlockedRewards.push(reward.id);
          newlyUnlockedRewards.push(reward.title);
          coinsEarned += 50;
        }
      }
    }
  }

  // Check daily challenges
  let dailyCompletedId: string | null = null;
  const dailies = getDailyChallenges(next);
  for (const dc of dailies) {
    if (!dc.completed && dc.gameId === gameId && (won || score >= dc.targetScore)) {
      if (!next.completedDailyIds.includes(dc.id)) {
        next.completedDailyIds.push(dc.id);
        coinsEarned += dc.coinReward;
        dailyCompletedId = dc.id;
      }
    }
  }

  next.coins += coinsEarned;
  next.games[gameId] = prog;
  saveSaveState(next);

  return {
    nextState: next,
    coinsEarned,
    isNewBest,
    newlyUnlockedRewards,
    dailyCompletedId,
  };
}

export function getTotalCompletedLevels(state: BuzzSaveState): number {
  return ACTIVE_GAMES_CATALOG.reduce((sum, g) => sum + (state.games[g.id]?.completedLevels.length ?? 0), 0);
}

export function getDailyChallenges(state: BuzzSaveState): DailyChallenge[] {
  const today = getTodayKey();
  const seed = today.split('-').reduce((acc, part) => acc * 31 + Number(part), 7);
  const picked: DailyChallenge[] = [];
  const usedIndices = new Set<number>();

  for (let i = 0; i < 3; i++) {
    let idx = (seed + i * 5) % ACTIVE_GAMES_CATALOG.length;
    while (usedIndices.has(idx)) {
      idx = (idx + 1) % ACTIVE_GAMES_CATALOG.length;
    }
    usedIndices.add(idx);
    const game = ACTIVE_GAMES_CATALOG[idx];
    const targetLevel = Math.min(100, Math.max(1, state.games[game.id].highestUnlocked));
    const targetScore = 250 + i * 150 + targetLevel * 20;
    const id = `${today}_${game.id}`;
    picked.push({
      id,
      gameId: game.id,
      title: `Réussir le niveau ${targetLevel} de ${game.name}`,
      targetScore,
      level: targetLevel,
      coinReward: 80 + i * 30,
      completed: state.completedDailyDate === today && state.completedDailyIds.includes(id),
    });
  }
  return picked;
}

export function exportProgressJson(state: BuzzSaveState): string {
  return JSON.stringify(state, null, 2);
}

export function importProgressJson(json: string): BuzzSaveState | null {
  try {
    const parsed = JSON.parse(json) as Partial<BuzzSaveState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.games) return null;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    return loadSaveState();
  } catch {
    return null;
  }
}

export function resetAllProgress(): BuzzSaveState {
  const fresh = createDefaultSave();
  saveSaveState(fresh);
  return fresh;
}
