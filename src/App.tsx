import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Volume2, VolumeX } from 'lucide-react';
import { BuzzBoltIcon } from './components/BuzzBoltIcon';
import { CatalogItem } from './components/CatalogItem';
import { GameShell } from './components/GameShell';
import { LightTunnel } from './components/LightTunnel';
import { ProgressionModal } from './components/ProgressionModal';
import { buzzAudio } from './core/audio';
import { ACTIVE_GAMES_CATALOG, GAME_BY_ID, TOTAL_PLATFORM_LEVELS } from './core/catalog';
import {
  getTotalCompletedLevels,
  loadSaveState,
  recordGameOutcome,
  resetAllProgress,
  saveSaveState,
} from './core/storage';
import { BuzzSaveState, GameCategory, GameDefinition, GameId, GameResult, HudState } from './core/types';
import { GAME_COMPONENTS } from './games/registry';
import { bakeCatalogSnapshot, disposeCatalogBaker } from './three/catalogBaker';

const BuzzGalaxyCrush = lazy(() => import('./games/galaxy/BuzzGalaxyCrush'));

export default function App() {
  const [save, setSave] = useState<BuzzSaveState>(() => {
    const s = loadSaveState();
    buzzAudio.setMuted(s.muted);
    return s;
  });

  const [category, setCategory] = useState<'all' | GameCategory>('all');
  const [search, setSearch] = useState('');
  const [snapshots, setSnapshots] = useState<Partial<Record<GameId, string>>>({});
  const [modalTab, setModalTab] = useState<'daily' | 'progress' | null>(null);

  // Launch tunnel & active game state
  const [launchingGame, setLaunchingGame] = useState<{ game: GameDefinition; level: number } | null>(null);
  const [activeGame, setActiveGame] = useState<{ game: GameDefinition; level: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const [restartKey, setRestartKey] = useState(0);
  const [hud, setHud] = useState<HudState>({ score: 0 });
  const [result, setResult] = useState<
    (GameResult & {
      coinsEarned: number;
      isNewBest: boolean;
      newlyUnlockedRewards: string[];
    }) | null
  >(null);

  // Progressively bake all 30 transparent PBR 3D catalog sculptures on ONE shared offscreen WebGL context
  useEffect(() => {
    if(activeGame) return;
    let cancelled = false;
    let idx = 0;
    let timer = 0;

    const bakeNext = () => {
      if (cancelled || idx >= ACTIVE_GAMES_CATALOG.length) return;
      const g = ACTIVE_GAMES_CATALOG[idx++];
      try {
        const url = bakeCatalogSnapshot(g.id);
        if (!cancelled) {
          setSnapshots((prev) => ({ ...prev, [g.id]: url }));
        }
      } catch {
        // Ignore individual bake failure safely
      }
      timer = window.setTimeout(bakeNext, 16);
    };

    timer = window.setTimeout(bakeNext, 20);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      disposeCatalogBaker();
    };
  }, [activeGame]);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ACTIVE_GAMES_CATALOG.filter((g) => {
      if (category !== 'all' && g.category !== category) return false;
      if (q && !g.name.toLowerCase().includes(q) && !g.shortDescription.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [category, search]);

  const totalCompleted = useMemo(() => getTotalCompletedLevels(save), [save]);

  const handleToggleMute = useCallback(() => {
    setSave((prev) => {
      const next = { ...prev, muted: !prev.muted };
      buzzAudio.setMuted(next.muted);
      saveSaveState(next);
      return next;
    });
  }, []);

  const handleLaunchGame = useCallback(
    (gameId: GameId, level?: number) => {
      const game = GAME_BY_ID[gameId];
      const targetLevel = level ?? save.games[gameId].highestUnlocked;
      setModalTab(null);
      setPaused(false);
      setResult(null);
      setHud({ score: 0 });
      setLaunchingGame({ game, level: targetLevel });
    },
    [save.games],
  );

  const handleTunnelComplete = useCallback(() => {
    if (launchingGame) {
      setActiveGame(launchingGame);
      setLaunchingGame(null);
      setRestartKey((k) => k + 1);
    }
  }, [launchingGame]);

  const handleExitGame = useCallback(() => {
    setActiveGame(null);
    setPaused(false);
    setResult(null);
  }, []);

  const handleRestart = useCallback(() => {
    setPaused(false);
    setResult(null);
    setHud({ score: 0 });
    setRestartKey((k) => k + 1);
  }, []);

  const handleSelectLevel = useCallback((lvl: number) => {
    setActiveGame((prev) => (prev ? { ...prev, level: lvl } : null));
    setPaused(false);
    setResult(null);
    setHud({ score: 0 });
    setRestartKey((k) => k + 1);
  }, []);

  const handleFinish = useCallback(
    (gameRes: GameResult) => {
      if (!activeGame) return;
      const update = recordGameOutcome(
        save,
        activeGame.game.id,
        activeGame.level,
        gameRes.score,
        gameRes.won,
      );
      setSave(update.nextState);
      setResult({
        ...gameRes,
        coinsEarned: update.coinsEarned,
        isNewBest: update.isNewBest,
        newlyUnlockedRewards: update.newlyUnlockedRewards,
      });
    },
    [activeGame, save],
  );

  const handleResetSave = useCallback(() => {
    const fresh = resetAllProgress();
    buzzAudio.setMuted(fresh.muted);
    setSave(fresh);
  }, []);

  const ActiveGameComponent = activeGame ? GAME_COMPONENTS[activeGame.game.id] : null;

  return (
    <div className="buzz-electric-home min-h-screen flex flex-col">
      <style>{` .buzz-electric-home{color:#d8ffe9;background:radial-gradient(ellipse at 50% 15%,#124c38 0%,#071b17 45%,#030908 90%);isolation:isolate;position:relative}.buzz-electric-home:before{content:"";position:absolute;inset:0;pointer-events:none;z-index:-1;background-image:linear-gradient(30deg,#24ffab14 1px,transparent 1px),linear-gradient(150deg,#24ffab14 1px,transparent 1px),radial-gradient(circle,#63ffc655 1px,transparent 2px);background-size:80px 46px,80px 46px,113px 97px;mask-image:linear-gradient(#000,transparent 95%)}.buzz-electric-home>header,.buzz-electric-home>main,.buzz-electric-home>footer{position:relative}.buzz-electric-home>header [class*="text-[#"],.buzz-electric-home>main [class*="text-[#"],.buzz-electric-home>footer [class*="text-[#"]{color:#b6e8d0}.buzz-electric-home h1,.buzz-electric-home header .font-display{color:#72ffb5!important;text-shadow:0 0 22px #00ff88aa}.buzz-electric-home .game-item-stage{background:transparent;border:0}.buzz-electric-home .game-item-stage:hover .game-item-model{filter:drop-shadow(0 0 18px #00ff9a88)}.buzz-electric-home .game-item-name{color:#e1fff0!important}.buzz-electric-home .game-item-halo{background:radial-gradient(ellipse,#00ff9a55,transparent 70%)}.buzz-electric-home input{color:#e1fff0!important;border-color:#4acb90!important}.buzz-electric-home input::placeholder{color:#91b9a5}.buzz-electric-home>header:after{content:"";position:absolute;bottom:0;left:5%;right:5%;height:1px;background:linear-gradient(90deg,transparent,#42ffac,transparent)} `}</style>
      {/* Clean 3-Zone Top Bar */}
      <header className="w-full max-w-[1380px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => {
            setCategory('all');
            setSearch('');
          }}
          className="flex items-center gap-2 shrink-0 whitespace-nowrap cursor-pointer focus:outline-none"
        >
          <BuzzBoltIcon className="w-6 h-7" />
          <span className="font-display text-xl font-extrabold tracking-tight text-[#102116] buzz-gaming-title">
            BUZZ Gaming
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#2d4a36]">
          {[
            { id: 'all', label: 'Tous' },
            { id: 'sport', label: 'Sport' },
            { id: 'strategy', label: 'Réflexion' },
            { id: 'arcade', label: 'Arcade' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                buzzAudio.click();
                setCategory(item.id as 'all' | GameCategory);
              }}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
                category === item.id
                  ? 'text-[#0066dd] border-b-2 border-[#0077ff] font-semibold'
                  : 'hover:text-[#102116]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              buzzAudio.click();
              setModalTab('progress');
            }}
            className="whitespace-nowrap shrink-0 hover:text-[#102116] transition-colors cursor-pointer"
          >
            Progression
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={save.muted ? 'Activer le son' : 'Couper le son'}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#1d3826] hover:bg-[#102116]/8 transition-colors cursor-pointer"
          >
            {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              buzzAudio.click();
              setModalTab('daily');
            }}
            className="h-9 px-4 rounded-lg bg-[#102116] hover:bg-[#0066dd] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Défis du jour
          </button>
        </div>
      </header>

      {/* Main Catalog */}
      <main className="flex-1 w-full max-w-[1380px] mx-auto px-5 sm:px-8 pt-6 pb-16">
        {/* Quiet airy header & filter bar */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#102116]/10">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#102116]">
              Catalogue des {ACTIVE_GAMES_CATALOG.length} jeux 3D
            </h1>
            <p className="mt-1.5 text-sm text-[#35523e] tabular-nums">
              <span>{totalCompleted.toLocaleString('fr-FR')} / {TOTAL_PLATFORM_LEVELS.toLocaleString('fr-FR')} niveaux</span>
              <span className="mx-2 text-[#102116]/30" aria-hidden="true">·</span>
              <span>{save.coins.toLocaleString('fr-FR')} BUZZ Coins</span>
              <span className="mx-2 text-[#102116]/30" aria-hidden="true">·</span>
              <span>{save.unlockedRewards.length} récompenses</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Mobile category switcher */}
            <div className="flex md:hidden items-center gap-3 text-xs font-semibold text-[#2d4a36]">
              {(['all', 'sport', 'strategy', 'arcade'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={category === c ? 'text-[#0066dd] underline underline-offset-4' : ''}
                >
                  {c === 'all' ? 'Tous' : c === 'sport' ? 'Sport' : c === 'strategy' ? 'Réflexion' : 'Arcade'}
                </button>
              ))}
            </div>

            <label className="relative flex items-center">
              <Search className="w-4 h-4 text-[#44634d] pointer-events-none mr-2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un jeu…"
                className="w-44 sm:w-56 bg-transparent border-b border-[#102116]/25 focus:border-[#0077ff] py-1.5 text-sm text-[#102116] placeholder:text-[#55755e] focus:outline-none"
              />
            </label>
          </div>
        </section>

        {/* Borderless 3D Objects Grid directly on #e5f3df */}
        {filteredGames.length === 0 ? (
          <div className="py-24 text-center text-sm text-[#3f5d47]">
            Aucun jeu ne correspond à « {search} ».
          </div>
        ) : (
          <section
            aria-label="Jeux BUZZ Gaming"
            className="mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 justify-items-center"
          >
            {filteredGames.map((game) => (
              <CatalogItem
                key={game.id}
                game={game}
                progress={save.games[game.id]}
                snapshotUrl={snapshots[game.id] ?? null}
                onSelect={(g) => handleLaunchGame(g.id)}
              />
            ))}
          </section>
        )}
      </main>

      {/* Quiet minimal footer */}
      <footer className="w-full max-w-[1380px] mx-auto px-5 sm:px-8 py-6 border-t border-[#102116]/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#3f5d47]">
        <span>BUZZ Gaming — {ACTIVE_GAMES_CATALOG.length} jeux phares · {TOTAL_PLATFORM_LEVELS.toLocaleString('fr-FR')} niveaux progressifs</span>
        <button
          type="button"
          onClick={() => setModalTab('progress')}
          className="hover:text-[#0066dd] transition-colors cursor-pointer"
        >
          Sauvegarde locale & intégration BUZZ360
        </button>
      </footer>

      {/* Progression & BUZZ360 Modal */}
      {modalTab && (
        <ProgressionModal
          save={save}
          initialTab={modalTab}
          onClose={() => setModalTab(null)}
          onLaunchGame={(gameId, level) => handleLaunchGame(gameId, level)}
          onResetSave={handleResetSave}
        />
      )}

      {/* Electric Blue Light Tunnel Launch Transition */}
      {launchingGame && (
        <LightTunnel
          gameName={launchingGame.game.name}
          onComplete={handleTunnelComplete}
        />
      )}

      {/* Full-Screen Standalone Flagship: BUZZ GALAXY CRUSH */}
      {activeGame && activeGame.game.id === 'galaxy_crush' && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040917] text-sky-200 text-sm">
              Chargement de BUZZ GALAXY CRUSH…
            </div>
          }
        >
          <BuzzGalaxyCrush
            onExit={handleExitGame}
            onSyncScore={(sc, won, lvl) => {
              const update = recordGameOutcome(save, 'galaxy_crush', Math.min(100, lvl), sc, won);
              setSave(update.nextState);
            }}
          />
        </Suspense>
      )}

      {/* Full-Screen Active Game Shell (Standard BUZZ Games) */}
      {activeGame && activeGame.game.id !== 'galaxy_crush' && ActiveGameComponent && (
        <GameShell
          game={activeGame.game}
          progress={save.games[activeGame.game.id]}
          level={activeGame.level}
          paused={paused}
          muted={save.muted}
          hud={hud}
          result={result}
          onTogglePause={() => setPaused((p) => !p)}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
          onSelectLevel={handleSelectLevel}
          onExit={handleExitGame}
        >
          <Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center bg-[#091220] text-sky-200 text-sm">
                Chargement de {activeGame.game.name}…
              </div>
            }
          >
            <ActiveGameComponent
              game={activeGame.game}
              level={activeGame.level}
              paused={paused}
              muted={save.muted}
              restartKey={restartKey}
              onHudChange={setHud}
              onFinish={handleFinish}
            />
          </Suspense>
        </GameShell>
      )}
    </div>
  );
}
