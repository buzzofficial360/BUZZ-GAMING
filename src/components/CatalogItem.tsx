import { useEffect, useState } from 'react';
import { buzzAudio } from '../core/audio';
import { GameDefinition, GameProgress } from '../core/types';
import { getCachedCatalogSnapshot } from '../three/catalogBaker';
import racingIconUrl from '../assets/images/icon_racing_1797847524204.jpg';

interface CatalogItemProps {
  game: GameDefinition;
  progress: GameProgress;
  snapshotUrl: string | null;
  onSelect: (game: GameDefinition) => void;
}

export function CatalogItem({ game, progress, snapshotUrl, onSelect }: CatalogItemProps) {
  const [src, setSrc] = useState<string | null>(snapshotUrl ?? getCachedCatalogSnapshot(game.id));
  const [previewActive, setPreviewActive] = useState(false);

  useEffect(() => {
    if (snapshotUrl) {
      setSrc(snapshotUrl);
    }
  }, [snapshotUrl]);

  const animDelay = `${(game.index % 7) * -0.75}s`;
  const isRacing = game.id === 'racing';

  return (
    <button
      type="button"
      onClick={() => {
        buzzAudio.click();
        onSelect(game);
      }}
      onMouseEnter={() => {
        buzzAudio.hover();
        if (isRacing) setPreviewActive(true);
      }}
      onMouseLeave={() => {
        if (isRacing) setPreviewActive(false);
      }}
      onFocus={() => {
        if (isRacing) setPreviewActive(true);
      }}
      onBlur={() => {
        if (isRacing) setPreviewActive(false);
      }}
      onTouchStart={() => {
        if (isRacing) setPreviewActive(true);
      }}
      onTouchEnd={() => {
        if (isRacing) setPreviewActive(false);
      }}
      className="game-item-stage group w-full pt-2 pb-3 focus:outline-none"
      aria-label={`Lancer ${game.name} — niveau ${progress.highestUnlocked}`}
    >
      <div className="relative w-full aspect-square max-w-[196px] flex items-center justify-center">
        {/* Soft luminous hover aura (NO border, NO rectangle!) */}
        <div className="game-item-halo" />
        {/* Natural soft ground shadow */}
        <div className="game-item-floor-shadow" />
        {/* True transparent 3D PBR sculpture (or photorealistic animated preview for racing) */}
        <div
          className={`game-item-model w-[92%] h-[92%] flex items-center justify-center animate-buzz-float${
            isRacing && previewActive ? ' racing-preview-active' : ''
          }`}
          style={{ animationDelay: animDelay }}
        >
          {isRacing ? (
            <div className="racing-preview-frame relative w-full h-full rounded-full overflow-hidden flex items-center justify-center">
              <img
                src={racingIconUrl}
                alt={game.name}
                draggable={false}
                className="racing-preview-img w-full h-full object-cover pointer-events-none select-none"
              />
              {/* Lightweight silent CSS/SVG speed-line & sweeping light preview */}
              <div className="racing-preview-overlay" aria-hidden="true">
                <svg viewBox="0 0 120 120" className="w-full h-full">
                  <g className="racing-speed-lines" stroke="#e0f2fe" strokeLinecap="round" fill="none">
                    <line x1="8" y1="30" x2="34" y2="30" strokeWidth="1.8" opacity="0.65" />
                    <line x1="86" y1="22" x2="114" y2="22" strokeWidth="1.6" opacity="0.55" />
                    <line x1="4" y1="84" x2="32" y2="84" strokeWidth="2.0" opacity="0.72" />
                    <line x1="90" y1="92" x2="118" y2="92" strokeWidth="1.8" opacity="0.62" />
                  </g>
                  <g className="racing-road-streaks" stroke="#38bdf8" strokeLinecap="round" fill="none">
                    <line x1="60" y1="78" x2="60" y2="118" strokeWidth="2.2" strokeDasharray="8 10" opacity="0.8" />
                  </g>
                </svg>
                <div className="racing-preview-sweep" />
                <span className="racing-preview-tag">GT · 3D</span>
              </div>
            </div>
          ) : src ? (
            <img
              src={src}
              alt={game.name}
              draggable={false}
              className="w-full h-full object-contain pointer-events-none select-none"
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-[#cfe6c7]/70" />
          )}
        </div>
      </div>

      {/* Game name directly below the floating 3D object */}
      <span className="game-item-name mt-1 font-display text-[15px] sm:text-base font-bold tracking-tight text-[#102116] group-hover:text-[#0066dd] transition-colors whitespace-nowrap">
        {game.name}
      </span>
      <span className="mt-0.5 text-[11px] font-mono tabular-nums text-[#3f5d47] opacity-80 group-hover:opacity-100 transition-opacity">
        {progress.completedLevels.length > 0
          ? `${progress.completedLevels.length}/100`
          : `Niv. ${progress.highestUnlocked}`}
      </span>
    </button>
  );
}
