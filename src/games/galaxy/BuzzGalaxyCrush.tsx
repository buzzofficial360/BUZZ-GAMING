import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronRight,
  Crosshair,
  Flame,
  Gift,
  Globe,
  Hammer,
  Lightbulb,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Shuffle,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { galaxyAudio } from './audio';
import { BoardRenderer3D } from './boardRenderer3D';
import {
  applyBooster,
  applyBossCounter,
  applyGravityAndRefill,
  countRemainingObstacles,
  createBoard,
  findHintMove,
  isValidMove,
  resolveMatchesOnBoard,
  resolveSpecialSwap,
  revertSwap,
  shuffleBoardTiles,
  trySwapTiles,
} from './engine';
import { getGalaxy, TOTAL_GALAXIES, TOTAL_GALAXY_LEVELS } from './galaxies';
import { GalaxyMap } from './GalaxyMap';
import { GALAXY_I18N } from './i18n';
import { generateLevelSpec } from './levelGenerator';
import { SpaceBackdrop3D } from './spaceBackdrop3D';
import {
  claimDailyMission,
  getTotalConqueredLevels,
  getUnlockedGalaxiesCount,
  loadGalaxySave,
  openCosmicChest,
  recordGalaxyLevelOutcome,
  resetGalaxySave,
  saveGalaxyData,
} from './storage';
import {
  BoardState,
  BoosterKind,
  GalaxyLang,
  GalaxySaveData,
  LevelSpec,
  QualityPreset,
  SpaceObjectKind,
} from './types';

interface BuzzGalaxyCrushProps {
  onExit: () => void;
  onSyncScore?: (score: number, won: boolean, level: number) => void;
}

type ScreenMode = 'hub' | 'playing';
type DrawerTab =
  | null
  | 'missions'
  | 'chests'
  | 'powers'
  | 'trophies'
  | 'leaderboard'
  | 'events'
  | 'settings';

const BOOSTER_LIST: BoosterKind[] = [
  'hammer',
  'beam_cross',
  'nova_bomb',
  'shuffle_vortex',
  'black_hole_orb',
];

const BOOSTER_ICONS: Record<BoosterKind, typeof Hammer> = {
  hammer: Hammer,
  beam_cross: Zap,
  nova_bomb: Flame,
  shuffle_vortex: Shuffle,
  black_hole_orb: Crosshair,
};

const ALL_TROPHIES = [
  'first_star',
  'combo_5',
  'special_15',
  'boss_1',
  'levels_25',
  'levels_100',
  'galaxy_5',
  'dust_5000',
  'boss_10',
  'combo_8',
];

