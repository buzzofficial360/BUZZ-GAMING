import { useRef, useState } from 'react';
import type { MobileControlId, RacingControlsSettings } from '../../three/raceControls';

export interface MobileCarControlsProps {
  settings: RacingControlsSettings;
  editMode: boolean;
  onUpdateSettings: (patch: Partial<RacingControlsSettings>) => void;
  onSteerChange: (val: number) => void; // -1 (right) .. +1 (left)
  onPedalChange: (pedal: 'gas' | 'brake' | 'clutch' | 'handbrake' | 'nos', active: boolean) => void;
  onAction: (action: 'driftAssist' | 'gearUp' | 'gearDown' | 'cam' | 'lights' | 'horn' | 'pause') => void;
  lightsOn: boolean;
  gyroReady: boolean;
  onRequestGyro: () => void;
  onAudioUnlock: () => void;
}

export function MobileCarControls({
  settings,
  editMode,
  onUpdateSettings,
  onSteerChange,
  onPedalChange,
  onAction,
  lightsOn,
  gyroReady,
  onRequestGyro,
  onAudioUnlock,
}: MobileCarControlsProps) {
  const [pressed, setPressed] = useState<Record<string, boolean>>({});
  const [joyNormX, setJoyNormX] = useState(0);
  const [wheelAngle, setWheelAngle] = useState(0);

  const dragRef = useRef<{ id: MobileControlId; pointerId: number; startX: number; startY: number; origDx: number; origDy: number } | null>(null);
  const steerPointerRef = useRef<number | null>(null);

  const isRightHand = settings.handedness === 'right'; // Joystick RIGHT by default!
  const scale = settings.touchScale;
  const opacity = settings.touchOpacity;

  const getOffset = (id: MobileControlId) => settings.offsets[id] ?? { dx: 0, dy: 0 };

  const startEditDrag = (id: MobileControlId) => (e: React.PointerEvent) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    const cur = getOffset(id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origDx: cur.dx,
      origDy: cur.dy,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const moveEditDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.preventDefault();
    const nx = d.origDx + (e.clientX - d.startX);
    const ny = d.origDy + (e.clientY - d.startY);
    onUpdateSettings({
      offsets: { ...settings.offsets, [d.id]: { dx: Math.round(nx), dy: Math.round(ny) } },
    });
  };

  const endEditDrag = (e: React.PointerEvent) => {
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

  const wrapStyle = (id: MobileControlId, base: React.CSSProperties): React.CSSProperties => {
    const off = getOffset(id);
    return {
      position: 'absolute',
      ...base,
      transform: `translate(${off.dx}px, ${off.dy}px) scale(${scale})`,
      opacity,
      pointerEvents: 'auto',
      touchAction: 'none',
      outline: editMode ? '2px dashed #facc15' : undefined,
      borderRadius: editMode ? 12 : undefined,
      zIndex: editMode ? 45 : 30,
    };
  };

  const bindHold = (id: 'gas' | 'brake' | 'clutch' | 'handbrake' | 'nos') => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (editMode) {
        startEditDrag(id)(e);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      onAudioUnlock();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      setPressed((p) => ({ ...p, [id]: true }));
      onPedalChange(id, true);
    },
    onPointerMove: moveEditDrag,
    onPointerUp: (e: React.PointerEvent) => {
      if (editMode) {
        endEditDrag(e);
        return;
      }
      e.preventDefault();
      setPressed((p) => ({ ...p, [id]: false }));
      onPedalChange(id, false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      if (editMode) {
        endEditDrag(e);
        return;
      }
      setPressed((p) => ({ ...p, [id]: false }));
      onPedalChange(id, false);
    },
  });

  // Pedals side vs Steering side (Joystick RIGHT by default for right-handed layout!)
  const pedalAnchor = isRightHand ? { left: 14 } : { right: 14 };
  const steerAnchor = isRightHand ? { right: 16 } : { left: 16 };

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none overflow-hidden">
      {/* BRAKE PEDAL (realistic perforated steel racing plate) */}
      <button
        type="button"
        aria-label="Pédale de frein"
        style={wrapStyle('brake', {
          bottom: 14,
          ...(isRightHand ? { left: 14 } : { right: 98 }),
          width: 74,
          height: 98,
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: editMode ? 'move' : 'pointer',
        })}
        {...bindHold('brake')}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            transformOrigin: 'bottom center',
            transform: pressed.brake ? 'perspective(220px) rotateX(22deg) scale(0.95)' : 'perspective(220px) rotateX(0deg)',
            transition: 'transform 70ms ease-out',
            filter: pressed.brake ? 'drop-shadow(0 0 10px rgba(239,68,68,0.8))' : 'drop-shadow(0 6px 10px rgba(0,0,0,0.55))',
          }}
        >
          <svg viewBox="0 0 74 98" className="w-full h-full">
            <rect x="6" y="6" width="62" height="86" rx="12" fill="rgba(18,22,30,0.88)" stroke={pressed.brake ? '#ef4444' : '#cbd5e1'} strokeWidth="3" />
            <rect x="16" y="18" width="42" height="62" rx="6" fill="rgba(148,163,184,0.85)" />
            {[26, 38, 50, 62, 72].map((y) => (
              <rect key={y} x="21" y={y} width="32" height="5" rx="2" fill="#1e293b" />
            ))}
            <text x="37" y="90" textAnchor="middle" fill={pressed.brake ? '#fca5a5' : '#f8fafc'} fontSize="8.5" fontWeight="900">
              FREIN
            </text>
          </svg>
        </div>
      </button>

      {/* GAS PEDAL (tall metallic throttle pedal with rubber grip ribs) */}
      <button
        type="button"
        aria-label="Pédale d'accélérateur"
        style={wrapStyle('gas', {
          bottom: 14,
          ...(isRightHand ? { left: 96 } : { right: 14 }),
          width: 68,
          height: 122,
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: editMode ? 'move' : 'pointer',
        })}
        {...bindHold('gas')}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            transformOrigin: 'bottom center',
            transform: pressed.gas ? 'perspective(220px) rotateX(24deg) scale(0.95)' : 'perspective(220px) rotateX(0deg)',
            transition: 'transform 70ms ease-out',
            filter: pressed.gas ? 'drop-shadow(0 0 12px rgba(16,185,129,0.85))' : 'drop-shadow(0 6px 10px rgba(0,0,0,0.55))',
          }}
        >
          <svg viewBox="0 0 68 122" className="w-full h-full">
            <rect x="6" y="4" width="56" height="114" rx="12" fill="rgba(18,22,30,0.88)" stroke={pressed.gas ? '#10b981' : '#cbd5e1'} strokeWidth="3" />
            <rect x="16" y="16" width="36" height="86" rx="5" fill="rgba(148,163,184,0.88)" />
            {[24, 35, 46, 57, 68, 79, 90].map((y) => (
              <rect key={y} x="21" y={y} width="26" height="5" rx="2" fill="#0f172a" />
            ))}
            <text x="34" y="113" textAnchor="middle" fill={pressed.gas ? '#6ee7b7' : '#f8fafc'} fontSize="9" fontWeight="900">
              GAZ
            </text>
          </svg>
        </div>
      </button>

      {/* Optional CLUTCH PEDAL (manual transmission) */}
      {settings.transmission === 'manual' && settings.clutchEnabled && (
        <button
          type="button"
          aria-label="Embrayage"
          style={wrapStyle('clutch', {
            bottom: 118,
            ...pedalAnchor,
            width: 58,
            height: 76,
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: editMode ? 'move' : 'pointer',
          })}
          {...bindHold('clutch')}
        >
          <svg viewBox="0 0 58 76" className="w-full h-full" style={{ opacity: pressed.clutch ? 1 : 0.85 }}>
            <rect x="4" y="4" width="50" height="68" rx="9" fill="rgba(18,22,30,0.86)" stroke={pressed.clutch ? '#facc15' : '#94a3b8'} strokeWidth="2.5" />
            {[16, 28, 40, 52].map((y) => (
              <rect key={y} x="13" y={y} width="32" height="5" rx="2" fill="#cbd5e1" />
            ))}
            <text x="29" y="68" textAnchor="middle" fill="#f8fafc" fontSize="7.5" fontWeight="900">
              EMB
            </text>
          </svg>
        </button>
      )}

      {/* MECHANICAL HANDBRAKE LEVER (pivots up realistically with red grip!) */}
      <button
        type="button"
        aria-label="Levier de frein à main"
        style={wrapStyle('handbrake', {
          bottom: 16,
          ...(isRightHand ? { left: 174 } : { right: 178 }),
          width: 78,
          height: 70,
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: editMode ? 'move' : 'pointer',
        })}
        {...bindHold('handbrake')}
      >
        <svg viewBox="0 0 78 70" className="w-full h-full">
          <rect x="4" y="4" width="70" height="62" rx="12" fill="rgba(15,23,36,0.86)" stroke={pressed.handbrake ? '#ff007a' : '#cbd5e1'} strokeWidth="2.5" />
          {/* Base rail */}
          <rect x="14" y="42" width="50" height="7" rx="3.5" fill="#94a3b8" />
          {/* Pivoting handbrake arm */}
          <g
            style={{
              transformOrigin: '20px 45px',
              transform: pressed.handbrake ? 'rotate(-38deg)' : 'rotate(-16deg)',
              transition: 'transform 90ms ease-out',
            }}
          >
            <rect x="18" y="41" width="44" height="8" rx="4" fill={pressed.handbrake ? '#ff007a' : '#e2e8f0'} />
            <circle cx="62" cy="45" r="5" fill={pressed.handbrake ? '#fef08a' : '#ef4444'} />
          </g>
          <text x="39" y="61" textAnchor="middle" fill={pressed.handbrake ? '#ff7ab8' : '#f8fafc'} fontSize="7.5" fontWeight="900">
            {pressed.handbrake ? 'FAM ACTIF' : 'F. À MAIN'}
          </text>
        </svg>
      </button>

      {/* NOS BOOST BUTTON */}
      <button
        type="button"
        aria-label="Boost NOS"
        style={wrapStyle('nos', {
          bottom: 24,
          ...(isRightHand ? { right: 158 } : { left: 158 }),
          width: 68,
          height: 60,
          borderRadius: 14,
          border: `2.5px solid ${pressed.nos ? '#7dd3fc' : '#38bdf8'}`,
          background: pressed.nos ? 'rgba(2,132,199,0.95)' : 'rgba(2,132,199,0.72)',
          color: '#ffffff',
          fontSize: 16,
          fontWeight: 900,
          letterSpacing: '0.04em',
          boxShadow: pressed.nos ? '0 0 18px rgba(56,189,248,0.9)' : '0 4px 12px rgba(0,0,0,0.45)',
          cursor: editMode ? 'move' : 'pointer',
        })}
        {...bindHold('nos')}
      >
        NOS
      </button>

      {/* STEERING: JOYSTICK (RIGHT by default!) OR VIRTUAL WHEEL OR GYRO PILL */}
      <div
        style={wrapStyle('steer', {
          bottom: 14,
          ...steerAnchor,
          width: 132,
          height: 132,
          cursor: editMode ? 'move' : 'grab',
        })}
        onPointerDown={(e) => {
          if (editMode) {
            startEditDrag('steer')(e);
            return;
          }
          if (settings.steerType === 'gyro') {
            onRequestGyro();
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          onAudioUnlock();
          steerPointerRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* ignore */
          }
          const rect = e.currentTarget.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          if (settings.steerType === 'wheel') {
            const ang = Math.atan2(e.clientX - cx, -(e.clientY - cy));
            const clamped = Math.max(-1.4, Math.min(1.4, ang));
            setWheelAngle((clamped * 180) / Math.PI);
            onSteerChange(-clamped / 1.4);
          } else {
            const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 0.36)));
            setJoyNormX(nx);
            onSteerChange(-nx);
          }
        }}
        onPointerMove={(e) => {
          if (editMode) {
            moveEditDrag(e);
            return;
          }
          if (steerPointerRef.current !== e.pointerId) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          if (settings.steerType === 'wheel') {
            const ang = Math.atan2(e.clientX - cx, -(e.clientY - cy));
            const clamped = Math.max(-1.4, Math.min(1.4, ang));
            setWheelAngle((clamped * 180) / Math.PI);
            onSteerChange(-clamped / 1.4);
          } else {
            const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 0.36)));
            setJoyNormX(nx);
            onSteerChange(-nx);
          }
        }}
        onPointerUp={(e) => {
          if (editMode) {
            endEditDrag(e);
            return;
          }
          if (steerPointerRef.current !== e.pointerId) return;
          steerPointerRef.current = null;
          setJoyNormX(0);
          setWheelAngle(0);
          onSteerChange(0);
        }}
        onPointerCancel={(e) => {
          if (editMode) {
            endEditDrag(e);
            return;
          }
          if (steerPointerRef.current !== e.pointerId) return;
          steerPointerRef.current = null;
          setJoyNormX(0);
          setWheelAngle(0);
          onSteerChange(0);
        }}
      >
        {settings.steerType === 'joystick' && (
          <svg viewBox="0 0 132 132" className="w-full h-full">
            <circle cx="66" cy="66" r="61" fill="rgba(18,24,36,0.68)" stroke="rgba(241,245,249,0.78)" strokeWidth="2.5" />
            <path d="M22 66 L32 58 L32 74 Z" fill="rgba(255,255,255,0.8)" />
            <path d="M110 66 L100 58 L100 74 Z" fill="rgba(255,255,255,0.8)" />
            <circle cx={66 + joyNormX * 32} cy="66" r="24" fill="rgba(148,163,184,0.86)" stroke="#ffffff" strokeWidth="2" />
          </svg>
        )}
        {settings.steerType === 'wheel' && (
          <svg
            viewBox="0 0 132 132"
            className="w-full h-full"
            style={{ transform: `rotate(${wheelAngle}deg)`, transition: steerPointerRef.current ? 'none' : 'transform 120ms ease-out' }}
          >
            <circle cx="66" cy="66" r="56" fill="rgba(15,23,36,0.5)" stroke="#e2e8f0" strokeWidth="10" />
            <rect x="61" y="8" width="10" height="14" rx="2" fill="#ef4444" />
            <line x1="12" y1="66" x2="120" y2="66" stroke="#cbd5e1" strokeWidth="10" />
            <line x1="66" y1="66" x2="66" y2="120" stroke="#cbd5e1" strokeWidth="10" />
            <circle cx="66" cy="66" r="16" fill="#1e293b" stroke="#f8fafc" strokeWidth="2.5" />
          </svg>
        )}
        {settings.steerType === 'gyro' && (
          <div className="w-full h-full flex items-center justify-center rounded-full bg-slate-900/75 border-2 border-sky-400 text-center text-[11px] font-black text-sky-200 px-3">
            {gyroReady ? 'GYRO ACTIF\nINCLINEZ' : 'ACTIVER\nGYROSCOPE'}
          </div>
        )}
      </div>

      {/* DRIFT ASSIST TOGGLE */}
      <button
        type="button"
        style={wrapStyle('drift', {
          bottom: 158,
          ...(isRightHand ? { right: 86 } : { left: 86 }),
          minWidth: 66,
          height: 36,
          padding: '0 10px',
          borderRadius: 9,
          border: `2px solid ${settings.driftAssist ? '#ff007a' : 'rgba(255,255,255,0.45)'}`,
          background: settings.driftAssist ? 'rgba(255,0,122,0.88)' : 'rgba(15,23,36,0.78)',
          color: '#ffffff',
          fontSize: 11,
          fontWeight: 900,
        })}
        onPointerDown={startEditDrag('drift')}
        onPointerMove={moveEditDrag}
        onPointerUp={endEditDrag}
        onClick={() => !editMode && onAction('driftAssist')}
      >
        DRIFT
      </button>

      {/* CAMERA BUTTON */}
      <button
        type="button"
        style={wrapStyle('cam', {
          bottom: 158,
          ...(isRightHand ? { right: 14 } : { left: 14 }),
          minWidth: 64,
          height: 36,
          padding: '0 10px',
          borderRadius: 9,
          border: '2px solid rgba(255,255,255,0.45)',
          background: 'rgba(15,23,36,0.78)',
          color: '#ffffff',
          fontSize: 11,
          fontWeight: 900,
        })}
        onPointerDown={startEditDrag('cam')}
        onPointerMove={moveEditDrag}
        onPointerUp={endEditDrag}
        onClick={() => !editMode && onAction('cam')}
      >
        CAM
      </button>

      {/* HEADLIGHTS & HORN (small compact icon buttons tucked beside pedals) */}
      <button
        type="button"
        aria-label="Phares"
        style={wrapStyle('lights', {
          bottom: 158,
          ...(isRightHand ? { left: 14 } : { right: 14 }),
          width: 40,
          height: 36,
          borderRadius: 9,
          border: `1.5px solid ${lightsOn ? '#facc15' : 'rgba(255,255,255,0.35)'}`,
          background: lightsOn ? 'rgba(250,204,21,0.32)' : 'rgba(15,23,36,0.75)',
          color: lightsOn ? '#fef08a' : '#e2e8f0',
          fontSize: 13,
          fontWeight: 900,
        })}
        onPointerDown={startEditDrag('lights')}
        onPointerMove={moveEditDrag}
        onPointerUp={endEditDrag}
        onClick={() => !editMode && onAction('lights')}
      >
        💡
      </button>
      <button
        type="button"
        aria-label="Klaxon"
        style={wrapStyle('horn', {
          bottom: 158,
          ...(isRightHand ? { left: 60 } : { right: 60 }),
          width: 40,
          height: 36,
          borderRadius: 9,
          border: '1.5px solid rgba(255,255,255,0.35)',
          background: 'rgba(15,23,36,0.75)',
          color: '#e2e8f0',
          fontSize: 13,
          fontWeight: 900,
        })}
        onPointerDown={startEditDrag('horn')}
        onPointerMove={moveEditDrag}
        onPointerUp={endEditDrag}
        onClick={() => !editMode && onAction('horn')}
      >
        📣
      </button>

      {/* Manual transmission gear paddles */}
      {settings.transmission === 'manual' && (
        <div
          style={wrapStyle('gears', {
            bottom: 94,
            ...(isRightHand ? { right: 158 } : { left: 158 }),
            display: 'flex',
            gap: 6,
          })}
          onPointerDown={startEditDrag('gears')}
          onPointerMove={moveEditDrag}
          onPointerUp={endEditDrag}
        >
          <button
            type="button"
            className="rounded-lg bg-slate-900/85 border border-slate-300/60 text-white font-black text-sm px-2.5 h-9"
            onClick={() => !editMode && onAction('gearDown')}
          >
            R-
          </button>
          <button
            type="button"
            className="rounded-lg bg-slate-900/85 border border-sky-300/70 text-sky-200 font-black text-sm px-2.5 h-9"
            onClick={() => !editMode && onAction('gearUp')}
          >
            R+
          </button>
        </div>
      )}
    </div>
  );
}
