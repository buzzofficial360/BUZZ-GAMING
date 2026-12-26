import {RaceMenu} from './RaceMenu';
import { useEffect, useMemo, useState } from 'react';
import type { CarCategory, CarSpec } from '../../three/raceSettings';
import { generateCarThumbnails, getCachedCarThumbnail } from './carThumbnails';

export interface CarShowroomGridProps {
  cars: CarSpec[];
  selectedCarId: string;
  unlockedIds?: string[];
  credits: number;
  points: number;
  onSelect: (car: CarSpec) => void;
  onClose: () => void;
}

type FilterKey = 'ALL' | CarCategory;

const FILTER_TABS: Array<{ key: FilterKey; label: string }> = [
  { key: 'ALL', label: 'TOUT' },
  { key: 'Hypercar', label: 'HYPERCAR' },
  { key: 'Supercar', label: 'SUPERCAR' },
  { key: 'Sportive', label: 'SPORTIVE' },
  { key: 'Rallye', label: 'RALLYE' },
  { key: 'Karting', label: 'KARTING' },
  { key: 'Tout-terrain', label: 'TOUT-TERRAIN' },
  { key: 'Citadine', label: 'CITADINE' },
  { key: 'Classique', label: 'CLASSIQUE' },
];

type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

function getRarity(car: CarSpec): { key: Rarity; label: string; color: string } {
  if (car.category === 'Hypercar' || car.powerHp >= 900) {
    return { key: 'legendary', label: 'LÉGENDAIRE', color: '#f59e0b' };
  }
  if (car.category === 'Supercar' || car.category === 'Rallye' || car.powerHp >= 560) {
    return { key: 'epic', label: 'ÉPIQUE', color: '#b422e0' };
  }
  if (car.category === 'Sportive' || car.category === 'Karting' || car.powerHp >= 320) {
    return { key: 'rare', label: 'RARE', color: '#00a8e8' };
  }
  return { key: 'common', label: 'COMMUN', color: '#16a34a' };
}

function getClassPi(car: CarSpec): { cls: string; pi: number; bg: string } {
  const raw =
    car.speedMult * 320 +
    car.accelMult * 220 +
    car.gripMult * 150 +
    car.handlingMult * 130 +
    car.brakeMult * 100 -
    105;
  const pi = Math.max(480, Math.min(999, Math.round(raw)));
  if (pi >= 975) return { cls: 'X', pi, bg: '#16a34a' };
  if (pi >= 901) return { cls: 'S2', pi, bg: '#1d4ed8' };
  if (pi >= 801) return { cls: 'S1', pi, bg: '#9333ea' };
  if (pi >= 701) return { cls: 'A', pi, bg: '#dc2626' };
  if (pi >= 601) return { cls: 'B', pi, bg: '#ea580c' };
  return { cls: 'C', pi, bg: '#ca8a04' };
}

function score10(val: number): number {
  return Number(Math.max(1.0, Math.min(10.0, val)).toFixed(1));
}

function getRatingBars(car: CarSpec) {
  const offroadBase =
    car.category === 'Tout-terrain'
      ? 8.8
      : car.category === 'Rallye'
        ? 8.4
        : car.category === 'Karting'
          ? 3.8
          : 5.0;
  return [
    { label: 'VITESSE', value: score10(car.speedMult * 7.6) },
    { label: 'TENUE', value: score10(((car.gripMult + car.handlingMult) * 0.5) * 7.1) },
    { label: 'ACCÉLÉRATION', value: score10(car.accelMult * 7.5) },
    { label: 'DÉPART', value: score10((car.drivetrain === 'AWD' ? 1.18 : 0.96) * car.accelMult * 7.4) },
    { label: 'FREINAGE', value: score10(car.brakeMult * 7.2) },
    { label: 'SABLE', value: score10(offroadBase + (car.driftControl - 1) * 2.2) },
  ];
}

function DrivetrainIcon({ dt }: { dt: 'FWD' | 'RWD' | 'AWD' }) {
  const fCol = dt === 'FWD' || dt === 'AWD' ? '#38bdf8' : '#64748b';
  const rCol = dt === 'RWD' || dt === 'AWD' ? '#38bdf8' : '#64748b';
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true">
      <rect x="2" y="2" width="4" height="6" rx="1" fill={fCol} />
      <rect x="2" y="10" width="4" height="6" rx="1" fill={fCol} />
      <rect x="18" y="2" width="4" height="6" rx="1" fill={rCol} />
      <rect x="18" y="10" width="4" height="6" rx="1" fill={rCol} />
      <line x1="6" y1="5" x2="6" y2="13" stroke={fCol} strokeWidth="1.6" />
      <line x1="18" y1="5" x2="18" y2="13" stroke={rCol} strokeWidth="1.6" />
      <line x1="6" y1="9" x2="18" y2="9" stroke="#e2e8f0" strokeWidth="1.6" />
    </svg>
  );
}

