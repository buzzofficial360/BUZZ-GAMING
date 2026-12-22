export type ControlAction =
  | 'gas'
  | 'brake'
  | 'left'
  | 'right'
  | 'nos'
  | 'handbrake'
  | 'driftAssist'
  | 'cam'
  | 'view'
  | 'reset'
  | 'lights'
  | 'horn'
  | 'pause';

export type KeyBindings = Record<ControlAction, string>;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  gas: 'ArrowUp',
  brake: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  nos: 'Space',
  handbrake: 'KeyH',
  driftAssist: 'KeyD',
  cam: 'KeyC',
  view: 'KeyV',
  reset: 'KeyR',
  lights: 'KeyL',
  horn: 'KeyK',
  pause: 'Escape',
};

export const CONTROL_ACTION_LABELS: Array<{ action: ControlAction; label: string }> = [
  { action: 'gas', label: 'Accélérateur' },
  { action: 'brake', label: 'Frein / Marche arrière' },
  { action: 'left', label: 'Tourner à gauche' },
  { action: 'right', label: 'Tourner à droite' },
  { action: 'nos', label: 'Boost NOS' },
  { action: 'handbrake', label: 'Frein à main' },
  { action: 'driftAssist', label: 'Assistance drift' },
  { action: 'cam', label: 'Changer caméra' },
  { action: 'view', label: 'Changer vue' },
  { action: 'reset', label: 'Repositionner' },
  { action: 'lights', label: 'Phares' },
  { action: 'horn', label: 'Klaxon' },
  { action: 'pause', label: 'Pause' },
];

export function formatKeyCode(code: string): string {
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'Space') return 'Espace';
  if (code === 'Escape') return 'Échap';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

export type MobileControlId =
  | 'gas'
  | 'brake'
  | 'clutch'
  | 'handbrake'
  | 'steer'
  | 'nos'
  | 'drift'
  | 'gears'
  | 'cam'
  | 'lights'
  | 'horn'
  | 'pause';

export type TouchSteerType = 'joystick' | 'wheel' | 'gyro';
export type TransmissionMode = 'auto' | 'manual';
export type Handedness = 'right' | 'left';

export interface MobileLayoutOffsets {
  [key: string]: { dx: number; dy: number };
}

export interface RacingControlsSettings {
  keys: KeyBindings;
  handedness: Handedness;
  steerType: TouchSteerType;
  transmission: TransmissionMode;
  steeringAssist: boolean;
  clutchEnabled: boolean;
  driftAssist: boolean;
  touchScale: number; // 0.72..1.35
  touchOpacity: number; // 0.42..1.0
  offsets: MobileLayoutOffsets;
}

const CONTROLS_STORAGE_KEY = 'buzz_racing_controls_v1';

export const DEFAULT_CONTROLS_SETTINGS: RacingControlsSettings = {
  keys: { ...DEFAULT_KEY_BINDINGS },
  handedness: 'right', // Joystick on RIGHT by default!
  steerType: 'joystick',
  transmission: 'auto',
  steeringAssist: true,
  clutchEnabled: false,
  driftAssist: false,
  touchScale: 1.0,
  touchOpacity: 0.9,
  offsets: {},
};

export function loadControlsSettings(): RacingControlsSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_CONTROLS_SETTINGS, keys: { ...DEFAULT_KEY_BINDINGS }, offsets: {} };
  try {
    const raw = localStorage.getItem(CONTROLS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONTROLS_SETTINGS, keys: { ...DEFAULT_KEY_BINDINGS }, offsets: {} };
    const p = JSON.parse(raw) as Partial<RacingControlsSettings>;
    return {
      keys: { ...DEFAULT_KEY_BINDINGS, ...(p.keys ?? {}) },
      handedness: p.handedness === 'left' ? 'left' : 'right',
      steerType: p.steerType === 'wheel' || p.steerType === 'gyro' ? p.steerType : 'joystick',
      transmission: p.transmission === 'manual' ? 'manual' : 'auto',
      steeringAssist: p.steeringAssist !== undefined ? Boolean(p.steeringAssist) : true,
      clutchEnabled: Boolean(p.clutchEnabled),
      driftAssist: Boolean(p.driftAssist),
      touchScale: Math.max(0.72, Math.min(1.35, Number(p.touchScale ?? 1.0))),
      touchOpacity: Math.max(0.42, Math.min(1.0, Number(p.touchOpacity ?? 0.9))),
      offsets: p.offsets && typeof p.offsets === 'object' ? p.offsets : {},
    };
  } catch {
    return { ...DEFAULT_CONTROLS_SETTINGS, keys: { ...DEFAULT_KEY_BINDINGS }, offsets: {} };
  }
}

export function saveControlsSettings(cfg: RacingControlsSettings) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}

export function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
}
