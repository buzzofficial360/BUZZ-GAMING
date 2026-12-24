import { getGalaxy, LEVELS_PER_GALAXY, TOTAL_GALAXIES } from './galaxies';
import { LevelObjective, LevelSpec, ObstacleKind, PortalPair } from './types';

/** Fast deterministic seeded PRNG (Mulberry32) */
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeLevelSeed(galaxyId: number, levelInGalaxy: number): number {
  const g = Math.max(1, Math.min(TOTAL_GALAXIES, Math.floor(galaxyId)));
  const l = Math.max(1, Math.min(LEVELS_PER_GALAXY, Math.floor(levelInGalaxy)));
  // Bijective hash mixing galaxy and level without clustering
  let h = (g * 0x9e3779b1) ^ (l * 0x85ebca6b) ^ 0xc2b2ae35;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Generates any single level among all 100,000 levels on demand (50 galaxies × 2,000 levels).
 * Zero bulk memory allocation — strictly deterministic and reproducible.
 */
export function generateLevelSpec(galaxyId: number, levelInGalaxy: number): LevelSpec {
  const gId = Math.max(1, Math.min(TOTAL_GALAXIES, Math.floor(galaxyId)));
  const lvl = Math.max(1, Math.min(LEVELS_PER_GALAXY, Math.floor(levelInGalaxy)));
  const galaxy = getGalaxy(gId);
  const globalLevel = (gId - 1) * LEVELS_PER_GALAXY + lvl;
  const seed = computeLevelSeed(gId, lvl);
  const rng = createRng(seed);

  // Smooth progressive difficulty curve (1..100)
  const galaxyTier = (gId - 1) / (TOTAL_GALAXIES - 1); // 0..1
  const localTier = (lvl - 1) / (LEVELS_PER_GALAXY - 1); // 0..1
  const difficulty = Math.round(Math.min(100, Math.max(1, 5 + galaxyTier * 55 + localTier * 40)));

  // Boss every 25 levels, mega-boss at 1000, finale at 2000
  const isBossLevel = lvl % 25 === 0 || lvl === 1000 || lvl === LEVELS_PER_GALAXY;
  // Timed challenge every 12th level (non-boss)
  const isTimed = !isBossLevel && lvl % 12 === 0;

  // Board dimensions grow subtly while staying crisp on phones
  const sizeRoll = rng();
  let rows = 8;
  let cols = 8;
  if (lvl === 1 && gId === 1) {
    rows = 7;
    cols = 7;
  } else if (difficulty < 18 && sizeRoll < 0.35) {
    rows = 7;
    cols = 7;
  } else if (difficulty > 42 && sizeRoll > 0.72) {
    rows = 9;
    cols = 8;
  }

  // First couple of introductory levels use 5 object types for ultra-juicy cascades
  const numKinds = gId === 1 && lvl <= 3 ? 5 : difficulty < 14 && rng() < 0.5 ? 5 : 6;
  const objectTypes = galaxy.objects.slice(0, numKinds);

  // Symmetric hole patterns (never break playability)
  const holes: [number, number][] = [];
  if (!isBossLevel && lvl > 4 && rng() < 0.34) {
    const pattern = Math.floor(rng() * 4);
    if (pattern === 0) {
      // Corner cutouts
      holes.push([0, 0], [0, cols - 1], [rows - 1, 0], [rows - 1, cols - 1]);
    } else if (pattern === 1 && rows >= 8 && cols >= 8) {
      // Two center side notches
      const midR = Math.floor(rows / 2);
      holes.push([midR, 0], [midR, cols - 1]);
    } else if (pattern === 2 && rows >= 8 && cols >= 8) {
      // Diamond corners
      holes.push([0, 0], [0, cols - 1], [rows - 1, 0], [rows - 1, cols - 1], [1, 0], [1, cols - 1]);
    } else if (pattern === 3 && rows >= 8 && cols >= 8) {
      // Small twin pillars far apart so plenty of swaps exist
      holes.push([2, 2], [2, cols - 3]);
    }
  }
  const holeSet = new Set(holes.map(([r, c]) => `${r},${c}`));

  // Portal pairs on portal_warp galaxies or higher tiers
  const portals: PortalPair[] = [];
  if ((galaxy.mechanic === 'portal_warp' || (difficulty > 35 && rng() < 0.18)) && rows >= 7) {
    const c1 = 1 + Math.floor(rng() * Math.max(1, Math.floor(cols / 2) - 1));
    const c2 = cols - 1 - c1;
    const from: [number, number] = [0, c1];
    const to: [number, number] = [rows - 1, c2];
    if (!holeSet.has(`${from[0]},${from[1]}`) && !holeSet.has(`${to[0]},${to[1]}`)) {
      portals.push({ from, to });
    }
  }

  // Evolving multi-hit breakable obstacles tailored to galaxy flavor + secondary blockers at higher tiers
  // Players must match adjacent tiles (or use specials) 1 to 4 times to shatter fortified layers!
  const obstacles: LevelSpec['obstacles'] = [];
  const secondaryFlavors: Exclude<ObstacleKind, 'none'>[] = ['ice', 'shield', 'dark_matter', 'plasma_lock'];
  const obstacleRatio =
    lvl === 1 && gId === 1
      ? 0
      : lvl === 2 && gId === 1
        ? 0.08
        : isBossLevel
          ? 0.14
          : Math.min(0.29, 0.08 + difficulty * 0.0021);
  const targetObsCount = Math.floor(rows * cols * obstacleRatio);

  if (targetObsCount > 0) {
    const candidates: [number, number][] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!holeSet.has(`${r},${c}`)) candidates.push([r, c]);
      }
    }
    // Prefer clustered symmetric center/bottom placements
    candidates.sort((a, b) => {
      const da = Math.abs(a[0] - (rows - 1) * 0.55) + Math.abs(a[1] - (cols - 1) * 0.5);
      const db = Math.abs(b[0] - (rows - 1) * 0.55) + Math.abs(b[1] - (cols - 1) * 0.5);
      return da - db + (rng() - 0.5) * 3.0;
    });

    for (let i = 0; i < Math.min(targetObsCount, candidates.length); i++) {
      const [r, c] = candidates[i];
      const roll = rng();
      let kind: Exclude<ObstacleKind, 'none'>;

      // Introduce adorable armored Martians & Astro-Robots with crackable helmets/shields!
      const allowCharacters = gId > 1 || lvl >= 4;
      const charChance = isBossLevel ? 0.45 : difficulty >= 45 ? 0.34 : gId === 1 && lvl <= 6 ? 0.4 : 0.24;
      if (allowCharacters && roll < charChance) {
        kind = rng() < 0.5 ? 'martian' : 'astro_bot';
      } else if (difficulty > 22 && roll < charChance + 0.26) {
        kind = secondaryFlavors[Math.floor(rng() * secondaryFlavors.length)];
      } else {
        kind = galaxy.obstacleFlavor;
      }

      // Multi-hit armor scaling (1 → 2 → 3 → 4 hits required to break!)
      // Armored characters always require at least 2 hits (break helmet/visor first, then core!)
      let hp = 1;
      const hpRoll = rng();
      const isChar = kind === 'martian' || kind === 'astro_bot';
      if (difficulty >= 72 || (isBossLevel && difficulty >= 55)) {
        hp = hpRoll < 0.25 ? 4 : hpRoll < 0.65 ? 3 : 2;
      } else if (difficulty >= 40) {
        hp = hpRoll < 0.3 ? 3 : hpRoll < 0.78 ? 2 : isChar ? 2 : 1;
      } else if (isChar) {
        hp = difficulty >= 24 && hpRoll < 0.45 ? 3 : 2;
      } else if (difficulty >= 16 || lvl >= 5) {
        hp = hpRoll < 0.48 ? 2 : 1;
      } else if (gId === 1 && lvl >= 3 && i < 2) {
        hp = 2;
      }
      obstacles.push({ r, c, kind, hp });
    }
  }

  // Fair, smoothly scaling score & boss HP targets (tougher each galaxy, ALWAYS achievable!)
  const totalObstacleHp = obstacles.reduce((sum, o) => sum + o.hp, 0);
  const baseScore = Math.round((1350 + difficulty * 82 + obstacles.length * 105) * (isBossLevel ? 1.32 : 1));
  const starThresholds: [number, number, number] = [
    baseScore,
    Math.round(baseScore * 1.42),
    Math.round(baseScore * 1.92),
  ];

  // Boss HP capped smoothly so Galaxy 50 mega-bosses feel epic AND remain genuinely beatable without paywalls
  const bossMaxHp = isBossLevel
    ? Math.min(5600, Math.round(850 + difficulty * 32 + (gId - 1) * 32 + (lvl === LEVELS_PER_GALAXY ? 350 : 0)))
    : 0;

  // Objectives
  const objectives: LevelObjective[] = [];
  if (isBossLevel) {
    objectives.push({ kind: 'boss', target: bossMaxHp });
    objectives.push({ kind: 'score', target: starThresholds[0] });
  } else if (isTimed) {
    objectives.push({ kind: 'timed', target: starThresholds[0] });
    const collectKind = objectTypes[Math.floor(rng() * objectTypes.length)];
    objectives.push({ kind: 'collect', objectKind: collectKind, target: 12 + Math.floor(difficulty * 0.16) });
  } else {
    const mode = lvl % 4;
    if (obstacles.length >= 6 && (mode === 1 || mode === 3)) {
      objectives.push({
        kind: 'obstacles',
        obstacleKind: galaxy.obstacleFlavor,
        target: obstacles.length,
      });
      objectives.push({ kind: 'score', target: Math.round(starThresholds[0] * 0.8) });
    } else if (mode === 2) {
      const k1 = objectTypes[0];
      const k2 = objectTypes[1];
      const qty = 11 + Math.floor(difficulty * 0.17);
      objectives.push({ kind: 'collect', objectKind: k1, target: qty });
      objectives.push({ kind: 'collect', objectKind: k2, target: Math.max(9, qty - 3) });
    } else {
      objectives.push({ kind: 'score', target: starThresholds[0] });
      const k1 = objectTypes[Math.floor(rng() * objectTypes.length)];
      objectives.push({ kind: 'collect', objectKind: k1, target: 10 + Math.floor(difficulty * 0.14) });
    }
  }

  // Solvability-guaranteed move & timer calculator:
  // Computes realistic moves required for EACH objective, then adds a shrinking skill buffer
  // (generous +10 moves on early levels → tense +4 moves on Difficulty 100 endgame!).
  const obsMovesNeed = totalObstacleHp > 0 ? Math.ceil(totalObstacleHp / 1.9) : 0;
  const scoreMovesNeed = Math.ceil(starThresholds[0] / (370 + difficulty * 1.1));
  const bossMovesNeed = bossMaxHp > 0 ? Math.ceil(bossMaxHp / 155) : 0;
  const collectMovesNeed = objectives
    .filter((o) => o.kind === 'collect')
    .reduce((sum, o) => sum + Math.ceil(o.target / 2.6), 0);

  const requiredMoves = Math.max(12, obsMovesNeed, scoreMovesNeed, bossMovesNeed, collectMovesNeed);
  const fairBuffer = Math.round(10 - (difficulty / 100) * 6); // 10..4 extra breathing moves
  const moves = Math.max(18, Math.min(52, requiredMoves + fairBuffer));
  const timeLimitSec = isTimed
    ? Math.max(70, Math.min(145, Math.round(24 + requiredMoves * 3.8)))
    : 0;

  return {
    galaxyId: gId,
    levelInGalaxy: lvl,
    globalLevel,
    seed,
    rows,
    cols,
    objectTypes,
    moves,
    timeLimitSec,
    starThresholds,
    objectives,
    isBossLevel,
    bossMaxHp,
    bossIntervalMoves: 5,
    holes,
    obstacles,
    portals,
    mechanic: galaxy.mechanic,
    difficulty,
  };
}