export default function BuzzGalaxyCrush({ onExit, onSyncScore }: BuzzGalaxyCrushProps) {
  const [save, setSave] = useState<GalaxySaveData>(() => loadGalaxySave());
  const [screen, setScreen] = useState<ScreenMode>('hub');
  const [showMap, setShowMap] = useState(false);
  const [drawer, setDrawer] = useState<DrawerTab>(null);
  const [warpingTo, setWarpingTo] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Active gameplay state
  const [activeSpec, setActiveSpec] = useState<LevelSpec | null>(null);
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(20);
  const [timeLeft, setTimeLeft] = useState(0);
  const [bossHp, setBossHp] = useState(0);
  const [collected, setCollected] = useState<Partial<Record<SpaceObjectKind, number>>>({});
  const [obstaclesLeft, setObstaclesLeft] = useState(0);
  const [comboDisplay, setComboDisplay] = useState(0);
  const [fusionBanner, setFusionBanner] = useState<string | null>(null);
  const [activeBooster, setActiveBooster] = useState<BoosterKind | null>(null);
  const [paused, setPaused] = useState(false);
  const [runResult, setRunResult] = useState<{
    won: boolean;
    stars: 0 | 1 | 2 | 3;
    score: number;
    dustEarned: number;
    newTrophies: string[];
    unlockedNextGalaxy: boolean;
    chestEarned: boolean;
  } | null>(null);
  const [chestToast, setChestToast] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const backdropHostRef = useRef<HTMLDivElement>(null);
  const boardHostRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<SpaceBackdrop3D | null>(null);
  const boardRendererRef = useRef<BoardRenderer3D | null>(null);
  const boardStateRef = useRef<BoardState | null>(null);
  const selectedCellRef = useRef<[number, number] | null>(null);
  const resolvingRef = useRef(false);
  const runStatsRef = useRef({ maxCombo: 0, specials: 0, obstaclesCleared: 0, movesUsed: 0 });
  const activeBoosterRef = useRef<BoosterKind | null>(null);
  const pausedRef = useRef(false);
  const runEndedRef = useRef(false);
  const scoreRef = useRef(0);
  const movesLeftRef = useRef(20);
  const bossHpRef = useRef(0);
  const collectedRef = useRef<Partial<Record<SpaceObjectKind, number>>>({});

  const lang = save.lang;
  const t = GALAXY_I18N[lang];
  const currentGalaxy = useMemo(() => getGalaxy(save.activeGalaxyId), [save.activeGalaxyId]);
  const totalConquered = useMemo(() => getTotalConqueredLevels(save), [save]);
  const unlockedGalaxies = useMemo(() => getUnlockedGalaxiesCount(save), [save]);
  const unopenedChests = useMemo(() => save.chests.filter((c) => !c.opened).length, [save.chests]);

  // Keep refs mirrored for pointer callbacks
  activeBoosterRef.current = activeBooster;
  pausedRef.current = paused;

  // Audio config sync
  useEffect(() => {
    galaxyAudio.configure({
      musicMuted: save.musicMuted,
      sfxMuted: save.sfxMuted,
      musicVolume: save.musicVolume,
      sfxVolume: save.sfxVolume,
    });
    galaxyAudio.setGalaxyMood(currentGalaxy.musicRootHz, currentGalaxy.musicMood);
  }, [save.musicMuted, save.sfxMuted, save.musicVolume, save.sfxVolume, currentGalaxy]);

  // Start ambient music after first user gesture
  useEffect(() => {
    const unlock = () => {
      galaxyAudio.startMusic();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      galaxyAudio.stopMusic();
    };
  }, []);

  // Mount persistent 3D Earth + Nebula + Aurora + Warp Tunnel backdrop
  useEffect(() => {
    if (!backdropHostRef.current) return;
    const bd = new SpaceBackdrop3D(backdropHostRef.current, currentGalaxy, save.quality);
    backdropRef.current = bd;
    return () => {
      bd.dispose();
      backdropRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    backdropRef.current?.setGalaxyTheme(currentGalaxy);
  }, [currentGalaxy]);

  useEffect(() => {
    backdropRef.current?.setQuality(save.quality);
    boardRendererRef.current?.setQuality(save.quality);
  }, [save.quality]);

  useEffect(() => {
    backdropRef.current?.setHubMode(screen === 'hub');
  }, [screen]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    galaxyAudio.click();
    if (!document.fullscreenElement) {
      rootRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const updateSave = useCallback((updater: (prev: GalaxySaveData) => GalaxySaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveGalaxyData(next);
      return next;
    });
  }, []);

  const finishLevel = useCallback(
    (won: boolean, finalScore: number) => {
      if (runEndedRef.current || !activeSpec) return;
      runEndedRef.current = true;
      const [s1, s2, s3] = activeSpec.starThresholds;
      const stars: 0 | 1 | 2 | 3 = won ? (finalScore >= s3 ? 3 : finalScore >= s2 ? 2 : s1 > 0 ? 1 : 1) : 0;

      if (won) galaxyAudio.victory();
      else galaxyAudio.defeat();

      setSave((prev) => {
        const res = recordGalaxyLevelOutcome(prev, {
          galaxyId: activeSpec.galaxyId,
          level: activeSpec.levelInGalaxy,
          score: finalScore,
          won,
          stars,
          isBoss: activeSpec.isBossLevel,
          maxCombo: runStatsRef.current.maxCombo,
          specialsCreated: runStatsRef.current.specials,
          obstaclesCleared: runStatsRef.current.obstaclesCleared,
        });
        setRunResult({
          won,
          stars,
          score: finalScore,
          dustEarned: res.dustEarned,
          newTrophies: res.newTrophies,
          unlockedNextGalaxy: res.unlockedNextGalaxy,
          chestEarned: Boolean(res.newChest),
        });
        return res.next;
      });
      onSyncScore?.(finalScore, won, activeSpec.levelInGalaxy);
    },
    [activeSpec, onSyncScore],
  );

  const checkOutcome = useCallback(
    (spec: LevelSpec, curScore: number, curMoves: number, curBossHp: number, curObsLeft: number, curCollected: Partial<Record<SpaceObjectKind, number>>) => {
      if (runEndedRef.current) return true;
      const allMet = spec.objectives.every((obj) => {
        if (obj.kind === 'score' || obj.kind === 'timed') return curScore >= obj.target;
        if (obj.kind === 'boss') return curBossHp <= 0;
        if (obj.kind === 'obstacles') return curObsLeft <= 0;
        if (obj.kind === 'collect' && obj.objectKind) return (curCollected[obj.objectKind] ?? 0) >= obj.target;
        return true;
      });
      if (allMet) {
        finishLevel(true, curScore);
        return true;
      }
      if (spec.timeLimitSec === 0 && curMoves <= 0) {
        finishLevel(false, curScore);
        return true;
      }
      return false;
    },
    [finishLevel],
  );

  // Trigger cascade resolution loop
  const runResolutionCascade = useCallback(
    async (preferredAnchors: Array<[number, number]>, initialCombo: number, alreadyResolvedFirst = false) => {
      const board = boardStateRef.current;
      const renderer = boardRendererRef.current;
      if (!board || !renderer) return;

      let combo = initialCombo;
      let localScore = scoreRef.current;
      let localBossHp = bossHpRef.current;
      const localCollected = { ...collectedRef.current };

      const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

      if (!alreadyResolvedFirst) {
        // Resolve matches until stable
        for (let step = 0; step < 14; step++) {
          const res = resolveMatchesOnBoard(board, combo, step === 0 ? preferredAnchors : []);
          if (!res) break;
          combo++;
          runStatsRef.current.maxCombo = Math.max(runStatsRef.current.maxCombo, combo);
          runStatsRef.current.specials += res.createdSpecials.length;
          const obsSum = Object.values(res.obstaclesCleared).reduce((a, b) => a + (b ?? 0), 0);
          runStatsRef.current.obstaclesCleared += obsSum;

          localScore += res.scoreGain + res.chainBonus;
          localBossHp = Math.max(0, localBossHp - res.bossDamage);
          Object.entries(res.collected).forEach(([k, v]) => {
            const key = k as SpaceObjectKind;
            localCollected[key] = (localCollected[key] ?? 0) + (v ?? 0);
          });

          // SFX
          if (res.vfx.some((e) => e.type === 'galactic_phenomenon' || e.type === 'black_hole')) galaxyAudio.blackHole();
          else if (res.vfx.some((e) => e.type === 'supernova' || e.type === 'cosmic_blast')) galaxyAudio.supernova();
          else if (res.vfx.some((e) => e.type === 'beam_h' || e.type === 'beam_v' || e.type === 'lightning')) galaxyAudio.beam();
          else galaxyAudio.match(combo);

          setComboDisplay(combo);
          if (res.fusionTitle) {
            setFusionBanner(res.fusionTitle);
            window.setTimeout(() => setFusionBanner((b) => (b === res.fusionTitle ? null : b)), 1400);
          }

          renderer.playVfxEvents(res.vfx);
          renderer.syncBoardState(board);
          setScore(localScore);
          scoreRef.current = localScore;
          setBossHp(localBossHp);
          bossHpRef.current = localBossHp;
          setCollected({ ...localCollected });
          collectedRef.current = { ...localCollected };
          setObstaclesLeft(countRemainingObstacles(board));

          await wait(240);
          applyGravityAndRefill(board);
          renderer.syncBoardState(board);
          await wait(260);
        }
      } else {
        await wait(220);
        applyGravityAndRefill(board);
        renderer.syncBoardState(board);
        await wait(240);
        // Continue cascades
        for (let step = 0; step < 14; step++) {
          const res = resolveMatchesOnBoard(board, combo, []);
          if (!res) break;
          combo++;
          runStatsRef.current.maxCombo = Math.max(runStatsRef.current.maxCombo, combo);
          runStatsRef.current.specials += res.createdSpecials.length;
          const obsSum = Object.values(res.obstaclesCleared).reduce((a, b) => a + (b ?? 0), 0);
          runStatsRef.current.obstaclesCleared += obsSum;
          localScore += res.scoreGain + res.chainBonus;
          localBossHp = Math.max(0, localBossHp - res.bossDamage);
          Object.entries(res.collected).forEach(([k, v]) => {
            const key = k as SpaceObjectKind;
            localCollected[key] = (localCollected[key] ?? 0) + (v ?? 0);
          });
          galaxyAudio.match(combo);
          setComboDisplay(combo);
          renderer.playVfxEvents(res.vfx);
          renderer.syncBoardState(board);
          setScore(localScore);
          scoreRef.current = localScore;
          setBossHp(localBossHp);
          bossHpRef.current = localBossHp;
          setCollected({ ...localCollected });
          collectedRef.current = { ...localCollected };
          setObstaclesLeft(countRemainingObstacles(board));
          await wait(230);
          applyGravityAndRefill(board);
          renderer.syncBoardState(board);
          await wait(250);
        }
      }

      // Boss counterattack every N moves
      if (board.spec.isBossLevel && localBossHp > 0 && runStatsRef.current.movesUsed % board.spec.bossIntervalMoves === 0) {
        const hit = applyBossCounter(board);
        if (hit) {
          renderer.playVfxEvents([{ type: 'shockwave', cells: [hit], origin: hit, color: '#a855f7' }]);
          renderer.syncBoardState(board);
        }
      }

      // Auto-shuffle on deadlock
      if (!findHintMove(board)) {
        shuffleBoardTiles(board);
        renderer.playVfxEvents([{ type: 'shuffle', cells: [], color: '#38bdf8' }]);
        renderer.syncBoardState(board);
      }

      const obsRemaining = countRemainingObstacles(board);
      setObstaclesLeft(obsRemaining);
      setComboDisplay(0);
      resolvingRef.current = false;
      checkOutcome(board.spec, localScore, movesLeftRef.current, localBossHp, obsRemaining, localCollected);
    },
    [checkOutcome],
  );

  // Swap handler called by BoardRenderer3D
  const handleSwap = useCallback(
    async (r1: number, c1: number, r2: number, c2: number) => {
      if (resolvingRef.current || pausedRef.current || runEndedRef.current) return;
      const board = boardStateRef.current;
      const renderer = boardRendererRef.current;
      if (!board || !renderer) return;

      renderer.setHintMove(null);
      selectedCellRef.current = null;
      renderer.setSelectedCell(null);

      if (!isValidMove(board, r1, c1, r2, c2)) {
        galaxyAudio.invalid();
        return;
      }

      resolvingRef.current = true;
      galaxyAudio.swap();
      trySwapTiles(board, r1, c1, r2, c2);
      renderer.syncBoardState(board);

      // Decrement move count
      if (board.spec.timeLimitSec === 0) {
        const nextMoves = Math.max(0, movesLeftRef.current - 1);
        movesLeftRef.current = nextMoves;
        setMovesLeft(nextMoves);
      }
      runStatsRef.current.movesUsed += 1;

      // Check direct Special+Special / Black Hole / Galactic Phenomenon fusion first
      const fusionRes = resolveSpecialSwap(board, r1, c1, r2, c2, 1);
      if (fusionRes) {
        const obsSum = Object.values(fusionRes.obstaclesCleared).reduce((a, b) => a + (b ?? 0), 0);
        runStatsRef.current.obstaclesCleared += obsSum;
        scoreRef.current += fusionRes.scoreGain + fusionRes.chainBonus;
        bossHpRef.current = Math.max(0, bossHpRef.current - fusionRes.bossDamage);
        Object.entries(fusionRes.collected).forEach(([k, v]) => {
          const key = k as SpaceObjectKind;
          collectedRef.current[key] = (collectedRef.current[key] ?? 0) + (v ?? 0);
        });
        setScore(scoreRef.current);
        setBossHp(bossHpRef.current);
        setCollected({ ...collectedRef.current });
        if (fusionRes.fusionTitle) {
          setFusionBanner(fusionRes.fusionTitle);
          window.setTimeout(() => setFusionBanner(null), 1600);
        }
        galaxyAudio.supernova();
        renderer.playVfxEvents(fusionRes.vfx);
        renderer.syncBoardState(board);
        await runResolutionCascade([[r1, c1], [r2, c2]], 1, true);
        return;
      }

      // Check standard match
      const hasMatch = resolveMatchesOnBoard(board, 0, [[r1, c1], [r2, c2]]);
      if (!hasMatch) {
        revertSwap(board, r1, c1, r2, c2);
        renderer.syncBoardState(board);
        resolvingRef.current = false;
        return;
      }

      // Apply the matched result cleanly (re-sync because we inspected directly)
      const obsSum = Object.values(hasMatch.obstaclesCleared).reduce((a, b) => a + (b ?? 0), 0);
      runStatsRef.current.obstaclesCleared += obsSum;
      runStatsRef.current.specials += hasMatch.createdSpecials.length;
      runStatsRef.current.maxCombo = Math.max(runStatsRef.current.maxCombo, 1);
      scoreRef.current += hasMatch.scoreGain;
      bossHpRef.current = Math.max(0, bossHpRef.current - hasMatch.bossDamage);
      Object.entries(hasMatch.collected).forEach(([k, v]) => {
        const key = k as SpaceObjectKind;
        collectedRef.current[key] = (collectedRef.current[key] ?? 0) + (v ?? 0);
      });
      setScore(scoreRef.current);
      setBossHp(bossHpRef.current);
      setCollected({ ...collectedRef.current });
      setObstaclesLeft(countRemainingObstacles(board));
      if (hasMatch.fusionTitle) {
        setFusionBanner(hasMatch.fusionTitle);
        window.setTimeout(() => setFusionBanner(null), 1400);
      }
      galaxyAudio.match(1);
      renderer.playVfxEvents(hasMatch.vfx);
      renderer.syncBoardState(board);

      await runResolutionCascade([[r1, c1], [r2, c2]], 1, true);
    },
    [runResolutionCascade],
  );

  // Tile click handler (supports click-click swap AND booster targeting)
  const handleTileClick = useCallback(
    async (r: number, c: number) => {
      if (resolvingRef.current || pausedRef.current || runEndedRef.current) return;
      const board = boardStateRef.current;
      const renderer = boardRendererRef.current;
      if (!board || !renderer) return;

      // Active booster power?
      if (activeBoosterRef.current) {
        const b = activeBoosterRef.current;
        if ((save.boosters[b] ?? 0) <= 0) {
          setActiveBooster(null);
          return;
        }
        resolvingRef.current = true;
        setActiveBooster(null);
        const res = applyBooster(board, b, r, c);
        updateSave((prev) => ({
          ...prev,
          boosters: { ...prev.boosters, [b]: Math.max(0, (prev.boosters[b] ?? 1) - 1) },
        }));
        scoreRef.current += res.scoreGain;
        bossHpRef.current = Math.max(0, bossHpRef.current - res.bossDamage);
        Object.entries(res.collected).forEach(([k, v]) => {
          const key = k as SpaceObjectKind;
          collectedRef.current[key] = (collectedRef.current[key] ?? 0) + (v ?? 0);
        });
        setScore(scoreRef.current);
        setBossHp(bossHpRef.current);
        setCollected({ ...collectedRef.current });
        setObstaclesLeft(countRemainingObstacles(board));
        if (b === 'black_hole_orb') galaxyAudio.blackHole();
        else if (b === 'nova_bomb') galaxyAudio.supernova();
        else galaxyAudio.beam();
        renderer.playVfxEvents(res.vfx);
        renderer.syncBoardState(board);
        await runResolutionCascade([[r, c]], 1, true);
        return;
      }

      const prev = selectedCellRef.current;
      if (!prev) {
        selectedCellRef.current = [r, c];
        renderer.setSelectedCell([r, c]);
        galaxyAudio.click();
        return;
      }
      if (prev[0] === r && prev[1] === c) {
        selectedCellRef.current = null;
        renderer.setSelectedCell(null);
        return;
      }
      if (Math.abs(prev[0] - r) + Math.abs(prev[1] - c) === 1) {
        await handleSwap(prev[0], prev[1], r, c);
      } else {
        selectedCellRef.current = [r, c];
        renderer.setSelectedCell([r, c]);
        galaxyAudio.click();
      }
    },
    [handleSwap, runResolutionCascade, save.boosters, updateSave],
  );

  // Keep latest handlers in refs for BoardRenderer3D
  const handleSwapRef = useRef(handleSwap);
  const handleTileClickRef = useRef(handleTileClick);
  handleSwapRef.current = handleSwap;
  handleTileClickRef.current = handleTileClick;

  // Mount BoardRenderer3D only while playing
  useEffect(() => {
    if (screen !== 'playing' || !activeSpec || !boardHostRef.current) return;
    const galaxy = getGalaxy(activeSpec.galaxyId);
    const renderer = new BoardRenderer3D(boardHostRef.current, galaxy, save.quality, {
      onSwap: (r1, c1, r2, c2) => handleSwapRef.current(r1, c1, r2, c2),
      onTileClick: (r, c) => handleTileClickRef.current(r, c),
    });
    boardRendererRef.current = renderer;
    if (boardStateRef.current) {
      renderer.buildBoardFrame(boardStateRef.current, galaxy);
    }
    return () => {
      renderer.dispose();
      boardRendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, activeSpec]);

  // Timed challenge countdown
  useEffect(() => {
    if (screen !== 'playing' || !activeSpec || activeSpec.timeLimitSec === 0 || paused || runResult) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          finishLevel(scoreRef.current >= activeSpec.starThresholds[0], scoreRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, activeSpec, paused, runResult, finishLevel]);

  // Launch any (galaxyId, levelInGalaxy) with warp tunnel on galaxy change
  const launchLevel = useCallback(
    (galaxyId: number, levelInGalaxy: number) => {
      const galaxyChanged = galaxyId !== save.activeGalaxyId || screen === 'hub';
      const targetGalaxy = getGalaxy(galaxyId);
      setShowMap(false);
      setDrawer(null);
      setPaused(false);
      setRunResult(null);
      setActiveBooster(null);
      setFusionBanner(null);

      const startGame = () => {
        const spec = generateLevelSpec(galaxyId, levelInGalaxy);
        const board = createBoard(spec);
        boardStateRef.current = board;
        selectedCellRef.current = null;
        resolvingRef.current = false;
        runEndedRef.current = false;
        runStatsRef.current = { maxCombo: 0, specials: 0, obstaclesCleared: 0, movesUsed: 0 };
        scoreRef.current = 0;
        movesLeftRef.current = spec.moves;
        bossHpRef.current = spec.bossMaxHp;
        collectedRef.current = {};

        setScore(0);
        setMovesLeft(spec.moves);
        setTimeLeft(spec.timeLimitSec);
        setBossHp(spec.bossMaxHp);
        setCollected({});
        setObstaclesLeft(countRemainingObstacles(board));
        setComboDisplay(0);
        setActiveSpec(spec);
        setScreen('playing');
        setWarpingTo(null);
        updateSave((prev) => ({
          ...prev,
          activeGalaxyId: galaxyId,
          activeLevel: levelInGalaxy,
        }));
        galaxyAudio.setGalaxyMood(targetGalaxy.musicRootHz, targetGalaxy.musicMood);
        galaxyAudio.startMusic();
      };

      if (galaxyChanged) {
        setWarpingTo(targetGalaxy.names[lang]);
        galaxyAudio.warp();
        backdropRef.current?.setGalaxyTheme(targetGalaxy);
        backdropRef.current?.triggerWarpTransition();
        window.setTimeout(startGame, 1100);
      } else {
        startGame();
      }
    },
    [lang, save.activeGalaxyId, screen, updateSave],
  );

  const handleHint = () => {
    if (!boardStateRef.current || !boardRendererRef.current || resolvingRef.current) return;
    const hint = findHintMove(boardStateRef.current);
    if (hint) {
      galaxyAudio.click();
      boardRendererRef.current.setHintMove(hint);
    }
  };

  const handleFreeShuffle = () => {
    if (!boardStateRef.current || !boardRendererRef.current || resolvingRef.current) return;
    if ((save.boosters.shuffle_vortex ?? 0) > 0) {
      handleTileClick(0, 0);
      setActiveBooster('shuffle_vortex');
      setTimeout(() => handleTileClickRef.current(0, 0), 10);
    } else {
      shuffleBoardTiles(boardStateRef.current);
      boardRendererRef.current.playVfxEvents([{ type: 'shuffle', cells: [], color: '#38bdf8' }]);
      boardRendererRef.current.syncBoardState(boardStateRef.current);
      galaxyAudio.swap();
    }
  };

  const handleOpenChest = (chestId: string) => {
    const res = openCosmicChest(save, chestId);
    if (!res) return;
    galaxyAudio.chest();
    setSave(res.next);
    setChestToast(`+${res.dust} ${t.dust} · +${res.boosterQty} ${t.boosters[res.booster].name}`);
    window.setTimeout(() => setChestToast(null), 2600);
  };

  const handleClaimMission = (missionId: string) => {
    galaxyAudio.chest();
    setSave((prev) => claimDailyMission(prev, missionId));
  };

  const starProgressPct = activeSpec
    ? Math.min(100, (score / Math.max(1, activeSpec.starThresholds[2])) * 100)
    : 0;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-40 w-screen h-screen overflow-hidden bg-[#040917] text-white select-none"
    >
      {/* Persistent 3D Space Hub & Warp Tunnel (Earth + Orbits + Aurora + Nebulae) */}
      <div
        ref={backdropHostRef}
        className={`absolute inset-0 z-0 transition-opacity duration-500 ${
          screen === 'playing' && !warpingTo ? 'opacity-45' : 'opacity-100'
        }`}
      />

      {/* Hyperspace Travel Overlay */}
      {warpingTo && (
        <div className="pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#040917]/35">
          <div className="text-xs font-mono uppercase tracking-[0.28em] text-sky-300">
            {t.traveling}
          </div>
          <div className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white drop-shadow">
            {warpingTo}
          </div>
        </div>
      )}

      {/* ==================== 3D HUB / CINEMATIC OPENING SCREEN ==================== */}
      {screen === 'hub' && !warpingTo && (
        <div className="relative z-10 w-full h-full flex flex-col justify-between p-5 sm:p-8 pointer-events-none">
          {/* Subtle atmospheric left vignette so title reads razor-sharp over deep space */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#030712]/80 via-[#030712]/25 to-transparent"
          />

          {/* Ultra-clean Floating Top Bar (zero rectangular box clutter) */}
          <header className="relative z-10 flex items-center justify-between gap-4 pointer-events-auto">
            <button
              type="button"
              onClick={onExit}
              className="group inline-flex items-center gap-2 text-xs font-medium text-sky-100/80 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-sky-300 group-hover:-translate-x-0.5 transition-transform" />
              <span>{t.exitToBuzz}</span>
            </button>

            <div className="hidden md:flex items-center gap-2.5 text-xs text-sky-100/75 tabular-nums">
              <span>{totalConquered.toLocaleString()} / {TOTAL_GALAXY_LEVELS.toLocaleString()}</span>
              <span className="text-white/25">·</span>
              <span>{unlockedGalaxies}/{TOTAL_GALAXIES} {t.galaxyLabel.toLowerCase()}s</span>
              <span className="text-white/25">·</span>
              <span className="text-amber-300 font-medium">{save.cosmicDust.toLocaleString()} {t.dust}</span>
            </div>

            <div className="flex items-center gap-3">
              {/* Minimal text language toggle */}
              <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider">
                {(['fr', 'en', 'es'] as GalaxyLang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => updateSave((prev) => ({ ...prev, lang: code }))}
                    className={`uppercase cursor-pointer transition-colors pb-0.5 ${
                      lang === code
                        ? 'text-white border-b border-sky-400'
                        : 'text-slate-400 hover:text-sky-200'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="w-9 h-9 rounded-full bg-white/8 hover:bg-sky-500/25 border border-white/15 flex items-center justify-center cursor-pointer transition-colors"
                aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4 text-sky-200" /> : <Maximize2 className="w-4 h-4 text-sky-200" />}
              </button>
              <button
                type="button"
                onClick={() => setDrawer('settings')}
                className="w-9 h-9 rounded-full bg-white/8 hover:bg-sky-500/25 border border-white/15 flex items-center justify-center cursor-pointer transition-colors"
                aria-label={t.settings}
              >
                <Settings className="w-4 h-4 text-sky-200" />
              </button>
            </div>
          </header>

          {/* Hero Typography (left-anchored on wide screens so the glowing 3D Earth breathes majestically on the right) */}
          <div className="relative z-10 flex-1 flex items-center pr-14 sm:pr-20">
            <div className="max-w-xl text-left">
              <p
                className="text-xs font-mono uppercase tracking-[0.32em]"
                style={{ color: currentGalaxy.palette.primary }}
              >
                {t.galaxyLabel} {currentGalaxy.id} · {currentGalaxy.names[lang]}
              </p>
              <h1 className="mt-3 font-display text-4xl sm:text-6xl lg:text-7xl font-extrabold leading-[1.02] tracking-tight text-white drop-shadow-[0_10px_36px_rgba(0,119,255,0.5)]">
                BUZZ
                <br />
                GALAXY CRUSH
              </h1>
              <p className="mt-4 max-w-md text-sm sm:text-base text-sky-100/88 leading-relaxed drop-shadow">
                {t.slogan}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => launchLevel(save.activeGalaxyId, save.activeLevel)}
                  className="h-13 px-8 rounded-full bg-gradient-to-r from-[#0077ff] to-[#00c2ff] hover:from-[#0066dd] hover:to-[#0ea5e9] text-white font-display font-bold text-sm sm:text-base tracking-wide flex items-center gap-2.5 shadow-[0_0_32px_rgba(0,150,255,0.5)] transition-all hover:scale-[1.03] whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>{t.continueRun}</span>
                  <span className="font-mono text-xs opacity-90">G{save.activeGalaxyId} · N{save.activeLevel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    galaxyAudio.click();
                    setShowMap(true);
                  }}
                  className="h-12 px-5 rounded-full border border-sky-300/40 bg-[#050d20]/55 hover:bg-sky-500/20 text-sky-50 font-semibold text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <MapIcon className="w-4 h-4 text-sky-300" />
                  {t.map}
                </button>
              </div>
            </div>
          </div>

          {/* Subtle bottom footer whisper (mobile stats only) */}
          <div className="relative z-10 flex md:hidden items-center justify-start gap-2 text-[11px] text-sky-100/75 tabular-nums">
            <span>{totalConquered.toLocaleString()} / {TOTAL_GALAXY_LEVELS.toLocaleString()}</span>
            <span className="text-white/25">·</span>
            <span className="text-amber-300">{save.cosmicDust.toLocaleString()} {t.dust}</span>
          </div>
          <div className="hidden md:block h-2" />

          {/* Sleek Floating Vertical Side Orb Menu */}
          <nav
            aria-label="Menu cosmique"
            className="pointer-events-auto absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2.5"
          >
            {[
              { id: 'missions' as const, label: t.missions, icon: Target, badge: 0 },
              { id: 'chests' as const, label: t.chests, icon: Gift, badge: unopenedChests },
              { id: 'powers' as const, label: t.powers, icon: Sparkles, badge: 0 },
              { id: 'trophies' as const, label: t.trophies, icon: Trophy, badge: 0 },
              { id: 'events' as const, label: t.events, icon: Flame, badge: 0 },
              { id: 'leaderboard' as const, label: t.leaderboard, icon: Award, badge: 0 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    galaxyAudio.click();
                    setDrawer(item.id);
                  }}
                  title={item.label}
                  className="group relative w-11 h-11 rounded-full bg-[#071329]/84 hover:bg-[#0077ff] border border-sky-300/25 hover:border-sky-200 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.4)] transition-all hover:scale-105 cursor-pointer"
                >
                  <Icon className="w-4 h-4 text-sky-200 group-hover:text-white transition-colors" />
                  {item.badge > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-[#050b18] text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                  <span className="pointer-events-none hidden sm:block absolute right-14 px-2.5 py-1 rounded-full bg-[#050e21]/92 border border-white/15 text-[11px] font-semibold text-white whitespace-nowrap opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition-all">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* ==================== ACTIVE 3D MATCH-3 GAMEPLAY ==================== */}
      {screen === 'playing' && activeSpec && (
        <div className="absolute inset-0 z-10 flex flex-col">
          {/* Ultra-slim floating Top HUD (preserves maximum vertical space for the 3D board!) */}
          <div className="relative z-20 flex items-center justify-between gap-2 px-3 sm:px-5 h-12 bg-gradient-to-b from-[#040917]/90 to-[#040917]/35">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  galaxyAudio.click();
                  setScreen('hub');
                }}
                className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                aria-label={t.backToHub}
                title={t.backToHub}
              >
                <ArrowLeft className="w-4 h-4 text-sky-300" />
              </button>
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-display font-bold truncate" style={{ color: currentGalaxy.palette.primary }}>
                  G{activeSpec.galaxyId} · {currentGalaxy.names[lang]}
                </div>
                <div className="text-[10px] text-slate-300 tabular-nums whitespace-nowrap">
                  N{activeSpec.levelInGalaxy} (#{activeSpec.globalLevel.toLocaleString()}) · D{activeSpec.difficulty}
                  {obstaclesLeft > 0 && ` · ${obstaclesLeft} bloc${obstaclesLeft > 1 ? 's' : ''}`}
                  {activeSpec.isBossLevel && ` · ${t.bossBadge}`}
                  {activeSpec.timeLimitSec > 0 && ` · ${t.timedBadge}`}
                </div>
              </div>
            </div>

            {/* Center Telemetry: Score, Moves / Timer, Objectives */}
            <div className="flex items-center gap-3 tabular-nums text-xs">
              <div className="flex flex-col items-end">
                <span className="font-mono font-bold text-white text-sm leading-none">{score.toLocaleString()}</span>
                <div className="mt-1 w-20 sm:w-28 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-300" style={{ width: `${starProgressPct}%` }} />
                </div>
              </div>

              {activeSpec.timeLimitSec > 0 ? (
                <span className={`font-mono font-bold text-sm whitespace-nowrap ${timeLeft <= 15 ? 'text-rose-400' : 'text-amber-300'}`}>
                  {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
                </span>
              ) : (
                <span className={`font-mono font-bold text-sm whitespace-nowrap ${movesLeft <= 5 ? 'text-rose-400' : 'text-sky-200'}`}>
                  {movesLeft} <span className="text-[10px] font-sans font-normal opacity-80">{t.moves}</span>
                </span>
              )}

              <div className="hidden lg:flex items-center gap-2 text-[11px] text-sky-100/90">
                {activeSpec.objectives.map((obj, idx) => {
                  let text = '';
                  if (obj.kind === 'score' || obj.kind === 'timed') text = `${t.target} ${Math.min(score, obj.target)}/${obj.target}`;
                  else if (obj.kind === 'boss') text = `${t.bossHp} ${bossHp}/${obj.target}`;
                  else if (obj.kind === 'obstacles') text = `${t.objObstacles} ${Math.max(0, obj.target - obstaclesLeft)}/${obj.target}`;
                  else if (obj.kind === 'collect' && obj.objectKind) text = `${t.objects[obj.objectKind]} ${Math.min(obj.target, collected[obj.objectKind] ?? 0)}/${obj.target}`;
                  return (
                    <span key={idx} className="whitespace-nowrap">
                      {idx > 0 && <span className="text-white/30 mr-2">·</span>}
                      {text}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Right Minimal Circular Controls */}
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={toggleFullscreen} title={t.fullscreen} className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors">
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-sky-300" /> : <Maximize2 className="w-3.5 h-3.5 text-sky-300" />}
              </button>
              <button
                type="button"
                onClick={() => updateSave((p) => ({ ...p, sfxMuted: !p.sfxMuted, musicMuted: !p.musicMuted }))}
                className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
                aria-label={t.sfx}
              >
                {save.sfxMuted && save.musicMuted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-300" />}
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
                aria-label={t.pause}
              >
                {paused ? <Play className="w-3.5 h-3.5 text-emerald-300" /> : <Pause className="w-3.5 h-3.5 text-white" />}
              </button>
            </div>
          </div>

          {/* Boss Health Bar (slim) */}
          {activeSpec.isBossLevel && (
            <div className="relative z-20 px-4 py-1 bg-[#1b0916]/85 border-b border-rose-500/25 flex items-center gap-3 text-xs">
              <Shield className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="font-display font-bold text-rose-200 whitespace-nowrap">{currentGalaxy.bossName[lang]}</span>
              <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${Math.max(0, (bossHp / Math.max(1, activeSpec.bossMaxHp)) * 100)}%` }}
                />
              </div>
              <span className="font-mono text-rose-200 tabular-nums whitespace-nowrap">{bossHp} HP</span>
            </div>
          )}

          {/* Full-Height Live 3D Match-3 Board (NO bottom bar stealing height!) */}
          <div className="relative flex-1 min-h-0">
            <div ref={boardHostRef} className="absolute inset-0" />

            {/* Combo / Fusion transient banner */}
            {(comboDisplay >= 2 || fusionBanner) && (
              <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 text-center">
                {comboDisplay >= 2 && (
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300 drop-shadow">
                    {t.combo} ×{comboDisplay}
                  </div>
                )}
                {fusionBanner && (
                  <div className="mt-1 px-3 py-1 rounded-full bg-[#081329]/90 border border-sky-400/40 text-xs font-bold text-sky-200 whitespace-nowrap">
                    {fusionBanner}
                  </div>
                )}
              </div>
            )}

            {/* Booster targeting tip */}
            {activeBooster && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#071630]/94 border border-amber-400/50 text-xs font-semibold text-amber-200">
                <span>{t.boosters[activeBooster].name} — {t.selectBoosterTip}</span>
                <button type="button" onClick={() => setActiveBooster(null)} className="underline text-white cursor-pointer">
                  {t.cancel}
                </button>
              </div>
            )}

            {/* Sleek Floating Vertical Side Menu — Powers, Hint, Shuffle & 50-Galaxy Map */}
            <aside
              aria-label={t.powers}
              className="absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2"
            >
              {BOOSTER_LIST.map((b) => {
                const Icon = BOOSTER_ICONS[b];
                const count = save.boosters[b] ?? 0;
                const isSelected = activeBooster === b;
                return (
                  <button
                    key={b}
                    type="button"
                    disabled={count <= 0}
                    onClick={() => {
                      galaxyAudio.click();
                      if (b === 'shuffle_vortex') {
                        setActiveBooster(null);
                        handleFreeShuffle();
                        return;
                      }
                      setActiveBooster(isSelected ? null : b);
                    }}
                    title={`${t.boosters[b].name} — ${t.boosters[b].desc}`}
                    className={`group relative w-10 h-10 sm:w-11 sm:h-11 rounded-full border flex items-center justify-center transition-all shadow-lg ${
                      isSelected
                        ? 'bg-amber-400 border-amber-200 text-[#050b18] scale-110 cursor-pointer'
                        : count > 0
                          ? 'bg-[#071329]/86 hover:bg-[#0077ff] border-sky-300/30 text-sky-100 hover:scale-105 cursor-pointer'
                          : 'bg-[#071329]/45 border-white/10 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="absolute -bottom-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#040917] border border-sky-400/50 text-[10px] font-mono font-bold text-sky-200 flex items-center justify-center tabular-nums">
                      {count}
                    </span>
                    <span className="pointer-events-none hidden sm:block absolute right-14 px-2.5 py-1 rounded-full bg-[#050e21]/92 border border-white/15 text-[11px] font-semibold text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                      {t.boosters[b].name}
                    </span>
                  </button>
                );
              })}

              <div className="w-5 h-px bg-white/15 my-0.5" />

              <button
                type="button"
                onClick={handleHint}
                title={t.hint}
                className="group relative w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#071329]/86 hover:bg-amber-500/80 border border-amber-300/35 flex items-center justify-center cursor-pointer transition-all hover:scale-105"
              >
                <Lightbulb className="w-4 h-4 text-amber-300 group-hover:text-[#050b18]" />
                <span className="pointer-events-none hidden sm:block absolute right-14 px-2.5 py-1 rounded-full bg-[#050e21]/92 border border-white/15 text-[11px] font-semibold text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                  {t.hint}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  galaxyAudio.click();
                  setShowMap(true);
                }}
                title={t.map}
                className="group relative w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#0077ff]/82 hover:bg-[#00a2ff] border border-sky-200/50 flex items-center justify-center cursor-pointer transition-all hover:scale-105"
              >
                <MapIcon className="w-4 h-4 text-white" />
                <span className="pointer-events-none hidden sm:block absolute right-14 px-2.5 py-1 rounded-full bg-[#050e21]/92 border border-white/15 text-[11px] font-semibold text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                  {t.map}
                </span>
              </button>
            </aside>

            {/* Mobile compact objectives strip on left edge when narrow */}
            <div className="lg:hidden pointer-events-none absolute left-2.5 bottom-2.5 z-20 flex flex-wrap gap-2 text-[10px] font-semibold text-sky-100 bg-[#050c1d]/78 px-2.5 py-1 rounded-full border border-white/10 tabular-nums">
              {activeSpec.objectives.map((obj, idx) => {
                let text = '';
                if (obj.kind === 'score' || obj.kind === 'timed') text = `${t.target} ${Math.min(score, obj.target)}/${obj.target}`;
                else if (obj.kind === 'boss') text = `${t.bossHp} ${bossHp}/${obj.target}`;
                else if (obj.kind === 'obstacles') text = `${t.objObstacles} ${Math.max(0, obj.target - obstaclesLeft)}/${obj.target}`;
                else if (obj.kind === 'collect' && obj.objectKind) text = `${t.objects[obj.objectKind]} ${Math.min(obj.target, collected[obj.objectKind] ?? 0)}/${obj.target}`;
                return (
                  <span key={idx} className="whitespace-nowrap">
                    {idx > 0 && <span className="text-white/30 mr-1.5">·</span>}
                    {text}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== PAUSE OVERLAY ==================== */}
      {paused && screen === 'playing' && !runResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040917]/82 p-4">
          <div className="w-full max-w-xs rounded-2xl bg-[#0b1630] border border-white/15 p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold">{t.pause}</h2>
            <p className="mt-1 text-xs text-sky-200">
              {currentGalaxy.names[lang]} · N{activeSpec?.levelInGalaxy}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button type="button" onClick={() => setPaused(false)} className="h-10 rounded-xl bg-[#0077ff] hover:bg-[#0066dd] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer">
                <Play className="w-4 h-4" />
                {t.resume}
              </button>
              <button
                type="button"
                onClick={() => activeSpec && launchLevel(activeSpec.galaxyId, activeSpec.levelInGalaxy)}
                className="h-10 rounded-xl bg-white/10 hover:bg-white/18 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {t.restart}
              </button>
              <button type="button" onClick={() => { setPaused(false); setShowMap(true); }} className="h-10 rounded-xl bg-white/8 hover:bg-white/16 text-xs font-semibold cursor-pointer">
                {t.map}
              </button>
              <button type="button" onClick={() => { setPaused(false); setScreen('hub'); }} className="h-10 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-medium text-slate-300 cursor-pointer">
                {t.backToHub}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== VICTORY / DEFEAT MODAL ==================== */}
      {runResult && activeSpec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040917]/84 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0b1630] border border-sky-400/25 p-6 text-center shadow-2xl">
            <div className="mx-auto flex items-center justify-center gap-1.5">
              {[1, 2, 3].map((i) => (
                <Star
                  key={i}
                  className={`w-8 h-8 ${i <= runResult.stars ? 'text-amber-300 fill-amber-300' : 'text-slate-600'}`}
                />
              ))}
            </div>
            <h2 className="mt-3 font-display text-2xl font-bold text-white">
              {runResult.won ? t.victoryTitle : t.defeatTitle}
            </h2>
            <div className="mt-4 py-3 border-y border-white/10 flex justify-around tabular-nums">
              <div>
                <div className="text-xs text-slate-400">{t.score}</div>
                <div className="font-mono text-lg font-bold text-white">{runResult.score.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">{t.dust}</div>
                <div className="font-mono text-lg font-bold text-amber-300">+{runResult.dustEarned}</div>
              </div>
            </div>
            {runResult.unlockedNextGalaxy && (
              <div className="mt-3 rounded-xl bg-sky-500/20 border border-sky-400/35 px-3 py-2 text-xs text-sky-200 font-semibold">
                {t.nextGalaxy} {t.unlocked.toLowerCase()} !
              </div>
            )}
            {runResult.chestEarned && (
              <div className="mt-2 rounded-xl bg-amber-500/15 border border-amber-400/35 px-3 py-2 text-xs text-amber-200 font-semibold">
                +1 {t.chests}
              </div>
            )}
            <div className="mt-5 flex flex-col gap-2.5">
              {runResult.won && activeSpec.levelInGalaxy < 1000 && (
                <button
                  type="button"
                  onClick={() => launchLevel(activeSpec.galaxyId, activeSpec.levelInGalaxy + 1)}
                  className="h-11 rounded-xl bg-[#0077ff] hover:bg-[#0066dd] font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {t.nextLevel} (N{activeSpec.levelInGalaxy + 1})
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              {runResult.won && runResult.unlockedNextGalaxy && activeSpec.galaxyId < TOTAL_GALAXIES && (
                <button
                  type="button"
                  onClick={() => launchLevel(activeSpec.galaxyId + 1, 1)}
                  className="h-10 rounded-xl bg-purple-600 hover:bg-purple-500 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {t.nextGalaxy}
                </button>
              )}
              <button
                type="button"
                onClick={() => launchLevel(activeSpec.galaxyId, activeSpec.levelInGalaxy)}
                className="h-10 rounded-xl bg-white/10 hover:bg-white/18 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.restart}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunResult(null);
                  setScreen('hub');
                }}
                className="h-9 rounded-xl border border-white/15 hover:bg-white/10 text-xs text-slate-300 cursor-pointer"
              >
                {t.backToHub}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 50-GALAXY INTERACTIVE MAP ==================== */}
      {showMap && (
        <GalaxyMap
          save={save}
          lang={lang}
          onSelectLevel={(gId, lvl) => launchLevel(gId, lvl)}
          onClose={() => setShowMap(false)}
        />
      )}

      {/* ==================== META DRAWERS (Missions, Chests, Powers, Trophies, Events, Leaderboard, Settings) ==================== */}
      {drawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040917]/82 p-4">
          <div className="w-full max-w-lg max-h-[84vh] flex flex-col rounded-2xl bg-[#0b1630] border border-sky-400/20 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <h2 className="font-display text-lg font-bold capitalize">{t[drawer]}</h2>
              <button type="button" onClick={() => setDrawer(null)} className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3 text-sm">
              {drawer === 'missions' &&
                save.missions.map((m) => {
                  const pct = Math.min(100, (m.progress / m.target) * 100);
                  const ready = m.progress >= m.target && !m.claimed;
                  return (
                    <div key={m.id} className="rounded-xl bg-white/6 border border-white/10 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          {(t.missionTitles[m.titleKey] ?? m.titleKey).replace('{n}', String(m.target))}
                        </span>
                        <span className="text-xs font-mono text-amber-300">+{m.dustReward}</span>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-300 tabular-nums">
                        <span>{m.progress} / {m.target}</span>
                        {m.claimed ? (
                          <span className="text-emerald-300 flex items-center gap-1"><Check className="w-3.5 h-3.5" /> {t.claimed}</span>
                        ) : ready ? (
                          <button type="button" onClick={() => handleClaimMission(m.id)} className="px-3 py-1 rounded-lg bg-[#0077ff] text-white font-semibold cursor-pointer">
                            {t.claim}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}

              {drawer === 'chests' && (
                <>
                  {chestToast && (
                    <div className="rounded-xl bg-amber-500/20 border border-amber-400/40 px-3 py-2 text-xs font-semibold text-amber-200 text-center">
                      {t.chestReward}: {chestToast}
                    </div>
                  )}
                  {save.chests.filter((c) => !c.opened).length === 0 ? (
                    <p className="text-center text-slate-300 py-8 text-xs">{t.noChests}</p>
                  ) : (
                    save.chests
                      .filter((c) => !c.opened)
                      .map((c) => (
                        <div key={c.id} className="rounded-xl bg-white/6 border border-white/10 p-3.5 flex items-center justify-between gap-3">
                          <div>
                            <div className="font-semibold capitalize text-white">{c.tier} {t.chests}</div>
                            <div className="text-xs text-sky-200/80">{t.dust} + {t.powers}</div>
                          </div>
                          <button type="button" onClick={() => handleOpenChest(c.id)} className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#050b18] text-xs font-bold cursor-pointer">
                            {t.openChest}
                          </button>
                        </div>
                      ))
                  )}
                </>
              )}

              {drawer === 'powers' &&
                BOOSTER_LIST.map((b) => {
                  const Icon = BOOSTER_ICONS[b];
                  const cost = b === 'black_hole_orb' ? 320 : b === 'nova_bomb' ? 240 : 180;
                  return (
                    <div key={b} className="rounded-xl bg-white/6 border border-white/10 p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-5 h-5 text-sky-300 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{t.boosters[b].name} ({save.boosters[b] ?? 0})</div>
                          <div className="text-xs text-slate-300">{t.boosters[b].desc}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={save.cosmicDust < cost}
                        onClick={() => {
                          galaxyAudio.click();
                          updateSave((prev) => ({
                            ...prev,
                            cosmicDust: prev.cosmicDust - cost,
                            boosters: { ...prev.boosters, [b]: (prev.boosters[b] ?? 0) + 1 },
                          }));
                        }}
                        className="h-8 px-3 rounded-lg bg-[#0077ff] hover:bg-[#0066dd] disabled:opacity-35 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        {cost} {t.dust}
                      </button>
                    </div>
                  );
                })}

              {drawer === 'trophies' &&
                ALL_TROPHIES.map((id) => {
                  const unlocked = save.unlockedTrophies.includes(id);
                  const tr = t.trophiesList[id];
                  return (
                    <div key={id} className={`rounded-xl p-3 flex items-center gap-3 border ${unlocked ? 'bg-amber-500/12 border-amber-400/35' : 'bg-white/4 border-white/8 opacity-65'}`}>
                      <Trophy className={`w-5 h-5 shrink-0 ${unlocked ? 'text-amber-300' : 'text-slate-500'}`} />
                      <div>
                        <div className="font-semibold text-white text-sm">{tr?.name ?? id}</div>
                        <div className="text-xs text-slate-300">{tr?.desc}</div>
                      </div>
                    </div>
                  );
                })}

              {drawer === 'events' && (
                <div className="rounded-xl bg-gradient-to-br from-rose-900/45 to-sky-900/45 border border-sky-400/25 p-5 text-center">
                  <Flame className="w-8 h-8 text-amber-300 mx-auto" />
                  <h3 className="mt-2 font-display text-lg font-bold text-white">{t.eventTitle}</h3>
                  <p className="mt-1 text-xs text-sky-100/85">{t.eventDesc}</p>
                  <div className="mt-4 font-mono text-2xl font-bold text-amber-300 tabular-nums">
                    {save.eventScore.toLocaleString()} pts
                  </div>
                </div>
              )}

              {drawer === 'leaderboard' &&
                save.leaderboard.map((entry, idx) => (
                  <div key={entry.id} className="rounded-xl bg-white/6 border border-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs tabular-nums">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-sky-300 w-5">#{idx + 1}</span>
                      <span className="font-semibold text-white">{entry.alias}</span>
                      <span className="text-slate-400">G{entry.galaxyId} N{entry.level}</span>
                    </div>
                    <span className="font-mono font-bold text-amber-300">{entry.score.toLocaleString()}</span>
                  </div>
                ))}

              {drawer === 'settings' && (
                <div className="space-y-4">
                  <label className="block">
                    <span className="text-xs text-slate-300">{t.playerAlias}</span>
                    <input
                      type="text"
                      maxLength={18}
                      value={save.playerAlias}
                      onChange={(e) => updateSave((prev) => ({ ...prev, playerAlias: e.target.value }))}
                      className="mt-1 w-full h-9 px-3 rounded-lg bg-white/8 border border-white/15 text-sm text-white focus:outline-none focus:border-sky-400"
                    />
                  </label>

                  <div>
                    <div className="text-xs text-slate-300 flex items-center gap-1.5 mb-1.5">
                      <Globe className="w-3.5 h-3.5 text-sky-300" />
                      {t.language}
                    </div>
                    <div className="flex gap-2">
                      {(['fr', 'en', 'es'] as GalaxyLang[]).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => updateSave((p) => ({ ...p, lang: code }))}
                          className={`flex-1 h-9 rounded-lg text-xs font-semibold uppercase cursor-pointer ${
                            lang === code ? 'bg-[#0077ff] text-white' : 'bg-white/8 text-slate-300'
                          }`}
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-300 mb-1.5">{t.quality}</div>
                    <div className="grid grid-cols-4 gap-2">
                      {([
                        ['auto', t.qualityAuto],
                        ['high', t.qualityHigh],
                        ['medium', t.qualityMedium],
                        ['low', t.qualityLow],
                      ] as Array<[QualityPreset, string]>).map(([q, label]) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => updateSave((p) => ({ ...p, quality: q }))}
                          className={`h-9 rounded-lg text-xs font-semibold cursor-pointer ${
                            save.quality === q ? 'bg-[#0077ff] text-white' : 'bg-white/8 text-slate-300'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateSave((p) => ({ ...p, musicMuted: !p.musicMuted }))}
                      className={`flex-1 h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        !save.musicMuted ? 'bg-emerald-600/35 text-emerald-100 border border-emerald-400/35' : 'bg-white/8 text-slate-400'
                      }`}
                    >
                      <Music className="w-3.5 h-3.5" />
                      {t.music}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSave((p) => ({ ...p, sfxMuted: !p.sfxMuted }))}
                      className={`flex-1 h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        !save.sfxMuted ? 'bg-emerald-600/35 text-emerald-100 border border-emerald-400/35' : 'bg-white/8 text-slate-400'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {t.sfx}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const fresh = resetGalaxySave();
                      setSave(fresh);
                    }}
                    className="w-full h-9 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 text-xs font-semibold cursor-pointer"
                  >
                    {t.resetData}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
