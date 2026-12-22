import { useState } from 'react';
import { Award, CheckCircle2, Download, Play, RotateCcw, X } from 'lucide-react';
import { localBuzz360Adapter } from '../core/buzz360Adapter';
import { ACTIVE_GAMES_CATALOG, GAME_BY_ID, TOTAL_PLATFORM_LEVELS } from '../core/catalog';
import { exportProgressJson, getDailyChallenges, getTotalCompletedLevels } from '../core/storage';
import { BuzzSaveState, GameId } from '../core/types';

interface ProgressionModalProps {
  save: BuzzSaveState;
  initialTab: 'daily' | 'progress';
  onClose: () => void;
  onLaunchGame: (gameId: GameId, level: number) => void;
  onResetSave: () => void;
}

export function ProgressionModal({
  save,
  initialTab,
  onClose,
  onLaunchGame,
  onResetSave,
}: ProgressionModalProps) {
  const [tab, setTab] = useState<'daily' | 'progress' | 'buzz360'>(initialTab);
  const [confirmReset, setConfirmReset] = useState(false);

  const dailies = getDailyChallenges(save);
  const totalCompleted = getTotalCompletedLevels(save);
  const totalRewards = ACTIVE_GAMES_CATALOG.reduce((sum, g) => sum + g.rewards.length, 0);
  const socialFeatures = localBuzz360Adapter.getFeatures();

  const handleExport = () => {
    const json = exportProgressJson(save);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'buzz-gaming-progression.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d1d12]/60 p-4">
      <div className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl bg-[#f4faf1] text-[#102116] shadow-2xl border border-[#102116]/12 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#102116]/10">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight">Progression & BUZZ360</h2>
            <p className="text-xs text-[#3b5643] tabular-nums">
              {totalCompleted.toLocaleString('fr-FR')} / {TOTAL_PLATFORM_LEVELS.toLocaleString('fr-FR')} niveaux · {save.coins.toLocaleString('fr-FR')} BUZZ Coins · {save.unlockedRewards.length}/{totalRewards} récompenses
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl hover:bg-[#102116]/8 flex items-center justify-center cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1 px-6 pt-3 border-b border-[#102116]/10">
          {[
            { id: 'daily', label: 'Défis du jour' },
            { id: 'progress', label: 'Records & Trophées' },
            { id: 'buzz360', label: 'Intégration BUZZ360' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as 'daily' | 'progress' | 'buzz360')}
              className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'border-[#0077ff] text-[#005fcc]'
                  : 'border-transparent text-[#3d5745] hover:text-[#102116]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {tab === 'daily' && (
            <div className="space-y-3">
              <p className="text-sm text-[#354f3d]">
                Trois défis générés chaque jour et sauvegardés localement sur cet appareil.
              </p>
              {dailies.map((dc) => {
                const game = GAME_BY_ID[dc.gameId];
                return (
                  <div
                    key={dc.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 border-b border-[#102116]/10 last:border-b-0"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-semibold text-sm text-[#102116]">
                        {dc.completed && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        <span>{dc.title}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#43604c] tabular-nums">
                        {game.categoryLabel} · Récompense : +{dc.coinReward} BUZZ Coins
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLaunchGame(dc.gameId, dc.level);
                      }}
                      className="h-9 px-4 rounded-lg bg-[#0077ff] hover:bg-[#0066dd] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {dc.completed ? 'Rejouer' : 'Lancer'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'progress' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                {ACTIVE_GAMES_CATALOG.map((g) => {
                  const p = save.games[g.id];
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onLaunchGame(g.id, p.highestUnlocked);
                      }}
                      className="flex items-center justify-between py-2 border-b border-[#102116]/10 text-left hover:text-[#0066dd] transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-semibold">{g.name}</div>
                        <div className="text-xs text-[#44614d] tabular-nums">
                          {p.completedLevels.length}/100 niveaux · Record {p.bestScore.toLocaleString('fr-FR')}
                        </div>
                      </div>
                      <span className="text-xs font-mono text-[#0066dd] tabular-nums">
                        Niv. {p.highestUnlocked}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2">
                <h3 className="font-display text-sm font-bold text-[#102116] flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#0077ff]" />
                  Récompenses débloquées ({save.unlockedRewards.length}/{totalRewards})
                </h3>
                <div className="mt-2 text-xs text-[#3f5b47]">
                  {save.unlockedRewards.length === 0 ? (
                    <p>Terminez vos premiers niveaux pour débloquer des finitions, véhicules et trophées.</p>
                  ) : (
                    <ul className="space-y-1">
                      {ACTIVE_GAMES_CATALOG.flatMap((g) =>
                        g.rewards
                          .filter((r) => save.unlockedRewards.includes(r.id))
                          .map((r) => (
                            <li key={r.id}>
                              <strong className="text-[#102116]">{r.title}</strong> ({g.name}) — {r.description}
                            </li>
                          )),
                      )}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'buzz360' && (
            <div className="space-y-3">
              <p className="text-sm text-[#354f3d]">
                BUZZ Gaming est structuré autour de l’adaptateur modulaire <code className="font-mono text-xs">buzz360Adapter.ts</code> pour être branché directement à votre réseau social BUZZ360. Aucun faux classement ni faux utilisateur n’est affiché.
              </p>
              <div className="divide-y divide-[#102116]/10">
                {socialFeatures.map((f) => (
                  <div key={f.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-[#102116]">{f.title}</div>
                      <p className="text-xs text-[#425f4b]">{f.description}</p>
                    </div>
                    <span className="text-xs font-medium text-[#005fcc] whitespace-nowrap shrink-0">
                      {f.statusLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#102116]/10 flex flex-wrap items-center justify-between gap-3 bg-[#ebf5e6]">
          <button
            type="button"
            onClick={handleExport}
            className="text-xs font-medium text-[#1b3624] hover:text-[#0066dd] flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter ma progression (JSON)
          </button>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs font-medium text-rose-700 hover:text-rose-800 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser les données locales
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-rose-700 font-medium">Confirmer ?</span>
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                }}
                className="px-2.5 py-1 rounded bg-rose-700 text-white font-semibold cursor-pointer"
              >
                Oui
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 rounded bg-[#102116]/10 text-[#102116] font-medium cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
