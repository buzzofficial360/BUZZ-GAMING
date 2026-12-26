import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Layers,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { buzzAudio } from '../core/audio';
import { GameDefinition, GameProgress, GameResult, HudState } from '../core/types';
import { BuzzBoltIcon } from './BuzzBoltIcon';

interface GameShellProps {
  game: GameDefinition;
  progress: GameProgress;
  level: number;
  paused: boolean;
  muted: boolean;
  hud: HudState;
  result: (GameResult & {
    coinsEarned: number;
    isNewBest: boolean;
    newlyUnlockedRewards: string[];
  }) | null;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onSelectLevel: (level: number) => void;
  onExit: () => void;
  children: React.ReactNode;
}

export function GameShell({
  game,
  progress,
  level,
  paused,
  muted,
  hud,
  result,
  onTogglePause,
  onToggleMute,
  onRestart,
  onSelectLevel,
  onExit,
  children,
}: GameShellProps) {
  const isRacing = game.id === 'racing';
  const [showTutorial, setShowTutorial] = useState(false);
  const [showLevels, setShowLevels] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isRacing && document.querySelector('.race-min-hud-tl')) return;
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (showTutorial) {
          setShowTutorial(false);
        } else if (showLevels) {
          setShowLevels(false);
        } else if (!result) {
          onTogglePause();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isRacing, onTogglePause, result, showLevels, showTutorial]);

  const formatTimer = (sec: number) => {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-40 w-screen h-screen overflow-hidden bg-[#0b1320] text-white select-none">
      {/* Full-screen 3D game canvas container */}
      <div className="absolute inset-0 z-0">{children}</div>

      {/* Top-Left ultra-compact HUD strip (solid rgba, NO backdrop-filter over WebGL) */}
      <div style={isRacing ? {display:"none"} : undefined} className="pointer-events-none absolute top-2 left-2 sm:top-2.5 sm:left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[66vw]">
        <div className="rounded-lg bg-[#08101d]/68 border border-white/12 px-2.5 py-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] leading-tight tabular-nums shadow">
          <span className="inline-flex items-center gap-1 font-display font-semibold text-white whitespace-nowrap">
            <BuzzBoltIcon className="w-3 h-3 shrink-0" />
            {game.name}
          </span>
          <span className="text-sky-300 font-mono whitespace-nowrap">N{level}</span>
          <span className="text-white font-mono whitespace-nowrap">
            {hud.score.toLocaleString('fr-FR')} pts
          </span>
          {hud.secondaryValue !== undefined && (
            <span className="text-sky-200 font-mono whitespace-nowrap">
              {hud.secondaryLabel ? `${hud.secondaryLabel} ` : ''}
              {hud.secondaryValue}
            </span>
          )}
          {hud.timerSeconds !== undefined && (
            <span
              className={`font-mono whitespace-nowrap ${
                hud.timerSeconds <= 10 ? 'text-rose-400 font-semibold' : 'text-amber-300'
              }`}
            >
              {formatTimer(hud.timerSeconds)}
            </span>
          )}
          {hud.lives !== undefined && (
            <span className="text-rose-300 font-mono whitespace-nowrap">
              ♥{hud.lives}
            </span>
          )}
          {hud.combo !== undefined && hud.combo > 1 && (
            <span className="text-emerald-300 font-mono font-semibold whitespace-nowrap">
              ×{hud.combo}
            </span>
          )}
        </div>
        {hud.objectiveText && (
          <div className="hidden md:block rounded-md bg-[#08101d]/58 border border-white/10 px-2 py-0.5 text-[10px] text-sky-100/90 truncate max-w-[260px]">
            {hud.objectiveText}
          </div>
        )}
      </div>

      {/* Top-Right compact utility icons */}
      <div className="absolute top-2 right-2 sm:top-2.5 sm:right-3 z-30 flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            buzzAudio.click();
            setShowLevels(true);
          }}
          style={isRacing ? {display:"none"} : undefined}
          title="Choisir un niveau (1 à 100)"
          className="h-8 px-2 rounded-lg bg-[#08101d]/68 hover:bg-[#13223b]/90 border border-white/12 text-[11px] font-medium text-white/90 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Layers className="w-3.5 h-3.5 text-sky-300" />
          <span className="hidden sm:inline">{level}/100</span>
        </button>
        <button
          type="button"
          onClick={() => {
            buzzAudio.click();
            setShowTutorial(true);
          }}
          style={isRacing ? {display:"none"} : undefined}
          title="Tutoriel rapide"
          className="w-8 h-8 rounded-lg bg-[#08101d]/68 hover:bg-[#13223b]/90 border border-white/12 text-white flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Tutoriel"
        >
          <HelpCircle className="w-3.5 h-3.5 text-sky-300" />
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? 'Activer le son' : 'Couper le son'}
          className="w-8 h-8 rounded-lg bg-[#08101d]/68 hover:bg-[#13223b]/90 border border-white/12 text-white flex items-center justify-center transition-colors cursor-pointer"
          aria-label={muted ? 'Activer le son' : 'Couper le son'}
        >
          {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-300" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-300" />}
        </button>
        <button
          type="button"
          onClick={() => {
            buzzAudio.click();
            if (isRacing && document.querySelector('.race-min-hud-tl')) {
              window.dispatchEvent(new Event('you-racing-pause'));
            } else onTogglePause();
          }}
          title="Pause (P ou Échap)"
          className="w-8 h-8 rounded-lg bg-[#08101d]/68 hover:bg-[#13223b]/90 border border-white/12 text-white flex items-center justify-center transition-colors cursor-pointer"
          aria-label={paused ? 'Reprendre' : 'Pause'}
        >
          {paused ? <Play className="w-3.5 h-3.5 text-emerald-300" /> : <Pause className="w-3.5 h-3.5 text-white" />}
        </button>
      </div>

      {/* Racing has its own back control */}
      {!isRacing && <button
        type="button"
        onClick={() => {
          buzzAudio.click();
          onExit();
        }}
        className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-30 h-7 px-2.5 rounded-md bg-[#08101d]/68 hover:bg-[#13223b]/90 border border-white/15 text-[11px] font-medium text-white/95 flex items-center gap-1 transition-colors cursor-pointer"
        aria-label="Retour au catalogue"
      >
        <ArrowLeft className="w-3 h-3 text-sky-300" />
        <span>Retour</span>
      </button>}

      {/* Top-center minimal transient status hint */}
      {!isRacing && hud.statusText && (
        <div className="pointer-events-none absolute top-11 sm:top-11 left-1/2 -translate-x-1/2 z-20 rounded-md bg-[#08101d]/72 border border-sky-400/25 px-3 py-0.5 text-[11px] font-medium text-sky-100 whitespace-nowrap">
          {hud.statusText}
        </div>
      )}

      {/* Pause Overlay */}
      {paused && !result && !showTutorial && !showLevels && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060d18]/78 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#101c2f] border border-white/15 p-6 shadow-2xl text-center">
            <h2 className="font-display text-2xl font-bold text-white">Pause</h2>
            <p className="mt-1 text-sm text-slate-300">
              {game.name} · Niveau {level} / 100
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full h-11 rounded-xl bg-[#0077ff] hover:bg-[#0066dd] font-semibold text-sm text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Reprendre
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full h-11 rounded-xl bg-white/10 hover:bg-white/18 font-medium text-sm text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Recommencer le niveau
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={level <= 1}
                  onClick={() => onSelectLevel(level - 1)}
                  className="flex-1 h-10 rounded-xl bg-white/8 hover:bg-white/15 disabled:opacity-35 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Niv. préc.
                </button>
                <button
                  type="button"
                  disabled={level >= 100 || level >= progress.highestUnlocked}
                  onClick={() => onSelectLevel(level + 1)}
                  className="flex-1 h-10 rounded-xl bg-white/8 hover:bg-white/15 disabled:opacity-35 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                >
                  Niv. suiv.
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowTutorial(true)}
                className="w-full h-10 rounded-xl bg-white/6 hover:bg-white/14 text-xs font-medium text-sky-200 cursor-pointer"
              >
                Voir le tutoriel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (game.id === 'racing') {
                    onTogglePause();
                    window.dispatchEvent(new CustomEvent('buzz-racing-go-garage'));
                  } else {
                    onExit();
                  }
                }}
                className="w-full h-10 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-medium text-slate-300 cursor-pointer"
              >
                {game.id === 'racing' ? 'Quitter vers le garage' : 'Quitter vers le catalogue'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tutorial Overlay */}
      {showTutorial && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060d18]/82 px-4">
          <div className="w-full max-w-md rounded-2xl bg-[#101c2f] border border-white/15 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">Tutoriel · {game.name}</h2>
              <button
                type="button"
                onClick={() => setShowTutorial(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-300">{game.shortDescription}</p>
            <ol className="mt-4 space-y-2.5 text-sm text-slate-100 list-decimal list-inside">
              {game.tutorialSteps.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
            <div className="mt-4 pt-3 border-t border-white/10 text-xs text-sky-300 font-medium">
              Commandes : {game.controlsSummary}
            </div>
            <button
              type="button"
              onClick={() => setShowTutorial(false)}
              className="mt-5 w-full h-10 rounded-xl bg-[#0077ff] hover:bg-[#0066dd] font-semibold text-sm text-white cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}

      {/* 100-Level Selector Overlay */}
      {showLevels && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060d18]/84 px-4 py-6">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-[#101c2f] border border-white/15 p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="font-display text-xl font-bold text-white">{game.name} · 100 niveaux</h2>
                <p className="text-xs text-slate-300 tabular-nums">
                  {progress.completedLevels.length} terminés · Débloqué jusqu’au niveau {progress.highestUnlocked}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLevels(false)}
                className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-5 sm:grid-cols-10 gap-2 overflow-y-auto pr-1">
              {Array.from({ length: 100 }, (_, i) => i + 1).map((lvl) => {
                const done = progress.completedLevels.includes(lvl);
                const unlocked = lvl <= progress.highestUnlocked;
                const active = lvl === level;
                return (
                  <button
                    key={lvl}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      buzzAudio.click();
                      setShowLevels(false);
                      onSelectLevel(lvl);
                    }}
                    className={`h-10 rounded-lg text-xs font-mono font-semibold tabular-nums flex items-center justify-center gap-0.5 transition-colors ${
                      active
                        ? 'bg-[#0077ff] text-white ring-2 ring-sky-300 cursor-pointer'
                        : done
                          ? 'bg-emerald-600/35 text-emerald-200 border border-emerald-400/40 hover:bg-emerald-600/50 cursor-pointer'
                          : unlocked
                            ? 'bg-white/10 text-white hover:bg-white/20 cursor-pointer'
                            : 'bg-white/4 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {done && !active ? <Check className="w-3 h-3" /> : !unlocked ? <Lock className="w-3 h-3" /> : null}
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Result / Victory / Defeat Overlay */}
      {result && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060d18]/82 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#101c2f] border border-white/15 p-6 shadow-2xl text-center">
            <div className="mx-auto w-12 h-12 rounded-full flex items-center justify-center bg-white/10">
              <Trophy className={`w-6 h-6 ${result.won ? 'text-amber-300' : 'text-slate-400'}`} />
            </div>
            <h2 className="mt-3 font-display text-2xl font-bold text-white">
              {result.won ? `Niveau ${level} réussi !` : 'Partie terminée'}
            </h2>
            {result.statsLabel && (
              <p className="mt-1 text-sm text-sky-200">{result.statsLabel}</p>
            )}
            <div className="mt-4 py-3 border-y border-white/10 flex justify-around text-center tabular-nums">
              <div>
                <div className="text-xs text-slate-400">Score</div>
                <div className="font-mono text-lg font-bold text-white">{result.score.toLocaleString('fr-FR')}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">BUZZ Coins</div>
                <div className="font-mono text-lg font-bold text-amber-300">+{result.coinsEarned}</div>
              </div>
            </div>
            {result.isNewBest && (
              <p className="mt-3 text-xs font-semibold text-emerald-300">Nouveau record personnel !</p>
            )}
            {result.newlyUnlockedRewards.length > 0 && (
              <div className="mt-3 rounded-xl bg-sky-500/15 border border-sky-400/30 p-2.5 text-xs text-sky-100">
                Récompense débloquée : {result.newlyUnlockedRewards.join(', ')}
              </div>
            )}
            <div className="mt-5 flex flex-col gap-2.5">
              {result.won && level < 100 && (
                <button
                  type="button"
                  onClick={() => onSelectLevel(level + 1)}
                  className="w-full h-11 rounded-xl bg-[#0077ff] hover:bg-[#0066dd] font-semibold text-sm text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  Niveau {level + 1}
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onRestart}
                className={`w-full h-11 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                  result.won && level < 100
                    ? 'bg-white/10 hover:bg-white/18 text-white'
                    : 'bg-[#0077ff] hover:bg-[#0066dd] text-white'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                Rejouer le niveau {level}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (game.id === 'racing') {
                    window.dispatchEvent(new CustomEvent('buzz-racing-go-garage'));
                  } else {
                    onExit();
                  }
                }}
                className="w-full h-10 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-medium text-slate-300 cursor-pointer"
              >
                {game.id === 'racing' ? 'Retour au garage' : 'Retour au catalogue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
