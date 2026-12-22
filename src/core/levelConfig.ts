/**
 * Générateur paramétrique déterministe pour 100 niveaux progressifs par jeu (3 000 niveaux).
 * Utilisé par l'ensemble des 30 moteurs de jeu pour faire évoluer réellement la difficulté,
 * les décors, la vitesse, l'IA et les objectifs.
 */
export interface LevelCurve {
  level: number; // 1..100
  t: number; // 0..1 progression normalisée
  tier: number; // 1..5 paliers visuels/thématiques
  aiSkill: number; // 0.18..0.97
  speedMul: number; // 1.0..2.2
  targetScore: number;
  timeLimitSec: number;
  seed: number;
}

export function getLevelCurve(level: number, gameSalt = 1): LevelCurve {
  const clamped = Math.min(100, Math.max(1, Math.floor(level)));
  const t = (clamped - 1) / 99;
  const tier = Math.min(5, Math.floor((clamped - 1) / 20) + 1);
  return {
    level: clamped,
    t,
    tier,
    aiSkill: 0.18 + t * 0.79,
    speedMul: 1 + t * 1.15,
    targetScore: 150 + clamped * 45 + Math.floor(t * t * 600),
    timeLimitSec: Math.max(30, 120 - Math.floor(t * 50)),
    seed: (clamped * 2654435761 + gameSalt * 1013904223) >>> 0,
  };
}

export function seededRand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