export function CarShowroomGrid({
  cars,
  selectedCarId,
  unlockedIds,
  credits,
  points,
  onSelect,
  onClose,
}: CarShowroomGridProps) {
  const isUnlocked = (id: string) => !unlockedIds || unlockedIds.includes(id);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [focusId, setFocusId] = useState<string>(selectedCarId);
  const [thumbs, setThumbs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const c of cars) {
      if (c.previewImage) {
        init[c.id] = c.previewImage;
      } else {
        const cached = getCachedCarThumbnail(c.id);
        if (cached) init[c.id] = cached;
      }
    }
    return init;
  });

  // Render real 3D miniature studio thumbnails once per session for cars without an uploaded photo
  useEffect(() => {
    const needsRender = cars.filter((c) => !c.previewImage);
    if (needsRender.length === 0) return;
    let cancelled = false;
    generateCarThumbnails(
      needsRender,
      (id, url) => {
        if (!cancelled) {
          setThumbs((prev) => (prev[id] === url ? prev : { ...prev, [id]: url }));
        }
      },
      () => cancelled,
    );
    return () => {
      cancelled = true;
    };
  }, [cars]);

  const filtered = useMemo(
    () => (filter === 'ALL' ? cars : cars.filter((c) => c.category === filter)),
    [cars, filter],
  );

  const focusedCar = useMemo(
    () => filtered.find((c) => c.id === focusId) ?? filtered[0] ?? cars[0],
    [filtered, focusId, cars],
  );

  const focusedRarity = getRarity(focusedCar);
  const focusedPi = getClassPi(focusedCar);
  const focusedBars = getRatingBars(focusedCar);

  // Keyboard navigation (Arrows, Enter, Esc)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        onClose();
        return;
      }
      if (e.code === 'Enter') {
        if (isUnlocked(focusedCar.id)) onSelect(focusedCar);
        return;
      }
      const idx = filtered.findIndex((c) => c.id === focusedCar.id);
      if (idx < 0) return;
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        setFocusId(filtered[Math.min(filtered.length - 1, idx + 2)].id);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setFocusId(filtered[Math.max(0, idx - 2)].id);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setFocusId(filtered[Math.min(filtered.length - 1, idx + 1)].id);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setFocusId(filtered[Math.max(0, idx - 1)].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filtered, focusedCar, onClose, onSelect]);

  return (
    <div className="hz-overlay" role="dialog" aria-label="Showroom des voitures">
      {/* Top Status Strip */}
      <div className="hz-topbar">
        <div className="hz-brand-ribbon">SHOWROOM BUZZ360 · {cars.length} VOITURES</div>
        <div className="hz-top-meta">
          <div className="hz-meta-pill">
            <span className="hz-pi-mini" style={{ background: focusedPi.bg }}>
              {focusedPi.cls} {focusedPi.pi}
            </span>
            <span className="hz-meta-car">{focusedCar.label.toUpperCase()}</span>
          </div>
          <div className="hz-meta-pill hz-meta-cr">CR {credits.toLocaleString('fr-FR')}</div>
          <div className="hz-meta-pill hz-meta-pts">★ {points.toLocaleString('fr-FR')} PTS</div>
        </div>
      </div>

      <RaceMenu label={'🚘 '+(FILTER_TABS.find(t=>t.key===filter)?.label??'Véhicules')}>
        {FILTER_TABS.filter(t=>t.key==='ALL'||cars.some(c=>c.category===t.key)).map((t) => {
          const active = filter === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={active}
              className={`hz-filter-tab${active ? ' active' : ''}`}
              onClick={() => {
                setFilter(t.key);
                const first = t.key === 'ALL' ? cars[0] : cars.find((c) => c.category === t.key);
                if (first) setFocusId(first.id);
              }}
            >
              {t.label}
            </button>
          );
        })}
      </RaceMenu>

      {/* Main Split: Left Focus Specs + Right 2-row White Studio Card Grid */}
      <div className="hz-body">
        <aside className="hz-focus-panel">
          <div className="hz-emblem-box">
            <svg width="44" height="44" viewBox="0 0 48 48" aria-hidden="true">
              <path
                d="M24 4 L40 10 V24 C40 34 32 41 24 44 C16 41 8 34 8 24 V10 Z"
                fill="rgba(255,255,255,0.12)"
                stroke="#f8fafc"
                strokeWidth="2.4"
              />
              <path d="M16 27 L24 14 L32 27 H26 L24 22 L22 27 Z" fill="#f8fafc" />
            </svg>
            <div className="hz-focus-cat">{focusedCar.category.toUpperCase()}</div>
            <div className="hz-focus-name">{focusedCar.label.toUpperCase()}</div>
            <div className="hz-focus-sub">{focusedCar.engineNote}</div>
          </div>

          <div className="hz-rarity-bar" style={{ background: focusedRarity.color }}>
            {focusedRarity.label}
          </div>

          <div className="hz-stats-list">
            {focusedBars.map((b) => (
              <div key={b.label} className="hz-stat-row">
                <div className="hz-stat-head">
                  <span>{b.label}</span>
                  <span className="hz-stat-val">{b.value === 10 ? '10' : b.value.toFixed(1)}</span>
                </div>
                <div className="hz-stat-track">
                  <div
                    className="hz-stat-fill"
                    style={{
                      width: `${b.value * 10}%`,
                      background: b.value >= 9 ? '#f59e0b' : '#ffffff',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="hz-pi-row">
            <div className="hz-pi-badge">
              <span className="hz-pi-cls" style={{ background: focusedPi.bg }}>
                {focusedPi.cls}
              </span>
              <span className="hz-pi-num">{focusedPi.pi}</span>
            </div>
            <div className="hz-dt-box">
              <span>{focusedCar.drivetrain}</span>
              <DrivetrainIcon dt={focusedCar.drivetrain} />
            </div>
          </div>

          <div className="hz-focus-actions">
            {isUnlocked(focusedCar.id) ? (
              <button type="button" className="hz-select-btn" onClick={() => onSelect(focusedCar)}>
                CHOISIR &amp; PRÉPARER
              </button>
            ) : (
              <button type="button" className="hz-select-btn" disabled style={{ opacity: 0.6, cursor: 'not-allowed', background: '#334155' }}>
                🔒 À DÉBLOQUER EN COURSE
              </button>
            )}
            <button type="button" className="hz-back-btn" onClick={onClose}>
              RETOUR GARAGE
            </button>
          </div>
        </aside>

        {/* Horizontal 2-Row Crisp White Card Grid */}
        <div className="hz-grid-wrap">
          <div className="hz-card-grid">
            {filtered.map((car) => {
              const r = getRarity(car);
              const isFocused = car.id === focusedCar.id;
              const isCurrent = car.id === selectedCarId;
              const imgUrl = thumbs[car.id];
              const unlocked = isUnlocked(car.id);
              return (
                <button
                  key={car.id}
                  type="button"
                  className={`hz-card${isFocused ? ' focused' : ''}`}
                  style={{ opacity: unlocked ? 1 : 0.68 }}
                  onMouseEnter={() => setFocusId(car.id)}
                  onFocus={() => setFocusId(car.id)}
                  onClick={() => setFocusId(car.id)}
                  onDoubleClick={() => { if (unlocked) onSelect(car); }}
                >
                  <div className="hz-card-head">
                    <div className="hz-card-title">{unlocked ? '' : '🔒 '}{car.label.toUpperCase()}</div>
                    <div className="hz-card-sub">
                      {car.category.toUpperCase()} · {car.powerHp} CH
                    </div>
                  </div>

                  <div className="hz-card-img-box">
                    {imgUrl ? (
                      <img src={imgUrl} alt={car.label} className="hz-card-img" draggable={false} style={{ filter: unlocked ? 'none' : 'grayscale(0.75)', objectFit: car.previewImage ? 'cover' : 'contain', borderRadius: car.previewImage ? 2 : 0 }} />
                    ) : (
                      <div className="hz-card-loading">3D…</div>
                    )}
                  </div>

                  <div className="hz-card-foot" style={{ background: unlocked ? r.color : '#334155' }}>
                    <span>{r.label}</span>
                    <span>{isCurrent ? 'ACTIVE' : unlocked ? 'DISPO' : 'BLOQUÉE'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Key Hints */}
      <div className="hz-bottom-hints">
        <span>Entrée : Choisir</span>
        <span>Flèches : Parcourir</span>
        <span>Double-clic : Sélection rapide</span>
        <span>Échap : Fermer</span>
      </div>
    </div>
  );
}
