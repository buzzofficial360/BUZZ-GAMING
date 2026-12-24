import { lazy, ComponentType } from 'react';
import { GameComponentProps, GameId } from '../core/types';

export const GAME_COMPONENTS: Record<GameId, React.LazyExoticComponent<ComponentType<GameComponentProps>>> = {
  // Sport & Simulation (1-10)
  racing: lazy(() => import('./sports/RacingGame')),
  tennis: lazy(() => import('./sports/TennisGame')),
  football: lazy(() => import('./sports/FootballGame')),
  basket: lazy(() => import('./sports/BasketGame')),
  bowling: lazy(() => import('./sports/BowlingGame')),
  billard: lazy(() => import('./sports/BillardGame')),
  golf: lazy(() => import('./sports/GolfGame')),
  pingpong: lazy(() => import('./sports/PingPongGame')),
  peche: lazy(() => import('./sports/PecheGame')),
  moto: lazy(() => import('./sports/MotoGame')),

  // Réflexion & Stratégie (11-20)
  dames: lazy(() => import('./strategy/DamesGame')),
  echecs: lazy(() => import('./strategy/EchecsGame')),
  puissance4: lazy(() => import('./strategy/Puissance4Game')),
  oxo: lazy(() => import('./strategy/OxoGame')),
  sudoku: lazy(() => import('./strategy/SudokuGame')),
  game2048: lazy(() => import('./strategy/Game2048')),
  memory: lazy(() => import('./strategy/MemoryGame')),
  solitaire: lazy(() => import('./strategy/SolitaireGame')),
  puzzle: lazy(() => import('./strategy/PuzzleGame')),
  labyrinthe: lazy(() => import('./strategy/LabyrintheGame')),

  // Arcade & Divertissement (21-30)
  candy: lazy(() => import('./arcade/CandyGame')),
  flipper: lazy(() => import('./arcade/FlipperGame')),
  snake: lazy(() => import('./arcade/SnakeGame')),
  runner: lazy(() => import('./arcade/RunnerGame')),
  cassebriques: lazy(() => import('./arcade/CasseBriquesGame')),
  bubble: lazy(() => import('./arcade/BubbleGame')),
  reflexes: lazy(() => import('./arcade/ReflexesGame')),
  quiz: lazy(() => import('./arcade/QuizGame')),
  chifoumi: lazy(() => import('./arcade/ChifoumiGame')),
  kart: lazy(() => import('./arcade/KartGame')),
  galaxy_crush: lazy(() => import('./galaxy/BuzzGalaxyCrushWrapper')),
};
