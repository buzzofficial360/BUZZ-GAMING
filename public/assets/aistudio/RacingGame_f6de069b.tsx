import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameComponentProps } from '../../core/types';
import { createManagedThree, isSoftwareGl } from '../../three-auto/coreEngine';
import { createParticleSystem } from '../../three-auto/fxHelpers';
import {
  CAR_TRACK_ORDER,
  TOTAL_CAR_CIRCUITS,
  buildSplineTrack,
  getCircuitMeta,
  raceTrackSpec,
  type BuiltSplineTrack,
  type CircuitStyle,
} from '../../three-auto/trackBuilder';
import {
  buildFacebookShareUrl,
  buildInviteUrl,
  buildWhatsAppShareUrl,
  createMpClient,
  type MpCarAppearance,
  type MpPeerDelta,
  type MpPlayer,
  type MpRoomSnapshot,
} from '../../three-auto/raceMultiplayer';
import {
  addCarSpoiler,
  buildSportCar,
  type BodyKit,
  type BumperStyle,
  type CarMesh,
  type MirrorStyle,
  type PaintFinish,
  type RimStyle,
} from '../../three-auto/raceVehicles';
import {
  consumeNos,
  createNosPickups,
  getAiStyle,
  raceLapCount,
  racingLine,
  rivalPace,
  settleVehicle,
  sweptObstacle,
  NOS_START,
  type AiStyle,
} from '../../three-auto/raceGameplay';
import { createNitroTrail } from '../../three-auto/raceNitro';
import { buildRaceAtmosphere } from '../../three-auto/raceAtmosphere';
import { createRaceAudio } from '../../three-auto/raceAudio';
import {
  AIR_FILTERS,
  CAR_CATALOG,
  DIFFICULTY_META,
  ENGINE_BLOCKS,
  GRAPHICS_META,
  LIVERIES,
  RACE_MODE_META,
  TIME_META,
  TURBO_OPTIONS,
  WEATHER_META,
  computeCarStats,
  loadRacingMeta,
  recordRaceResult,
  resolveGraphics,
  saveRacingMeta,
  type AirFilterId,
  type DifficultyLevel,
  type EngineBlockId,
  type GraphicsQuality,
  type LiveryId,
  type RaceMode,
  type RacingMetaSettings,
  type TimeOfDay,
  type TurboId,
  type WeatherMode,
} from '../../three-auto/raceSettings';
import { RaceGaragePreview } from './RaceGaragePreview';
import { CarShowroomGrid } from './CarShowroomGrid';
import {
  ColorSamples,
  FinishPicker,
  GLASS_TINTS,
  RimPicker,
} from './VehicleStylePanel';
import './raceWorkshop.css';

const GARAGE_STORAGE_KEY = 'buzz_racing_garage_v1';

const PAINT_PALETTE: Array<{ label: string; hex: number }> = [
  { label: 'Bleu Hyper', hex: 0x1b8ce8 },
  { label: 'Bleu Cobalt', hex: 0x0f5cc0 },
  { label: 'Rouge Corsa', hex: 0xd91f26 },
  { label: 'Gris Titane', hex: 0x475569 },
  { label: 'Noir Obsidienne', hex: 0x161b22 },
  { label: 'Blanc Glacier', hex: 0xf1f5f9 },
  { label: 'Jaune Racing', hex: 0xfacc15 },
  { label: 'Orange Apex', hex: 0xf97316 },
  { label: 'Vert Émeraude', hex: 0x059669 },
  { label: 'Violet Nocturne', hex: 0x6d28d9 },
  { label: 'Chocolat', hex: 0x5c3621 },
];

const RIM_PALETTE: Array<{ label: string; hex: number }> = [
  { label: 'Alliage', hex: 0xb9c2cb },
  { label: 'Anthracite', hex: 0x3b424c },
  { label: 'Or Sport', hex: 0xd4a64a },
  { label: 'Noir Satin', hex: 0x171a1f },
  { label: 'Bronze', hex: 0x8b6239 },
];

const FLAME_PALETTE: Array<{ label: string; hex: number }> = [
  { label: 'Cyan', hex: 0x22d3ee },
  { label: 'Bleu Plasma', hex: 0x3b82f6 },
  { label: 'Orange Feu', hex: 0xf97316 },
  { label: 'Violet', hex: 0xa855f7 },
  { label: 'Émeraude', hex: 0x10b981 },
];

const RIVAL_PAINTS = [0xd91f26, 0xf97316, 0x10b981, 0xfacc15, 0x8b5cf6, 0xe2e8f0];

type CamView = 0 | 1 | 2 | 3; // 0: Course, 1: Basse, 2: Capot, 3: Cockpit
const CAM_LABELS = ['Course', 'Basse', 'Capot', 'Cockpit'];

interface GarageConfig {
  modelKey: string;
  paintIdx: number;
  rimIdx: number;
  flameIdx: number;
  finish: PaintFinish;
  rimStyle: RimStyle;
  glassTint: number;
  neonHex: number;
  kit: BodyKit;
  spoiler: 'none' | 'sport' | 'gt';
  engineBlock: EngineBlockId;
  turbo: TurboId;
  airFilter: AirFilterId;
  livery: LiveryId;
  wheelScale: number;
  tireWidthScale: number;
  frontBumper: BumperStyle;
  rearBumper: BumperStyle;
  mirrorStyle: MirrorStyle;
  engineTier: number;
  tireTier: number;
  brakeTier: number;
  suspensionTier: number;
  nitroTier: number;
  nosEnabled: boolean;
  credits: number;
}

const DEFAULT_GARAGE: GarageConfig = {
  modelKey: 'orange-sports-car',
  paintIdx: 7,
  rimIdx: 0,
  flameIdx: 0,
  finish: 'metallic',
  rimStyle: 'original',
  glassTint: 0x162535,
  neonHex: 0,
  kit: 'stock',
  spoiler: 'none',
  engineBlock: 'i4_turbo',
  turbo: 'none',
  airFilter: 'stock',
  livery: 'none',
  wheelScale: 1.0,
  tireWidthScale: 1.0,
  frontBumper: 'stock',
  rearBumper: 'stock',
  mirrorStyle: 'carbon',
  engineTier: 0,
  tireTier: 0,
  brakeTier: 0,
  suspensionTier: 0,
  nitroTier: 0,
  nosEnabled: true,
  credits: 1200,
};

function loadGarageConfig(): GarageConfig {
  try {
    const raw = localStorage.getItem(GARAGE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GARAGE };
    const p = JSON.parse(raw) as Partial<GarageConfig>;
    return {
      modelKey: CAR_CATALOG.some((c) => c.id === p.modelKey) ? String(p.modelKey) : DEFAULT_GARAGE.modelKey,
      paintIdx: Math.max(0, Math.min(PAINT_PALETTE.length - 1, Number(p.paintIdx ?? DEFAULT_GARAGE.paintIdx))),
      rimIdx: Math.max(0, Math.min(RIM_PALETTE.length - 1, Number(p.rimIdx ?? DEFAULT_GARAGE.rimIdx))),
      flameIdx: Math.max(0, Math.min(FLAME_PALETTE.length - 1, Number(p.flameIdx ?? DEFAULT_GARAGE.flameIdx))),
      finish: (['metallic', 'pearl', 'satin', 'gloss'].includes(String(p.finish)) ? p.finish : 'metallic') as PaintFinish,
      rimStyle: (['original','five','mesh','split','performance','offroad','slick','steel','turbine','whitewall','wire'].includes(String(p.rimStyle)) ? p.rimStyle : 'original') as RimStyle,
      glassTint: typeof p.glassTint === 'number' ? p.glassTint : DEFAULT_GARAGE.glassTint,
      neonHex: typeof p.neonHex === 'number' ? p.neonHex : 0,
      kit: (['stock', 'track', 'wide'].includes(String(p.kit)) ? p.kit : 'stock') as BodyKit,
      spoiler: (['none', 'sport', 'gt'].includes(String(p.spoiler)) ? p.spoiler : 'none') as 'none' | 'sport' | 'gt',
      engineBlock: (ENGINE_BLOCKS.some((e) => e.id === p.engineBlock) ? p.engineBlock : 'i4_turbo') as EngineBlockId,
      turbo: (TURBO_OPTIONS.some((t) => t.id === p.turbo) ? p.turbo : 'none') as TurboId,
      airFilter: (AIR_FILTERS.some((a) => a.id === p.airFilter) ? p.airFilter : 'stock') as AirFilterId,
      livery: (LIVERIES.some((l) => l.id === p.livery) ? p.livery : 'none') as LiveryId,
      wheelScale: Math.max(0.84, Math.min(1.24, Number(p.wheelScale ?? 1.0))),
      tireWidthScale: Math.max(0.78, Math.min(1.42, Number(p.tireWidthScale ?? 1.0))),
      frontBumper: (['stock', 'sport', 'gt', 'drift'].includes(String(p.frontBumper)) ? p.frontBumper : 'stock') as BumperStyle,
      rearBumper: (['stock', 'sport', 'gt', 'drift'].includes(String(p.rearBumper)) ? p.rearBumper : 'stock') as BumperStyle,
      mirrorStyle: (['stock', 'carbon', 'f1', 'rally'].includes(String(p.mirrorStyle)) ? p.mirrorStyle : 'carbon') as MirrorStyle,
      engineTier: Math.max(0, Math.min(3, Number(p.engineTier ?? 0))),
      tireTier: Math.max(0, Math.min(3, Number(p.tireTier ?? 0))),
      brakeTier: Math.max(0, Math.min(3, Number(p.brakeTier ?? 0))),
      suspensionTier: Math.max(0, Math.min(3, Number(p.suspensionTier ?? 0))),
      nitroTier: Math.max(0, Math.min(3, Number(p.nitroTier ?? 0))),
      nosEnabled: p.nosEnabled !== false,
      credits: Number.isFinite(p.credits) ? Math.max(0, Number(p.credits)) : DEFAULT_GARAGE.credits,
    };
  } catch {
    return { ...DEFAULT_GARAGE };
  }
}

function saveGarageConfig(cfg: GarageConfig) {
  try {
    localStorage.setItem(GARAGE_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}

function upgradeCost(tier: number): number {
  return 450 + tier * 550;
}

function formatLapTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '--:--.--';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec % 1) * 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function addSpoiler(bodyGroup: THREE.Group, modelKey: string, spoiler: 'none' | 'sport' | 'gt', paintHex: number) {
  addCarSpoiler(bodyGroup, modelKey, spoiler, paintHex);
}

interface CockpitRig {
  group: THREE.Group;
  wheel: THREE.Group;
  wiperL: THREE.Group;
  wiperR: THREE.Group;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
}

function buildCockpitRig(paintHex: number, isRain: boolean): CockpitRig {
  const group = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.78, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.3, metalness: 0.55 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.85 });

  // Lower dashboard shelf
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 0.52), dashMat);
  dash.position.set(0, -0.34, -0.78);
  group.add(dash);

  const hoodLip = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 0.45), trimMat);
  hoodLip.position.set(0, -0.18, -1.16);
  group.add(hoodLip);

  // Left & right A-pillars framing windshield
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.85, 0.09), dashMat);
    pillar.position.set(s * 0.78, 0.12, -0.72);
    pillar.rotation.z = s * 0.22;
    pillar.rotation.x = 0.28;
    group.add(pillar);
  }

  // Digital gauge cluster canvas
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const cluster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.155),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  cluster.position.set(-0.24, -0.18, -0.52);
  cluster.rotation.x = -0.16;
  group.add(cluster);

  // Animated steering wheel
  const wheel = new THREE.Group();
  wheel.position.set(-0.24, -0.26, -0.40);
  wheel.rotation.x = -0.24;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 10, 28), dashMat);
  const topMark = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.052), trimMat);
  topMark.position.set(0, 0.165, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16), dashMat);
  hub.rotation.x = Math.PI / 2;
  const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.02), chromeMat);
  spokeL.position.set(-0.075, -0.02, 0);
  const spokeR = spokeL.clone();
  spokeR.position.x = 0.075;
  const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.13, 0.02), chromeMat);
  spokeB.position.set(0, -0.085, 0);
  wheel.add(rim, topMark, hub, spokeL, spokeR, spokeB);
  group.add(wheel);

  // Windshield wipers (visible in rain)
  const wiperL = new THREE.Group();
  wiperL.position.set(-0.48, -0.17, -0.82);
  const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.014, 0.018), dashMat);
  bladeL.position.set(0.26, 0, 0);
  wiperL.add(bladeL);
  wiperL.visible = isRain;

  const wiperR = new THREE.Group();
  wiperR.position.set(0.10, -0.17, -0.82);
  const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.014, 0.018), dashMat);
  bladeR.position.set(0.26, 0, 0);
  wiperR.add(bladeR);
  wiperR.visible = isRain;

  group.add(wiperL, wiperR);

  return { group, wheel, wiperL, wiperR, canvas, ctx, tex };
}

function updateCockpitCluster(
  rig: CockpitRig,
  speedKmh: number,
  gear: number,
  rpmNorm: number,
  nos: number,
) {
  const c = rig.ctx;
  c.fillStyle = '#070e18';
  c.fillRect(0, 0, 256, 96);
  // RPM bar
  const bars = 16;
  for (let i = 0; i < bars; i++) {
    const lit = i / bars < rpmNorm;
    c.fillStyle = lit ? (i > 12 ? '#ef4444' : i > 9 ? '#f59e0b' : '#38bdf8') : '#1e293b';
    c.fillRect(10 + i * 14.8, 10, 12, 12);
  }
  c.fillStyle = '#f8fafc';
  c.font = '800 38px monospace';
  c.textAlign = 'left';
  c.fillText(`${Math.round(speedKmh)}`, 14, 68);
  c.fillStyle = '#94a3b8';
  c.font = '700 13px sans-serif';
  c.fillText('KM/H', 98, 66);

  c.fillStyle = '#38bdf8';
  c.font = '800 40px monospace';
  c.textAlign = 'center';
  c.fillText(gear === 0 ? 'R' : `${gear}`, 196, 68);

  // NOS bar
  c.fillStyle = '#1e293b';
  c.fillRect(14, 78, 228, 8);
  c.fillStyle = '#22d3ee';
  c.fillRect(14, 78, Math.max(0, Math.min(1, nos / 100)) * 228, 8);

  rig.tex.needsUpdate = true;
}

interface RivalState {
  id: number;
  mesh: CarMesh;
  style: AiStyle;
  pos: THREE.Vector3;
  heading: number;
  speed: number;
  u: number;
  lap: number;
  totalProgress: number;
  lane: number;
  targetLane: number;
  laneTimer: number;
  skill: number;
  nos: number;
  nosCooldown: number;
  nosRemaining: number;
  damage: number;
  airV: number;
  spinAngle: number;
  steerAngle: number;
  carSpecId: string;
  paintHex: number;
  rimHex: number;
}

interface RaceHudSnapshot {
  speedKmh: number;
  gear: number;
  rpmNorm: number;
  nos: number;
  lap: number;
  totalLaps: number;
  rank: number;
  totalCars: number;
  raceTime: number;
  lapTime: number;
  bestLap: number | null;
  damagePct: number;
  countdown: number; // 3, 2, 1, 0 = GO, -1 = racing
  wrongWay: boolean;
  checkpointLeft: number;
  checkpointsPassed: number;
  playerMap: [number, number];
  rivalMaps: Array<[number, number]>;
  svgPath: string;
  trackName: string;
  offRoad: boolean;
  onSand: boolean;
  driftActive: boolean;
  camView: CamView;
  isRain: boolean;
  mode: RaceMode;
}

