export type GameCategory = 'sport' | 'strategy' | 'arcade';

export type GameId =
  // Sport & Simulation (1-10)
  | 'racing'
  | 'tennis'
  | 'football'
  | 'basket'
  | 'bowling'
  | 'billard'
  | 'golf'
  | 'pingpong'
  | 'peche'
  | 'moto'
  // Réflexion & Stratégie (11-20)
  | 'dames'
  | 'echecs'
  | 'puissance4'
  | 'oxo'
  | 'sudoku'
  | 'game2048'
  | 'memory'
  | 'solitaire'
  | 'puzzle'
  | 'labyrinthe'
  // Arcade & Divertissement (21-30)
  | 'candy'
  | 'flipper'
  | 'snake'
  | 'runner'
  | 'cassebriques'
  | 'bubble'
  | 'reflexes'
  | 'quiz'
  | 'chifoumi'
  | 'kart'
  | 'galaxy_crush';

export interface GameReward {
  id: string;
  title: string;
  unlockLevel: number;
  kind: 'skin' | 'trophy' | 'theme' | 'vehicle';
  description: string;
}

export interface GameDefinition {
  id: GameId;
  index: number;
  name: string;
  category: GameCategory;
  categoryLabel: string;
  shortDescription: string;
  tutorialSteps: string[];
  controlsSummary: string;
  accentHex: string;
  secondaryHex: string;
  rewards: GameReward[];
  hasAI: boolean;
  totalLevels: number;
}

export interface GameProgress {
  gameId: GameId;
  highestUnlocked: number; // 1..100
  completedLevels: number[]; // list of completed level numbers
  bestScore: number;
  bestLevelScores: Record<number, number>;
  playCount: number;
  lastPlayedAt: number | null;
}

export interface DailyChallenge {
  id: string;
  gameId: GameId;
  title: string;
  targetScore: number;
  level: number;
  coinReward: number;
  completed: boolean;
}

export interface BuzzSaveState {
  version: number;
  coins: number;
  muted: boolean;
  unlockedRewards: string[];
  games: Record<GameId, GameProgress>;
  completedDailyDate: string;
  completedDailyIds: string[];
}

export interface GameResult {
  won: boolean;
  score: number;
  stars?: 1 | 2 | 3;
  statsLabel?: string;
}

export interface HudState {
  score: number;
  secondaryLabel?: string;
  secondaryValue?: string | number;
  statusText?: string;
  timerSeconds?: number;
  lives?: number;
  maxLives?: number;
  combo?: number;
  objectiveText?: string;
}

export interface GameComponentProps {
  game: GameDefinition;
  level: number;
  paused: boolean;
  muted: boolean;
  restartKey: number;
  onHudChange: (hud: HudState) => void;
  onFinish: (result: GameResult) => void;
}
