import type { PaintFinish, RimStyle } from '../../three/raceVehicles';

export const FINISHES: Array<{ id: PaintFinish; label: string }> = [
  { id: 'metallic', label: 'Métallisé' },
  { id: 'pearl', label: 'Nacré' },
  { id: 'satin', label: 'Satiné' },
  { id: 'gloss', label: 'Brillant' },
];

export const RIM_STYLES: Array<{ id: RimStyle; label: string }> = [
  { id: 'original', label: 'Série' },
  { id: 'five', label: '5 branches' },
  { id: 'mesh', label: 'Maillage' },
  { id: 'split', label: 'Double' },
];

export const GLASS_TINTS: Array<{ label: string; hex: number }> = [
  { label: 'Clair', hex: 0x3f6482 },
  { label: 'Fumé', hex: 0x162535 },
  { label: 'Noir', hex: 0x060b12 },
  { label: 'Bleu', hex: 0x0f4c81 },
];

export const NEON_OPTIONS: Array<{ label: string; hex: number }> = [
  { label: 'Éteint', hex: 0 },
  { label: 'Blanc Pur', hex: 0xf8fafc },
  { label: 'Cyan Électrique', hex: 0x00e5ff },
  { label: 'Bleu Hyper', hex: 0x1b8ce8 },
  { label: 'Bleu Cobalt', hex: 0x2563eb },
  { label: 'Turquoise', hex: 0x14b8a6 },
  { label: 'Vert Émeraude', hex: 0x10b981 },
  { label: 'Vert Néon', hex: 0x39ff14 },
  { label: 'Jaune Racing', hex: 0xfacc15 },
  { label: 'Or', hex: 0xfbbf24 },
  { label: 'Ambre', hex: 0xf59e0b },
  { label: 'Orange Apex', hex: 0xf97316 },
  { label: 'Rouge Corsa', hex: 0xff1744 },
  { label: 'Rose Néon', hex: 0xff2d87 },
  { label: 'Magenta', hex: 0xd946ef },
  { label: 'Violet Nocturne', hex: 0x9333ea },
  { label: 'Indigo', hex: 0x6366f1 },
];

export function ColorSamples({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ label: string; hex: number }>;
  value: number;
  onChange: (hex: number) => void;
}) {
  return (
    <div className="ws-field">
      <div className="ws-field-label">{label}</div>
      <div className="ws-swatches">
        {options.map((opt) => {
          const active = value === opt.hex;
          const bg =
            opt.hex === 0
              ? 'linear-gradient(135deg, #273244 45%, #ef4444 46%, #ef4444 54%, #273244 55%)'
              : `#${opt.hex.toString(16).padStart(6, '0')}`;
          return (
            <button
              key={opt.label}
              type="button"
              title={opt.label}
              aria-label={`${label}: ${opt.label}`}
              aria-pressed={active}
              onClick={() => onChange(opt.hex)}
              className={`ws-swatch${active ? ' active' : ''}`}
              style={{ background: bg }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function FinishPicker({
  value,
  onChange,
}: {
  value: PaintFinish;
  onChange: (v: PaintFinish) => void;
}) {
  return (
    <div className="ws-field">
      <div className="ws-field-label">Finition peinture</div>
      <div className="ws-grid-2">
        {FINISHES.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={value === f.id}
            onClick={() => onChange(f.id)}
            className={`ws-choice${value === f.id ? ' active' : ''}`}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RimPicker({
  value,
  onChange,
}: {
  value: RimStyle;
  onChange: (v: RimStyle) => void;
}) {
  return (
    <div className="ws-field">
      <div className="ws-field-label">Style des jantes</div>
      <div className="ws-grid-2">
        {RIM_STYLES.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={value === r.id}
            onClick={() => onChange(r.id)}
            className={`ws-choice${value === r.id ? ' active' : ''}`}
          >
            {r.label}
          </button>
        ))}
      </div>
    </div>
  );
}
