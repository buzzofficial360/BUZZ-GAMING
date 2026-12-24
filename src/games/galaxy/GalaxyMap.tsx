import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Rocket, Shield, Star, X } from 'lucide-react';
import { GALAXIES, LEVELS_PER_GALAXY, SECTOR_NAMES } from './galaxies';
import { GALAXY_I18N } from './i18n';
import { GalaxyDefinition, GalaxyLang, GalaxySaveData } from './types';

interface GalaxyMapProps {
  save: GalaxySaveData;
  lang: GalaxyLang;
  onSelectLevel: (galaxyId: number, level: number) => void;
  onClose: () => void;
}

const LEVELS_PER_PAGE = 50;

export function GalaxyMap({ save, lang, onSelectLevel, onClose }: GalaxyMapProps) {
  const t = GALAXY_I18N[lang];
  const initialSector = Math.ceil(save.activeGalaxyId / 10);
  const [sector, setSector] = useState<number>(initialSector);
  const [selectedGalaxy, setSelectedGalaxy] = useState<GalaxyDefinition>(
    GALAXIES[Math.max(0, Math.min(49, save.activeGalaxyId - 1))],
  );
  const [levelPage, setLevelPage] = useState<number>(() => {
    const sum = save.galaxies[save.activeGalaxyId];
    const startLvl = Math.max(1, sum?.highestUnlocked || 1);
    return Math.floor((startLvl - 1) / LEVELS_PER_PAGE);
  });
  const [jumpInput, setJumpInput] = useState('');

  const sectorGalaxies = useMemo(
    () => GALAXIES.filter((g) => g.sector === sector),
    [sector],
  );

  const selectedSummary = save.galaxies[selectedGalaxy.id] ?? {
    highestUnlocked: selectedGalaxy.id === 1 ? 1 : 0,
    completedCount: 0,
    totalStars: 0,
    bestLevelStars: {},
    bossDefeated: 0,
  };
  const isSelectedUnlocked = selectedSummary.highestUnlocked >= 1;

  const pageStart = levelPage * LEVELS_PER_PAGE + 1;
  const pageLevels = useMemo(
    () => Array.from({ length: LEVELS_PER_PAGE }, (_, i) => pageStart + i).filter((n) => n <= LEVELS_PER_GALAXY),
    [pageStart],
  );
  const totalPages = Math.ceil(LEVELS_PER_GALAXY / LEVELS_PER_PAGE);

  const handleSelectGalaxy = (g: GalaxyDefinition) => {
    setSelectedGalaxy(g);
    const sum = save.galaxies[g.id];
    const targetLvl = Math.max(1, sum?.highestUnlocked || 1);
    setLevelPage(Math.floor((targetLvl - 1) / LEVELS_PER_PAGE));
  };

  const handleJump = () => {
    const n = parseInt(jumpInput, 10);
    if (!Number.isFinite(n)) return;
    const clamped = Math.max(1, Math.min(LEVELS_PER_GALAXY, n));
    if (clamped <= selectedSummary.highestUnlocked) {
      onSelectLevel(selectedGalaxy.id, clamped);
    } else {
      setLevelPage(Math.floor((clamped - 1) / LEVELS_PER_PAGE));
    }
    setJumpInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040917]/94 p-3 sm:p-6">
      <div className="w-full max-w-6xl h-[92vh] flex flex-col rounded-2xl border border-sky-400/20 bg-[#081226] text-white overflow-hidden shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight truncate">
              {t.map}
            </h2>
            <p className="text-xs text-sky-200/80 tabular-nums">
              50 {t.galaxyLabel.toLowerCase()}s · {t.ofLevels} ·{' '}
              {Object.values(save.galaxies).filter((g) => g.highestUnlocked >= 1).length}/50 {t.unlocked.toLowerCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-white/8 hover:bg-white/16 flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sector Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-white/10 overflow-x-auto">
          {[1, 2, 3, 4, 5].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSector(s);
                const firstInSec = GALAXIES.find((g) => g.sector === s);
                if (firstInSec) handleSelectGalaxy(firstInSec);
              }}
              className={`h-8 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                sector === s
                  ? 'bg-[#0077ff] text-white'
                  : 'bg-white/6 hover:bg-white/12 text-slate-300'
              }`}
            >
              {t.sectorLabel} {s} · {SECTOR_NAMES[s][lang]}
            </button>
          ))}
        </div>

        {/* Body: Interactive Constellation Map + Selected Galaxy Panel */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Left: Interactive Sector Constellation Path */}
          <div className="relative lg:w-1/2 min-h-[260px] bg-[#050b1c] border-b lg:border-b-0 lg:border-r border-white/10 p-4 overflow-hidden">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              {/* Connecting luminous orbital line */}
              <polyline
                fill="none"
                stroke={selectedGalaxy.palette.primary}
                strokeWidth="0.6"
                strokeOpacity="0.45"
                strokeDasharray="1.8 1.4"
                points={sectorGalaxies
                  .map((g, idx) => {
                    const row = Math.floor(idx / 5);
                    const col = row === 0 ? idx % 5 : 4 - (idx % 5);
                    return `${14 + col * 18},${28 + row * 44}`;
                  })
                  .join(' ')}
              />
              {sectorGalaxies.map((g, idx) => {
                const row = Math.floor(idx / 5);
                const col = row === 0 ? idx % 5 : 4 - (idx % 5);
                const cx = 14 + col * 18;
                const cy = 28 + row * 44;
                const sum = save.galaxies[g.id];
                const open = (sum?.highestUnlocked ?? 0) >= 1;
                const active = selectedGalaxy.id === g.id;
                return (
                  <g
                    key={g.id}
                    className="cursor-pointer"
                    onClick={() => handleSelectGalaxy(g)}
                  >
                    {active && (
                      <circle cx={cx} cy={cy} r="9.5" fill="none" stroke={g.palette.primary} strokeWidth="0.9" strokeOpacity="0.85" />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={active ? 6.8 : 5.6}
                      fill={open ? g.palette.primary : '#1e293b'}
                      fillOpacity={open ? 0.92 : 0.75}
                      stroke={open ? '#ffffff' : '#475569'}
                      strokeWidth={active ? 0.9 : 0.5}
                    />
                    <text
                      x={cx}
                      y={cy + 1.2}
                      textAnchor="middle"
                      fontSize="3.4"
                      fontWeight="700"
                      fill={open ? '#040917' : '#94a3b8'}
                    >
                      {g.id}
                    </text>
                    <text
                      x={cx}
                      y={cy + 11.2}
                      textAnchor="middle"
                      fontSize="2.75"
                      fontWeight="600"
                      fill={active ? '#ffffff' : open ? '#cbd5e1' : '#64748b'}
                    >
                      {g.names[lang].length > 14 ? `${g.names[lang].slice(0, 13)}…` : g.names[lang]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Right: Selected Galaxy Info & Paginated 1–1000 Level Grid */}
          <div className="flex-1 min-h-0 flex flex-col p-4 sm:p-5 overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/10">
              <div className="min-w-0">
                <div className="text-xs font-mono uppercase tracking-wider" style={{ color: selectedGalaxy.palette.primary }}>
                  {t.galaxyLabel} {selectedGalaxy.id} / 50 · {t.sectorLabel} {selectedGalaxy.sector}
                </div>
                <h3 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-white truncate">
                  {selectedGalaxy.names[lang]}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">{selectedGalaxy.taglines[lang]}</p>
                <p className="mt-1.5 text-[11px] text-sky-200/90 tabular-nums">
                  {selectedSummary.completedCount} / {LEVELS_PER_GALAXY.toLocaleString()} {t.completed.toLowerCase()} · {selectedSummary.totalStars} {t.stars.toLowerCase()} · {t.boss}: {selectedGalaxy.bossName[lang]}
                </p>
              </div>
              {isSelectedUnlocked ? (
                <button
                  type="button"
                  onClick={() => onSelectLevel(selectedGalaxy.id, Math.max(1, selectedSummary.highestUnlocked))}
                  className="h-10 px-4 rounded-xl bg-[#0077ff] hover:bg-[#0066dd] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Rocket className="w-4 h-4" />
                  {t.travelTo} N{Math.max(1, selectedSummary.highestUnlocked)}
                </button>
              ) : (
                <span className="h-9 px-3 rounded-lg bg-white/6 text-xs text-slate-400 flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                  {t.locked}
                </span>
              )}
            </div>

            {/* Pagination & quick jump */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={levelPage <= 0}
                  onClick={() => setLevelPage((p) => Math.max(0, p - 1))}
                  className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono text-sky-100 tabular-nums px-1.5 whitespace-nowrap">
                  {pageStart}–{Math.min(LEVELS_PER_GALAXY, pageStart + LEVELS_PER_PAGE - 1)} / {LEVELS_PER_GALAXY.toLocaleString()}
                </span>
                <button
                  type="button"
                  disabled={levelPage >= totalPages - 1}
                  onClick={() => setLevelPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                {[1, 500, 1000, 1500, 2000].map((mark) => (
                  <button
                    key={mark}
                    type="button"
                    onClick={() => setLevelPage(Math.floor((mark - 1) / LEVELS_PER_PAGE))}
                    className={`h-7 px-2 rounded-md text-[10px] font-mono tabular-nums cursor-pointer transition-colors ${
                      pageStart <= mark && mark < pageStart + LEVELS_PER_PAGE
                        ? 'bg-sky-500/35 text-sky-100 border border-sky-400/50'
                        : 'bg-white/6 hover:bg-white/14 text-slate-300'
                    }`}
                  >
                    {mark}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={LEVELS_PER_GALAXY}
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  placeholder={t.jumpToLevel}
                  className="w-32 h-8 px-2.5 rounded-lg bg-white/6 border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={handleJump}
                  className="h-8 px-3 rounded-lg bg-white/12 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  {t.go}
                </button>
              </div>
            </div>

            {/* Level Grid (50 items rendered per page — ultra-fast) */}
            <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-5 sm:grid-cols-10 gap-2 pr-1 content-start">
              {pageLevels.map((lvl) => {
                const stars = selectedSummary.bestLevelStars[lvl] ?? 0;
                const unlocked = isSelectedUnlocked && lvl <= selectedSummary.highestUnlocked;
                const isBoss = lvl % 25 === 0 || lvl === LEVELS_PER_GALAXY;
                return (
                  <button
                    key={lvl}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectLevel(selectedGalaxy.id, lvl)}
                    className={`h-11 rounded-lg text-xs font-mono font-semibold tabular-nums flex flex-col items-center justify-center gap-0.5 transition-colors ${
                      isBoss && unlocked
                        ? 'bg-rose-600/35 border border-rose-400/50 text-rose-100 hover:bg-rose-600/55 cursor-pointer'
                        : stars > 0
                          ? 'bg-emerald-600/30 border border-emerald-400/40 text-emerald-100 hover:bg-emerald-600/50 cursor-pointer'
                          : unlocked
                            ? 'bg-white/10 text-white hover:bg-[#0077ff] cursor-pointer'
                            : 'bg-white/4 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <span className="flex items-center gap-0.5 leading-none">
                      {!unlocked && <Lock className="w-2.5 h-2.5" />}
                      {isBoss && unlocked && <Shield className="w-2.5 h-2.5 text-amber-300" />}
                      {lvl}
                    </span>
                    {stars > 0 && (
                      <span className="flex items-center text-amber-300 leading-none">
                        {Array.from({ length: stars }).map((_, idx) => (
                          <Star key={idx} className="w-2 h-2 fill-amber-300" />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