export function RacingGame({
  level,
  paused,
  muted,
  restartKey,
  onHudChange,
  onFinish,
}: GameComponentProps) {
  const [garage, setGarage] = useState<GarageConfig>(() => loadGarageConfig());
  const [meta, setMeta] = useState<RacingMetaSettings>(() => loadRacingMeta());
  const [prefs,setPrefs]=useState<{manual:boolean;mouse:boolean;assist:boolean;right:boolean}>(()=>{try{return {manual:false,mouse:false,assist:true,right:false,...JSON.parse(localStorage.getItem('buzz_drive_prefs')||'{}')}}catch{return {manual:false,mouse:false,assist:true,right:false}}});
  const prefsRef=useRef(prefs);prefsRef.current=prefs;
  const [raceMenu,setRaceMenu]=useState(false);
  const menuRef=useRef(false);menuRef.current=raceMenu;
  const gearRef=useRef(1);
  const shiftGear=(delta:number)=>{if(prefsRef.current.manual)gearRef.current=Math.max(1,Math.min(6,gearRef.current+delta))};
  const raceShell=useRef<HTMLDivElement>(null);
  const fullscreenRace=()=>{gearRef.current=1;setRaceLoading(true);setRaceMenu(false);setPhase('race'); if(document.fullscreenEnabled&&!document.fullscreenElement){void document.documentElement.requestFullscreen().then(()=>{const o=screen.orientation as ScreenOrientation&{lock?:(x:string)=>Promise<void>};return o.lock?.('landscape')}).catch(()=>{});}};
  const leaveRace=()=>{setRaceMenu(false);setPhase('garage');if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});screen.orientation?.unlock?.();};
  useEffect(()=>{try{localStorage.setItem('buzz_drive_prefs',JSON.stringify(prefs))}catch{}},[prefs]);
  const [raceLoading,setRaceLoading]=useState(true);
  const [phase, setPhase] = useState<'garage' | 'race'>('garage');
  const [tab, setTab] = useState<'cars' | 'style' | 'workshop' | 'race' | 'multi'>('cars');
  const [selectedLevel, setSelectedLevel] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const tr = Number(new URLSearchParams(window.location.search).get('track'));
      if (Number.isFinite(tr) && tr >= 1 && tr <= TOTAL_CAR_CIRCUITS) return Math.floor(tr);
    }
    return Math.max(1, Math.min(TOTAL_CAR_CIRCUITS, level));
  });
  const [circuitFilter, setCircuitFilter] = useState<'all' | CircuitStyle>('all');
  const [circuitQuery, setCircuitQuery] = useState('');
  const [mpName, setMpName] = useState<string>(() => {
    try {
      return localStorage.getItem('buzz_mp_name') || 'Pilote';
    } catch {
      return 'Pilote';
    }
  });
  const [mpJoinCode, setMpJoinCode] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return (new URLSearchParams(window.location.search).get('room') || '').toUpperCase();
    }
    return '';
  });
  const [mpConnected, setMpConnected] = useState(false);
  const [mpRoom, setMpRoom] = useState<MpRoomSnapshot | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpCopied, setMpCopied] = useState(false);
  const [mpRaceActive, setMpRaceActive] = useState(false);
  const mpClientRef = useRef<ReturnType<typeof createMpClient> | null>(null);
  const mpPeersRef = useRef<Map<string, MpPeerDelta>>(new Map());
  const mpRoomRef = useRef<MpRoomSnapshot | null>(null);
  mpRoomRef.current = mpRoom;
  const mpRaceActiveRef = useRef(false);
  mpRaceActiveRef.current = mpRaceActive;
  const [doorOpen, setDoorOpen] = useState(false);
  const [hoodOpen, setHoodOpen] = useState(false);
  const [partModel,setPartModel]=useState('');
  const [trunkOpen, setTrunkOpen] = useState(false);
  const [steerMode, setSteerMode] = useState<'joystick' | 'gyro'>(() => {
    try {
      const saved = window.localStorage.getItem('buzz_racing_steer_mode_v1');
      return saved === 'gyro' ? 'gyro' : 'joystick';
    } catch {
      return 'joystick';
    }
  });
  const steerModeRef = useRef<'joystick' | 'gyro'>(steerMode);
  steerModeRef.current = steerMode;
  const [gyroReady, setGyroReady] = useState(false);
  const [joyKnobX, setJoyKnobX] = useState(0);
  const joyPointerIdRef = useRef<number | null>(null);
  const [brakeHoldDrift, setBrakeHoldDrift] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [showroomOpen, setShowroomOpen] = useState(true);
  const [camView, setCamView] = useState<CamView>(0);
  const [localMuted, setLocalMuted] = useState(muted);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [hud, setHud] = useState<RaceHudSnapshot>({
    speedKmh: 0,
    gear: 1,
    rpmNorm: 0.12,
    nos: NOS_START,
    lap: 1,
    totalLaps: 2,
    rank: 1,
    totalCars: 4,
    raceTime: 0,
    lapTime: 0,
    bestLap: null,
    damagePct: 0,
    countdown: 3,
    wrongWay: false,
    checkpointLeft: 24,
    checkpointsPassed: 0,
    playerMap: [50, 50],
    rivalMaps: [],
    svgPath: '',
    trackName: '',
    offRoad: false,
    onSand: false,
    driftActive: false,
    camView: 0,
    isRain: false,
    mode: 'race',
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<ReturnType<typeof createRaceAudio> | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const mutedRef = useRef(localMuted);
  mutedRef.current = localMuted;
  const camViewRef = useRef<CamView>(camView);
  camViewRef.current = camView;
  const onHudChangeRef = useRef(onHudChange);
  onHudChangeRef.current = onHudChange;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const garageRef = useRef(garage);
  garageRef.current = garage;
  const metaRef = useRef(meta);
  metaRef.current = meta;

  // Input ref shared safely between keyboard, analog joystick, gyroscope & multi-touch pointerIds
  const inputsRef = useRef({
    left: false,
    right: false,
    throttle: false,
    brake: false,
    drift: false,
    nos: false,
    analogSteer: 0, // -1 (right) to +1 (left) from joystick or gyroscope
    gyroSteer: 0,
    leftCount: 0,
    rightCount: 0,
    throttleCount: 0,
    brakeCount: 0,
    driftCount: 0,
    nosCount: 0,
  });
  const [touchVisual, setTouchVisual] = useState({
    left: false,
    right: false,
    gas: false,
    brake: false,
    drift: false,
    nos: false,
  });

  const chooseSteerMode = useCallback(async (mode: 'joystick' | 'gyro') => {
    setSteerMode(mode);
    try {
      window.localStorage.setItem('buzz_racing_steer_mode_v1', mode);
    } catch {
      /* ignore */
    }
    if (mode === 'gyro') {
      const devOrient = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (devOrient && typeof devOrient.requestPermission === 'function') {
        try {
          const res = await devOrient.requestPermission();
          setGyroReady(res === 'granted');
        } catch {
          setGyroReady(false);
        }
      } else {
        setGyroReady(true);
      }
    } else {
      inputsRef.current.gyroSteer = 0;
    }
  }, []);

  // Listen to device orientation for smooth mobile tilt steering when Gyroscope mode is active
  useEffect(() => {
    if (phase !== 'race' || steerMode !== 'gyro') {
      inputsRef.current.gyroSteer = 0;
      return;
    }
    const onOrient = (e: DeviceOrientationEvent) => {
      // Portrait uses gamma, landscape swaps to beta depending on screen orientation
      const angle = (window.screen?.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) as number;
      let tilt = 0;
      if (angle === 90) tilt = (e.beta ?? 0);
      else if (angle === -90 || angle === 270) tilt = -(e.beta ?? 0);
      else tilt = (e.gamma ?? 0);
      // Deadzone of 3°, full lock at 26° tilt
      const abs = Math.abs(tilt);
      const norm = abs < 3 ? 0 : Math.sign(tilt) * Math.min(1, (abs - 3) / 23);
      inputsRef.current.gyroSteer = -norm; // Left tilt -> positive steerIn (turn left)
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, [phase, steerMode]);

  const activeCar = useMemo(
    () => CAR_CATALOG.find((c) => c.id === garage.modelKey) ?? CAR_CATALOG[0],
    [garage.modelKey],
  );
  const activeStats = useMemo(
    () =>
      computeCarStats(
        activeCar,
        garage.engineTier,
        garage.tireTier,
        garage.brakeTier,
        garage.suspensionTier,
        garage.nitroTier,
        garage.engineBlock,
        garage.turbo,
        garage.airFilter,
      ),
    [
      activeCar,
      garage.engineTier,
      garage.tireTier,
      garage.brakeTier,
      garage.suspensionTier,
      garage.nitroTier,
      garage.engineBlock,
      garage.turbo,
      garage.airFilter,
    ],
  );
  const allCircuits = useMemo(
    () => Array.from({ length: TOTAL_CAR_CIRCUITS }, (_, i) => getCircuitMeta(i + 1)),
    [],
  );
  const filteredCircuits = useMemo(() => {
    const q = circuitQuery.trim().toLowerCase();
    return allCircuits
      .filter((c) => (circuitFilter === 'all' || c.style === circuitFilter))
      .filter((c) => !q || c.name.toLowerCase().includes(q) || String(c.index) === q)

      .slice(0, 60);
  }, [allCircuits, circuitFilter, circuitQuery]);

  const effectiveLevel = selectedLevel;
  const trackSpec = useMemo(
    () => raceTrackSpec(CAR_TRACK_ORDER[(Math.max(1, effectiveLevel) - 1) % CAR_TRACK_ORDER.length], effectiveLevel, 'car'),
    [effectiveLevel],
  );
  const trackKey = `car_v2_${effectiveLevel}`;
  useEffect(()=>{setSelectedLevel(Math.max(1,Math.min(TOTAL_CAR_CIRCUITS,level)));setPhase('garage');},[level]);
  const trackRecord = meta.records[trackKey];

  // Auto-open Multiplayer tab if user arrives via an invite link (?room=CODE)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const roomParam = new URLSearchParams(window.location.search).get('room');
    if (roomParam) setTab('race');
  }, []);

  const buildMyMpCar = useCallback(
    (g: GarageConfig): MpCarAppearance => ({
      modelKey: g.modelKey,
      paintHex: PAINT_PALETTE[g.paintIdx]?.hex ?? 0x1b8ce8,
      rimHex: RIM_PALETTE[g.rimIdx]?.hex ?? 0xb9c2cb,
      kit: g.kit,
      spoiler: g.spoiler,
      frontBumper: g.frontBumper,
      rearBumper: g.rearBumper,
      mirrorStyle: g.mirrorStyle,
      wheelScale: g.wheelScale,
      tireWidthScale: g.tireWidthScale,
    }),
    [],
  );

  // Initialize shared WebSocket client once
  useEffect(() => {
    const client = createMpClient({
      onStatus: (ok) => setMpConnected(ok),
      onError: (msg) => setMpError(msg),
      onRoom: (snap) => {
        setMpError(null);
        setMpRoom(snap);
        setSelectedLevel(snap.trackLevel);
      },
      onStart: (payload) => {
        setMpError(null);
        setSelectedLevel(payload.trackLevel);
        mpPeersRef.current.clear();
        setMpRaceActive(true);
        setPhase('race');
      },
      onPeer: (delta) => {
        mpPeersRef.current.set(delta.id, delta);
      },
    });
    mpClientRef.current = client;
    return () => {
      client.dispose();
      mpClientRef.current = null;
    };
  }, []);

  useEffect(() => {
    setLocalMuted(muted);
  }, [muted]);

  useEffect(() => {
    setIsTouchDevice(
      typeof window !== 'undefined' &&
        (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window),
    );
  }, []);

  // Re-open garage or restart cleanly when external restartKey bumps
  useEffect(() => {
    if (restartKey > 0 && phase === 'race') {
      // Trigger clean remount of race loop by bouncing state via ref
      setPhase('garage');
      const t = window.setTimeout(() => setPhase('race'), 20);
      return () => window.clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const updateGarage = useCallback((patch: Partial<GarageConfig>) => {
    setGarage((prev) => {
      let next = { ...prev, ...patch };
      if(patch.modelKey && patch.modelKey!==prev.modelKey){
        try {
          const saved=JSON.parse(localStorage.getItem('buzz_car_profiles_v2')||'{}');
          saved[prev.modelKey]=prev;
          next={...DEFAULT_GARAGE,...patch,...saved[patch.modelKey],modelKey:patch.modelKey,credits:prev.credits};
          localStorage.setItem('buzz_car_profiles_v2',JSON.stringify(saved));
        } catch { next={...DEFAULT_GARAGE,...patch,credits:prev.credits}; }
      }
      saveGarageConfig(next);
      return next;
    });
  }, []);

  const updateMeta = useCallback((patch: Partial<RacingMetaSettings>) => {
    setMeta((prev) => {
      const next = { ...prev, ...patch };
      saveRacingMeta(next);
      return next;
    });
  }, []);

  const buyUpgrade = useCallback(
    (field: 'engineTier' | 'tireTier' | 'brakeTier' | 'suspensionTier' | 'nitroTier') => {
      setGarage((prev) => {
        const cur = prev[field];
        const next = { ...prev, [field]: (cur + 1)%4 };
        saveGarageConfig(next);
        return next;
      });
    },
    [],
  );

  // Sync HUD header while in garage
  useEffect(() => {
    if (phase === 'garage') {
      onHudChangeRef.current({
        score: garage.credits,
        secondaryLabel: 'Circuit',
        secondaryValue: trackSpec.name.split('·')[0].trim(),
        statusText: `${activeCar.label} · ${activeStats.powerHp} ch`,
        objectiveText: `${RACE_MODE_META[meta.mode].label} · ${DIFFICULTY_META[meta.difficulty].label}`,
      });
    }
  }, [phase, garage.credits, trackSpec.name, activeCar.label, activeStats.powerHp, meta.mode, meta.difficulty]);

  // Helper for multi-touch pointer-safe controls
  const bindTouchControl = useCallback(
    (key: 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'nos') => {
      const mapKey = key === 'gas' ? 'throttle' : key;
      const countKey = `${mapKey}Count` as
        | 'leftCount'
        | 'rightCount'
        | 'throttleCount'
        | 'brakeCount'
        | 'driftCount'
        | 'nosCount';

      const setDown = (down: boolean) => {
        const inp = inputsRef.current;
        if (down) {
          inp[countKey] += 1;
          inp[mapKey] = true;
        } else {
          inp[countKey] = Math.max(0, inp[countKey] - 1);
          inp[mapKey] = inp[countKey] > 0;
        }
        setTouchVisual((prev) => (prev[key] === inp[mapKey] ? prev : { ...prev, [key]: inp[mapKey] }));
      };

      return {
        onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
          e.preventDefault();
          e.stopPropagation();
          audioRef.current?.unlock();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          setDown(true);
        },
        onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
          e.preventDefault();
          e.stopPropagation();
          setDown(false);
        },
        onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
          e.preventDefault();
          e.stopPropagation();
          setDown(false);
        },
      };
    },
    [],
  );

  // Main 3D Racing Engine Effect (runs ONLY when phase === 'race')
  useEffect(() => {
    if (phase !== 'race') return undefined;
    const container = containerRef.current;
    if (!container) return undefined;

    const cfg = garageRef.current;
    const currentMeta = {...metaRef.current};
    const carSpec = CAR_CATALOG.find((c) => c.id === cfg.modelKey) ?? CAR_CATALOG[0];
    const gfx = resolveGraphics(currentMeta.graphics, isSoftwareGl);
    const spec = raceTrackSpec(CAR_TRACK_ORDER[(Math.max(1, effectiveLevel) - 1) % CAR_TRACK_ORDER.length], effectiveLevel, 'car');
    const isFree=spec.circuitStyle==='free',isDrag=spec.circuitStyle==='drag',isDrift=spec.circuitStyle==='drift';
    if(isFree||isDrift)currentMeta.mode='timetrial';
    if(isDrag)currentMeta.mode='race';
    if(spec.circuitStyle==='competition'&&currentMeta.difficulty!=='expert')currentMeta.difficulty='hard';
    const isMp = mpRaceActiveRef.current && !!mpRoomRef.current;

    // Determine effective time-of-day mood
    const defaultMood: 'day' | 'sunset' | 'night' =
      !spec.nativeAsset && (spec.hdri === 'night_city' || spec.id === 'city_night' || spec.id === 'cyber_ring')
        ? 'night'
        : !spec.nativeAsset && spec.hdri === 'sunset'
          ? 'sunset'
          : 'day';
    const mood: 'day' | 'sunrise' | 'sunset' | 'night' =
      currentMeta.weather === 'aurora' ? 'night' : currentMeta.timeOfDay === 'auto' ? defaultMood : currentMeta.timeOfDay;
    const isRain = currentMeta.weather === 'rain';
    const isFog = currentMeta.weather === 'fog';

    const bgHex =
      mood === 'night' ? 0x0b1324 : (mood === 'sunset' || mood === 'sunrise') ? 0xc27b62 : isFog ? 0xaebbc6 : spec.bgHex;
    const fogHex =
      mood === 'night' ? 0x101c34 : (mood === 'sunset' || mood === 'sunrise') ? 0xd89674 : isFog ? 0xb8c6d2 : spec.fogHex;
    const fogNear = isFog ? 42 : Math.round(spec.fogNear * gfx.fogScale);
    const fogFar = isFog ? 195 : Math.round(spec.fogFar * gfx.fogScale);

    const ctx = createManagedThree(container, {
      fov: 60,
      near: 0.15,
      far: 1800,
      bgHex,
      shadowRange: 44,
      exposure: mood === 'night' ? 1.12 : (mood === 'sunset' || mood === 'sunrise') ? 1.06 : 1.02,
      hdri: gfx.enableHdri ? (mood === 'night' ? 'night_city' : (mood === 'sunset' || mood === 'sunrise') ? 'sunset' : 'day_sky') : undefined,
      hdriBackground: false,
      envIntensity: mood === 'night' ? 0.55 : 1.0,
    });

    // Apply graphics preset settings immediately
    ctx.renderer.setPixelRatio(gfx.pixelRatio);
    ctx.renderer.shadowMap.enabled = gfx.shadows;
    ctx.keyLight.castShadow = gfx.shadows;
    ctx.keyLight.shadow.mapSize.set(gfx.shadowMapSize, gfx.shadowMapSize);
    ctx.setBackground(bgHex, fogNear, fogFar);

    if (mood === 'night') {
      ctx.keyLight.color.setHex(0x8bb8ff);
      ctx.keyLight.intensity = 0.72;
      ctx.hemiLight.color.setHex(0x28436e);
      ctx.hemiLight.groundColor.setHex(0x0c131d);
      ctx.hemiLight.intensity = 0.65;
      ctx.rimLight.intensity = 0.85;
    } else if ((mood === 'sunset' || mood === 'sunrise')) {
      ctx.keyLight.color.setHex(0xffbe86);
      ctx.keyLight.intensity = 1.65;
      ctx.hemiLight.color.setHex(0xf9c29f);
      ctx.hemiLight.groundColor.setHex(0x2c2832);
      ctx.hemiLight.intensity = 0.82;
    } else {
      ctx.keyLight.color.setHex(0xfff5e4);
      ctx.keyLight.intensity = isRain ? 1.05 : 1.9;
      ctx.hemiLight.color.setHex(isRain ? 0xa5b9cb : 0xdbeeff);
      ctx.hemiLight.intensity = isRain ? 0.75 : 0.92;
    }

    const audio = createRaceAudio();
    audioRef.current = audio;
    audio.unlock();

    let alive = true;
    const isAlive = () => alive;

    // Build Track
    const track: BuiltSplineTrack = buildSplineTrack(spec, ctx.maxAnisotropy, isAlive, isSoftwareGl);
    if (isRain && track.roadMaterial) {
      track.roadMaterial.roughness = 0.34;
      track.roadMaterial.metalness = 0.38;
      track.roadMaterial.needsUpdate = true;
    }
    ctx.scene.add(track.group);

    // Rich Motorsport Atmosphere (sky dome, grandstands, pit lane, crowd, marshals, 5-light start gantry, rain)
    const atmosphere = buildRaceAtmosphere(track, {
      mood,
      weather: currentMeta.weather,
      crowdCount: gfx.crowdCount,
      rainCount: gfx.rainCount,
      enableCheckpoints: currentMeta.mode === 'checkpoints',
    });
    ctx.scene.add(atmosphere.group);

    // Pickups & VFX
    const pickups = createNosPickups(track);
    ctx.scene.add(pickups.group);

    const particles = createParticleSystem(gfx.maxParticles, 0.28);
    ctx.scene.add(particles.group);

    const paintHex = PAINT_PALETTE[cfg.paintIdx].hex;
    const rimHex = RIM_PALETTE[cfg.rimIdx].hex;
    const flameHex = FLAME_PALETTE[cfg.flameIdx].hex;
    const nitroTrail = createNitroTrail(flameHex, 0.34, -2.25);
    ctx.scene.add(nitroTrail.group);

    // Build player car instantaneously with realistic proportions, tight wheel arches, livery & custom engine bay
    const spawnPlayerCar = () => {
      const car = buildSportCar(cfg.modelKey, paintHex, rimHex, cfg.kit, {
        finish: cfg.finish,
        rimStyle: cfg.rimStyle,
        tint: cfg.glassTint,
        neon: cfg.neonHex,
        engineBlock: cfg.engineBlock,
        turbo: cfg.turbo,
        airFilter: cfg.airFilter,
        livery: cfg.livery,
        wheelScale: cfg.wheelScale,
        tireWidthScale: cfg.tireWidthScale,
        frontBumper: cfg.frontBumper,
        rearBumper: cfg.rearBumper,
        mirrorStyle: cfg.mirrorStyle,
        detailed: false,
      });
      if (cfg.spoiler !== 'none') addSpoiler(car.bodyGroup, cfg.modelKey, cfg.spoiler, paintHex);
      return car;
    };

    const playerCar = spawnPlayerCar();
    const playerBasePos = playerCar.bodyGroup.position.clone();
    const playerBaseRot = playerCar.bodyGroup.rotation.clone();
    ctx.scene.add(playerCar.root);

    // Headlight spotlight for night / rain / dusk immersion
    let headSpot: THREE.SpotLight | null = null;
    if (gfx.enableHeadlightSpot && (mood === 'night' || (mood === 'sunset' || mood === 'sunrise') || isRain)) {
      headSpot = new THREE.SpotLight(0xebf5ff, mood === 'night' ? 68 : 26, 72, Math.PI * 0.28, 0.55, 1.3);
      headSpot.position.set(0, 0.72, 2.15);
      headSpot.target.position.set(0, 0.2, 22);
      playerCar.root.add(headSpot, headSpot.target);
    }

    // Build 3D Cockpit Rig attached to camera (visible only in camView === 3)
    const cockpit = buildCockpitRig(paintHex, isRain);
    cockpit.group.visible = false;
    ctx.camera.add(cockpit.group);
    ctx.scene.add(ctx.camera);

    // Compute real vehicle physics stats including engine block, turbo & air filter
    const ebSpec = ENGINE_BLOCKS.find((e) => e.id === cfg.engineBlock) ?? ENGINE_BLOCKS[0];
    const tbSpec = TURBO_OPTIONS.find((t) => t.id === cfg.turbo) ?? TURBO_OPTIONS[0];
    const afSpec = AIR_FILTERS.find((a) => a.id === cfg.airFilter) ?? AIR_FILTERS[0];
    const effectivePitch = carSpec.enginePitch * ebSpec.pitchMult;

    const engineBoost = 1 + cfg.engineTier * 0.055 + ebSpec.speedBonus + afSpec.respBonus * 0.5;
    const accelBoost = engineBoost + tbSpec.accelBonus + afSpec.respBonus * 0.6;
    const tireBoost = 1 + cfg.tireTier * 0.095;
    const brakeBoost = 1 + cfg.brakeTier * 0.09;
    const suspBoost = 1 + cfg.suspensionTier * 0.075;
    const nitroBoost = 1 + cfg.nitroTier * 0.10;
    const rainGrip = isRain ? 0.84 : 1.0;

    const normalTop = 76 * carSpec.speedMult * engineBoost;
    const totalLaps =
      isDrag||isDrift ? 1 : currentMeta.mode === 'timetrial'
        ? 2
        : currentMeta.mode === 'checkpoints'
          ? 2
          : raceLapCount(track, effectiveLevel, normalTop, currentMeta.difficulty);

    // Starting Grid placement (elevated slightly so tires sit crisply on tarmac)
    const startSlots = (idx: number) => {
      const row = Math.floor(idx / 2);
      const col = idx % 2 === 0 ? -1 : 1;
      const u = (1 - (8 + row * 8) / track.length + 1) % 1;
      const f = track.getFrameAtU(u);
      const p = f.pos.clone().addScaledVector(f.right, col * (spec.nativeAsset?2.3:3.1));
      p.y = track.surfaceHeight(f.pos.y, col * (spec.nativeAsset?2.3:3.1), p.x, p.z) + 0.04;
      return { u, p, heading: Math.atan2(f.tangent.x, f.tangent.z), lane: col * (spec.nativeAsset?2.3:3.1) };
    };

    const rivalCount = isMp || isFree || isDrift ? 0 : isDrag ? 1 : currentMeta.mode === 'timetrial' ? 0 : currentMeta.mode === 'checkpoints' ? 2 : isSoftwareGl ? 3 : 5;
    const myMpIdx = isMp && mpRoomRef.current
      ? Math.max(0, mpRoomRef.current.players.findIndex((p) => p.id === mpRoomRef.current?.playerId))
      : rivalCount;
    const playerSlot = startSlots(myMpIdx);
    const playerPos = playerSlot.p.clone();
    let heading = playerSlot.heading;
    let vx = 0;
    let vz = 0;
    let airV = 0;
    let spinAngle = 0;
    let steerAngle = 0;
    let nos = cfg.nosEnabled ? NOS_START : 0;
    let driftPoints=0;
    let damage = 0;
    let playerU = playerSlot.u;
    let lap = 1;
    let passedStart = false;
    let lapGate = 0;
    let raceTime = 0;
    let lapStart = 0;
    let bestLap: number | null = null;
    let finished = false;
    let finishDelay = 0;
    let shakeAmt = 0;
    let bodyRoll = 0;
    let bodyPitch = 0;
    let roadPitch = 0;
    let roadRoll = 0;
    let nextCpIdx = 1;
    let checkpointLeft = 24;
    let checkpointsPassed = 0;
    let countdownTimer = 3.2;
    let lastBeepInt = 4;

    // Spawn Rivals
    const rivals: RivalState[] = [];
    for (let i = 0; i < rivalCount; i++) {
      const slot = startSlots(i);
      const rSpec = CAR_CATALOG[(i * 2 + level) % CAR_CATALOG.length];
      const rPaint = RIVAL_PAINTS[i % RIVAL_PAINTS.length];
      const rRim = RIM_PALETTE[(i + 1) % RIM_PALETTE.length].hex;
      const rMesh = buildSportCar(rSpec.id, rPaint, rRim, i % 2 === 0 ? 'track' : 'stock', {
        finish: 'metallic',
        detailed: false,
      });
      rMesh.root.position.copy(slot.p);
      rMesh.root.rotation.y = slot.heading;
      ctx.scene.add(rMesh.root);
      rivals.push({
        id: i,
        mesh: rMesh,
        style: getAiStyle(i),
        pos: slot.p.clone(),
        heading: slot.heading,
        speed: 0,
        u: slot.u,
        lap: 0,
        totalProgress: slot.u,
        lane: slot.lane,
        targetLane: slot.lane,
        laneTimer: 1.5 + i * 0.7,
        skill: rivalPace(level, i, currentMeta.difficulty),
        nos: NOS_START,
        nosCooldown: 7+i*2,
        nosRemaining: 0,
        damage: 0,
        airV: 0,
        spinAngle: 0,
        steerAngle: 0,
        carSpecId: rSpec.id,
        paintHex: rPaint,
        rimHex: rRim,
      });
    }

    // Spawn remote human multiplayer cars (real PC / Smartphone peers)
    const remoteCars = new Map<string, { car: CarMesh; name: string; labelMat: THREE.SpriteMaterial; pos: THREE.Vector3; heading: number; spin: number; lap: number; u: number; speed: number }>();
    if (isMp && mpRoomRef.current) {
      mpRoomRef.current.players.forEach((p: MpPlayer, idx: number) => {
        if (p.id === mpRoomRef.current?.playerId) return;
        const rMesh = buildSportCar(p.car.modelKey, p.car.paintHex, p.car.rimHex, (p.car.kit as BodyKit) || 'stock', {
          finish: 'metallic',
          frontBumper: (p.car.frontBumper as BumperStyle) || 'stock',
          rearBumper: (p.car.rearBumper as BumperStyle) || 'stock',
          mirrorStyle: (p.car.mirrorStyle as MirrorStyle) || 'carbon',
          wheelScale: p.car.wheelScale ?? 1,
          tireWidthScale: p.car.tireWidthScale ?? 1,
          detailed: false,
        });
        if (p.car.spoiler && p.car.spoiler !== 'none') {
          addSpoiler(rMesh.bodyGroup, p.car.modelKey, p.car.spoiler as 'sport' | 'gt', p.car.paintHex);
        }
        const tagC = document.createElement('canvas');
        tagC.width = 256;
        tagC.height = 64;
        const tg = tagC.getContext('2d')!;
        tg.fillStyle = 'rgba(15,23,42,0.82)';
        tg.fillRect(4, 8, 248, 48);
        tg.strokeStyle = '#ff007a';
        tg.lineWidth = 4;
        tg.strokeRect(4, 8, 248, 48);
        tg.fillStyle = '#ffffff';
        tg.font = 'bold 28px Arial';
        tg.textAlign = 'center';
        tg.textBaseline = 'middle';
        tg.fillText(p.name.slice(0, 14), 128, 33);
        const tagTex = new THREE.CanvasTexture(tagC);
        tagTex.colorSpace = THREE.SRGBColorSpace;
        const labelMat = new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthWrite: false });
        const sprite = new THREE.Sprite(labelMat);
        sprite.position.set(0, 2.35, 0);
        sprite.scale.set(2.8, 0.7, 1);
        rMesh.root.add(sprite);
        const slot = startSlots(idx);
        rMesh.root.position.copy(slot.p);
        rMesh.root.rotation.y = slot.heading;
        ctx.scene.add(rMesh.root);
        remoteCars.set(p.id, { car: rMesh, name: p.name, labelMat, pos: slot.p.clone(), heading: slot.heading, spin: 0, lap: 1, u: slot.u, speed: 0 });
      });
    }
    let lastMpSend = 0;

    // Keyboard controls (includes H / Space handbrake for sharp drifts & sand slides)
    const keyMap: Record<string, 'left' | 'right' | 'throttle' | 'brake' | 'drift' | 'nos'> = {
      ArrowLeft: 'left',
      KeyA: 'left',
      KeyQ: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      ArrowUp: 'throttle',
      KeyW: 'throttle',
      KeyZ: 'throttle',
      ArrowDown: 'brake',
      KeyS: 'brake',
      Space: 'nos',
      KeyH: 'drift',
      ShiftLeft: 'nos',
      ShiftRight: 'nos',
      KeyN: 'nos',
    };
    const pressedKeys = new Set<string>();
    let mouseSteer=0, smoothSteer=0, padUp=false,padDown=false,padCam=false,padPause=false;
    const canvas=ctx.renderer.domElement;
    const mouseMove=(e:PointerEvent)=>{if(e.pointerType==='mouse'&&prefsRef.current.mouse){const r=canvas.getBoundingClientRect();mouseSteer=THREE.MathUtils.clamp((r.left+r.width*.5-e.clientX)/(r.width*.3),-1,1);}};
    const mouseLeave=()=>{mouseSteer=0};
    const mouseClick=(e:PointerEvent)=>{if(e.pointerType==='mouse'&&!menuRef.current&&prefsRef.current.manual&&(e.button===0||e.button===2)){e.preventDefault();shiftGear(e.button===0?1:-1);}};
    const preventMenu=(e:MouseEvent)=>{if(prefsRef.current.manual)e.preventDefault()};
    canvas.addEventListener('pointermove',mouseMove);canvas.addEventListener('pointerleave',mouseLeave);canvas.addEventListener('pointerdown',mouseClick);canvas.addEventListener('contextmenu',preventMenu);
    const onKeyDown = (e: KeyboardEvent) => {
      if(e.code==='Escape'||e.code==='KeyP'){if(e.repeat)return;setRaceMenu(v=>!v);return;}
      if(e.code==='KeyE'||e.code==='KeyX'){e.preventDefault();if(!e.repeat&&!menuRef.current)shiftGear(e.code==='KeyE'?1:-1);return;}
      if (e.code === 'KeyC') {
        setCamView((prev) => (prev===0?1:prev===1?3:0) as CamView);
        return;
      }
      const code = keyMap[e.code] ? e.code : e.key;
      const mapped = keyMap[code];
      if (!mapped) return;
      e.preventDefault();
      audio.unlock();
      if (!pressedKeys.has(code)) {
        pressedKeys.add(code);
        inputsRef.current[mapped] = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const code = keyMap[e.code] ? e.code : e.key;
      const mapped = keyMap[code];
      if (!mapped) return;
      pressedKeys.delete(code);
      const stillHeld = [...pressedKeys].some((k) => keyMap[k] === mapped);
      const countKey = `${mapped}Count` as
        | 'leftCount'
        | 'rightCount'
        | 'throttleCount'
        | 'brakeCount'
        | 'driftCount'
        | 'nosCount';
      inputsRef.current[mapped] = stillHeld || inputsRef.current[countKey] > 0;
    };
    const clearInputs=()=>{pressedKeys.clear();const inp=inputsRef.current;for(const k of ['left','right','throttle','brake','drift','nos'] as const){inp[k]=false;inp[`${k}Count`]=0;}inp.analogSteer=0;inp.gyroSteer=0;joyPointerIdRef.current=null;setJoyKnobX(0);setTouchVisual({left:false,right:false,gas:false,brake:false,drift:false,nos:false});};
    window.addEventListener('blur',clearInputs);
    document.addEventListener('visibilitychange',clearInputs);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastHudPush = 0;
    let brakeHoldSec = 0;
    let lastHoldDriftUi = false;
    const camPos = new THREE.Vector3();
    const camTarget = new THREE.Vector3();
    const desiredCamPos = new THREE.Vector3();
    const desiredCamTarget = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();
    const wheelSamplePos = new THREE.Vector3();
    const prevPlayerPos = playerPos.clone();
    const groundAt = (x: number, z: number, hintU: number) => {
      wheelSamplePos.set(x, playerPos.y, z);
      const pr = track.projectToTrack(wheelSamplePos, hintU);
      return track.surfaceHeight(pr.pos.y, pr.lateral, x, z);
    };

    const finishRace = (won: boolean, rank: number, reason?: string) => {
      if (finished) return;
      finished = true;
      atmosphere.setCheckeredFinishActive(true);
      audio.finishFanfare(won);
      const rewardMult = DIFFICULTY_META[currentMeta.difficulty].rewardMult;
      const baseCredits = won ? 550 - Math.min(4, rank - 1) * 85 : 140;
      const earnedCredits = Math.round(baseCredits * rewardMult);
      setGarage((prev) => {
        const next = { ...prev, credits: prev.credits + earnedCredits };
        saveGarageConfig(next);
        return next;
      });
      const rec = recordRaceResult(
        metaRef.current,
        `car_v2_${effectiveLevel}`,
        raceTime,
        bestLap,
        Math.round(Math.max(250, 2200 - raceTime * 8 + checkpointsPassed * 120 + (rank === 1 ? 600 : 0))),
        won,
        rank,
      );
      setMeta(rec.next);
      finishDelay = 1.65;
      onFinishRef.current({
        won,
        score: Math.round(Math.max(250, 2200 - raceTime * 8 + checkpointsPassed * 120 + (rank === 1 ? 600 : 0))),
        stars: won ? (rank === 1 ? 3 : rank <= 3 ? 2 : 1) : 1,
        statsLabel:
          reason ??
          `${rank}/${rivals.length + 1} · ${formatLapTime(raceTime)} · +${earnedCredits} CR${rec.isNewBestTime ? ' · RECORD !' : ''}`,
      });
    };

    let loadingShown=true;setRaceLoading(true);
    let adaptiveRatio=gfx.pixelRatio, frames=0, frameMs=0,lastFrame=performance.now();
    ctx.startLoop((dt, elapsed) => {
      const now=performance.now();frameMs+=Math.min(150,now-lastFrame);lastFrame=now;frames++;
      if(frames>=120){const avg=frameMs/frames;if(currentMeta.graphics==='auto'){if(avg>37){adaptiveRatio=Math.max(.65,adaptiveRatio*.84);ctx.renderer.shadowMap.enabled=false;ctx.keyLight.castShadow=false;}else if(avg<19){adaptiveRatio=Math.min(gfx.pixelRatio,adaptiveRatio+.08);if(adaptiveRatio>=gfx.pixelRatio*.95){ctx.renderer.shadowMap.enabled=gfx.shadows;ctx.keyLight.castShadow=gfx.shadows;}}ctx.renderer.setPixelRatio(adaptiveRatio);}frames=0;frameMs=0;}
      if(menuRef.current){const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected);const pressed=pad?.buttons[9]?.pressed??false;if(pressed&&!padPause)setRaceMenu(false);padPause=pressed;}
      const stillLoading=track.group.userData.nativeLoading||(!playerCar.root.userData.modelReady&&!playerCar.root.userData.modelError&&elapsed<18);
      if(loadingShown&&!stillLoading){loadingShown=false;setRaceLoading(false);}
      if (pausedRef.current||menuRef.current||stillLoading) {
        audio.update({
          active: false,
          muted: true,
          speedKmh: 0,
          rpmNorm: 0,
          gear: 1,
          throttle: 0,
          brake: 0,
          drift: 0,
          offRoad: false,
          nitro: false,
          rain: isRain,
          pitchMult: effectivePitch,
        });
        return;
      }

      const inp = inputsRef.current;
      const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected);
      const paxis=pad?.axes[0]??0;
      const padSteer=Math.abs(paxis)>.13?-paxis:0;
      const btn=(i:number)=>pad?.buttons[i]?.pressed??false;
      const up=btn(5),down=btn(4),cam=btn(3),pause=btn(9);
      if(up&&!padUp)shiftGear(1);if(down&&!padDown)shiftGear(-1);if(cam&&!padCam)setCamView(v=>v===0?1:v===1?3:0);if(pause&&!padPause)setRaceMenu(v=>!v);
      padUp=up;padDown=down;padCam=cam;padPause=pause;
      let countdownState = -1;
      if (countdownTimer > 0) {
        countdownTimer = Math.max(0, countdownTimer - dt);
        const ceil = Math.ceil(countdownTimer);
        if (ceil !== lastBeepInt && ceil <= 3 && ceil >= 0) {
          lastBeepInt = ceil;
          if (ceil === 0) {
            audio.countdownBeep(true);
            atmosphere.setStartLights(5, true);
          } else {
            audio.countdownBeep(false);
            atmosphere.setStartLights(4 - ceil, false);
          }
        }
        countdownState = ceil;
      } else {
        atmosphere.setStartLights(5, true);
      }

      const canDrive = countdownTimer <= 0 && !finished;
      if (finishDelay > 0) finishDelay = Math.max(0, finishDelay - dt);

      const fwdX = Math.sin(heading);
      const fwdZ = Math.cos(heading);
      const rightX = Math.cos(heading);
      const rightZ = -Math.sin(heading);

      let fwdSpeed = vx * fwdX + vz * fwdZ;
      let latSpeed = vx * rightX + vz * rightZ;
      const proj = track.projectToTrack(playerPos, playerU);
      const offRoad = Math.abs(proj.lateral) > track.roadHalfWidth + 0.45;
      const onSand = spec.circuitStyle==='touge'&&track.isSandAtU(proj.u);

      // Checkpoint mode timer
      if (canDrive && currentMeta.mode === 'checkpoints') {
        checkpointLeft -= dt;
        const targetCpU = (nextCpIdx % 6) / 6;
        const distU = Math.abs(proj.u - targetCpU);
        if (distU < 0.025 || distU > 0.975) {
          checkpointsPassed += 1;
          nextCpIdx += 1;
          checkpointLeft = Math.min(28, checkpointLeft + 11.5);
          audio.checkpointChime();
          particles.emit(playerPos.clone().add(new THREE.Vector3(0, 1.8, 0)), 18, 0x38bdf8, 8, 1.1, -2);
        }
        if (checkpointLeft <= 0) {
          finishRace(false, rivals.length + 1, `Temps écoulé · ${checkpointsPassed} portes`);
        }
      }

      // Compute throttle / brake / smart long-hold handbrake / NOS
      const throttle = canDrive ? Math.max(inp.throttle?1:0,pad?.buttons[7]?.value??0) : 0;
      const brake = canDrive ? Math.max(inp.brake?1:0,pad?.buttons[6]?.value??0) : 0;
      if (canDrive && inp.brake && fwdSpeed > 11) {
        brakeHoldSec += dt;
      } else {
        brakeHoldSec = 0;
      }
      const autoHoldDrift = brakeHoldSec >= 0.35;
      if (autoHoldDrift !== lastHoldDriftUi) {
        lastHoldDriftUi = autoHoldDrift;
        setBrakeHoldDrift(autoHoldDrift);
      }
      const driftReq = canDrive && (inp.drift || btn(1) || autoHoldDrift);
      const nosRes = canDrive && cfg.nosEnabled ? consumeNos(nos, (inp.nos||btn(0)) && throttle > 0 && brake===0, dt) : { active: false, amount: nos };
      nos = nosRes.amount;
      const nosActive = nosRes.active;

      if (canDrive) {
        raceTime += dt;
        const damagePenalty = 1 - damage * 0.16;
        const isDriftCircuit = spec.circuitStyle === 'drift';
        const surfaceSpeed = offRoad ? 0.62 : onSand ? 0.90 : 1;
        const gearCap=[0,68,128,186,248,315,420][gearRef.current]/3.6;
        const maxSpeed = Math.min(normalTop * surfaceSpeed * (nosActive ? 1.48 * nitroBoost : 1) * damagePenalty,prefsRef.current.manual?gearCap*(nosActive?1.12:1):Infinity);
        const accelPower = 9.5 * carSpec.accelMult * accelBoost * (nosActive ? 2.45 : 1) * damagePenalty;
        const brakePower = 28 * carSpec.brakeMult * brakeBoost;

        if (throttle > 0) {
          fwdSpeed += accelPower * throttle * dt * (prefsRef.current.manual?Math.max(.24,1-(gearRef.current-1)*.14*(1-Math.min(1,Math.abs(fwdSpeed)/gearCap))):1);
        } else {
          // Engine braking & aero drag
          fwdSpeed *= Math.max(0, 1 - (offRoad ? 1.35 : onSand ? 0.62 : 0.36) * dt);
        }
        if (brake > 0 && !autoHoldDrift) {
          if (fwdSpeed > 1.5) fwdSpeed = Math.max(0, fwdSpeed - brakePower * dt);
          else fwdSpeed = Math.max(-18, fwdSpeed - 22 * dt);
        }
        // Handbrake drag when drifting (either Space/H or long-held brake!)
        if (driftReq && fwdSpeed > 10) {
          fwdSpeed = Math.max(10, fwdSpeed - (isDriftCircuit ? 3.8 : 5.2) * dt);
        }
        if(fwdSpeed>maxSpeed)fwdSpeed=Math.max(maxSpeed,fwdSpeed-dt*12);

        // Steering: proportional analog joystick / gyroscope combined with keyboard
        const keySteer = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
        const touchSteer = steerModeRef.current === 'gyro' ? inp.gyroSteer : inp.analogSteer;
        const raw=THREE.MathUtils.clamp(keySteer||touchSteer||padSteer||(prefsRef.current.mouse?mouseSteer:0),-1,1);
        smoothSteer+=(raw-smoothSteer)*Math.min(1,dt*5.5);
        const steerIn=smoothSteer;
        steerAngle += (steerIn * (isDriftCircuit ? 0.56 : 0.48) - steerAngle) * Math.min(1, dt * 12);
        const speedNorm = THREE.MathUtils.clamp(Math.abs(fwdSpeed) / 36, 0, 1.15);
        const turnRate =
          steerIn *
          (1.18 * carSpec.handlingMult * suspBoost) *
          (driftReq ? (isDriftCircuit ? 1.52 : 1.32) * carSpec.driftControl : onSand ? 1.18 : 1) *
          (0.95 - 0.39 * Math.min(1,speedNorm)) *
          (fwdSpeed < -0.5 ? -1 : 1) *
          (carSpec.drivetrain === 'FWD' ? 0.96 : carSpec.drivetrain === 'RWD' ? 1.08 : 1.03);
        if (Math.abs(fwdSpeed) > 0.6) {
          heading += turnRate * dt * Math.min(1, Math.abs(fwdSpeed) / 9);
          if(prefsRef.current.assist&&fwdSpeed>4&&Math.abs(raw)>.06&&!offRoad&&!driftReq){const target=Math.atan2(proj.tangent.x,proj.tangent.z);const error=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));if(Math.abs(error)<.75)heading+=THREE.MathUtils.clamp(error*.42,-.22,.22)*dt;}
        }

        // Lateral tire grip (drivetrain + tires + rain + sand drift zones + handbrake)
        const baseGrip =
          (driftReq ? 1.65 : carSpec.drivetrain === 'AWD' ? 8.2 : carSpec.drivetrain === 'FWD' ? 7.6 : 6.9) *
          carSpec.gripMult *
          tireBoost *
          rainGrip *
          (offRoad ? 0.52 : onSand ? 0.62 : 1);
        latSpeed *= Math.exp(-baseGrip * dt);

        // Weight transfer for body roll / pitch
        bodyRoll += (THREE.MathUtils.clamp(-steerIn * Math.min(1, fwdSpeed / 30) * 0.085, -0.095, 0.095) - bodyRoll) * Math.min(1, dt * 8);
        bodyPitch += ((brake > 0 && fwdSpeed > 4 ? 0.045 : throttle > 0 ? -0.032 : 0) - bodyPitch) * Math.min(1, dt * 7);
      } else {
        fwdSpeed *= Math.max(0, 1 - 2.4 * dt);
        latSpeed *= Math.max(0, 1 - 5.0 * dt);
        bodyRoll *= Math.max(0, 1 - 5 * dt);
        bodyPitch *= Math.max(0, 1 - 5 * dt);
      }

      // Reconstruct world velocity
      const nfx = Math.sin(heading);
      const nfz = Math.cos(heading);
      const nrx = Math.cos(heading);
      const nrz = -Math.sin(heading);
      vx = nfx * fwdSpeed + nrx * latSpeed;
      vz = nfz * fwdSpeed + nrz * latSpeed;

      prevPlayerPos.copy(playerPos);
      playerPos.x += vx * dt;
      playerPos.z += vz * dt;

      // Ground height & bridge physics
      const newProj = track.projectToTrack(playerPos, playerU);
      const settled = settleVehicle(track, playerPos, newProj, Math.hypot(vx, vz), vx, vz, airV, dt);
      airV = settled.airV;

      // Track obstacle collisions with progressive denting & sparks
      for (const o of track.obstacles) {
        const contact = sweptObstacle(prevPlayerPos, playerPos, heading, o, 1.05, 1.75);
        if (contact && canDrive) {
          playerPos.x = contact.x;
          playerPos.z = contact.z;
          const impactSpeed = Math.hypot(vx, vz);
          vx *= -0.25;
          vz *= -0.25;
          fwdSpeed = 0;
          if (impactSpeed > 7) {
            const sev = Math.min(1, impactSpeed / 45);
            damage = Math.min(1, damage + sev * 0.16);
            shakeAmt = Math.min(0.65, sev * 0.6);
            audio.impact(sev);
            particles.emitSparks(playerPos.clone().add(new THREE.Vector3(0, 0.7, 0)), 14, sev);
          }
        }
      }

      // Soft grass/off-road outer boundary guard (keeps car from falling off world)
      const boundary=spec.nativeAsset ? track.roadHalfWidth-.6 : track.roadHalfWidth+(isFree?32:16);
      if (Math.abs(newProj.lateral) > boundary) {
        const sideSign = Math.sign(newProj.lateral);
        const clamped = newProj.pos.clone().addScaledVector(newProj.right, sideSign * (boundary-.2));
        playerPos.x = clamped.x;
        playerPos.z = clamped.z;
        vx *= 0.65;
        vz *= 0.65;
      }

      // Collect NOS pickups
      const refilled = cfg.nosEnabled ? pickups.collect(prevPlayerPos, playerPos, nos) : 0;
      if (refilled > 0) {
        nos = Math.min(100, nos + refilled);
        audio.checkpointChime();
        particles.emit(playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)), 14, flameHex, 6, 1.0, -1);
      }

      // Lap detection
      const prevU = playerU;
      playerU = newProj.u;
      if (canDrive && !isFree) {
        if (isDrag && passedStart && playerU*track.length>=400 && playerU<.6) { const rank=1+rivals.filter(r=>r.u<.6&&r.u*track.length>=400).length;finishRace(rank===1,rank,"Drag 400 m · "+formatLapTime(raceTime)); }
        if (passedStart && playerU >= lapGate * .25 + .25 && playerU < lapGate * .25 + .40 && lapGate < 3) lapGate++;
        if (prevU > 0.85 && playerU < 0.15 && !passedStart) {passedStart=true;lapStart=raceTime;lapGate=0;}
        else if (prevU > 0.85 && playerU < 0.15 && lapGate === 3) {
          const lapDuration = raceTime - lapStart;
          lapStart = raceTime;
          if (bestLap === null || lapDuration < bestLap) bestLap = lapDuration;
          lapGate = 0;
          if (lap >= totalLaps) {
            const finalRank = 1 + rivals.filter((r) => r.totalProgress > lap + playerU).length;
            finishRace(currentMeta.mode === 'timetrial' || finalRank <= Math.ceil((rivals.length + 1) / 2), finalRank,isDrift?'Drift · '+Math.round(driftPoints)+' pts':undefined);
          } else {
            lap += 1;
            audio.lapChime(lap === totalLaps);
          }
        }
      }

      // Strict per-wheel ground clamping & slope alignment (NO wheel ever sinks below road, curb, shoulder or sidewalk!)
      const halfL = 1.32;
      const halfW = 0.80;
      const gFL = groundAt(playerPos.x + nfx * halfL - nrx * halfW, playerPos.z + nfz * halfL - nrz * halfW, playerU);
      const gFR = groundAt(playerPos.x + nfx * halfL + nrx * halfW, playerPos.z + nfz * halfL + nrz * halfW, playerU);
      const gRL = groundAt(playerPos.x - nfx * halfL - nrx * halfW, playerPos.z - nfz * halfL - nrz * halfW, playerU);
      const gRR = groundAt(playerPos.x - nfx * halfL + nrx * halfW, playerPos.z - nfz * halfL + nrz * halfW, playerU);
      const centerG = track.surfaceHeight(newProj.pos.y, newProj.lateral, playerPos.x, playerPos.z);

      const targetRoadPitch = THREE.MathUtils.clamp(Math.atan2((gRL + gRR) * 0.5 - (gFL + gFR) * 0.5, halfL * 2), -0.24, 0.24);
      const targetRoadRoll = THREE.MathUtils.clamp(Math.atan2((gFR + gRR) * 0.5 - (gFL + gRL) * 0.5, halfW * 2), -0.24, 0.24);
      roadPitch += (targetRoadPitch - roadPitch) * Math.min(1, dt * 15);
      roadRoll += (targetRoadRoll - roadRoll) * Math.min(1, dt * 15);

      const sp = Math.sin(roadPitch);
      const sr = Math.sin(roadRoll);
      // Required root Y so every single wheel bottom touches ON TOP of the surface beneath it!
      const reqFL = gFL + sp * halfL + sr * halfW;
      const reqFR = gFR + sp * halfL - sr * halfW;
      const reqRL = gRL - sp * halfL + sr * halfW;
      const reqRR = gRR - sp * halfL - sr * halfW;
      const minSurfaceY = Math.max(centerG, reqFL, reqFR, reqRL, reqRR) + 0.04;
      if (playerPos.y < minSurfaceY) playerPos.y = minSurfaceY;

      // Apply player mesh transform + subtle crash deformation
      spinAngle += (fwdSpeed / 0.35) * dt;
      playerCar.root.position.copy(playerPos);
      playerCar.root.rotation.order = 'YXZ';
      playerCar.root.rotation.set(roadPitch, heading, roadRoll);
      playerCar.bodyGroup.position.set(
        playerBasePos.x,
        playerBasePos.y - damage * 0.035,
        playerBasePos.z,
      );
      playerCar.bodyGroup.rotation.set(
        playerBaseRot.x + bodyPitch + (damage > 0.25 ? Math.sin(elapsed * 22) * damage * 0.006 : 0),
        playerBaseRot.y,
        playerBaseRot.z + bodyRoll + damage * 0.025,
      );
      playerCar.brake.emissiveIntensity = brake > 0 || driftReq ? 4.2 : 1.25;
      for (const w of playerCar.wheels) {
        w.pivot.rotation.x = spinAngle;
        if (w.front) w.steerPivot.rotation.y = steerAngle;
      }

      // Tire smoke / sand dust / dirt / water spray particles
      const driftStrength = Math.min(1, Math.abs(latSpeed) / 10);
      if(isDrift&&canDrive&&Math.abs(fwdSpeed)>10&&!offRoad&&driftStrength>.3)driftPoints+=dt*driftStrength*Math.abs(fwdSpeed)*5;
      if (Math.abs(fwdSpeed) > 10 && (driftStrength > 0.32 || offRoad || onSand || isRain)) {
        const rearCenter = tmpVec
          .copy(playerPos)
          .add(new THREE.Vector3(-nfx * 1.65, 0.24, -nfz * 1.65));
        if (onSand) {
          particles.emitSmoke(rearCenter, driftStrength > 0.3 ? 2 : 1, 0xe2c082, 0.96, 1.55);
        } else if (isRain && !offRoad) {
          particles.emitSmoke(rearCenter, 1, 0xdbeafe, 0.72, 1.4);
        } else if (offRoad) {
          particles.emitSmoke(rearCenter, 1, 0xb59c78, 0.9, 1.3);
        } else {
          particles.emitSmoke(rearCenter, 1, 0xe2e8f0, 0.85, 1.1);
        }
      }

      // Update AI Rivals
      const diffMeta = DIFFICULTY_META[currentMeta.difficulty];
      for (const r of rivals) {
        const prevRU = r.u;
        const speedR = r.speed;
        const rivalSpec=CAR_CATALOG.find(c=>c.id===r.carSpecId)??CAR_CATALOG[0];
        const line = racingLine(track, r.u, speedR, r.targetLane, 76*rivalSpec.speedMult*r.skill, r.skill, currentMeta.difficulty);

        // Lane defending & overtaking logic
        r.laneTimer -= dt;
        if (r.laneTimer <= 0) {
          r.laneTimer = 1.4 + Math.random() * 1.8;
          const distToPlayer = Math.hypot(r.pos.x - playerPos.x, r.pos.z - playerPos.z);
          if (distToPlayer < 16 && r.style === 'défensif' && Math.random() < diffMeta.defenseChance) {
            r.targetLane = THREE.MathUtils.clamp(newProj.lateral, -track.roadHalfWidth * 0.52, track.roadHalfWidth * 0.52);
          } else {
            r.targetLane = (Math.random() - 0.5) * track.roadHalfWidth * 0.95;
          }
        }

        if (canDrive) {
          const toTargetX = line.point.x - r.pos.x;
          const toTargetZ = line.point.z - r.pos.z;
          const targetHeading = Math.atan2(toTargetX, toTargetZ);
          let diffAng = targetHeading - r.heading;
          while (diffAng > Math.PI) diffAng -= Math.PI * 2;
          while (diffAng < -Math.PI) diffAng += Math.PI * 2;
          r.steerAngle = THREE.MathUtils.clamp(diffAng * 1.6, -0.45, 0.45);
          r.heading += THREE.MathUtils.clamp(diffAng, -2.5 * dt, 2.5 * dt);

          r.nosCooldown=Math.max(0,r.nosCooldown-dt);
          if(r.nosCooldown===0&&r.nos>12&&line.straight&&r.speed>line.desired*.60){r.nosRemaining=1.2;r.nosCooldown=12+r.id*1.7;}
          r.nosRemaining=Math.max(0,r.nosRemaining-dt);
          const boost=consumeNos(r.nos,r.nosRemaining>0&&line.straight,dt);r.nos=boost.amount;
          const targetSpd=line.desired*(boost.active?1.36:1);
          const step=(targetSpd>r.speed?(boost.active?18:9)*rivalSpec.accelMult:24)*dt;
          r.speed+=THREE.MathUtils.clamp(targetSpd-r.speed,-step,step);
          const oldRival=r.pos.clone();
          r.pos.x += Math.sin(r.heading) * r.speed * dt;
          r.pos.z += Math.cos(r.heading) * r.speed * dt;
          const rProj = track.projectToTrack(r.pos, r.u);
          r.pos.y = track.surfaceHeight(rProj.pos.y, rProj.lateral, r.pos.x, r.pos.z) + 0.035;
          r.nos=Math.min(100,r.nos+pickups.collect(oldRival,r.pos,r.nos,1.3));
          r.u = rProj.u;
          if (prevRU > 0.85 && r.u < 0.15) r.lap += 1;
          r.totalProgress = r.lap + r.u;

          // Car-to-car collision separation
          const dx = playerPos.x - r.pos.x;
          const dz = playerPos.z - r.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 2.65 && dist > 0.01) {
            const push = (2.65 - dist) * 0.52;
            const nx = dx / dist;
            const nz = dz / dist;
            playerPos.x += nx * push;
            playerPos.z += nz * push;
            r.pos.x -= nx * push;
            r.pos.z -= nz * push;
            shakeAmt = Math.min(0.45, shakeAmt + 0.16);
            audio.impact(0.42);
            particles.emitSparks(playerPos.clone().lerp(r.pos, 0.5).add(new THREE.Vector3(0, 0.7, 0)), 8, 0.55);
          }
        }
        r.spinAngle += (r.speed / 0.35) * dt;
        r.mesh.root.position.copy(r.pos);
        r.mesh.root.rotation.set(0, r.heading, 0);
        for (const w of r.mesh.wheels) {
          w.pivot.rotation.x = r.spinAngle;
          if (w.front) w.steerPivot.rotation.y = r.steerAngle;
        }
      }

      // Interpolate remote multiplayer peer cars + broadcast our state at ~16 Hz
      if (isMp) {
        const lerpF = Math.min(1, dt * 12);
        for (const [peerId, rc] of remoteCars.entries()) {
          const delta = mpPeersRef.current.get(peerId);
          if (delta) {
            rc.pos.lerp(tmpVec.set(delta.x, delta.y, delta.z), lerpF);
            let dh = delta.heading - rc.heading;
            while (dh > Math.PI) dh -= Math.PI * 2;
            while (dh < -Math.PI) dh += Math.PI * 2;
            rc.heading += dh * lerpF;
            rc.speed = delta.speed;
            rc.lap = delta.lap;
            rc.u = delta.u;
            for (const w of rc.car.wheels) {
              if (w.front) w.steerPivot.rotation.y = delta.steer;
            }
          }
          rc.spin += (rc.speed / 0.35) * dt;
          rc.car.root.position.copy(rc.pos);
          rc.car.root.rotation.set(0, rc.heading, 0);
          for (const w of rc.car.wheels) w.pivot.rotation.x = rc.spin;
        }
        if (elapsed - lastMpSend >= 0.06) {
          lastMpSend = elapsed;
          const totalPeerCars = remoteCars.size + 1;
          const mpRank = 1 + [...remoteCars.values()].filter((rc) => rc.lap + rc.u > lap + playerU).length;
          mpClientRef.current?.sendState({
            x: playerPos.x,
            y: playerPos.y,
            z: playerPos.z,
            heading,
            speed: fwdSpeed,
            steer: steerAngle,
            lap,
            u: playerU,
            rank: Math.min(totalPeerCars, mpRank),
            nos: nosActive,
            finished,
            finishTime: finished ? raceTime : null,
          });
        }
      }

      // Compute player rank (human peers in multiplayer, AI rivals in solo)
      const playerProg = (passedStart ? lap : 0) + playerU;
      const rank = isMp
        ? 1 + [...remoteCars.values()].filter((rc) => rc.lap + rc.u > playerProg).length
        : 1 + rivals.filter((r) => r.totalProgress > playerProg).length;

      // Audio telemetry update
      const speedKmh = Math.abs(fwdSpeed) * 3.6;
      const gearRatio = [0, 68, 128, 186, 248, 315, 420];
      let gear = fwdSpeed < -1 ? 0 : 1;
      if (fwdSpeed >= -1) {
        for (let g = 1; g < gearRatio.length; g++) {
          if (speedKmh > gearRatio[g - 1]) gear = g;
        }
      }
      if(prefsRef.current.manual&&gear!==0)gear=gearRef.current;
      const gMin = gear === 0 ? 0 : gearRatio[Math.max(0, gear - 1)];
      const gMax = gear === 0 ? 55 : gearRatio[Math.min(gearRatio.length - 1, gear)];
      const rpmNorm = THREE.MathUtils.clamp((speedKmh - gMin) / Math.max(18, gMax - gMin), 0.14, 0.99);

      audio.update({
        active: true,
        muted: mutedRef.current,
        speedKmh,
        rpmNorm,
        gear,
        throttle,
        brake,
        drift: driftStrength,
        offRoad: offRoad || onSand,
        nitro: nosActive,
        rain: isRain,
        pitchMult: effectivePitch,
      });

      // Dynamic camera modes (Course, Basse, Capot, Cockpit)
      const view = camViewRef.current;
      shakeAmt = Math.max(0, shakeAmt - dt * 1.9);
      const sx = (Math.random() - 0.5) * shakeAmt * 0.4;
      const sy = (Math.random() - 0.5) * shakeAmt * 0.35;

      const showCockpit = view === 3;
      cockpit.group.visible = showCockpit;
      playerCar.bodyGroup.visible = !showCockpit;

      if (view === 0) {
        desiredCamPos.set(playerPos.x - nfx * (5.9 + speedKmh * 0.004) + sx, playerPos.y + 2.8 + sy, playerPos.z - nfz * (5.9 + speedKmh * 0.004));
        desiredCamTarget.set(playerPos.x + nfx * 6.5, playerPos.y + 1.15, playerPos.z + nfz * 6.5);
        camPos.lerp(desiredCamPos, Math.min(1, dt * 8.5));
        camTarget.lerp(desiredCamTarget, Math.min(1, dt * 12));
      } else if (view === 1) {
        desiredCamPos.set(playerPos.x - nfx * 6.2 + sx, playerPos.y + 1.65 + sy, playerPos.z - nfz * 6.2);
        desiredCamTarget.set(playerPos.x + nfx * 10, playerPos.y + 0.85, playerPos.z + nfz * 10);
        camPos.lerp(desiredCamPos, Math.min(1, dt * 12));
        camTarget.lerp(desiredCamTarget, Math.min(1, dt * 14));
      } else if (view === 2) {
        camPos.set(playerPos.x + nfx * 1.15 + sx, playerPos.y + 1.28 + sy, playerPos.z + nfz * 1.15);
        camTarget.set(playerPos.x + nfx * 24, playerPos.y + 0.85, playerPos.z + nfz * 24);
      } else {
        camPos.set(playerPos.x + nfx * 0.15 + sx * 0.3, playerPos.y + 1.18 + sy * 0.3, playerPos.z + nfz * 0.15);
        camTarget.set(playerPos.x + nfx * 26, playerPos.y + 0.95, playerPos.z + nfz * 26);
        cockpit.wheel.rotation.z = steerAngle * 1.75;
        if (isRain) {
          const wiperAng = 0.05 + Math.abs(Math.sin(elapsed * 4.5)) * 1.25;
          cockpit.wiperL.rotation.z = wiperAng;
          cockpit.wiperR.rotation.z = wiperAng;
        }
        updateCockpitCluster(cockpit, speedKmh, gear, rpmNorm, nos);
      }

      ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, nosActive ? 84 : 60 + Math.min(13, speedKmh * 0.032), Math.min(1, dt * 6));
      ctx.camera.updateProjectionMatrix();
      ctx.camera.position.copy(camPos);
      ctx.camera.lookAt(camTarget);

      // Update key light shadow target around player car
      ctx.keyLight.position.set(playerPos.x + 24, playerPos.y + 42, playerPos.z + 20);
      ctx.keyLight.target.position.copy(playerPos);
      ctx.keyLight.target.updateMatrixWorld();

      // Update FX & Atmosphere
      pickups.update(dt, elapsed);
      particles.update(dt);
      nitroTrail.update(playerPos, heading, dt, nosActive);
      atmosphere.update(dt, elapsed, playerPos);

      // Wrong-way check
      const wrongWay = fwdSpeed > 6 && newProj.tangent.x * nfx + newProj.tangent.z * nfz < -0.5;

      // Throttle React HUD updates to ~15 Hz for buttery smooth 60fps
      if (elapsed - lastHudPush >= 0.065) {
        lastHudPush = elapsed;
        const playerMap = track.worldToMap(playerPos.x, playerPos.z);
        const rivalMaps = isMp
          ? [...remoteCars.values()].map((rc) => track.worldToMap(rc.pos.x, rc.pos.z))
          : rivals.map((r) => track.worldToMap(r.pos.x, r.pos.z));
        setHud({
          speedKmh,
          gear,
          rpmNorm,
          nos,
          lap,
          totalLaps,
          rank,
          totalCars: isMp ? remoteCars.size + 1 : rivals.length + 1,
          raceTime,
          lapTime: raceTime - lapStart,
          bestLap,
          damagePct: Math.round(damage * 100),
          countdown: countdownState,
          wrongWay,
          checkpointLeft: Math.max(0, checkpointLeft),
          checkpointsPassed,
          playerMap,
          rivalMaps,
          svgPath: track.svgPath,
          trackName: spec.name,
          offRoad,
          onSand,
          driftActive: driftStrength > 0.38,
          camView: view,
          isRain,
          mode: currentMeta.mode,
        });
        onHudChangeRef.current({
          score: Math.round(speedKmh),
          secondaryLabel: currentMeta.mode === 'timetrial' ? 'Tour' : 'Pos.',
          secondaryValue: currentMeta.mode === 'timetrial' ? `${lap}/${totalLaps}` : `${rank}/${rivals.length + 1}`,
          timerSeconds: currentMeta.mode === 'checkpoints' ? Math.ceil(Math.max(0, checkpointLeft)) : Math.floor(raceTime),
          statusText: isDrift? `Drift ${Math.round(driftPoints)} pts` : isFree? `Balade · ${Math.round(speedKmh)} km/h` : `${Math.round(speedKmh)} km/h`,
          objectiveText: spec.name,
        });
      }
    });

    return () => {
      alive = false;
      canvas.removeEventListener('pointermove',mouseMove);canvas.removeEventListener('pointerleave',mouseLeave);canvas.removeEventListener('pointerdown',mouseClick);canvas.removeEventListener('contextmenu',preventMenu);
      window.removeEventListener('blur',clearInputs);
      document.removeEventListener('visibilitychange',clearInputs);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      audio.dispose();
      audioRef.current = null;
      atmosphere.dispose();
      particles.dispose();
      nitroTrail.dispose();
      cockpit.tex.dispose();
      for (const rc of remoteCars.values()) {
        rc.labelMat.map?.dispose();
        rc.labelMat.dispose();
      }
      ctx.camera.remove(cockpit.group);
      ctx.dispose();
      // Reset active inputs on exit
      inputsRef.current.left = false;
      inputsRef.current.right = false;
      inputsRef.current.throttle = false;
      inputsRef.current.brake = false;
      inputsRef.current.drift = false;
      inputsRef.current.nos = false;
      inputsRef.current.leftCount = 0;
      inputsRef.current.rightCount = 0;
      inputsRef.current.throttleCount = 0;
      inputsRef.current.brakeCount = 0;
      inputsRef.current.driftCount = 0;
      inputsRef.current.nosCount = 0;
    };
    // Note: phase & level intentionally trigger full scene rebuild; garage/meta read via refs
  }, [phase, effectiveLevel]);

  if (phase === 'garage') {
    const paintHex = PAINT_PALETTE[garage.paintIdx].hex;
    const rimHex = RIM_PALETTE[garage.rimIdx].hex;
    const upgradeItems: Array<{
      key: 'engineTier' | 'tireTier' | 'brakeTier' | 'suspensionTier' | 'nitroTier';
      label: string;
      desc: string;
    }> = [
      { key: 'engineTier', label: 'Moteur & Turbo', desc: 'Puissance et vitesse de pointe' },
      { key: 'tireTier', label: 'Pneus Slick', desc: 'Adhérence latérale et motricité' },
      { key: 'brakeTier', label: 'Freins Carbone', desc: 'Distances de freinage réduites' },
      { key: 'suspensionTier', label: 'Suspension Course', desc: 'Stabilité et précision en courbe' },
      { key: 'nitroTier', label: 'Système NOS', desc: 'Poussée et efficacité d’injection' },
    ];

    return (
      <div className={`race-garage-shell${panelOpen ? '' : ' panel-hidden'}`}>
        <div className="race-garage-stage">
          <RaceGaragePreview
            partModel={tab==='workshop'?partModel:''}
            modelKey={garage.modelKey}
            paintHex={paintHex}
            rimHex={rimHex}
            finish={garage.finish}
            rimStyle={garage.rimStyle}
            glassTint={garage.glassTint}
            neonHex={garage.neonHex}
            kit={garage.kit}
            spoiler={garage.spoiler}
            doorOpen={doorOpen}
            hoodOpen={hoodOpen}
            trunkOpen={trunkOpen}
            engineBlock={garage.engineBlock}
            turbo={garage.turbo}
            airFilter={garage.airFilter}
            livery={garage.livery}
            wheelScale={garage.wheelScale}
            tireWidthScale={garage.tireWidthScale}
            frontBumper={garage.frontBumper}
            rearBumper={garage.rearBumper}
            mirrorStyle={garage.mirrorStyle}
          />

          <div className="race-garage-topbar">
            <div className="race-garage-brand">
              <div className="race-garage-kicker">BUZZ360 · Motorsport Atelier</div>
              <div className="race-garage-title">{activeCar.label}</div>
              <div className="race-garage-subtitle">
                {activeCar.category} · {activeStats.powerHp} ch · {activeStats.topSpeedKmh} km/h
              </div>
            </div>

            <div className="race-garage-stage-actions">
              <button
                type="button"
                className="ws-stage-btn"
                style={{ background: '#ff007a', borderColor: '#ff4da6', color: '#ffffff' }}
                onClick={() => setShowroomOpen(true)}
              >
                Showroom ({CAR_CATALOG.length})
              </button>
              <button
                type="button"
                className={`ws-stage-btn${hoodOpen ? ' active' : ''}`}
                onClick={()=>{setTab('workshop');setPartModel('v6-engine-block');}} title="Examiner le moteur séparément"
              >
                Moteur
              </button>
              <button
                type="button"
                className={`ws-stage-btn${trunkOpen ? ' active' : ''}`}
                onClick={()=>{setTab('workshop');setPartModel('');}} title="Afficher la voiture"
              >
                Voiture
              </button>
              <button
                type="button"
                className={`ws-stage-btn${doorOpen ? ' active' : ''}`}
                onClick={() => setDoorOpen((v) => !v)}
              >
                Garage
              </button>
              <button
                type="button"
                className={`ws-stage-btn${localMuted ? '' : ' active'}`}
                onClick={() => setLocalMuted((v) => !v)}
              >
                {localMuted ? 'Son off' : 'Son'}
              </button>
              <button
                type="button"
                className={`ws-stage-btn${panelOpen ? '' : ' active'}`}
                onClick={() => setPanelOpen((v) => !v)}
              >
                {panelOpen ? 'Masquer' : 'Menu'}
              </button>
            </div>
          </div>

          <div className="race-garage-bottom-hint">
            <div className="ws-quick-stats">
              <div>
                <div className="ws-qstat-label">Puissance</div>
                <div className="ws-qstat-val">{activeStats.powerHp} ch</div>
              </div>
              <div>
                <div className="ws-qstat-label">V. Max</div>
                <div className="ws-qstat-val">{activeStats.topSpeedKmh}</div>
              </div>
              <div>
                <div className="ws-qstat-label">Poids</div>
                <div className="ws-qstat-val">{activeCar.weightKg} kg</div>
              </div>
              <div>
                <div className="ws-qstat-label">Trans.</div>
                <div className="ws-qstat-val">{activeCar.drivetrain}</div>
              </div>
            </div>
            <div className="ws-orbit-hint">Glisser : 360° · Molette : Zoom</div>
            {!panelOpen && (
              <button
                type="button"
                className="ws-launch-btn"
                style={{ width: 'auto', minHeight: 40, padding: '0 22px', pointerEvents: 'auto' }}
                onClick={fullscreenRace}
              >
                Lancer la course
              </button>
            )}
          </div>
        </div>

        {panelOpen && (
        <aside className="race-garage-panel">
          <div className="ws-panel-head">
            <div>
              <div style={{ fontSize: 10, color: '#38bdf8', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                Circuit #{effectiveLevel} / {TOTAL_CAR_CIRCUITS}
              </div>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#f8fafc' }}>{trackSpec.name}</div>
            </div>
            <div className="ws-credits">{garage.credits} CR</div>
          </div>

          <nav className="ws-tabs" style={{gridTemplateColumns:"repeat(4,minmax(0,1fr))"}} aria-label="Sections du garage">
            <button type="button" className={`ws-tab${tab === 'cars' ? ' active' : ''}`} onClick={() => setTab('cars')}>
              Voitures
            </button>
            <button type="button" className={`ws-tab${tab === 'style' ? ' active' : ''}`} onClick={() => setTab('style')}>
              Style
            </button>
            <button type="button" className={`ws-tab${tab === 'workshop' ? ' active' : ''}`} onClick={() => setTab('workshop')}>
              Atelier
            </button>
            <button type="button" className={`ws-tab${tab === 'race' ? ' active' : ''}`} onClick={() => setTab('race')}>
              Circuits
            </button>

          </nav>

          <div className="ws-scroll">
            {tab === 'cars' && (
              <>
                <div className="ws-stats-box">
                  <div className="ws-stat-row">
                    <span>Puissance</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${Math.min(100, (activeStats.powerHp / 1550) * 100)}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.powerHp}</span>
                  </div>
                  <div className="ws-stat-row">
                    <span>Vitesse max</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${Math.min(100, (activeStats.topSpeedKmh / 340) * 100)}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.topSpeedKmh}</span>
                  </div>
                  <div className="ws-stat-row">
                    <span>Accélération</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${activeStats.accelScore}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.accelScore}</span>
                  </div>
                  <div className="ws-stat-row">
                    <span>Freinage</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${activeStats.brakeScore}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.brakeScore}</span>
                  </div>
                  <div className="ws-stat-row">
                    <span>Maniabilité</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${activeStats.handlingScore}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.handlingScore}</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="ws-launch-btn"
                  style={{ minHeight: 38, fontSize: 13, background: '#ff007a' }}
                  onClick={() => setShowroomOpen(true)}
                >
                  Ouvrir le Showroom ({CAR_CATALOG.length} voitures)
                </button>


              </>
            )}

            {tab === 'style' && (
              <>
                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Pare-choc avant</summary>
                  <div className="ws-grid-2">
                    {([
                      { id: 'stock', label: 'Origine' },
                      { id: 'sport', label: 'Sport Aero' },
                      { id: 'gt', label: 'GT Lame' },
                      { id: 'drift', label: 'Drift Intercooler' },
                    ] as Array<{ id: BumperStyle; label: string }>).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`ws-choice${garage.frontBumper === b.id ? ' active' : ''}`}
                        onClick={() => updateGarage({ frontBumper: b.id })}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Pare-choc arrière</summary>
                  <div className="ws-grid-2">
                    {([
                      { id: 'stock', label: 'Origine' },
                      { id: 'sport', label: 'Diffuseur Sport' },
                      { id: 'gt', label: 'GT + Feu F1' },
                      { id: 'drift', label: 'Drift Bash' },
                    ] as Array<{ id: BumperStyle; label: string }>).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`ws-choice${garage.rearBumper === b.id ? ' active' : ''}`}
                        onClick={() => updateGarage({ rearBumper: b.id })}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Rétroviseurs</summary>
                  <div className="ws-grid-2">
                    {([
                      { id: 'stock', label: 'Origine' },
                      { id: 'carbon', label: 'Carbone GT' },
                      { id: 'f1', label: 'Aéro F1' },
                      { id: 'rally', label: 'Rallye LED' },
                    ] as Array<{ id: MirrorStyle; label: string }>).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`ws-choice${garage.mirrorStyle === m.id ? ' active' : ''}`}
                        onClick={() => updateGarage({ mirrorStyle: m.id })}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Kit carrosserie</summary>
                  <div className="ws-grid-3">
                    {(['stock', 'track', 'wide'] as BodyKit[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={`ws-choice${garage.kit === k ? ' active' : ''}`}
                        onClick={() => updateGarage({ kit: k })}
                      >
                        {k === 'stock' ? 'Série' : k === 'track' ? 'Track' : 'Large'}
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Aileron arrière</summary>
                  <div className="ws-grid-3">
                    {(['none', 'sport', 'gt'] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        className={`ws-choice${garage.spoiler === sp ? ' active' : ''}`}
                        onClick={() => updateGarage({ spoiler: sp })}
                      >
                        {sp === 'none' ? 'Aucun' : sp === 'sport' ? 'Sport' : 'GT Wing'}
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Autocollants & Déco</summary>
                  <div className="ws-grid-3">
                    {LIVERIES.map((liv) => (
                      <button
                        key={liv.id}
                        type="button"
                        className={`ws-choice${garage.livery === liv.id ? ' active' : ''}`}
                        onClick={() => updateGarage({ livery: liv.id })}
                        title={liv.desc}
                      >
                        {liv.label}
                      </button>
                    ))}
                  </div>
                </details>

                <FinishPicker value={garage.finish} onChange={(finish) => updateGarage({ finish })} />
                <ColorSamples
                  label="Peinture carrosserie"
                  options={PAINT_PALETTE}
                  value={paintHex}
                  onChange={(hex) => {
                    const idx = PAINT_PALETTE.findIndex((p) => p.hex === hex);
                    if (idx >= 0) updateGarage({ paintIdx: idx });
                  }}
                />
                <RimPicker value={garage.rimStyle} onChange={(rimStyle) => updateGarage({ rimStyle })} />
                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Taille des roues</summary>
                  <div className="ws-grid-2">
                    {[
                      { label: '17" Compact', val: 0.88 },
                      { label: '19" Origine', val: 1.0 },
                      { label: '21" Sport', val: 1.12 },
                      { label: '22" XL', val: 1.22 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        className={`ws-choice${Math.abs(garage.wheelScale - opt.val) < 0.04 ? ' active' : ''}`}
                        onClick={() => updateGarage({ wheelScale: opt.val })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </details>
                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Largeur des pneus</summary>
                  <div className="ws-grid-2">
                    {[
                      { label: 'Étroits', val: 0.82 },
                      { label: 'Sport', val: 1.0 },
                      { label: 'Larges', val: 1.18 },
                      { label: 'XXL Drift', val: 1.36 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        className={`ws-choice${Math.abs(garage.tireWidthScale - opt.val) < 0.05 ? ' active' : ''}`}
                        onClick={() => updateGarage({ tireWidthScale: opt.val })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </details>
                <ColorSamples
                  label="Couleur des jantes"
                  options={RIM_PALETTE}
                  value={rimHex}
                  onChange={(hex) => {
                    const idx = RIM_PALETTE.findIndex((p) => p.hex === hex);
                    if (idx >= 0) updateGarage({ rimIdx: idx });
                  }}
                />
                <ColorSamples label="Teinte vitres" options={GLASS_TINTS} value={garage.glassTint} onChange={(glassTint) => updateGarage({ glassTint })} />
                <ColorSamples label="Néons sous carrosserie" options={[{label:"Éteint",hex:0},...FLAME_PALETTE]} value={garage.neonHex} onChange={(neonHex)=>updateGarage({neonHex})}/>
                <ColorSamples
                  label="Flamme NOS"
                  options={FLAME_PALETTE}
                  value={FLAME_PALETTE[garage.flameIdx].hex}
                  onChange={(hex) => {
                    const idx = FLAME_PALETTE.findIndex((p) => p.hex === hex);
                    if (idx >= 0) updateGarage({ flameIdx: idx });
                  }}
                />
              </>
            )}

            {tab === 'workshop' && (
              <>
                <div className="ws-stats-box">
                  <div className="ws-stat-row">
                    <span>Puissance</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${Math.min(100, (activeStats.powerHp / 1550) * 100)}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.powerHp}</span>
                  </div>
                  <div className="ws-stat-row">
                    <span>Accélération</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${activeStats.accelScore}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.accelScore}</span>
                  </div>
                  <div className="ws-stat-row">
                    <span>Freinage</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${activeStats.brakeScore}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.brakeScore}</span>
                  </div>
                  <div className="ws-stat-row">
                    <span>Maniabilité</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${activeStats.handlingScore}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.handlingScore}</span>
                  </div>
                  <div className="ws-stat-row">
                    <span>Boost NOS</span>
                    <div className="ws-stat-track"><div className="ws-stat-fill" style={{ width: `${activeStats.nitroScore}%` }} /></div>
                    <span className="ws-stat-num">{activeStats.nitroScore}</span>
                  </div>
                </div>

                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Pièces 3D de l’atelier</summary>
                  <div className="ws-grid-2">{([['','Retour voiture'],['v6-engine-block','Bloc V6'],['turbocharger','Turbo'],['manual-gearbox','Boîte de vitesses'],['big-brake-kit','Freins'],['coilover-shock','Amortisseur'],['cat-back-exhaust','Échappement'],['car-battery','Batterie'],['radiator-and-fan','Radiateur'],['racing-bucket-seat','Baquet'],['sport-steering-wheel','Volant'],['alloy-wheel','Roue'],['front-bumper','Pare-chocs']]).map(([id,label])=><button key={id} className={`ws-choice${partModel===id?' active':''}`} onClick={()=>setPartModel(id)}>{label}</button>)}</div>
                  <div style={{fontSize:11,color:'#94a3b8'}}>Pièces à examiner séparément en 3D. Les réglages mécaniques ci-dessous modifient les performances.</div>
                </details><div className="ws-field"><div className="ws-field-label">Nitro</div><button className="ws-choice" onClick={()=>updateGarage({nosEnabled:!garage.nosEnabled})}>{garage.nosEnabled?"NOS activé":"NOS désactivé"}</button></div>
                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Bloc moteur</summary>
                  <div className="ws-grid-2">
                    {ENGINE_BLOCKS.map((eb) => (
                      <button
                        key={eb.id}
                        type="button"
                        className={`ws-choice${garage.engineBlock === eb.id ? ' active' : ''}`}
                        onClick={() => {
                          setPartModel('v6-engine-block');
                          updateGarage({ engineBlock: eb.id });
                        }}
                        title={eb.desc}
                      >
                        {eb.label}
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Turbo / Compresseur</summary>
                  <div className="ws-grid-2">
                    {TURBO_OPTIONS.map((tb) => (
                      <button
                        key={tb.id}
                        type="button"
                        className={`ws-choice${garage.turbo === tb.id ? ' active' : ''}`}
                        onClick={() => {
                          setPartModel('turbocharger');
                          updateGarage({ turbo: tb.id });
                        }}
                        title={tb.desc}
                      >
                        {tb.label}
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ws-field ws-dropdown"><summary className="ws-field-label">Filtre à air</summary>
                  <div className="ws-grid-2">
                    {AIR_FILTERS.map((af) => (
                      <button
                        key={af.id}
                        type="button"
                        className={`ws-choice${garage.airFilter === af.id ? ' active' : ''}`}
                        onClick={() => {
                          setTrunkOpen(true);
                          updateGarage({ airFilter: af.id });
                        }}
                        title={af.desc}
                      >
                        {af.label}
                      </button>
                    ))}
                  </div>
                </details>

                {upgradeItems.map((u) => {
                  const tier = garage[u.key];

                  return (
                    <div key={u.key} className="ws-upgrade-card">
                      <div className="ws-upgrade-info">
                        <div className="ws-upgrade-title">{u.label}</div>
                        <div style={{ fontSize: 10, color: '#94a3b8' }}>{u.desc}</div>
                        <div className="ws-upgrade-pips">
                          {[0, 1, 2].map((i) => (
                            <span key={i} className={`ws-pip${i < tier ? ' on' : ''}`} />
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="ws-buy-btn"
                        onClick={() => buyUpgrade(u.key)}
                      >
                        {tier===3 ? 'Origine' : 'Niveau '+(tier+1)}
                      </button>
                    </div>
                  );
                })}
              </>
            )}

            {tab === 'race' && (
              <>
                <div className="ws-records-card">
                  <div>
                    <div className="ws-rec-val">{meta.championshipPoints}</div>
                    <div className="ws-rec-lbl">Points</div>
                  </div>
                  <div>
                    <div className="ws-rec-val">{meta.totalWins}</div>
                    <div className="ws-rec-lbl">Victoires</div>
                  </div>
                  <div>
                    <div className="ws-rec-val">{trackRecord?.bestLapSec ? formatLapTime(trackRecord.bestLapSec) : '--:--'}</div>
                    <div className="ws-rec-lbl">Record tour</div>
                  </div>
                </div>

                <div className="ws-field">
                  <div className="ws-field-label">Mode de compétition</div>
                  <div className="ws-grid-3">
                    {(['race', 'timetrial', 'checkpoints'] as RaceMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`ws-choice${meta.mode === m ? ' active' : ''}`}
                        onClick={() => updateMeta({ mode: m })}
                      >
                        {RACE_MODE_META[m].label}
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>{RACE_MODE_META[meta.mode].description}</div>
                </div>

                <div className="ws-field">
                  <div className="ws-field-label">Direction mobile</div>
                  <div className="ws-grid-2">
                    <button
                      type="button"
                      className={`ws-choice${steerMode === 'joystick' ? ' active' : ''}`}
                      onClick={() => void chooseSteerMode('joystick')}
                    >
                      Joystick tactile
                    </button>
                    <button
                      type="button"
                      className={`ws-choice${steerMode === 'gyro' ? ' active' : ''}`}
                      onClick={() => void chooseSteerMode('gyro')}
                    >
                      Gyroscope (incliner)
                    </button>
                  </div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>
                    Frein maintenu longuement = Frein à main / Drift automatique (mobile & PC).
                  </div>
                </div>

                <div className="ws-field">
                  <div className="ws-field-label">Difficulté IA</div>
                  <div className="ws-grid-2">
                    {(['easy', 'normal', 'hard', 'expert'] as DifficultyLevel[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`ws-choice${meta.difficulty === d ? ' active' : ''}`}
                        onClick={() => updateMeta({ difficulty: d })}
                      >
                        {DIFFICULTY_META[d].label}
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>{DIFFICULTY_META[meta.difficulty].description}</div>
                </div>

                <div className="ws-field">
                  <div className="ws-field-label">Luminosité / Heure</div>
                  <div className="ws-grid-2">
                    {(['auto', 'day', 'sunrise', 'sunset', 'night'] as TimeOfDay[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`ws-choice${meta.timeOfDay === t ? ' active' : ''}`}
                        onClick={() => updateMeta({ timeOfDay: t, ...(meta.weather === 'aurora' && t !== 'night' ? {weather: 'clear' as const} : {}) })}
                      >
                        {TIME_META[t]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ws-field">
                  <div className="ws-field-label">Météo</div>
                  <div className="ws-grid-3">
                    {(['clear', 'rain', 'fog', 'aurora'] as WeatherMode[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        className={`ws-choice${meta.weather === w ? ' active' : ''}`}
                        onClick={() => updateMeta({ weather: w, ...(w === 'aurora' ? {timeOfDay: 'night' as const} : {}) })}
                      >
                        {WEATHER_META[w]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ws-field">
                  <div className="ws-field-label">Sélectionner un circuit (1 à {TOTAL_CAR_CIRCUITS})</div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="ws-choice"
                      style={{ flex: '0 0 auto', padding: '0 10px' }}
                      onClick={() => setSelectedLevel((v) => (v <= 1 ? TOTAL_CAR_CIRCUITS : v - 1))}
                    >
                      ◀
                    </button>
                    <input
                      type="text"
                      value={circuitQuery}
                      onChange={(e) => setCircuitQuery(e.target.value)}
                      placeholder="Rechercher ou n° (1-35)..."
                      style={{
                        flex: 1,
                        height: 32,
                        padding: '0 10px',
                        borderRadius: 6,
                        background: 'rgba(15,23,42,0.85)',
                        border: '1px solid rgba(148,163,184,0.35)',
                        color: '#f8fafc',
                        fontSize: 12,
                      }}
                    />
                    <button
                      type="button"
                      className="ws-choice"
                      style={{ flex: '0 0 auto', padding: '0 10px' }}
                      onClick={() => setSelectedLevel((v) => (v >= TOTAL_CAR_CIRCUITS ? 1 : v + 1))}
                    >
                      ▶
                    </button>
                  </div>
                  <div className="ws-grid-3" style={{ marginTop: 6 }}>
                    {([
                      ['all', 'Tous'],
                      ['drag', 'Drag'], ['free', 'Libre'], ['competition', 'Compétition'],
                      ['drift', 'Drift'],
                      ['city_gp', 'Ville'],
                      ['touge', 'Rallye'],
                      ['circuit', 'Circuit'],
                    ] as Array<['all' | CircuitStyle, string]>).map(([fId, fLbl]) => (
                      <button
                        key={fId}
                        type="button"
                        className={`ws-choice${circuitFilter === fId ? ' active' : ''}`}
                        onClick={() => setCircuitFilter(fId)}
                      >
                        {fLbl}
                      </button>
                    ))}
                  </div>
                  <div style={{ maxHeight: 168, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                    {filteredCircuits.map((c) => (
                      <button
                        key={c.index}
                        type="button"
                        className={`ws-car-card${selectedLevel === c.index ? ' active' : ''}`}
                        style={{ padding: '6px 9px' }}
                        onClick={() => {
                          setSelectedLevel(c.index);
                          if (mpRoom && mpRoom.hostId === mpRoom.playerId) {
                            mpClientRef.current?.setTrack(c.index);
                          }
                        }}
                      >
                        <div style={{ textAlign: 'left' }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: '#f8fafc' }}>{c.name}</div>
                          <div style={{ fontSize: 10, color: '#94a3b8' }}>
                            {c.styleLabel} · {(c.approxLengthM / 1000).toFixed(2)} km · NOS {c.nosProfile === 'large' ? 'XL' : c.nosProfile === 'small' ? 'Compact' : c.nosProfile === 'mixed' ? 'Mix' : 'Std'}
                          </div>
                        </div>
                        <div style={{ fontSize: 10, fontWeight: 800, color: '#38bdf8' }}>#{c.index}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ws-field">
                  <div className="ws-field-label">Qualité graphique</div>
                  <div className="ws-grid-3">
                    {(['auto', 'low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        className={`ws-choice${meta.graphics === g ? ' active' : ''}`}
                        onClick={() => updateMeta({ graphics: g })}
                      >
                        {GRAPHICS_META[g].label}
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>{GRAPHICS_META[meta.graphics].description}</div>
                </div>
              </>
            )}

            {tab === 'multi' && (
              <>
                <div className="ws-field">
                  <div className="ws-field-label">Votre pseudo (PC / Smartphone)</div>
                  <input
                    type="text"
                    maxLength={18}
                    value={mpName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMpName(val);
                      try {
                        localStorage.setItem('buzz_mp_name', val);
                      } catch {
                        // ignore
                      }
                    }}
                    placeholder="Ex : Rodrigue"
                    style={{
                      width: '100%',
                      height: 36,
                      padding: '0 10px',
                      borderRadius: 6,
                      background: 'rgba(15,23,42,0.9)',
                      border: '1px solid rgba(148,163,184,0.35)',
                      color: '#f8fafc',
                      fontSize: 13,
                    }}
                  />
                </div>

                {mpError && (
                  <div style={{ fontSize: 11, color: '#fda4af', background: 'rgba(159,18,57,0.3)', padding: '6px 9px', borderRadius: 6 }}>
                    {mpError}
                  </div>
                )}

                {!mpRoom ? (
                  <>
                    <button
                      type="button"
                      className="ws-launch-btn"
                      style={{ minHeight: 40, background: '#ff007a' }}
                      onClick={() => {
                        setMpError(null);
                        mpClientRef.current?.createRoom(mpName, buildMyMpCar(garage), selectedLevel);
                      }}
                    >
                      Créer un salon multijoueur
                    </button>

                    <div className="ws-field">
                      <div className="ws-field-label">Rejoindre avec un code</div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          type="text"
                          maxLength={8}
                          value={mpJoinCode}
                          onChange={(e) => setMpJoinCode(e.target.value.toUpperCase())}
                          placeholder="CODE (ex: AB12CD)"
                          style={{
                            flex: 1,
                            height: 36,
                            padding: '0 10px',
                            borderRadius: 6,
                            background: 'rgba(15,23,42,0.9)',
                            border: '1px solid rgba(148,163,184,0.35)',
                            color: '#f8fafc',
                            fontSize: 13,
                            letterSpacing: 1.5,
                            textTransform: 'uppercase',
                          }}
                        />
                        <button
                          type="button"
                          className="ws-stage-btn active"
                          style={{ padding: '0 14px' }}
                          onClick={() => {
                            if (!mpJoinCode.trim()) {
                              setMpError('Entrez un code salon.');
                              return;
                            }
                            setMpError(null);
                            mpClientRef.current?.joinRoom(mpJoinCode, mpName, buildMyMpCar(garage));
                          }}
                        >
                          Rejoindre
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  (() => {
                    const inviteUrl = buildInviteUrl(mpRoom.code, mpRoom.trackLevel);
                    const isHost = mpRoom.hostId === mpRoom.playerId;
                    return (
                      <>
                        <div style={{ background: 'rgba(15,23,42,0.85)', border: '1px solid rgba(56,189,248,0.45)', borderRadius: 8, padding: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                              <div style={{ fontSize: 10, color: '#94a3b8' }}>SALON EN DIRECT · {mpConnected ? 'Connecté' : 'Reconnexion…'}</div>
                              <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: 3, color: '#ffffff' }}>{mpRoom.code}</div>
                            </div>
                            <button
                              type="button"
                              className="ws-choice"
                              onClick={() => {
                                mpClientRef.current?.leave();
                                setMpRoom(null);
                                setMpRaceActive(false);
                              }}
                            >
                              Quitter
                            </button>
                          </div>
                          <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 6 }}>
                            Circuit : #{mpRoom.trackLevel} · {getCircuitMeta(mpRoom.trackLevel).styleLabel}
                          </div>
                        </div>

                        <div className="ws-field">
                          <div className="ws-field-label">Inviter des amis (PC / Smartphone)</div>
                          <div className="ws-grid-2">
                            <button
                              type="button"
                              className="ws-choice active"
                              onClick={async () => {
                                try {
                                  if (navigator.share) {
                                    await navigator.share({
                                      title: 'BUZZ360 Racing — Invitation',
                                      text: `Rejoins mon salon ${mpRoom.code} pour une course en direct !`,
                                      url: inviteUrl,
                                    });
                                    return;
                                  }
                                } catch {
                                  // fallback copy
                                }
                                try {
                                  await navigator.clipboard.writeText(inviteUrl);
                                  setMpCopied(true);
                                  window.setTimeout(() => setMpCopied(false), 2200);
                                } catch {
                                  // ignore
                                }
                              }}
                            >
                              {mpCopied ? 'Lien copié ✓' : 'Partager / Copier'}
                            </button>
                            <a
                              href={buildFacebookShareUrl(inviteUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ws-choice"
                              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', background: '#1877f2', borderColor: '#3b82f6', color: '#fff', fontWeight: 700 }}
                            >
                              Facebook
                            </a>
                            <a
                              href={buildWhatsAppShareUrl(inviteUrl, mpRoom.code)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ws-choice"
                              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', background: '#16a34a', borderColor: '#22c55e', color: '#fff', fontWeight: 700 }}
                            >
                              WhatsApp
                            </a>
                            <button
                              type="button"
                              className="ws-choice"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(inviteUrl);
                                  setMpCopied(true);
                                  window.setTimeout(() => setMpCopied(false), 2200);
                                } catch {
                                  // ignore
                                }
                              }}
                            >
                              Copier le lien
                            </button>
                          </div>
                        </div>

                        <div className="ws-field">
                          <div className="ws-field-label">Pilotes connectés ({mpRoom.players.length}/8)</div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {mpRoom.players.map((pl) => (
                              <div
                                key={pl.id}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  padding: '6px 9px',
                                  borderRadius: 6,
                                  background: 'rgba(30,41,59,0.75)',
                                  border: pl.id === mpRoom.playerId ? '1px solid #ff007a' : '1px solid rgba(148,163,184,0.2)',
                                  fontSize: 12,
                                }}
                              >
                                <span style={{ color: '#f8fafc', fontWeight: 700 }}>
                                  {pl.name} {pl.id === mpRoom.hostId ? '(Hôte)' : ''}
                                </span>
                                <span style={{ color: '#38bdf8', fontSize: 11 }}>{pl.car.modelKey.replace(/_/g, ' ')}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {isHost ? (
                          <button
                            type="button"
                            className="ws-launch-btn"
                            style={{ background: '#ff007a' }}
                            onClick={() => mpClientRef.current?.startRace()}
                          >
                            Démarrer la course multi
                          </button>
                        ) : (
                          <div style={{ fontSize: 11, color: '#cbd5e1', textAlign: 'center', padding: 6 }}>
                            En attente du lancement par l’hôte…
                          </div>
                        )}
                      </>
                    );
                  })()
                )}
              </>
            )}
          </div>

          <div className="ws-panel-footer">
            <div className="buzz-driving-prefs">
              <label>Boîte <select value={prefs.manual?'manual':'auto'} onChange={e=>setPrefs(p=>({...p,manual:e.target.value==='manual'}))}><option value="auto">Automatique</option><option value="manual">Manuelle</option></select></label>
              <label>PC <select value={prefs.mouse?'mouse':'keys'} onChange={e=>setPrefs(p=>({...p,mouse:e.target.value==='mouse'}))}><option value="keys">Clavier</option><option value="mouse">Souris + clavier</option></select></label>
              <label>Joystick <select value={prefs.right?'right':'left'} onChange={e=>setPrefs(p=>({...p,right:e.target.value==='right'}))}><option value="left">Gauche</option><option value="right">Droite</option></select></label>
              <label><input type="checkbox" checked={prefs.assist} onChange={e=>setPrefs(p=>({...p,assist:e.target.checked}))}/> Direction assistée</label>
            </div>
            <button
              type="button"
              className="ws-launch-btn"
              onClick={() => {
                setMpRaceActive(false);
                fullscreenRace();
              }}
            >
              Lancer la course solo
            </button>
          </div>
        </aside>
        )}

        {showroomOpen && (
          <CarShowroomGrid
            cars={CAR_CATALOG}
            selectedCarId={garage.modelKey}
            credits={garage.credits}
            points={meta.championshipPoints}
            onSelect={(car) => {
              updateGarage({
                modelKey: car.id,
                paintIdx: Math.min(PAINT_PALETTE.length - 1, car.defaultPaintIdx),
                spoiler: 'none',
                kit: 'stock', frontBumper: 'stock', rearBumper: 'stock', rimStyle: 'original', wheelScale: 1, tireWidthScale: 1, neonHex: 0, livery: 'none',
              });
              setTab('style');
              setPanelOpen(true);
              setShowroomOpen(false);
            }}
            onClose={() => setShowroomOpen(false)}
          />
        )}
      </div>
    );
  }

  // SVG circular tachometer computation
  const rpmArcLen = 188;
  const rpmOffset = rpmArcLen * (1 - hud.rpmNorm);

  return (
    <div ref={raceShell} className="buzz-race-full relative w-full h-full overflow-hidden bg-[#060b14] select-none">
      <div ref={containerRef} className="w-full h-full" />
      {raceLoading && <div className="buzz-loading-race" role="status"><div><strong>BUZZ360 RACING</strong><span>Chargement du circuit et des décors 3D…</span><i /></div></div>}

      <div className="buzz-race-map">
        <button className="buzz-map-menu" onClick={()=>setRaceMenu(true)} aria-label="Menu course">☰</button>
        <button className="buzz-map-camera" onClick={()=>setCamView(v=>v===0?1:v===1?3:0)} aria-label="Changer caméra">◉</button>
        <svg viewBox="0 0 100 100"><path d={hud.svgPath} fill="none" stroke="#8292a5" strokeWidth="4"/>{hud.rivalMaps.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3" fill="#fb923c"/>)}<circle cx={hud.playerMap[0]} cy={hud.playerMap[1]} r="4" fill="#38bdf8" stroke="white"/></svg>
        <div className="buzz-map-info">{hud.rank}/{hud.totalCars} · T{hud.lap}/{hud.totalLaps}<br/>{formatLapTime(hud.raceTime)}</div>
      </div>
      {raceMenu&&<div className="buzz-race-menu"><div><h2>Course en pause</h2><button onClick={()=>setRaceMenu(false)}>Reprendre</button><button onClick={()=>setCamView(v=>v===0?1:v===1?3:0)}>Caméra : {CAM_LABELS[camView]}</button><button onClick={()=>setLocalMuted(v=>!v)}>{localMuted?'Activer le son':'Couper le son'}</button><button onClick={leaveRace}>Retour au garage</button></div></div>}
      <div className="buzz-rotate"><div>Tourne ton téléphone en paysage<br/><button onClick={leaveRace}>Garage</button></div></div>
      {/* Countdown Lights Overlay */}
      {!raceLoading && hud.countdown >= 0 && (
        <div className="absolute inset-x-0 top-[24%] flex flex-col items-center pointer-events-none z-30">
          <div className="flex gap-2.5 bg-[#09111d]/90 border border-slate-500/40 px-4 py-2.5 rounded-2xl">
            {[0, 1, 2, 3, 4].map((idx) => {
              const isGo = hud.countdown === 0;
              const isRed = !isGo && idx < 4 - hud.countdown;
              return (
                <span
                  key={idx}
                  className={`w-4 h-4 rounded-full ${
                    isGo ? 'bg-emerald-400' : isRed ? 'bg-rose-500' : 'bg-slate-700'
                  }`}
                />
              );
            })}
          </div>
          <div className="mt-2 font-display text-5xl font-black text-white drop-shadow">
            {hud.countdown === 0 ? 'GO!' : hud.countdown}
          </div>
        </div>
      )}

      {/* Wrong-way warning */}
      {hud.wrongWay && (
        <div className="absolute top-[22%] left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-rose-600/90 text-white font-display font-extrabold text-sm tracking-wide pointer-events-none z-30">
          SENS INTERDIT — DEMI-TOUR
        </div>
      )}

      {!isTouchDevice&&<div className="buzz-pc-speed">{Math.round(hud.speedKmh)} km/h · {hud.gear===0?'R':hud.gear} · NOS {Math.round(hud.nos)}%</div>}
      {/* Clean uncluttered smartphone driving controls (Joystick OR Gyroscope + Gaz / NOS / Smart Frein->FAM) */}
      {isTouchDevice && (
        <div className="race-touch-pad" style={{flexDirection:prefs.right?'row-reverse':'row'}}>
          <div className="race-touch-cluster" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
            {steerMode === 'joystick' && (
              <div
                className="race-joystick-zone"
                aria-label="Joystick de direction"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  audioRef.current?.unlock();
                  joyPointerIdRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    /* ignore */
                  }
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = THREE.MathUtils.clamp((e.clientX - (rect.left + rect.width * 0.5)) / (rect.width * 0.36), -1, 1);
                  inputsRef.current.analogSteer = -nx;
                  setJoyKnobX(nx * 36);
                }}
                onPointerMove={(e) => {
                  if (joyPointerIdRef.current !== e.pointerId) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = THREE.MathUtils.clamp((e.clientX - (rect.left + rect.width * 0.5)) / (rect.width * 0.36), -1, 1);
                  inputsRef.current.analogSteer = -nx;
                  setJoyKnobX(nx * 36);
                }}
                onPointerUp={(e) => {
                  if (joyPointerIdRef.current !== e.pointerId) return;
                  joyPointerIdRef.current = null;
                  inputsRef.current.analogSteer = 0;
                  setJoyKnobX(0);
                }}
                onPointerCancel={(e) => {
                  if (joyPointerIdRef.current !== e.pointerId) return;
                  joyPointerIdRef.current = null;
                  inputsRef.current.analogSteer = 0;
                  setJoyKnobX(0);
                }}
              >
                <div className="race-joystick-track" />
                <div className="race-joystick-knob" style={{ transform: `translateX(${joyKnobX}px)` }} />
              </div>
            )}
          </div>
          <div className="race-touch-cluster buzz-gas-side">
            {prefs.manual&&<div className="buzz-gear-buttons"><button onPointerDown={()=>shiftGear(1)}>+</button><button onPointerDown={()=>shiftGear(-1)}>−</button></div>}
            <button
              type="button"
              aria-label="Nitro NOS"
              disabled={!garage.nosEnabled}
              className={`race-touch-btn nos${touchVisual.nos ? ' active' : ''}`}
              {...bindTouchControl('nos')}
            >
              ⚡ NOS {Math.round(hud.nos)}%
              <span className="buzz-nos-meter" style={{width: `${Math.max(0, Math.min(100,hud.nos))}%`}} />
            </button>
            <button
              type="button"
              aria-label="Freiner (maintenir pour frein à main / drift)"
              className={`race-touch-btn brake${touchVisual.brake ? ' active' : ''}${brakeHoldDrift ? ' drift' : ''}`}
              {...bindTouchControl('brake')}
            >
              {brakeHoldDrift ? 'FAM' : 'FREIN'}
            </button>
            <button
              type="button"
              aria-label="Accélérer"
              className={`race-touch-btn gas${touchVisual.gas ? ' active' : ''}`}
              {...bindTouchControl('gas')}
            >
              <span className="buzz-gas-speed">{Math.round(hud.speedKmh)} km/h · {hud.gear===0?'R':hud.gear}</span>GAZ
            </button>
          </div>
        </div>
      )}

      {false && !isTouchDevice && !raceLoading && !raceMenu && <div className="buzz-pc-arrows" aria-label="Commandes à l’écran">
        <button className="race-touch-btn" aria-label="Accélérer" {...bindTouchControl('gas')}>↑</button>
        <div><button className="race-touch-btn" aria-label="Tourner à gauche" {...bindTouchControl('left')}>←</button><button className="race-touch-btn" aria-label="Freiner" {...bindTouchControl('brake')}>↓</button><button className="race-touch-btn" aria-label="Tourner à droite" {...bindTouchControl('right')}>→</button></div>
      </div>}
      {/* Subtle desktop key hint */}
      {!isTouchDevice && (
        <div className="absolute bottom-3 left-4 text-[11px] text-slate-200/80 bg-[#07101d]/70 border border-slate-500/25 px-3 py-1 rounded-lg pointer-events-none z-20">
          ZQSD / Flèches · E/X ou clic gauche/droit en manuel : vitesses · Espace : NOS · H : frein à main · C : caméra · Échap : pause
        </div>
      )}
    </div>
  );
}

export default RacingGame;
