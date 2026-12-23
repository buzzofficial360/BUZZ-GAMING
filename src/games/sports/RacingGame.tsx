import { loadModelGltf, type ModelKey } from '../../three/assetLoader';
import { RIMS, applyCustomWheels, applyVinyl, VINYLS, vinylUrl,  PARTS, partThumbnail, applyCustomParts, updateUnderGlow, type CustomParts } from './CustomParts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameComponentProps } from '../../core/types';
import { createManagedThree, isSoftwareGl } from '../../three/coreEngine';
import { createParticleSystem } from '../../three/fxHelpers';
import {
  CAR_TRACK_ORDER,
  TOTAL_CAR_CIRCUITS,
  buildSplineTrack,
  getCircuitMeta,
  raceTrackSpec,
  type BuiltSplineTrack,
  type CircuitStyle,
} from '../../three/trackBuilder';
import {
  buildFacebookShareUrl,
  buildInviteUrl,
  buildWhatsAppShareUrl,
  createMpClient,
  type MpCarAppearance,
  type MpPeerDelta,
  type MpPlayer,
  type MpRoomSnapshot,
} from '../../three/raceMultiplayer';
import {
  addCarSpoiler,
  applyCarDamageVisual,
  buildRivalGlbCar,
  buildSportCar,
  getVehicleLoadStatus,
  prepareDetailedCar,
  prepareSuppliedCar,
  isSuppliedCarReady,
  type BodyKit,
  type BumperStyle,
  type CarMesh,
  type MirrorStyle,
  type PaintFinish,
  type RimStyle,
} from '../../three/raceVehicles';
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
} from '../../three/raceGameplay';
import { createNitroTrail } from '../../three/raceNitro';
import { buildRaceAtmosphere } from '../../three/raceAtmosphere';
import { createRaceAudio } from '../../three/raceAudio';
import {
  AIR_FILTERS,
  DIFFICULTY_META,
  ENGINE_BLOCKS,
  GRAPHICS_META,
  LIVERIES,
  RACE_MODE_META,
  TIME_META,
  TURBO_OPTIONS,
  UPLOADED_CAR_CATALOG,
  UPLOADED_CAR_IMAGES,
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
} from '../../three/raceSettings';
import {
  CITY_CATALOG,
  URBAN_CIRCUITS,
  buildMinimapSvgPath,
  getCityById,
  getTrackPreviewBanner,
  type UrbanCircuitSpec,
} from '../../three/raceCities';
import { buildOpenCityWorld, type OpenCityWorld } from '../../three/openCityWorld';
import {
  CONTROL_ACTION_LABELS,
  DEFAULT_CONTROLS_SETTINGS,
  formatKeyCode,
  isTypingTarget,
  loadControlsSettings,
  saveControlsSettings,
  type ControlAction,
  type RacingControlsSettings,
} from '../../three/raceControls';
import { RaceGaragePreview } from './RaceGaragePreview';
import { CarShowroomGrid } from './CarShowroomGrid';
import { MobileCarControls } from './MobileCarControls';
import {
  ColorSamples,
  FinishPicker,
  GLASS_TINTS,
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
  { label: 'Teinte 1', hex: 0xff0055 },
  { label: 'Teinte 2', hex: 0xff77aa },
  { label: 'Teinte 3', hex: 0x00ffff },
  { label: 'Teinte 4', hex: 0x008888 },
  { label: 'Teinte 5', hex: 0x99ff00 },
  { label: 'Teinte 6', hex: 0x224400 },
  { label: 'Teinte 7', hex: 0xffcc88 },
  { label: 'Teinte 8', hex: 0x880000 },
  { label: 'Teinte 9', hex: 0x111144 },
  { label: 'Teinte 10', hex: 0xaaaaaa },
  { label: 'Teinte 11', hex: 0xeeeecc },
  { label: 'Teinte 12', hex: 0x8844ff },
  { label: 'Teinte 13', hex: 0xff8800 },
  { label: 'Teinte 14', hex: 0x0044ff },
  { label: 'Teinte 15', hex: 0x333333 },
  { label: 'Teinte 16', hex: 0xffdd00 },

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
  customParts?: CustomParts;
  modelKey: string;
  paintIdx: number;
  customPaint?: number;
  vinylId?: string;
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
  rideHeight: number;
  brakeBias: number;
  absEnabled: boolean;
  nitroTier: number;
  credits: number;
  carDamage: Record<string, number>;
  unlockedCars: string[];
}

const STARTER_CARS = Array.from(
  new Set([
    'citadine_gt',
    'berline_elan',
    'corsa_monza',
    'coupe_stuttgart',
    'rally_grb',
    'kart_gp',
    ...Object.keys(UPLOADED_CAR_IMAGES),
  ]),
);

const DEFAULT_GARAGE: GarageConfig = {
  modelKey: 'noir_phantom',
  paintIdx: 4,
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
  rideHeight: 0,
  brakeBias: 60,
  absEnabled: true,
  nitroTier: 0,
  credits: 1200,
  carDamage: {},
  unlockedCars: [...STARTER_CARS],
};

function loadGarageConfig(): GarageConfig {
  try {
    const raw = localStorage.getItem(GARAGE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GARAGE, carDamage: {}, unlockedCars: [...STARTER_CARS] };
    const p = JSON.parse(raw) as Partial<GarageConfig>;
    const savedUnlocked = Array.isArray(p.unlockedCars)
      ? Array.from(new Set([...STARTER_CARS, ...p.unlockedCars.filter((id): id is string => typeof id === 'string')]))
      : [...STARTER_CARS];
    const modelKey = UPLOADED_CAR_CATALOG.some((c) => c.id === p.modelKey) ? String(p.modelKey) : DEFAULT_GARAGE.modelKey;
    if (!savedUnlocked.includes(modelKey)) savedUnlocked.push(modelKey);
    return {
      modelKey,
      customPaint: typeof p.customPaint === "number" ? p.customPaint & 0xffffff : undefined,
      vinylId: VINYLS.includes(p.vinylId) ? p.vinylId : undefined,
      customParts: p.customParts && typeof p.customParts === "object" ? p.customParts : {},
      paintIdx: Math.max(0, Math.min(PAINT_PALETTE.length - 1, Number(p.paintIdx ?? DEFAULT_GARAGE.paintIdx))),
      rimIdx: Math.max(0, Math.min(RIM_PALETTE.length - 1, Number(p.rimIdx ?? DEFAULT_GARAGE.rimIdx))),
      flameIdx: Math.max(0, Math.min(FLAME_PALETTE.length - 1, Number(p.flameIdx ?? DEFAULT_GARAGE.flameIdx))),
      finish: (['metallic', 'pearl', 'satin', 'gloss'].includes(String(p.finish)) ? p.finish : 'metallic') as PaintFinish,
      rimStyle: (['original', 'five', 'mesh', 'split'].includes(String(p.rimStyle)) ? p.rimStyle : 'original') as RimStyle,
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
      rideHeight: Math.max(-0.08, Math.min(0.12, Number(p.rideHeight) || 0)),
      brakeBias: Math.max(45, Math.min(75, Number(p.brakeBias) || 60)),
      absEnabled: p.absEnabled !== false,
      suspensionTier: Math.max(0, Math.min(3, Number(p.suspensionTier ?? 0))),
      nitroTier: Math.max(0, Math.min(3, Number(p.nitroTier ?? 0))),
      credits: Number.isFinite(p.credits) ? Math.max(0, Number(p.credits)) : DEFAULT_GARAGE.credits,
      carDamage: p.carDamage && typeof p.carDamage === 'object' ? p.carDamage : {},
      unlockedCars: savedUnlocked,
    };
  } catch {
    return { ...DEFAULT_GARAGE, carDamage: {}, unlockedCars: [...STARTER_CARS] };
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
  driftScore: number;
  driftCombo: number;
  driftMult: number;
  camView: CamView;
  isRain: boolean;
  mode: RaceMode;
  isOpenCity: boolean;
  cityName: string;
  lightsOn: boolean;
  manualMode: boolean;
}

function PartThumb({part}:{part:{file:string;match?:string;variant?:number}}){
 const [src,setSrc]=useState(''); const [failed,setFailed]=useState(false); const [retry,setRetry]=useState(0);
 useEffect(()=>{let alive=true;setSrc('');setFailed(false);partThumbnail(part).then(x=>{if(alive)setSrc(x)}).catch(()=>{if(alive)setFailed(true)});return()=>{alive=false}},[part.file,part.match,part.variant,retry]);
 return src?<img className="buzz-part-thumb" src={src} alt="Aperçu 3D" style={{width:'100%',height:78,objectFit:'contain',display:'block'}}/>:<span className="buzz-part-thumb" style={{display:'grid',placeItems:'center',height:78}} onClick={e=>{if(failed){e.stopPropagation();setRetry(v=>v+1)}}}>{failed?'Réessayer l’aperçu':'Chargement…'}</span>
}
// C1D: reuse actual model previews for garage category icons.
function GarageCategoryIcon({category,fallback}:{category:string;fallback:string}){
 const part=category==='Carrosserie'?PARTS.front[0]:category==='Jantes et pneus'?RIMS[0]:category==='mechanical'?{file:'v6-engine-block.glb'}:category==='9'||category==='6'||category==='7'?RIMS[0]:PARTS[category]?.[0];
 const [src,setSrc]=useState('');
 useEffect(()=>{let alive=true;setSrc('');if(part)partThumbnail(part).then(url=>{if(alive)setSrc(url)}).catch(()=>{});return()=>{alive=false}},[category]);
 return src?<img src={src} alt="" draggable={false} style={{width:'100%',height:'100%',objectFit:'contain',borderRadius:4,pointerEvents:'none'}}/>:<span aria-hidden="true">{fallback}</span>;
}
function PartsDropdown({children,title}:{children:React.ReactNode;title:string}){
 return <section key={title} aria-label={title} style={{width:"min(100%, 220px)",margin:"8px 0 8px auto",borderRadius:14,background:"rgba(14,24,36,.94)",padding:8}}><div style={{fontWeight:700,padding:"4px 8px 8px"}}>{title}</div><div style={{display:"flex",flexDirection:"column",gap:8,maxHeight:"min(48vh,420px)",overflowY:"auto",overscrollBehavior:"contain",touchAction:"pan-y"}}>{children}</div></section>
}
function WorkshopCarousel({children}: {children: React.ReactNode}) {
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef({x:0, start:0, time:0, velocity:0, active:false, moved:false});
  const animation = useRef(0);
  const curve = () => {const el=rail.current;if(!el)return;const center=el.getBoundingClientRect().left+el.clientWidth/2;Array.from(el.children).forEach(child=>{const node=child as HTMLElement;const r=node.getBoundingClientRect();const d=Math.min(1,Math.abs(r.left+r.width/2-center)/Math.max(1,el.clientWidth/2));node.style.setProperty('--arc-y',`${22*d*d}px`);node.style.setProperty('--arc-scale',`${1-.20*d}`);});};
  useEffect(()=>{curve();const el=rail.current;if(!el)return;const ro=new ResizeObserver(curve);ro.observe(el);return()=>{ro.disconnect();cancelAnimationFrame(animation.current);};},[children]);
  return <div className="buzz-parts-carousel"><button type="button" aria-label="Précédent" onClick={()=>rail.current?.scrollBy({left:-260,behavior:'smooth'})}>‹</button><div className="buzz-parts-rail" ref={rail} onScroll={curve} onPointerDown={e=>{if(e.button!==0)return;cancelAnimationFrame(animation.current);drag.current={x:e.clientX,start:e.clientX,time:performance.now(),velocity:0,active:true,moved:false};}} onPointerMove={e=>{const d=drag.current;if(!d.active||!rail.current)return;if(!d.moved&&Math.abs(e.clientX-d.start)<5)return;if(!d.moved){d.moved=true;e.currentTarget.setPointerCapture(e.pointerId);}const now=performance.now(),dx=d.x-e.clientX;rail.current.scrollLeft+=dx;d.velocity=dx/Math.max(8,now-d.time)*16;d.x=e.clientX;d.time=now;}} onPointerUp={e=>{const d=drag.current;d.active=false;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);let v=performance.now()-d.time<100?Math.max(-55,Math.min(55,d.velocity)):0;const coast=()=>{if(!rail.current||Math.abs(v)<.5)return;rail.current.scrollLeft+=v;v*=.91;animation.current=requestAnimationFrame(coast);};if(d.moved)animation.current=requestAnimationFrame(coast);}} onPointerCancel={()=>{drag.current.active=false;}} onPointerLeave={()=>{if(!drag.current.moved)drag.current.active=false;}} onClickCapture={e=>{if(drag.current.moved){e.preventDefault();e.stopPropagation();drag.current.moved=false;}}} onWheel={e=>{if(rail.current)rail.current.scrollLeft+=(e.deltaX||e.deltaY);}}>{children}</div><button type="button" aria-label="Suivant" onClick={()=>rail.current?.scrollBy({left:260,behavior:'smooth'})}>›</button></div>;
}

export function RacingGame({
  level,
  paused,
  muted,
  restartKey,
  onHudChange,
  onFinish,
}: GameComponentProps) {
  const [garage, setGarage] = useState<GarageConfig>(() => ({...loadGarageConfig(),modelKey:"noir_phantom",paintIdx:4}));
  const [meta, setMeta] = useState<RacingMetaSettings>(() => loadRacingMeta());
  const [phase, setPhase] = useState<'hub' | 'garage' | 'race'>('garage')
  const [resolution,setResolutionState]=useState(()=>localStorage.getItem('buzz-race-resolution')||'ultra');
  const setResolution=(value:string)=>{setResolutionState(value);localStorage.setItem('buzz-race-resolution',value);};
  const resolutionRef=useRef(resolution);resolutionRef.current=resolution;
  const [routeReady, setRouteReady] = useState(false);
  const [vehicleConfirmed, setVehicleConfirmed] = useState(false);
  const [liftReady, setLiftReady] = useState(false);
  const [garageVisited, setGarageVisited] = useState(false);
  const [wheelIndex,setWheelIndex]=useState(0);
  const [partWheelIndex,setPartWheelIndex]=useState(0);
  const wheelCars=[...UPLOADED_CAR_CATALOG].filter(c=>!/rally-car|formula-racer|classic-formula|endurance-prototype|racing-kart|^gt-race-car$/.test(c.id)).sort((a,b)=>Number(!/Hypercar|Supercar/.test(a.category))-Number(!/Hypercar|Supercar/.test(b.category)));
  const [carPreviewId, setCarPreviewId] = useState<string | null>(null);
  const carPreview = UPLOADED_CAR_CATALOG.find(car => car.id === carPreviewId);
  const carSelectionRequest = useRef(0);
  const wheelTouch = useRef(0); const wheelDragging=useRef(false); const wheelMoved=useRef(false);
  const [raceAssetRevision,setRaceAssetRevision] = useState(0);
  const [garageDeparting, setGarageDeparting] = useState(false);
  useEffect(() => { if (phase !== "garage") setGarageDeparting(false); }, [phase]);
  const [hubStep, setHubStep] = useState<'mode' | 'city' | 'track' | 'setup'>('mode');
  const [freeChoice, setFreeChoice] = useState(false);
  const [styleCategory, setStyleCategory] = useState('');
  const [partFocus,setPartFocus]=useState<{angle:number;seq:number;kind?:string}>({angle:-0.62,seq:0});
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
  const [hubCategory, setHubCategory] = useState<'cities' | 'circuit' | 'mountain' | 'country' | 'rally' | 'drift' | 'drag'>('cities');
  const [selectedCityId, setSelectedCityId] = useState<string>('paris');
  const [selectedUrbanId, setSelectedUrbanId] = useState<string>('paris_grand_tour');
  const [controlsCfg, setControlsCfg] = useState<RacingControlsSettings>(() => loadControlsSettings());
  const controlsRef = useRef<RacingControlsSettings>(controlsCfg);
  controlsRef.current = controlsCfg;
  const [localPaused, setLocalPaused] = useState(false);
  const [lightsOn, setLightsOn] = useState(false);
  const lightsOnRef = useRef(false);
  lightsOnRef.current = lightsOn;
  const [rearView, setRearView] = useState(false);
  const rearViewRef = useRef(false);
  rearViewRef.current = rearView;
  const [editTouchMode, setEditTouchMode] = useState(false);
  const [rebindingAction, setRebindingAction] = useState<ControlAction | null>(null);
  const [showPcPedals, setShowPcPedals] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const manualGearRef = useRef<number>(1);
  const resetReqRef = useRef(false);
  const cityWorldActiveRef = useRef(false);
  const selectedCityIdRef = useRef(selectedCityId);
  selectedCityIdRef.current = selectedCityId;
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
  const [panelOpen, setPanelOpen] = useState(false);
  const styleBaseline = useRef<GarageConfig | null>(null);
  const [showroomOpen, setShowroomOpen] = useState(false);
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
    driftScore: 0,
    driftCombo: 0,
    driftMult: 1,
    camView: 0,
    isRain: false,
    mode: 'race',
    isOpenCity: false,
    cityName: 'Paris',
    lightsOn: false,
    manualMode: false,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<ReturnType<typeof createRaceAudio> | null>(null);
  const pausedRef = useRef(paused || localPaused);
  pausedRef.current = paused || localPaused;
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

  const updateControls = useCallback((patch: Partial<RacingControlsSettings>) => {
    setControlsCfg((prev) => {
      const next: RacingControlsSettings = {
        ...prev,
        ...patch,
        keys: patch.keys ? { ...prev.keys, ...patch.keys } : prev.keys,
        offsets: patch.offsets ? { ...prev.offsets, ...patch.offsets } : prev.offsets,
      };
      saveControlsSettings(next);
      return next;
    });
  }, []);

  // Input ref shared safely between keyboard, analog joystick, wheel, gyroscope, gamepad & multi-touch
  const inputsRef = useRef({
    left: false,
    right: false,
    throttle: false,
    brake: false,
    clutch: false,
    drift: false,
    nos: false,
    horn: false,
    analogSteer: 0, // -1 (right) to +1 (left)
    gyroSteer: 0,
    leftCount: 0,
    rightCount: 0,
    throttleCount: 0,
    brakeCount: 0,
    driftCount: 0,
    nosCount: 0,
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
    const activeGyro = steerMode === 'gyro' || controlsCfg.steerType === 'gyro';
    if (phase !== 'race' || !activeGyro) {
      inputsRef.current.gyroSteer = 0;
      return;
    }
    const onOrient = (e: DeviceOrientationEvent) => {
      const angle = (window.screen?.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) as number;
      let tilt = 0;
      if (angle === 90) tilt = e.beta ?? 0;
      else if (angle === -90 || angle === 270) tilt = -(e.beta ?? 0);
      else tilt = e.gamma ?? 0;
      const abs = Math.abs(tilt);
      const norm = abs < 3 ? 0 : Math.sign(tilt) * Math.min(1, (abs - 3) / 23);
      inputsRef.current.gyroSteer = -norm;
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, [phase, steerMode, controlsCfg.steerType]);

  // Automatic smartphone landscape request + portrait detection during race
  const requestLandscapeFullscreen = useCallback(async () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        await el.requestFullscreen();
      }
    } catch {
      /* ignore browser gesture restrictions */
    }
    try {
      const ori = window.screen?.orientation as unknown as { lock?: (mode: string) => Promise<void> } | undefined;
      if (ori?.lock) {
        await ori.lock('landscape');
      }
    } catch {
      /* ignore unsupported orientation lock */
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const checkOrient = () => {
      const touch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
      setIsPortraitMobile(touch && window.innerHeight > window.innerWidth);
    };
    checkOrient();
    window.addEventListener('resize', checkOrient);
    window.addEventListener('orientationchange', checkOrient);
    return () => {
      window.removeEventListener('resize', checkOrient);
      window.removeEventListener('orientationchange', checkOrient);
    };
  }, []);

  useEffect(() => {
    if (phase === 'race' && isTouchDevice) {
      void requestLandscapeFullscreen();
    }
  }, [phase, isTouchDevice, requestLandscapeFullscreen]);

  // Key rebinding capture when Pause/Controls modal waits for a key
  useEffect(() => {
    if (!rebindingAction) return undefined;
    const onCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape' && rebindingAction !== 'pause') {
        setRebindingAction(null);
        return;
      }
      updateControls({ keys: { ...controlsRef.current.keys, [rebindingAction]: e.code } });
      setRebindingAction(null);
    };
    window.addEventListener('keydown', onCapture, true);
    return () => window.removeEventListener('keydown', onCapture, true);
  }, [rebindingAction, updateControls]);

  const activeCar = useMemo(
    () => UPLOADED_CAR_CATALOG.find((c) => c.id === garage.modelKey) ?? UPLOADED_CAR_CATALOG[0],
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
  const circuitCounts = useMemo(() => {
    const counts: Record<CircuitStyle, number> = { circuit: 0, speed: 0, drift: 0, city_gp: 0, touge: 0 };
    allCircuits.forEach((c) => {
      counts[c.style]++;
    });
    return counts;
  }, [allCircuits]);
  const filteredCircuits = useMemo(() => {
    const q = circuitQuery.trim().toLowerCase();
    return allCircuits
      .filter((c) => (circuitFilter === 'all' || c.style === circuitFilter))
      .filter((c) => !q || c.name.toLowerCase().includes(q) || String(c.index) === q)
      .slice(0, 80);
  }, [allCircuits, circuitFilter, circuitQuery]);

  const effectiveLevel = selectedLevel;
  const trackSpec = useMemo(
    () => raceTrackSpec(CAR_TRACK_ORDER[(Math.max(1, effectiveLevel) - 1) % CAR_TRACK_ORDER.length], effectiveLevel, 'car'),
    [effectiveLevel],
  );
  const trackKey = `car_${effectiveLevel}`;
  const trackRecord = meta.records[trackKey];

  // Auto-open Multiplayer tab if user arrives via an invite link (?room=CODE)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const roomParam = new URLSearchParams(window.location.search).get('room');
    if (roomParam) setTab('multi');
  }, []);

  const buildMyMpCar = useCallback(
    (g: GarageConfig): MpCarAppearance => ({
      modelKey: g.modelKey,
      paintHex: g.customPaint ?? PAINT_PALETTE[g.paintIdx]?.hex ?? 0x1b8ce8,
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

  const garageFocusRef=useRef<GarageConfig["customParts"]>(undefined);
  const updateGarage = useCallback((patch: Partial<GarageConfig>) => {
    const kind=patch.customParts ? Object.keys(patch.customParts).find(k=>patch.customParts?.[k]!==garageFocusRef.current?.[k]) : undefined;
    if(patch.customParts) garageFocusRef.current=patch.customParts;
    const angle=kind==='rear'||kind==='spoiler'||kind==='taillights'||patch.engineBlock||patch.turbo||patch.airFilter ? 0.45 : kind==='front'||kind==='hood'||kind==='lights' ? 2.65 : kind==='rim'||kind==='skirt'||kind==='fenders'||kind==='mirrors'||patch.rimStyle||patch.wheelScale||patch.tireWidthScale||patch.rimIdx!==undefined ? 1.48 : -0.75;
    setPartFocus(f=>({angle,seq:f.seq+1,kind:kind ?? (patch.engineBlock||patch.turbo||patch.airFilter ? "engine" : patch.brakeTier!==undefined ? "rim" : patch.rimStyle||patch.wheelScale||patch.tireWidthScale||patch.rimIdx!==undefined ? "rim" : undefined)}));
    setGarage((prev) => {
      const next = { ...prev, ...patch };
      if (!styleBaseline.current) saveGarageConfig(next);
      return next;
    });
  }, []);

  const finishStyle = (accept: boolean) => {
    const baseline = styleBaseline.current;
    if (baseline) {
      const next = accept ? garage : baseline;
      styleBaseline.current = null;
      setGarage(next);
      saveGarageConfig(next);
    }
    setPanelOpen(false);
  };
  const openStyle = () => {
    if (!styleBaseline.current) styleBaseline.current = {...garage};
    setTab('style'); setPanelOpen(true); setStyleCategory('Peinture:8');
  };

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
        if (cur >= 3) return prev;
        const cost = upgradeCost(cur);
        if (prev.credits < cost) return prev;
        const next = { ...prev, [field]: cur + 1, credits: prev.credits - cost };
        saveGarageConfig(next);
        return next;
      });
    },
    [],
  );

  const activeCarDamagePct = Math.round(garage.carDamage[garage.modelKey] ?? 0);
  const repairCost = Math.max(0, Math.round(activeCarDamagePct * 3.5));
  const repairActiveCar = useCallback(() => {
    setGarage((prev) => {
      const dmg = prev.carDamage[prev.modelKey] ?? 0;
      if (dmg <= 0) return prev;
      const cost = Math.min(prev.credits, Math.round(dmg * 3.5));
      const next: GarageConfig = {
        ...prev,
        credits: Math.max(0, prev.credits - cost),
        carDamage: { ...prev.carDamage, [prev.modelKey]: 0 },
      };
      saveGarageConfig(next);
      return next;
    });
  }, []);

  // Preload real 3D GLB vehicle models immediately while user browses Hub / Garage
  useEffect(() => {
    void prepareDetailedCar();
    void prepareSuppliedCar(garage.modelKey);
  }, [garage.modelKey]);

  // Serial, low-priority asset warmup. Shared loader cache is reused by the city world.
  useEffect(()=>{if(phase!=='garage'||!routeReady)return;let cancelled=false;let timer=0;const keys:ModelKey[]=['bush_1','streetlight','cone','birch_tree_1','pine_tree_1','pine_tree_3','palm_tree_1','athlete'];let i=0;const next=()=>{if(cancelled||i>=keys.length)return;timer=window.setTimeout(()=>{if(cancelled)return;void loadModelGltf(keys[i++]).catch(()=>{}).finally(next);},350);};next();return()=>{cancelled=true;window.clearTimeout(timer);};},[phase,routeReady,selectedCityId]);
  // Sync HUD header while in race selection hub or garage
  useEffect(() => {
    if (phase === 'hub' || phase === 'garage') {
      onHudChangeRef.current({
        score: garage.credits,
        secondaryLabel: 'Circuit',
        secondaryValue: trackSpec.name.split('·')[0].trim(),
        statusText: `${activeCar.label} · ${activeStats.powerHp} ch`,
        objectiveText: `${RACE_MODE_META[meta.mode].label} · ${DIFFICULTY_META[meta.difficulty].label}`,
      });
    }
  }, [phase, garage.credits, trackSpec.name, activeCar.label, activeStats.powerHp, meta.mode, meta.difficulty]);

  const handleShiftGear = useCallback((dir: 1 | -1) => {
    const next = Math.max(0, Math.min(6, manualGearRef.current + dir));
    if (next !== manualGearRef.current) {
      manualGearRef.current = next;
      audioRef.current?.shiftPop(dir > 0);
    }
  }, []);

  // Main 3D Racing Engine Effect (runs ONLY when phase === 'race')
  useEffect(() => {
    if (phase !== 'race') return undefined;
    const container = containerRef.current;
    if (!container) return undefined;

    const cfg = garageRef.current;
    if (!isSuppliedCarReady(cfg.modelKey)) {
      let cancelled = false;
      void prepareSuppliedCar(cfg.modelKey).then(ok => {
        if (cancelled) return;
        if (ok) setRaceAssetRevision(v => v + 1);
        else { window.alert('Impossible de charger la voiture sélectionnée. Vérifie les fichiers GLB.'); setPhase('garage'); }
      });
      return () => { cancelled = true; };
    }
    const currentMeta = metaRef.current;
    const carSpec = UPLOADED_CAR_CATALOG.find((c) => c.id === cfg.modelKey) ?? UPLOADED_CAR_CATALOG[0];
    const gfx = resolveGraphics(currentMeta.graphics, isSoftwareGl);
    const spec = raceTrackSpec(CAR_TRACK_ORDER[(Math.max(1, effectiveLevel) - 1) % CAR_TRACK_ORDER.length], effectiveLevel, 'car');
    const isMp = mpRaceActiveRef.current && !!mpRoomRef.current;

    const isOpenCity = currentMeta.mode === 'freeroam';
    cityWorldActiveRef.current = isOpenCity;
    const cityDef = getCityById(selectedCityIdRef.current);

    // Determine effective time-of-day mood (incl. sunrise & aurora!)
    const defaultMood: 'sunrise' | 'day' | 'sunset' | 'night' =
      spec.hdri === 'night_city' || spec.id === 'city_night' || spec.id === 'cyber_ring'
        ? 'night'
        : spec.hdri === 'sunset'
          ? 'sunset'
          : 'day';
    const isAurora = currentMeta.weather === 'aurora';
    const mood: 'sunrise' | 'day' | 'sunset' | 'night' =
      currentMeta.timeOfDay === 'auto' ? (isOpenCity?'day':defaultMood) : currentMeta.timeOfDay;
    const isRain = currentMeta.weather === 'rain';
    const isFog = currentMeta.weather === 'fog';
    const useCityTint = isOpenCity || hubCategory === 'cities';

    const bgHex =
      isAurora ? 0x061b26 : mood === 'night' ? 0x0b1324 : mood === 'sunset' ? 0xc27b62 : mood === 'sunrise' ? 0xd99272 : isFog ? 0xaebbc6 : useCityTint ? cityDef.palette.fog : spec.bgHex;
    const fogHex =
      isAurora ? 0x0d2d36 : mood === 'night' ? 0x101c34 : mood === 'sunset' ? 0xd89674 : mood === 'sunrise' ? 0xeeb189 : isFog ? 0xb8c6d2 : useCityTint ? cityDef.palette.fog : spec.fogHex;
    const fogNear = isFog ? 42 : Math.round((isOpenCity ? 95 : spec.fogNear) * gfx.fogScale);
    const fogFar = isFog ? 195 : Math.round((isOpenCity ? 380 : spec.fogFar) * gfx.fogScale);

    const ctx = createManagedThree(container, {
      fov: 60,
      near: 0.15,
      far: 1800,
      bgHex,
      shadowRange: 44,
      exposure: isAurora || mood === 'night' ? 1.16 : mood === 'sunset' || mood === 'sunrise' ? 1.08 : 1.02,
      hdri: gfx.enableHdri ? (mood === 'night' || isAurora ? 'night_city' : mood === 'sunset' || mood === 'sunrise' ? 'sunset' : 'day_sky') : undefined,
      hdriBackground: false,
      envIntensity: mood === 'night' || isAurora ? 0.58 : 1.0,
    });

    // Apply graphics preset settings immediately
    ctx.renderer.setPixelRatio(Math.min(2,Math.max(1.5,window.devicePixelRatio||1)));
    ctx.renderer.shadowMap.enabled = gfx.shadows;
    ctx.keyLight.castShadow = gfx.shadows;
    ctx.keyLight.shadow.mapSize.set(gfx.shadowMapSize, gfx.shadowMapSize);
    ctx.setBackground(bgHex, fogNear, fogFar);

    if (mood === 'night' || isAurora) {
      ctx.keyLight.color.setHex(isAurora ? 0x7ef3d4 : 0x8bb8ff);
      ctx.keyLight.intensity = 0.78;
      ctx.hemiLight.color.setHex(isAurora ? 0x1d5f5b : 0x28436e);
      ctx.hemiLight.groundColor.setHex(0x0c131d);
      ctx.hemiLight.intensity = 0.68;
      ctx.rimLight.intensity = 0.92;
    } else if (mood === 'sunset' || mood === 'sunrise') {
      ctx.keyLight.color.setHex(mood === 'sunrise' ? 0xffcca3 : 0xffbe86);
      ctx.keyLight.intensity = 1.68;
      ctx.hemiLight.color.setHex(mood === 'sunrise' ? 0xfce0c5 : 0xf9c29f);
      ctx.hemiLight.groundColor.setHex(0x2c2832);
      ctx.hemiLight.intensity = 0.85;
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

    // Build Track OR full Open-City World (chunk streaming, traffic, traffic lights, crosswalks, monuments, hood-vaulting peds)
    const openCity: OpenCityWorld | null = isOpenCity
      ? buildOpenCityWorld(cityDef, mood === 'night' || isAurora)
      : null;
    const track: BuiltSplineTrack = buildSplineTrack(spec, ctx.maxAnisotropy, isAlive, isSoftwareGl);
    if (isRain && track.roadMaterial) {
      track.roadMaterial.roughness = 0.34;
      track.roadMaterial.metalness = 0.38;
      track.roadMaterial.needsUpdate = true;
    }
    if (openCity) {
      ctx.scene.add(openCity.group);
    } else {
      ctx.scene.add(track.group);
    }

    // Rich Motorsport Atmosphere (skip closed-loop gantry/grandstands in Open-City free roam)
    const atmosphere = buildRaceAtmosphere(track, {
      mood,
      weather: currentMeta.weather,
      crowdCount: isOpenCity ? 0 : gfx.crowdCount,
      rainCount: gfx.rainCount,
      enableCheckpoints: currentMeta.mode === 'checkpoints',
    });
    if (!isOpenCity) {
      ctx.scene.add(atmosphere.group);
    }

    // Pickups & VFX
    const pickups = createNosPickups(track);
    if (!isOpenCity) ctx.scene.add(pickups.group);

    const particles = createParticleSystem(gfx.maxParticles, 0.28);
    ctx.scene.add(particles.group);

    // Persistent rubber skidmark ribbons (stamped under rear wheels while drifting / handbraking)
    const MAX_SKIDS = isSoftwareGl ? 160 : 420;
    const skidGeo = new THREE.PlaneGeometry(0.42, 0.92);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0f17,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
    skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    skidMesh.frustumCulled = false;
    const skidHide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_SKIDS; i++) skidMesh.setMatrixAt(i, skidHide);
    skidMesh.instanceMatrix.needsUpdate = true;
    ctx.scene.add(skidMesh);
    let skidIdx = 0;
    let skidAccum = 0;
    const skidDummy = new THREE.Object3D();

    const paintHex = cfg.customPaint ?? PAINT_PALETTE[cfg.paintIdx].hex;
    const rimHex = RIM_PALETTE[cfg.rimIdx].hex;
    const flameHex = FLAME_PALETTE[cfg.flameIdx].hex;
    const nitroTrail = createNitroTrail(flameHex, 0.34, -2.25);
    ctx.scene.add(nitroTrail.group);

    // Build player car instantaneously (real GLB model when loaded, safe try/catch)
    const spawnPlayerCar = () => {
      try {
        const car = buildSportCar(cfg.modelKey, paintHex, rimHex, cfg.kit, {
          finish: cfg.finish,
          rimStyle: cfg.rimStyle,
          tint: cfg.glassTint,
          neon: 0,
          engineBlock: cfg.engineBlock,
          turbo: cfg.turbo,
          airFilter: cfg.airFilter,
          livery: cfg.livery,
          wheelScale: cfg.wheelScale,
          tireWidthScale: cfg.tireWidthScale,
          frontBumper: cfg.frontBumper,
          rearBumper: cfg.rearBumper,
          mirrorStyle: cfg.mirrorStyle,
          detailed: true,
        });
        if (cfg.spoiler !== 'none') addSpoiler(car.bodyGroup, cfg.modelKey, cfg.spoiler, paintHex);
        applyCustomParts(car.bodyGroup,cfg.customParts,paintHex);
        updateUnderGlow(car.root,cfg.neonHex);
        applyCustomWheels(car.wheels,cfg.customParts?.rim);
        applyVinyl(car.bodyGroup,cfg.vinylId);
        return car;
      } catch (err) {
        console.error('[BUZZ Race] Erreur buildSportCar(detailed), repli sûr:', err);
        const safe = buildSportCar(cfg.modelKey, paintHex, rimHex, cfg.kit, {
          finish: cfg.finish,
          rimStyle: cfg.rimStyle,
          tint: cfg.glassTint,
          detailed: false,
        });
        if (cfg.spoiler !== 'none') addSpoiler(safe.bodyGroup, cfg.modelKey, cfg.spoiler, paintHex);
        return safe;
      }
    };

    const initialVehicleReady = getVehicleLoadStatus().ready;
    let playerCar = spawnPlayerCar();
    let playerBasePos = playerCar.bodyGroup.position.clone();
    let playerBaseRot = playerCar.bodyGroup.rotation.clone();
    ctx.scene.add(playerCar.root);

    // Dual headlight spotlights (toggleable with L / mobile lights button, auto-on at night)
    const autoLights = mood === 'night' || mood === 'sunset' || isRain || isAurora;
    lightsOnRef.current = autoLights;
    setLightsOn(autoLights);
    const headSpots: THREE.SpotLight[] = [];
    if (gfx.enableHeadlightSpot) {
      for (const sx of [-0.62, 0.62]) {
        const sp = new THREE.SpotLight(0xebf5ff, autoLights ? 46 : 0, 78, Math.PI * 0.25, 0.52, 1.25);
        sp.position.set(sx, 0.68, 2.15);
        sp.target.position.set(sx * 0.5, 0.15, 24);
        playerCar.root.add(sp, sp.target);
        headSpots.push(sp);
      }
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
    const brakeBoost = (1 + cfg.brakeTier * 0.09) * (1 - Math.abs(cfg.brakeBias - 60) * 0.004) * (cfg.absEnabled ? 1 : 0.94);
    const suspBoost = 1 + cfg.suspensionTier * 0.075;
    const nitroBoost = 1 + cfg.nitroTier * 0.10;
    const rainGrip = isRain ? 0.84 : 1.0;

    const normalTop = 76 * carSpec.speedMult * engineBoost;
    const totalLaps =
      currentMeta.mode === 'timetrial' || currentMeta.mode === 'drift'
        ? 2
        : currentMeta.mode === 'drag'
          ? 1
          : currentMeta.mode === 'checkpoints'
            ? 2
            : raceLapCount(track, effectiveLevel, normalTop, currentMeta.difficulty);

    // Starting Grid placement (elevated slightly so tires sit crisply on tarmac)
    const startSlots = (idx: number) => {
      const row = Math.floor(idx / 2);
      const col = idx % 2 === 0 ? -1 : 1;
      const u = (1 - (8 + row * 8) / track.length + 1) % 1;
      const f = track.getFrameAtU(u);
      const p = f.pos.clone().addScaledVector(f.right, col * 3.1);
      p.y = track.surfaceHeight(f.pos.y, col * 3.1, p.x, p.z) + 0.04;
      return { u, p, heading: Math.atan2(f.tangent.x, f.tangent.z), lane: col * 3.1 };
    };

    const rivalCount = isMp
      ? 0
      : currentMeta.mode === 'timetrial' || currentMeta.mode === 'freeroam'
        ? 0
        : currentMeta.mode === 'drag'
          ? 1
          : currentMeta.mode === 'checkpoints'
            ? 2
            : isSoftwareGl
              ? 3
              : 5;
    const myMpIdx = isMp && mpRoomRef.current
      ? Math.max(0, mpRoomRef.current.players.findIndex((p) => p.id === mpRoomRef.current?.playerId))
      : rivalCount;
    const playerSlot = isOpenCity
      ? { u: 0, p: new THREE.Vector3(0, 0.04, 18), heading: Math.PI, lane: 0 }
      : startSlots(myMpIdx);
    const playerPos = playerSlot.p.clone();
    let heading = playerSlot.heading;
    let vx = 0;
    let vz = 0;
    let airV = 0;
    let spinAngle = 0;
    let steerAngle = 0;
    let nos = NOS_START;
    let damage = Math.min(1, (cfg.carDamage[cfg.modelKey] ?? 0) / 100);
    applyCarDamageVisual(playerCar, damage * 100);
    let driftScore = 0;
    let driftCombo = 0;
    let driftMult = 1;
    let driftChainTimer = 0;
    manualGearRef.current = 1;
    let playerU = playerSlot.u;
    let lap = 1;
    let lapProgressMax = 0;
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
    let countdownTimer = isOpenCity ? 0 : 3.2;
    let lastBeepInt = 4;
    let dragDist = 0;

    // Spawn Rivals
    const rivals: RivalState[] = [];
    for (let i = 0; i < rivalCount; i++) {
      const slot = startSlots(i);
      const rSpec = UPLOADED_CAR_CATALOG[(i * 2 + level) % UPLOADED_CAR_CATALOG.length];
      const rPaint = RIVAL_PAINTS[i % RIVAL_PAINTS.length];
      const rRim = RIM_PALETTE[(i + 1) % RIM_PALETTE.length].hex;
      const rMesh = buildRivalGlbCar(i, rPaint, rRim, rSpec.id);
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
        lap: 1,
        totalProgress: slot.u - 1,
        lane: slot.lane,
        targetLane: slot.lane,
        laneTimer: 1.5 + i * 0.7,
        skill: Math.min(1.18, rivalPace(level, i, currentMeta.difficulty) + Math.min(0.14, (effectiveLevel - 1) * 0.002)),
        nos: 40,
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
        const rMesh = buildRivalGlbCar(idx, p.car.paintHex, p.car.rimHex, p.car.modelKey);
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

    // Guarantee real 97-mesh concept_car.glb on player, rivals & peers even if race starts mid-download!
    if (!initialVehicleReady) {
      void prepareDetailedCar().then((ok) => {
        if (!alive || !ok) return;
        // 1. Upgrade player car in-place
        const prevRoot = playerCar.root;
        const upgraded = spawnPlayerCar();
        upgraded.root.position.copy(prevRoot.position);
        upgraded.root.rotation.copy(prevRoot.rotation);
        upgraded.bodyGroup.visible = playerCar.bodyGroup.visible;
        for (const sp of headSpots) {
          upgraded.root.add(sp, sp.target);
        }
        applyCarDamageVisual(upgraded, damage * 100);
        ctx.scene.remove(prevRoot);
        ctx.scene.add(upgraded.root);
        playerCar = upgraded;
        playerBasePos = upgraded.bodyGroup.position.clone();
        playerBaseRot = upgraded.bodyGroup.rotation.clone();

        // 2. Upgrade every AI rival car to real GPU-shared concept_car.glb
        rivals.forEach((rv, i) => {
          const oldRoot = rv.mesh.root;
          const realMesh = buildRivalGlbCar(i, rv.paintHex, rv.rimHex, rv.carSpecId);
          realMesh.root.position.copy(oldRoot.position);
          realMesh.root.rotation.copy(oldRoot.rotation);
          ctx.scene.remove(oldRoot);
          ctx.scene.add(realMesh.root);
          rv.mesh = realMesh;
        });

        // 3. Upgrade remote multiplayer peers if present
        if (isMp && mpRoomRef.current) {
          mpRoomRef.current.players.forEach((p: MpPlayer, idx: number) => {
            const entry = remoteCars.get(p.id);
            if (!entry) return;
            const oldRoot = entry.car.root;
            const realMesh = buildRivalGlbCar(idx, p.car.paintHex, p.car.rimHex, p.car.modelKey);
            if (p.car.spoiler && p.car.spoiler !== 'none') {
              addSpoiler(realMesh.bodyGroup, p.car.modelKey, p.car.spoiler as 'sport' | 'gt', p.car.paintHex);
            }
            const sprite = oldRoot.children.find((ch) => ch instanceof THREE.Sprite);
            if (sprite) realMesh.root.add(sprite);
            realMesh.root.position.copy(oldRoot.position);
            realMesh.root.rotation.copy(oldRoot.rotation);
            ctx.scene.remove(oldRoot);
            ctx.scene.add(realMesh.root);
            entry.car = realMesh;
          });
        }
      });
    }

    // Customizable PC keyboard controls (reads live from controlsRef.current.keys)
    const pressedKeys = new Set<string>();
    const actionForCode = (code: string): ControlAction | null => {
      const k = controlsRef.current.keys;
      if (code === k.gas || (code === 'KeyW' && k.gas === 'ArrowUp')) return 'gas';
      if (code === k.brake || (code === 'KeyS' && k.brake === 'ArrowDown')) return 'brake';
      if (code === k.left || (code === 'KeyA' && k.left === 'ArrowLeft')) return 'left';
      if (code === k.right || (code === 'KeyD' && k.right === 'ArrowRight')) return 'right';
      if (code === k.nos) return 'nos';
      if (code === k.handbrake) return 'handbrake';
      if (code === k.driftAssist) return 'driftAssist';
      if (code === k.cam) return 'cam';
      if (code === k.view) return 'view';
      if (code === k.reset) return 'reset';
      if (code === k.lights) return 'lights';
      if (code === k.horn) return 'horn';
      if (code === k.pause) return 'pause';
      return null;
    };
    const syncHeldInputs = () => {
      const inp = inputsRef.current;
      let l = false, r = false, g = false, b = false, h = false, n = false, horn = false;
      for (const code of pressedKeys) {
        const a = actionForCode(code);
        if (a === 'left') l = true;
        else if (a === 'right') r = true;
        else if (a === 'gas') g = true;
        else if (a === 'brake') b = true;
        else if (a === 'handbrake') h = true;
        else if (a === 'nos') n = true;
        else if (a === 'horn') horn = true;
      }
      inp.left = l || inp.leftCount > 0;
      inp.right = r || inp.rightCount > 0;
      inp.throttle = g || inp.throttleCount > 0;
      inp.brake = b || inp.brakeCount > 0;
      inp.drift = h || inp.driftCount > 0;
      inp.nos = n || inp.nosCount > 0;
      inp.horn = horn;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const a = actionForCode(e.code);
      if (!a) return;
      if (a === 'pause') {
        e.preventDefault();
        setLocalPaused((p) => !p);
        return;
      }
      if (a === 'cam') {
        setCamView((prev) => ((prev + 1) % 4) as CamView);
        return;
      }
      if (a === 'view') {
        setRearView((v) => !v);
        return;
      }
      if (a === 'lights') {
        setLightsOn((v) => !v);
        return;
      }
      if (a === 'driftAssist') {
        updateControls({ driftAssist: !controlsRef.current.driftAssist });
        return;
      }
      if (a === 'reset') {
        resetReqRef.current = true;
        return;
      }
      if (a === 'horn' && !pressedKeys.has(e.code)) {
        audio.unlock();
        audio.horn();
      }
      e.preventDefault();
      audio.unlock();
      if (!pressedKeys.has(e.code)) {
        pressedKeys.add(e.code);
        syncHeldInputs();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (pressedKeys.has(e.code)) {
        pressedKeys.delete(e.code);
        syncHeldInputs();
      }
    };
    // Mouse Left/Right click changes gear in manual mode
    const onMouseDown = (e: MouseEvent) => {
      if (controlsRef.current.transmission !== 'manual' || pausedRef.current) return;
      if (e.button === 0) {
        manualGearRef.current = Math.max(0, manualGearRef.current - 1);
        audio.shiftPop(false);
      } else if (e.button === 2) {
        manualGearRef.current = Math.min(6, manualGearRef.current + 1);
        audio.shiftPop(true);
      }
    };
    const onContextMenu = (e: MouseEvent) => {
      if (controlsRef.current.transmission === 'manual') e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    container.addEventListener('mousedown', onMouseDown);
    container.addEventListener('contextmenu', onContextMenu);

    let lastHudPush = 0;
    let brakeHoldSec = 0;
    const camPos = new THREE.Vector3();
    const camTarget = new THREE.Vector3();
    const desiredCamPos = new THREE.Vector3();
    const desiredCamTarget = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();
    const wheelSamplePos = new THREE.Vector3();
    const prevPlayerPos = playerPos.clone();
    const groundAt = (x: number, z: number, hintU: number) => {
      if (openCity) return openCity.heightAt(x, z);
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
      const challengeBonus = (driftScore >= 1200 ? 180 : 0) + (damage <= 0.12 && won ? 150 : 0);
      const earnedCredits = Math.round((baseCredits + challengeBonus) * rewardMult);
      const savedDmgPct = Math.round(damage * 100);
      let unlockedLabel = '';
      setGarage((prev) => {
        const nextUnlocked = [...prev.unlockedCars];
        // Unlock next locked car one-by-one on every victory or challenge (clean race / drift score)!
        if (won || driftScore >= 1000) {
          const nextLocked = UPLOADED_CAR_CATALOG.find((c) => !nextUnlocked.includes(c.id));
          if (nextLocked) {
            nextUnlocked.push(nextLocked.id);
            unlockedLabel = ` · 🔓 ${nextLocked.label}`;
          }
        }
        const next: GarageConfig = {
          ...prev,
          credits: prev.credits + earnedCredits,
          carDamage: { ...prev.carDamage, [cfg.modelKey]: savedDmgPct },
          unlockedCars: nextUnlocked,
        };
        saveGarageConfig(next);
        return next;
      });
      const finalScore = Math.round(Math.max(250, 2200 - raceTime * 8 + checkpointsPassed * 120 + driftScore + (rank === 1 ? 600 : 0)));
      const rec = recordRaceResult(
        metaRef.current,
        `car_${spec.id}`,
        raceTime,
        bestLap,
        finalScore,
        won,
        rank,
      );
      setMeta(rec.next);
      finishDelay = 1.65;
      onFinishRef.current({
        won,
        score: finalScore,
        stars: won ? (rank === 1 ? 3 : rank <= 3 ? 2 : 1) : 1,
        statsLabel:
          (reason ?? `${rank}/${rivals.length + 1} · ${formatLapTime(raceTime)} · +${earnedCredits} CR`) +
          (driftScore > 50 ? ` · Drift ${Math.round(driftScore)} pts` : '') +
          unlockedLabel +
          (rec.isNewBestTime ? ' · RECORD !' : ''),
      });
    };

    let lastResolution='';
    ctx.startLoop((dt, elapsed) => {
      if(lastResolution!==resolutionRef.current){lastResolution=resolutionRef.current;ctx.renderer.setPixelRatio(lastResolution==='ultra'?Math.min(2,Math.max(1.5,window.devicePixelRatio||1)):Math.min(2,(lastResolution==='720'?720:1080)/Math.max(1,container.clientHeight)));}

      if (pausedRef.current) {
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
      const ctrl = controlsRef.current;
      const isManual = ctrl.transmission === 'manual';

      // Reposition vehicle on road/centerline (R key)
      if (resetReqRef.current) {
        resetReqRef.current = false;
        vx = 0;
        vz = 0;
        if (openCity) {
          playerPos.set(Math.round(playerPos.x / 96) * 96, 0.08, playerPos.z);
          heading = 0;
        } else {
          const rf = track.getFrameAtU(playerU);
          playerPos.copy(rf.pos).add(new THREE.Vector3(0, 0.12, 0));
          heading = Math.atan2(rf.tangent.x, rf.tangent.z);
        }
      }

      // Sync headlight spotlights
      for (const sp of headSpots) {
        sp.intensity = lightsOnRef.current ? (mood === 'night' || isAurora ? 74 : 38) : 0;
      }

      // Gamepad API polling (Xbox / PlayStation / generic USB/Bluetooth controller)
      let gpSteer = 0;
      let gpThrottle = false;
      let gpBrake = false;
      let gpDrift = false;
      let gpNos = false;
      try {
        const pads = navigator.getGamepads?.() ?? [];
        const pad = pads.find((p) => p && p.connected);
        if (pad) {
          const ax = pad.axes[0] ?? 0;
          if (Math.abs(ax) > 0.14) gpSteer = -THREE.MathUtils.clamp(ax, -1, 1);
          gpThrottle = Boolean(pad.buttons[7]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25);
          gpBrake = Boolean(pad.buttons[6]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25);
          gpDrift = Boolean(pad.buttons[0]?.pressed || pad.buttons[4]?.pressed);
          gpNos = Boolean(pad.buttons[2]?.pressed || pad.buttons[5]?.pressed);
        }
      } catch {
        /* ignore gamepad permissions */
      }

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
      const offRoad = openCity
        ? !openCity.isOnRoad(playerPos.x, playerPos.z)
        : Math.abs(proj.lateral) > track.roadHalfWidth + 0.45;
      const onSand = openCity ? false : track.isSandAtU(proj.u);

      // Checkpoint mode timer
      if (canDrive && !openCity && currentMeta.mode === 'checkpoints') {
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

      // Compute throttle / brake / real handbrake / NOS
      const throttle = canDrive && (inp.throttle || gpThrottle) ? 1 : 0;
      const brake = canDrive && (inp.brake || gpBrake) ? 1 : 0;
      if (canDrive && (inp.brake || gpBrake) && fwdSpeed > 11) {
        brakeHoldSec += dt;
      } else {
        brakeHoldSec = 0;
      }
      const handbrake = canDrive && (inp.drift || gpDrift || (!cfg.absEnabled && brakeHoldSec >= 0.42));
      const nosRes = canDrive ? consumeNos(nos, (inp.nos || gpNos) && throttle > 0, dt) : { active: false, amount: nos };
      nos = nosRes.amount;
      const nosActive = nosRes.active;

      if (canDrive) {
        if (!openCity) raceTime += dt;
        const damagePenalty = 1 - damage * 0.16;
        const isDriftCircuit = spec.circuitStyle === 'drift';
        const surfaceSpeed = openCity ? (offRoad ? 0.85 : 1) : offRoad ? 0.62 : onSand ? 0.90 : 1;
        const gearCapMult = isManual ? (manualGearRef.current === 0 ? 0.35 : Math.min(1.06, 0.28 + manualGearRef.current * 0.135)) : 1;
        const maxSpeed = (openCity ? Math.min(normalTop, 55) : normalTop) * surfaceSpeed * gearCapMult * (nosActive ? 1.32 * nitroBoost : 1) * damagePenalty;
        const accelPower = (openCity ? 9.5 : 12.5) * carSpec.accelMult * accelBoost * (1 - 0.65 * THREE.MathUtils.clamp(Math.max(0, fwdSpeed) / Math.max(1, maxSpeed), 0, 1)) * (nosActive ? 1.78 : 1) * damagePenalty * (isManual && manualGearRef.current === 0 ? 0.4 : 1) * (inp.clutch ? 0.15 : 1);
        const brakePower = 15 * carSpec.brakeMult * brakeBoost;

        if (throttle > 0 && (!isManual || manualGearRef.current > 0)) {
          fwdSpeed += accelPower * dt;
        } else if (throttle > 0 && isManual && manualGearRef.current === 0) {
          fwdSpeed = Math.max(-22, fwdSpeed - 24 * dt);
        } else {
          fwdSpeed *= Math.max(0, 1 - (offRoad ? 1.15 : onSand ? 0.62 : 0.34) * dt);
        }
        if (brake > 0) {
          if (fwdSpeed > 1.5) fwdSpeed = Math.max(0, fwdSpeed - brakePower * dt);
          else fwdSpeed = Math.max(-18, fwdSpeed - 22 * dt);
        }
        // Real rear-wheel lock handbrake slow-down (allows controlled initiation into drift)
        if (handbrake && fwdSpeed > 8) {
          fwdSpeed = Math.max(8, fwdSpeed - (isDriftCircuit ? 6.2 : 9.4) * dt);
        }
        fwdSpeed = Math.min(fwdSpeed, maxSpeed);

        // Steering: assisted (smooth speed-sensitive damping) vs UNASSISTED (direct raw response & full manual counter-steer!)
        const keySteer = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
        const touchSteer = ctrl.steerType === 'gyro' || steerModeRef.current === 'gyro' ? inp.gyroSteer : inp.analogSteer;
        const rawSteerIn = THREE.MathUtils.clamp(keySteer !== 0 ? keySteer : gpSteer !== 0 ? gpSteer : touchSteer, -1, 1);
        const speedNorm = THREE.MathUtils.clamp(Math.abs(fwdSpeed) / 36, 0, 1.15);
        const assistFactor = ctrl.steeringAssist ? (1 - speedNorm * 0.24) : 1.16;
        const steerIn = THREE.MathUtils.clamp(rawSteerIn * assistFactor, -1, 1);
        steerAngle += (steerIn * (isDriftCircuit ? 0.58 : 0.50) - steerAngle) * Math.min(1, dt * (ctrl.steeringAssist ? 13 : 9.5));

        // Gentle counter-steer stabilization ONLY when driftAssist or steeringAssist is active (never spins artificially!)
        const slipRatio = Math.atan2(latSpeed, Math.max(4, Math.abs(fwdSpeed)));
        const counterHelp = ctrl.driftAssist && Math.abs(slipRatio) > 0.2
          ? -Math.sign(slipRatio) * Math.min(0.45, Math.abs(slipRatio) * 0.35)
          : 0;
        const weightRearLoosen = brake > 0 && Math.abs(fwdSpeed) > 10 ? 0.78 : throttle > 0 && carSpec.drivetrain === 'RWD' ? 0.72 : 1.0;

        const turnRate =
          (steerIn + counterHelp * 0.32) *
          (2.22 * carSpec.handlingMult * suspBoost) *
          (handbrake ? (isDriftCircuit ? 1.46 : 1.28) * carSpec.driftControl : onSand ? 1.16 : 1) *
          (0.32 + 0.68 * speedNorm) *
          (fwdSpeed < -0.5 ? -1 : 1) *
          (carSpec.drivetrain === 'FWD' ? 0.94 : carSpec.drivetrain === 'RWD' ? 1.1 : 1.03);
        if (Math.abs(fwdSpeed) > 0.6) {
          heading += turnRate * dt * Math.min(1, Math.abs(fwdSpeed) / 9);
        }

        // Progressive lateral tire grip (slip angle + drivetrain + weight transfer + tires + rain + handbrake)
        const drivetrainGrip = carSpec.drivetrain === 'AWD' ? 8.4 : carSpec.drivetrain === 'FWD' ? 7.7 : 6.7;
        const slipDrop = 1 - Math.min(0.55, Math.abs(slipRatio) * 0.65);
        const baseGrip =
          (handbrake ? 1.55 : drivetrainGrip * weightRearLoosen * slipDrop) *
          carSpec.gripMult *
          tireBoost *
          rainGrip *
          (offRoad && !openCity ? 0.56 : onSand ? 0.62 : 1);
        latSpeed *= Math.exp(-Math.max(1.2, baseGrip) * dt);

        // Weight transfer for body roll / pitch
        bodyRoll += (THREE.MathUtils.clamp(-steerIn * Math.min(1, fwdSpeed / 30) * 0.095, -0.105, 0.105) - bodyRoll) * Math.min(1, dt * 8);
        bodyPitch += ((brake > 0 && fwdSpeed > 4 ? 0.048 : throttle > 0 ? -0.036 : 0) - bodyPitch) * Math.min(1, dt * 7);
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
      if (openCity) {
        playerPos.y = Math.max(openCity.heightAt(playerPos.x, playerPos.z) + 0.04, playerPos.y);
      } else {
        const settled = settleVehicle(track, playerPos, newProj, Math.hypot(vx, vz), vx, vz, airV, dt);
        airV = settled.airV;
      }

      // Solid AABB building collisions in Open-City (NEVER drive through any building!)
      if (openCity) {
        const carRad = 1.65;
        for (const box of openCity.buildingBoxes) {
          if (
            playerPos.x + carRad > box.minX &&
            playerPos.x - carRad < box.maxX &&
            playerPos.z + carRad > box.minZ &&
            playerPos.z - carRad < box.maxZ
          ) {
            const penL = playerPos.x + carRad - box.minX;
            const penR = box.maxX - (playerPos.x - carRad);
            const penT = playerPos.z + carRad - box.minZ;
            const penB = box.maxZ - (playerPos.z - carRad);
            const minPen = Math.min(penL, penR, penT, penB);
            if (minPen === penL) playerPos.x = box.minX - carRad;
            else if (minPen === penR) playerPos.x = box.maxX + carRad;
            else if (minPen === penT) playerPos.z = box.minZ - carRad;
            else playerPos.z = box.maxZ + carRad;
            const impactSpeed = Math.hypot(vx, vz);
            if (minPen === penL || minPen === penR) vx *= -0.35;
            else vz *= -0.35;
            if (impactSpeed > 6) {
              const sev = Math.min(1, impactSpeed / 42);
              damage = Math.min(1, damage + sev * 0.14);
              applyCarDamageVisual(playerCar, damage * 100);
              shakeAmt = Math.min(0.65, sev * 0.55);
              audio.impact(sev);
              particles.emitSparks(playerPos.clone().add(new THREE.Vector3(0, 0.7, 0)), 14, sev);
            }
          }
        }
      } else {
        // Track barrier obstacle collisions with VISIBLE progressive scratches, dents & sparks
        for (const o of track.obstacles) {
          const contact = sweptObstacle(prevPlayerPos, playerPos, heading, o, 1.05, 1.75);
          if (contact) {
            playerPos.x = contact.x;
            playerPos.z = contact.z;
            const impactSpeed = Math.hypot(vx, vz);
            vx *= -0.25;
            vz *= -0.25;
            fwdSpeed = 0;
            if (impactSpeed > 7) {
              const sev = Math.min(1, impactSpeed / 45);
              damage = Math.min(1, damage + sev * 0.16);
              applyCarDamageVisual(playerCar, damage * 100);
              shakeAmt = Math.min(0.65, sev * 0.6);
              audio.impact(sev);
              particles.emitSparks(playerPos.clone().add(new THREE.Vector3(0, 0.7, 0)), 14, sev);
            }
          }
        }
      }

      // Soft outer boundary guard on closed circuits (unlimited roaming inside Open-City!)
      if (!openCity && Math.abs(newProj.lateral) > track.roadHalfWidth + 16) {
        const sideSign = Math.sign(newProj.lateral);
        const clamped = newProj.pos.clone().addScaledVector(newProj.right, sideSign * (track.roadHalfWidth + 15.8));
        playerPos.x = clamped.x;
        playerPos.z = clamped.z;
        vx *= 0.65;
        vz *= 0.65;
      }

      // Collect NOS pickups
      if (!openCity) {
        const refilled = pickups.collect(prevPlayerPos, playerPos, nos);
        if (refilled > 0) {
          nos = Math.min(100, nos + refilled);
          audio.checkpointChime();
          particles.emit(playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)), 14, flameHex, 6, 1.0, -1);
        }
      }

      // Lap, Drag 400m & Open-City free roam handling
      const prevU = playerU;
      playerU = newProj.u;
      if (canDrive && !openCity) {
        if (currentMeta.mode === 'drag') {
          dragDist += Math.max(0, fwdSpeed) * dt;
          if (dragDist >= 400 && !finished) {
            const rivalBehind = rivals.length === 0 || playerPos.distanceTo(track.getFrameAtU(0).pos) >= rivals[0].pos.distanceTo(track.getFrameAtU(0).pos) - 2;
            finishRace(rivalBehind, rivalBehind ? 1 : 2, rivalBehind ? `DRAG 400m GAGNÉ · ${raceTime.toFixed(2)}s` : `DRAG 400m · ${raceTime.toFixed(2)}s`);
          }
        } else {
          if (playerU > 0.25 && playerU < 0.75) lapProgressMax = Math.max(lapProgressMax, playerU);
          if (prevU > 0.85 && playerU < 0.15 && lapProgressMax > 0.5) {
            const lapDuration = raceTime - lapStart;
            lapStart = raceTime;
            if (bestLap === null || lapDuration < bestLap) bestLap = lapDuration;
            lapProgressMax = 0;
            if (lap >= totalLaps) {
              const finalRank = 1 + rivals.filter((r) => r.totalProgress > lap + playerU).length;
              const won =
                currentMeta.mode === 'drift'
                  ? driftScore >= 1000
                  : currentMeta.mode === 'timetrial' || finalRank <= Math.ceil((rivals.length + 1) / 2);
              finishRace(won, finalRank);
            } else {
              lap += 1;
              audio.lapChime(lap === totalLaps);
            }
          }
        }
      }

      // Strict per-wheel ground clamping & slope alignment
      const halfL = 1.32;
      const halfW = 0.80;
      const gFL = groundAt(playerPos.x + nfx * halfL - nrx * halfW, playerPos.z + nfz * halfL - nrz * halfW, playerU);
      const gFR = groundAt(playerPos.x + nfx * halfL + nrx * halfW, playerPos.z + nfz * halfL + nrz * halfW, playerU);
      const gRL = groundAt(playerPos.x - nfx * halfL - nrx * halfW, playerPos.z - nfz * halfL - nrz * halfW, playerU);
      const gRR = groundAt(playerPos.x - nfx * halfL + nrx * halfW, playerPos.z - nfz * halfL + nrz * halfW, playerU);
      const centerG = openCity ? openCity.heightAt(playerPos.x, playerPos.z) : track.surfaceHeight(newProj.pos.y, newProj.lateral, playerPos.x, playerPos.z);

      const targetRoadPitch = THREE.MathUtils.clamp(Math.atan2((gRL + gRR) * 0.5 - (gFL + gFR) * 0.5, halfL * 2), -0.24, 0.24);
      const targetRoadRoll = THREE.MathUtils.clamp(Math.atan2((gFR + gRR) * 0.5 - (gFL + gRL) * 0.5, halfW * 2), -0.24, 0.24);
      roadPitch += (targetRoadPitch - roadPitch) * Math.min(1, dt * 15);
      roadRoll += (targetRoadRoll - roadRoll) * Math.min(1, dt * 15);

      const sp = Math.sin(roadPitch);
      const sr = Math.sin(roadRoll);
      const reqFL = gFL + sp * halfL + sr * halfW;
      const reqFR = gFR + sp * halfL - sr * halfW;
      const reqRL = gRL - sp * halfL + sr * halfW;
      const reqRR = gRR - sp * halfL - sr * halfW;
      const minSurfaceY = Math.max(centerG, reqFL, reqFR, reqRL, reqRR) + 0.04;
      if (playerPos.y < minSurfaceY) playerPos.y = minSurfaceY;

      // Apply player mesh transform + visible crash deformation
      spinAngle += (fwdSpeed / 0.35) * dt;
      playerCar.root.position.copy(playerPos);
      playerCar.root.rotation.order = 'YXZ';
      playerCar.root.rotation.set(roadPitch, heading, roadRoll);
      playerCar.bodyGroup.position.set(playerBasePos.x, playerBasePos.y + cfg.rideHeight - damage * 0.035, playerBasePos.z);
      playerCar.bodyGroup.rotation.set(
        playerBaseRot.x + bodyPitch + (damage > 0.25 ? Math.sin(elapsed * 22) * damage * 0.006 : 0),
        playerBaseRot.y,
        playerBaseRot.z + bodyRoll + damage * 0.025,
      );
      playerCar.brake.emissiveIntensity = brake > 0 || handbrake ? 4.2 : 1.25;
      for (const w of playerCar.wheels) {
        w.pivot.rotation.x = spinAngle;
        if (w.front) w.steerPivot.rotation.y = steerAngle;
      }

      // Realistic Drift Combo + Multiplier (x1..x5) + Persistent Rubber Skidmark Ribbons + Smoke!
      const driftStrength = Math.min(1, Math.abs(latSpeed) / 9.2);
      if (canDrive && Math.abs(fwdSpeed) > 10 && driftStrength > 0.28) {
        driftChainTimer = 1.9;
        const ptsAdd = driftStrength * Math.min(50, Math.abs(fwdSpeed)) * dt * 12;
        driftCombo += ptsAdd;
        driftMult = Math.min(5, 1 + Math.floor(driftCombo / 350));
      } else if (driftChainTimer > 0) {
        driftChainTimer -= dt;
        if (driftChainTimer <= 0) {
          driftScore += Math.round(driftCombo * driftMult);
          driftCombo = 0;
          driftMult = 1;
        }
      }

      // Stamp rubber skidmarks behind rear tires
      if (Math.abs(fwdSpeed) > 8 && (driftStrength > 0.32 || handbrake)) {
        skidAccum += dt;
        if (skidAccum >= 0.035) {
          skidAccum = 0;
          for (const side of [-0.76, 0.76]) {
            skidDummy.position.set(
              playerPos.x - nfx * 1.38 + nrx * side,
              playerPos.y + 0.03,
              playerPos.z - nfz * 1.38 + nrz * side,
            );
            skidDummy.rotation.set(0, heading, 0);
            skidDummy.scale.set(1, 1, 1);
            skidDummy.updateMatrix();
            skidMesh.setMatrixAt(skidIdx, skidDummy.matrix);
            skidIdx = (skidIdx + 1) % MAX_SKIDS;
          }
          skidMesh.instanceMatrix.needsUpdate = true;
        }
      }

      if (Math.abs(fwdSpeed) > 10 && (driftStrength > 0.32 || handbrake || (offRoad && !openCity) || onSand || isRain)) {
        const rearCenter = tmpVec.copy(playerPos).add(new THREE.Vector3(-nfx * 1.65, 0.24, -nfz * 1.65));
        if (onSand) {
          particles.emitSmoke(rearCenter, driftStrength > 0.3 ? 2 : 1, 0xe2c082, 0.96, 1.55);
        } else if (isRain && !offRoad) {
          particles.emitSmoke(rearCenter, 1, 0xdbeafe, 0.72, 1.4);
        } else if (offRoad && !openCity) {
          particles.emitSmoke(rearCenter, 1, 0xb59c78, 0.9, 1.3);
        } else {
          particles.emitSmoke(rearCenter, 1, 0xe2e8f0, 0.85, 1.15);
        }
      }

      // Update AI Rivals
      const diffMeta = DIFFICULTY_META[currentMeta.difficulty];
      for (const r of rivals) {
        const prevRU = r.u;
        const speedR = r.speed;
        const line = racingLine(track, r.u, speedR, r.targetLane, normalTop * r.skill, r.skill, currentMeta.difficulty);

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

          const targetSpd = line.desired * (r.nos > 0 && line.straight && Math.random() < diffMeta.nitroUse * 0.15 ? 1.12 : 1.0);
          r.speed += (targetSpd - r.speed) * Math.min(1, dt * (targetSpd > r.speed ? 1.45 : 3.2));
          r.pos.x += Math.sin(r.heading) * r.speed * dt;
          r.pos.z += Math.cos(r.heading) * r.speed * dt;
          const rProj = track.projectToTrack(r.pos, r.u);
          r.pos.y = track.surfaceHeight(rProj.pos.y, rProj.lateral, r.pos.x, r.pos.z) + 0.035;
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
        const lerpF = 1 - Math.exp(-dt * 16);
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
      const playerProg = lap + playerU;
      const rank = isMp
        ? 1 + [...remoteCars.values()].filter((rc) => rc.lap + rc.u > playerProg).length
        : 1 + rivals.filter((r) => r.totalProgress > playerProg).length;

      // Audio telemetry update (respects Manual or Auto gearbox!)
      const speedKmh = Math.abs(fwdSpeed) * 3.6;
      const gearRatio = [0, 68, 128, 186, 248, 315, 420];
      let gear = fwdSpeed < -1 ? 0 : 1;
      if (isManual) {
        gear = manualGearRef.current;
      } else if (fwdSpeed >= -1) {
        for (let g = 1; g < gearRatio.length; g++) {
          if (speedKmh > gearRatio[g - 1]) gear = g;
        }
        manualGearRef.current = gear;
      }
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
        offRoad: (offRoad && !openCity) || onSand,
        nitro: nosActive,
        rain: isRain,
        pitchMult: effectivePitch,
      });

      // Dynamic camera modes (Course, Basse, Capot, Cockpit) + V rear-view flip
      const view = camViewRef.current;
      const camDir = rearViewRef.current ? -1 : 1;
      shakeAmt = Math.max(0, shakeAmt - dt * 1.9);
      const sx = (Math.random() - 0.5) * shakeAmt * 0.4;
      const sy = (Math.random() - 0.5) * shakeAmt * 0.35;

      const showCockpit = view === 3 && !rearViewRef.current;
      cockpit.group.visible = showCockpit;
      playerCar.bodyGroup.visible = !showCockpit;

      if (view === 0) {
        desiredCamPos.set(playerPos.x - nfx * camDir * (6.8 + speedKmh * 0.004) + sx, playerPos.y + 2.45 + sy, playerPos.z - nfz * camDir * (6.8 + speedKmh * 0.004));
        desiredCamTarget.set(playerPos.x + nfx * camDir * 6.5, playerPos.y + 1.15, playerPos.z + nfz * camDir * 6.5);
        camPos.lerp(desiredCamPos, 1 - Math.exp(-dt * 14));
        camTarget.lerp(desiredCamTarget, 1 - Math.exp(-dt * 16));
      } else if (view === 1) {
        desiredCamPos.set(playerPos.x - nfx * camDir * 6.2 + sx, playerPos.y + 1.65 + sy, playerPos.z - nfz * camDir * 6.2);
        desiredCamTarget.set(playerPos.x + nfx * camDir * 10, playerPos.y + 0.85, playerPos.z + nfz * camDir * 10);
        camPos.lerp(desiredCamPos, 1 - Math.exp(-dt * 16));
        camTarget.lerp(desiredCamTarget, Math.min(1, dt * 14));
      } else if (view === 2) {
        camPos.set(playerPos.x + nfx * 1.15 + sx, playerPos.y + 1.28 + sy, playerPos.z + nfz * 1.15);
        camTarget.set(playerPos.x + nfx * camDir * 24, playerPos.y + 0.85, playerPos.z + nfz * camDir * 24);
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

      ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, nosActive ? 88 : 66 + Math.min(16, speedKmh * 0.065), Math.min(1, dt * 6));
      ctx.camera.updateProjectionMatrix();
      ctx.camera.position.lerp(camPos,1-Math.exp(-dt*12));
      ctx.camera.lookAt(camTarget);

      // Update key light shadow target around player car
      ctx.keyLight.position.set(playerPos.x + 24, playerPos.y + 42, playerPos.z + 20);
      ctx.keyLight.target.position.copy(playerPos);
      ctx.keyLight.target.updateMatrixWorld();

      // Update FX, Open-City chunk streaming/traffic/peds OR closed-circuit atmosphere
      particles.update(dt);
      nitroTrail.update(playerPos, heading, dt, nosActive);
      if (openCity) {
        openCity.update(dt, elapsed, playerPos, fwdSpeed, inp.horn);
      } else {
        pickups.update(dt, elapsed);
        atmosphere.update(dt, elapsed, playerPos, fwdSpeed);
        track.updateDecor?.(dt, elapsed, playerPos, fwdSpeed);
      }

      // Wrong-way check (never shown in free roam!)
      const wrongWay = !openCity && fwdSpeed > 6 && newProj.tangent.x * nfx + newProj.tangent.z * nfz < -0.5;

      // Throttle React HUD updates to ~15 Hz for buttery smooth 60fps
      if (elapsed - lastHudPush >= 0.065) {
        lastHudPush = elapsed;
        const playerMap: [number, number] = openCity
          ? [
              50 + THREE.MathUtils.clamp(playerPos.x / 5, -44, 44),
              50 + THREE.MathUtils.clamp(playerPos.z / 5, -44, 44),
            ]
          : track.worldToMap(playerPos.x, playerPos.z);
        const rivalMaps = openCity
          ? []
          : isMp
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
          svgPath: openCity ? '' : track.svgPath,
          trackName: openCity ? `${cityDef.name} · Libre` : spec.name,
          offRoad: !openCity && offRoad,
          onSand,
          driftActive: driftStrength > 0.36,
          driftScore: Math.round(driftScore),
          driftCombo: Math.round(driftCombo),
          driftMult,
          camView: view,
          isRain,
          mode: currentMeta.mode,
          isOpenCity: Boolean(openCity),
          cityName: cityDef.name,
          lightsOn: lightsOnRef.current,
          manualMode: isManual,
        });
        onHudChangeRef.current({
          score: Math.round(speedKmh),
          secondaryLabel: openCity ? 'Ville' : currentMeta.mode === 'timetrial' ? 'Tour' : 'Pos.',
          secondaryValue: openCity ? cityDef.name : currentMeta.mode === 'timetrial' ? `${lap}/${totalLaps}` : `${rank}/${rivals.length + 1}`,
          timerSeconds: openCity ? undefined : currentMeta.mode === 'checkpoints' ? Math.ceil(Math.max(0, checkpointLeft)) : Math.floor(raceTime),
          statusText: `${Math.round(speedKmh)} km/h`,
          objectiveText: openCity ? `${cityDef.name} · Libre` : spec.name,
        });
      }
    });

    return () => {
      alive = false;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      container.removeEventListener('mousedown', onMouseDown);
      container.removeEventListener('contextmenu', onContextMenu);
      audio.dispose();
      audioRef.current = null;
      openCity?.dispose();
      skidGeo.dispose();
      skidMat.dispose();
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
      inputsRef.current.left = false;
      inputsRef.current.right = false;
      inputsRef.current.throttle = false;
      inputsRef.current.brake = false;
      inputsRef.current.clutch = false;
      inputsRef.current.drift = false;
      inputsRef.current.nos = false;
      inputsRef.current.horn = false;
      inputsRef.current.leftCount = 0;
      inputsRef.current.rightCount = 0;
      inputsRef.current.throttleCount = 0;
      inputsRef.current.brakeCount = 0;
      inputsRef.current.driftCount = 0;
      inputsRef.current.nosCount = 0;
    };
    // Rebuild cleanly when switching phase, circuit level, city, or entering/exiting Open-City free roam
  }, [phase, effectiveLevel, selectedCityId, meta.mode, raceAssetRevision]);

  const piScore = Math.min(999, Math.max(400, Math.round(420 + activeStats.powerHp * 0.34 + activeStats.topSpeedKmh * 0.45)));
  const piClass = piScore >= 900 ? 'S2' : piScore >= 800 ? 'S1' : piScore >= 700 ? 'A' : piScore >= 600 ? 'B' : 'C';
  const piColor = piClass === 'S2' ? '#2563eb' : piClass === 'S1' ? '#9333ea' : piClass === 'A' ? '#dc2626' : piClass === 'B' ? '#f97316' : '#f59e0b';

  if (phase === 'hub') {
    const activeCity = getCityById(selectedCityId);
    const cityRoutes = URBAN_CIRCUITS.filter((u) => u.cityId === activeCity.id);
    const activeUrban: UrbanCircuitSpec =
      cityRoutes.find((u) => u.id === selectedUrbanId) ?? cityRoutes[0];
    const bannerUrl =
      hubCategory === 'cities'
        ? `/assets/aistudio/city-${activeCity.id}.webp`
        : getTrackPreviewBanner({
            key: `disc_${hubCategory}_${effectiveLevel}`,
            skyTop: hubCategory === 'drift' ? '#4c1d95' : hubCategory === 'drag' ? '#7c2d12' : hubCategory === 'mountain' ? '#1e3a5f' : '#0f172a',
            skyBottom: hubCategory === 'drift' ? '#ec4899' : hubCategory === 'drag' ? '#f59e0b' : hubCategory === 'country' ? '#4ade80' : '#38bdf8',
            accent: '#facc15',
            label: trackSpec.name.split('·')[0].trim(),
            sublabel: `${hubCategory.toUpperCase()} · #${effectiveLevel}`,
            modeTag: hubCategory === 'circuit' ? 'Circuit Auto' : hubCategory === 'mountain' ? 'Montagne' : hubCategory === 'country' ? 'Campagne' : hubCategory === 'rally' ? 'Rallye' : hubCategory === 'drift' ? 'Drift' : 'Drag 400m',
          });
    const miniSvg =
      hubCategory === 'cities'
        ? buildMinimapSvgPath(activeUrban.waypoints, true)
        : buildMinimapSvgPath(
            Array.from({ length: 14 }, (_, i) => {
              const a = (i / 14) * Math.PI * 2;
              const r = 0.72 + Math.sin(a * 3 + effectiveLevel * 0.4) * 0.16;
              return [Math.cos(a) * r, Math.sin(a) * r * 0.7] as [number, number];
            }),
            hubCategory !== 'drag',
          );

    const chooseMode = (cid: typeof hubCategory, free = false) => {
      setHubCategory(cid);
      setFreeChoice(free);
      updateMeta({ mode: free ? 'freeroam' : cid === 'drift' ? 'drift' : cid === 'drag' ? 'drag' : 'race' });
      setCircuitQuery('');
      setCircuitFilter(cid === 'drag' ? 'speed' : cid === 'mountain' ? 'touge' : cid === 'rally' || cid === 'drift' ? 'drift' : cid === 'circuit' ? 'circuit' : cid === 'country' ? 'speed' : 'all');
      setHubStep(cid === 'cities' ? 'city' : 'track');
    };
    const enterGarage = () => {
      setMpRaceActive(false);
      setLocalPaused(false);
      setTab('workshop');
      setLiftReady(true);
      setGarageVisited(true);
      setRouteReady(true);
      setPanelOpen(false);
      setGarageDeparting(true);
      setPhase('garage');
    };
    const modes: Array<{id: typeof hubCategory; label: string; image: string; free?: boolean}> = [
      {id:'cities',label:'Exploration libre',image:'classic-v8-fastback_d35b23bd.webp',free:true},
      {id:'cities',label:'Courses en ville',image:'gt-race-supercar_c77dd79c.webp'},
      {id:'circuit',label:'Circuit auto',image:'gt-race-car_3542e6d1.webp'},
      {id:'drift',label:'Drift',image:'black-sports-car_0b88abb8.webp'},
      {id:'rally',label:'Rallye',image:'rally-car_2ae8abee.webp'},
      {id:'drag',label:'Drag 400 m',image:'drag-coupe_4e9145aa.webp'},
      {id:'mountain',label:'Montagne',image:'rally-hatchback_1f986fef.webp'},
      {id:'country',label:'Campagne',image:'classic-v8-fastback_d35b23bd.webp'},
    ];
    return (
      <div className="hub-shell">
        <div className="hub-topbar">
          <div className="hub-brand">
            <span className="hub-yellow-tag">BUZZ360 Racing</span>
            <span className="hub-title">Villes, Libre &amp; Circuits</span>
          </div>
          <div className="hz-top-meta">
            <span className="hz-meta-pill">
              <span className="hz-pi-mini" style={{ background: piColor }}>{piClass} {piScore}</span>
              <span className="hz-meta-car">{activeCar.label}</span>
            </span>
            <span className="hz-meta-pill hz-meta-cr">{garage.credits} CR</span>
          </div>
        </div>

        <div className="buzz-step-nav">
          {<button type="button" className="hub-btn-secondary" onClick={() => hubStep === 'mode' ? (setRouteReady(false),setGarageDeparting(false),setPhase('garage')) : setHubStep(hubStep === 'setup' ? (freeChoice ? 'city' : 'track') : hubStep === 'track' && hubCategory === 'cities' ? 'city' : 'mode')} aria-label="Retour">←</button>}
          <span>{hubStep === 'mode' ? '1 · Mode de jeu' : hubStep === 'city' ? '2 · Destination' : hubStep === 'track' ? '3 · Parcours' : '4 · Réglages'}</span>
        </div>
        {hubStep === 'mode' && <div className="buzz-step-content"><div className="buzz-swipe" tabIndex={0}>{modes.map((m,i) => <button key={i} type="button" className="buzz-mode-card" onClick={() => chooseMode(m.id, !!m.free)}><img src={'/assets/aistudio/'+m.image} alt=""/><strong>{m.label}</strong></button>)}</div><p>Glissez horizontalement pour découvrir les modes.</p></div>}
        {hubStep === 'city' && <div className="buzz-step-content"><div className="buzz-swipe" tabIndex={0}>{CITY_CATALOG.map(city => <button key={city.id} type="button" className="buzz-mode-card" onClick={() => {setSelectedCityId(city.id); const route=URBAN_CIRCUITS.find(u=>u.cityId===city.id); if(route){setSelectedUrbanId(route.id);setSelectedLevel(route.trackLevel);} if(freeChoice)setHubStep('setup');else setHubStep('track');}}><img alt={city.name} src={`/assets/aistudio/city-${city.id}.webp`} loading="lazy" decoding="async"/><strong>{city.name}</strong></button>)}</div></div>}
        {(hubStep === 'mode' || hubStep === 'city') && <div className="buzz-carousel-arrows">{[-1,1].map(dir => <button key={dir} type="button" aria-label={dir < 0 ? 'Précédent' : 'Suivant'} onClick={e => {const list=e.currentTarget.closest('.hub-shell')?.querySelector('.buzz-swipe');if(list) list.scrollBy({left:dir*list.clientWidth*.8,behavior:'smooth'});}}>{dir < 0 ? '‹' : '›'}</button>)}</div>}
        <div className="hub-body buzz-step-body" hidden={hubStep !== 'track' && hubStep !== 'setup'}>
          <div className="hub-col" style={{display:hubStep === 'setup' ? undefined : 'none'}} hidden={hubStep !== 'setup'}>
            {/* GT / ACC / Forza Preview Banner + Real SVG Minimap */}
            <div className="hub-banner-card">
              <img src={bannerUrl} alt={activeCity.name} className="hub-banner-img" />
              <div className="hub-banner-minimap">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <path d={miniSvg.path} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="7" strokeLinejoin="round" />
                  <path d={miniSvg.path} fill="none" stroke="#facc15" strokeWidth="3.2" strokeLinejoin="round" />
                  <circle cx={miniSvg.startX} cy={miniSvg.startY} r="4" fill="#ff007a" stroke="#fff" strokeWidth="1.2" />
                </svg>
                {hubCategory === 'cities' && (
                  <div className="hub-mini-meta">
                    {(activeUrban.approxLengthM / 1000).toFixed(2)} km · {activeUrban.turns} vir.
                  </div>
                )}
              </div>
            </div>

            {/* Pre-Race Driving Setup (Boîte, Direction assistée, Aide drift, Qualité écran) */}
            <section className="hub-section-box">
              <div className="hub-section-head">
                <span>Réglages avant le départ</span>
                <span>{GRAPHICS_META[meta.graphics].label}</span>
              </div>
              <div className="hub-setup-grid">
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Boîte de vitesse</span>
                  <div className="hub-seg">
                    <button type="button" className={`hub-chip${controlsCfg.transmission === 'auto' ? ' active' : ''}`} onClick={() => updateControls({ transmission: 'auto' })}>
                      Automatique
                    </button>
                    <button type="button" className={`hub-chip${controlsCfg.transmission === 'manual' ? ' active' : ''}`} onClick={() => updateControls({ transmission: 'manual' })}>
                      Manuelle
                    </button>
                  </div>
                </div>
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Direction assistée</span>
                  <div className="hub-seg">
                    <button type="button" className={`hub-chip${controlsCfg.steeringAssist ? ' active' : ''}`} onClick={() => updateControls({ steeringAssist: true })}>
                      Assistée
                    </button>
                    <button type="button" className={`hub-chip${!controlsCfg.steeringAssist ? ' active' : ''}`} onClick={() => updateControls({ steeringAssist: false })}>
                      Non assistée
                    </button>
                  </div>
                </div>
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Aide au drift</span>
                  <div className="hub-seg">
                    <button type="button" className={`hub-chip${controlsCfg.driftAssist ? ' active' : ''}`} onClick={() => updateControls({ driftAssist: true })}>
                      Activée
                    </button>
                    <button type="button" className={`hub-chip${!controlsCfg.driftAssist ? ' active' : ''}`} onClick={() => updateControls({ driftAssist: false })}>
                      Désactivée
                    </button>
                  </div>
                </div>
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Qualité affichage (Smartphone / PC)</span>
                  <div className="hub-seg">
                    {(['auto', 'low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((g) => (
                      <button key={g} type="button" className={`hub-chip${meta.graphics === g ? ' active' : ''}`} onClick={() => updateMeta({ graphics: g })}>
                        {GRAPHICS_META[g].label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Quick ambiance & difficulty */}
            <section className="hub-section-box">
              <div className="hub-section-head">
                <span>Difficulté IA &amp; Ambiance</span>
                <span>{DIFFICULTY_META[meta.difficulty].label}</span>
              </div>
              <div className="hub-chip-grid">
                {(['easy', 'normal', 'hard', 'expert'] as DifficultyLevel[]).map((d) => (
                  <button key={d} type="button" className={`hub-chip${meta.difficulty === d ? ' active' : ''}`} onClick={() => updateMeta({ difficulty: d })}>
                    {DIFFICULTY_META[d].label}
                  </button>
                ))}
                {(['auto', 'sunrise', 'day', 'sunset', 'night'] as TimeOfDay[]).map((t) => (
                  <button key={t} type="button" className={`hub-chip${meta.timeOfDay === t ? ' active' : ''}`} onClick={() => updateMeta({ timeOfDay: t })}>
                    {TIME_META[t]}
                  </button>
                ))}
                {(['clear', 'rain', 'fog', 'aurora'] as WeatherMode[]).map((w) => (
                  <button key={w} type="button" className={`hub-chip${meta.weather === w ? ' active' : ''}`} onClick={() => updateMeta({ weather: w })}>
                    {WEATHER_META[w]}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <div className="hub-col" style={{display:hubStep === 'track' ? undefined : 'none'}} hidden={hubStep !== 'track'}>
            {hubCategory === 'cities' ? (
              <>
                <section className="hub-section-box">
                  <div className="hub-section-head">
                    <span>{activeCity.name} — Entraînement &amp; 5 Parcours</span>
                    <span>{activeCity.landmarkName}</span>
                  </div>
                  <div className="hub-circuit-list">
                    {cityRoutes.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        className={`ws-car-card${activeUrban.id === u.id ? ' active' : ''}`}
                        style={{ padding: '8px 11px' }}
                        onClick={() => {
                          setSelectedUrbanId(u.id);
                          setSelectedLevel(u.trackLevel);
                        }}

                      >
                        <div style={{ textAlign: 'left' }}>
                          <div style={{ fontSize: 11, fontWeight: 900, color: '#0f172a' }}>{u.name}</div>
                          <div style={{ fontSize: 10, fontWeight: 700, color: '#475569' }}>
                            {(u.approxLengthM / 1000).toFixed(2)} km · {u.turns} virages · {u.difficultyLabel}
                          </div>
                        </div>
                        <div className="ws-car-hp">#{u.trackLevel}</div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            ) : (
              <section className="hub-section-box" style={{ flex: 1 }}>
                <div className="hub-section-head">
                  <span>Circuits ({TOTAL_CAR_CIRCUITS})</span>
                  <span>#{effectiveLevel}</span>
                </div>
                <div style={{ padding: '8px 10px 4px' }}>
                  <input
                    type="text"
                    value={circuitQuery}
                    onChange={(e) => setCircuitQuery(e.target.value)}
                    placeholder="Rechercher un circuit ou n° (1-500)..."
                    style={{
                      width: '100%',
                      height: 34,
                      padding: '0 10px',
                      borderRadius: 3,
                      background: '#0f172a',
                      border: '1px solid rgba(255,255,255,0.28)',
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                  />
                </div>
                <div className="hub-circuit-list">
                  {filteredCircuits.map((c) => (
                    <button
                      key={c.index}
                      type="button"
                      className={`ws-car-card${selectedLevel === c.index ? ' active' : ''}`}
                      style={{ padding: '7px 10px' }}
                      onClick={() => {
                        setSelectedLevel(c.index);
                        if (mpRoom && mpRoom.hostId === mpRoom.playerId) {
                          mpClientRef.current?.setTrack(c.index);
                        }
                      }}
                    >
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: 11, fontWeight: 900, color: '#0f172a' }}>{c.name}</div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: '#475569' }}>
                          {c.styleLabel} · {(c.approxLengthM / 1000).toFixed(2)} km
                        </div>
                      </div>
                      <div className="ws-car-hp">#{c.index}</div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        {(hubStep === 'track' || hubStep === 'setup') && <div className="hub-footer">
          <div className="hub-summary"><div className="hub-summary-main">{freeChoice ? activeCity.name + ' · Libre' : hubCategory === 'cities' ? activeUrban.name : trackSpec.name}</div></div>
          <button type="button" className="hub-btn-primary" onClick={() => enterGarage()}>{'Lancer la course →'}</button>
        </div>}
      </div>
    );
  }

  if (phase === 'garage') {
    const paintHex = garage.customPaint ?? PAINT_PALETTE[garage.paintIdx].hex;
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
      <div className={`race-garage-shell buzz-premium-garage${panelOpen && liftReady ? '' : ' panel-hidden'}`}>
        {panelOpen && liftReady && !garageDeparting && (
        <aside className="race-garage-panel buzz-top-workshop" style={{position:"absolute",top:12,left:"50%",right:"auto",bottom:"auto",transform:"translateX(-50%)",width:"min(76vw,850px)",maxWidth:"none",maxHeight:"48vh",zIndex:90,display:"flex",flexDirection:"column",overflow:"hidden"}}>
          <button type="button" className="buzz-close-panel" onClick={() => finishStyle(false)}>✕ Fermer</button>
          <div className="buzz-compact-selects" style={{width:'100%'}}><div style={{display:'flex',touchAction:'pan-y',gap:8,justifyContent:'center',alignItems:'flex-start',padding:5,height:105}} aria-label="Catégories de personnalisation" onPointerDown={e=>{wheelTouch.current=e.clientX;wheelDragging.current=true;wheelMoved.current=false;}} onPointerMove={e=>{if(!wheelDragging.current)return;const dx=e.clientX-wheelTouch.current;if(Math.abs(dx)>36){wheelMoved.current=true;const steps=Math.trunc(dx/36);wheelTouch.current+=steps*36;setPartWheelIndex(i=>((i-steps)%6+6)%6);}}} onPointerUp={()=>{wheelDragging.current=false;}} onPointerCancel={()=>{wheelDragging.current=false;}} onPointerLeave={()=>{wheelDragging.current=false;}} onClickCapture={e=>{if(wheelMoved.current){e.preventDefault();e.stopPropagation();wheelMoved.current=false;}}} onWheel={e=>{e.stopPropagation();setPartWheelIndex(i=>(i+((e.deltaY||e.deltaX)>0?1:-1)+6)%6);}}><button className="buzz-car-arrow" type="button" aria-label="Précédent" onClick={()=>setPartWheelIndex(i=>(i+5)%6)}>‹</button>{[-2,-1,0,1,2].map(offset=>[['Carrosserie','Carrosserie','🚘'],['Jantes et pneus','Jantes et pneus','🛞'],['Peinture','Peinture','🎨'],['mechanical','Moteur','⚙️'],['Décorations','Vinyles','🏁'],['Néons','Néons','💡']][(partWheelIndex+offset+6)%6]).map(([v,label,icon],i)=>{const active=v==='mechanical'?tab==='workshop':tab==='style'&&styleCategory.startsWith(v+':');return <button key={v} type="button" title={label} aria-pressed={active} onClick={()=>{setPartWheelIndex((partWheelIndex+i-2+6)%6);if(v==='mechanical'){setTab('workshop');setStyleCategory('');setHoodOpen(false);setTrunkOpen(true);setPartFocus(f=>({angle:0.45,seq:f.seq+1,kind:"engine"}));}else{setTab('style');setHoodOpen(false);setTrunkOpen(false);if(v==='Jantes et pneus')setPartFocus(f=>({angle:1.48,seq:f.seq+1}));setStyleCategory(v+':'+(v==='Carrosserie'?'front':v==='Jantes et pneus'?'9':v==='Peinture'?'8':v==='Décorations'?'5':''));}}} style={{flex:'0 1 105px',minWidth:0,transform:`translateY(${(2-Math.abs(i-2))*12}px) scale(${1-Math.abs(i-2)*.13})`,transition:'transform .18s ease-out',background:'#111c29',color:'white',border:active?'2px solid #38bdf8':'1px solid #405065',borderRadius:18,padding:4,fontSize:10}}><span aria-hidden="true" style={{display:'flex',height:53,alignItems:'center',justifyContent:'center',fontSize:38,filter:"drop-shadow(0 3px 3px #0009)",background:'linear-gradient(145deg,#29435b,#101a27)',borderRadius:4}}><GarageCategoryIcon category={v} fallback={icon}/></span><span style={{display:'block',lineHeight:'12px',whiteSpace:'normal',overflowWrap:'anywhere'}}>{label}</span></button>})}<button className="buzz-car-arrow" type="button" aria-label="Suivant" onClick={()=>setPartWheelIndex(i=>(i+1)%6)}>›</button></div>
          {tab==='style' && <div style={{display:'flex',justifyContent:'center',gap:9,overflowX:'auto',padding:'8px 4px'}}>{(styleCategory.startsWith('Carrosserie:') ? Object.keys(PARTS).map(k=>[k,({spoiler:'Aileron',front:'Avant',rear:'Arrière',hood:'Capot',skirt:'Bas de caisse',lights:'Phares',fenders:'Ailes',mirrors:'Rétros',taillights:'Feux arrière'} as Record<string,string>)[k]]) : styleCategory.startsWith('Jantes') ? [['9','Jantes'],['6','Diamètre'],['7','Pneus']] : styleCategory.startsWith('Peinture') ? [['8','Peinture'],['10','Vitres / jantes']] : []).map(([k,label])=><button key={k} type="button" aria-pressed={styleCategory.endsWith(':'+k)} onClick={()=>{setStyleCategory(styleCategory.split(':')[0]+':'+k);setPartFocus(f=>({angle:['front','hood','lights'].includes(k)?2.65:['rear','spoiler','taillights'].includes(k)?0.45:1.48,seq:f.seq+1,kind:k}));}} style={{flex:'0 0 64px',minWidth:0,border:0,background:'transparent',color:'white',fontSize:10,display:'flex',flexDirection:'column',alignItems:'center',gap:4}}><span style={{width:40,height:40,borderRadius:'50%',overflow:'hidden',display:'grid',placeItems:'center',background:'linear-gradient(145deg,#345675,#101a27)',border:styleCategory.endsWith(':'+k)?'2px solid #38bdf8':'1px solid #52647a',fontSize:22}}><GarageCategoryIcon category={k} fallback={({front:'🚘',rear:'🚗',hood:'🏎️',spoiler:'🏁',skirt:'🔧',lights:'💡',fenders:'🛠️',mirrors:'🪞',taillights:'🔴','9':'🛞','6':'📏','7':'🛞','8':'🎨','10':'✨'} as Record<string,string>)[k]||'🔧'}/></span>{label}</button>)}</div>}</div>
          <div className="ws-scroll" style={{minHeight:0,overflowY:"auto",flex:"1 1 auto"}}>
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
                  Ouvrir le Showroom ({UPLOADED_CAR_CATALOG.length} voitures)
                </button>

                <div className="ws-car-list">
                  {UPLOADED_CAR_CATALOG.map((car) => {
                    const selected = car.id === garage.modelKey;
                    const unlocked = garage.unlockedCars.includes(car.id);
                    return (
                      <button
                        key={car.id}
                        type="button"
                        disabled={!unlocked}
                        className={`ws-car-card${selected ? ' active' : ''}`}
                        style={{ opacity: unlocked ? 1 : 0.55, cursor: unlocked ? 'pointer' : 'not-allowed', padding: '6px 9px' }}
                        onClick={() => { if (!unlocked) return; const request=++carSelectionRequest.current; void prepareSuppliedCar(car.id).then(ok=>{if(ok && request===carSelectionRequest.current) updateGarage({modelKey:car.id,paintIdx:car.defaultPaintIdx,spoiler:'none',kit:'stock'});}); }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                          {car.previewImage && (
                            <img
                              src={car.previewImage}
                              alt={car.label}
                              style={{ width: 52, height: 32, objectFit: 'cover', borderRadius: 2, flexShrink: 0, background: '#0f172a' }}
                            />
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div className="ws-car-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {unlocked ? '' : '🔒 '}{car.label}
                            </div>
                            <div className="ws-car-meta">{car.category} · {car.drivetrain}</div>
                          </div>
                        </div>
                        <div className="ws-car-hp">{unlocked ? `${car.powerHp} ch` : '🔒'}</div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {tab === 'style' && (<>

{styleCategory==="Néons:" && <WorkshopCarousel>{[0,0x00aaff,0xff0044,0x00ff88,0x9933ff,0xffffff].map(hex=><button key={hex} type="button" className={`ws-choice${garage.neonHex===hex?" active":""}`} onClick={()=>updateGarage({neonHex:hex})}><span style={{display:"block",height:20,background:hex?`#${hex.toString(16).padStart(6,"0")}`:"#222"}}/>{hex?"Néon":"Éteint"}</button>)}</WorkshopCarousel>}
{styleCategory.startsWith("Carrosserie:") && <div className="buzz-part-options">{PARTS[styleCategory.split(':')[1]] && <PartsDropdown title={styleCategory.split(':')[1]}><button type="button" className="ws-choice" onClick={()=>updateGarage({customParts:{...garage.customParts,[styleCategory.split(':')[1]]:''}})}>Origine</button>{PARTS[styleCategory.split(':')[1]].map((part,i)=><button type="button" key={i} className={`ws-choice${garage.customParts?.[styleCategory.split(':')[1]]===String(i)?' active':''}`} onClick={()=>updateGarage({customParts:{...garage.customParts,[styleCategory.split(':')[1]]:String(i)},...(styleCategory==='Carrosserie:spoiler'?{spoiler:'none' as const}:{})})}><PartThumb part={part}/>{part.label}</button>)}</PartsDropdown>}</div>}
{styleCategory.startsWith("Décorations:") && (<> {styleCategory==="Décorations:5" && (<div className="buzz-part-options"><strong>Autocollants & Déco</strong>
                  <WorkshopCarousel>
                    <button type="button" className="ws-choice" onClick={()=>updateGarage({vinylId:undefined,livery:'none'})}>Sans vinyle</button>
                    {VINYLS.map((id,i)=><button type="button" key={id} className={`ws-choice${garage.vinylId===id?' active':''}`} onClick={()=>{updateGarage({vinylId:id,livery:'none'});setPartFocus(f=>({angle:1.48,seq:f.seq+1}));}}><img src={vinylUrl(id)} alt={`Vinyle ${i+1}`} style={{width:78,height:40,objectFit:'contain',background:'#52616d'}}/>Vinyle {i+1}</button>)}
                  </WorkshopCarousel>
                </div>)}</>) }
{styleCategory.startsWith("Jantes et pneus:") && (<> {styleCategory==="Jantes et pneus:6" && (<div className="buzz-part-options"><strong>Taille des roues</strong>
                  <WorkshopCarousel>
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
                  </WorkshopCarousel>
                </div>)}{styleCategory==="Jantes et pneus:7" && (<div className="buzz-part-options"><strong>Largeur des pneus</strong>
                  <WorkshopCarousel>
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
                  </WorkshopCarousel>
                </div>)}{styleCategory==="Jantes et pneus:9" && (<div className="buzz-part-options"><strong>Jantes</strong>                <PartsDropdown title="Jantes et roues"><button className="ws-choice" onClick={()=>updateGarage({customParts:{...garage.customParts,rim:""}})}>Origine</button>{RIMS.map((part,i)=><button key={i} className={`ws-choice${garage.customParts?.rim===String(i)?" active":""}`} onClick={()=>updateGarage({customParts:{...garage.customParts,rim:String(i)}})}><PartThumb part={part}/>{part.label}</button>)}</PartsDropdown>
</div>)}</>) }
{styleCategory.startsWith("Peinture:") && (<> {styleCategory==="Peinture:8" && (<div className="buzz-part-options"><strong>Peinture</strong><label style={{display:"flex",alignItems:"center",gap:8}}>Couleur libre <input type="color" value={`#${paintHex.toString(16).padStart(6,"0")}`} onChange={e=>updateGarage({customPaint:parseInt(e.target.value.slice(1),16)})}/></label>                <FinishPicker value={garage.finish} onChange={(finish) => updateGarage({ finish })} />
                <ColorSamples
                  label="Peinture carrosserie"
                  options={PAINT_PALETTE}
                  value={paintHex}
                  onChange={(hex) => {
                    const idx = PAINT_PALETTE.findIndex((p) => p.hex === hex);
                    if (idx >= 0) updateGarage({ paintIdx: idx, customPaint: undefined });
                  }}
                />
</div>)}{styleCategory==="Peinture:10" && (<div className="buzz-part-options"><strong>Couleurs et vitres</strong>                <ColorSamples
                  label="Couleur des jantes"
                  options={RIM_PALETTE}
                  value={rimHex}
                  onChange={(hex) => {
                    const idx = RIM_PALETTE.findIndex((p) => p.hex === hex);
                    if (idx >= 0) updateGarage({ rimIdx: idx });
                  }}
                />
                <ColorSamples label="Teinte vitres" options={GLASS_TINTS} value={garage.glassTint} onChange={(glassTint) => updateGarage({ glassTint })} />
                <ColorSamples
                  label="Flamme NOS"
                  options={FLAME_PALETTE}
                  value={FLAME_PALETTE[garage.flameIdx].hex}
                  onChange={(hex) => {
                    const idx = FLAME_PALETTE.findIndex((p) => p.hex === hex);
                    if (idx >= 0) updateGarage({ flameIdx: idx });
                  }}
                />
</div>)}</>) }
</>)}

            {tab === 'workshop' && (
              <>
                <div className="buzz-mechanical-controls">
                  <details open><summary>Suspension • hauteur de caisse</summary><label>Hauteur : {Math.round(garage.rideHeight*1000)} mm<input type="range" min={-0.08} max={0.12} step={0.005} value={garage.rideHeight} onChange={e=>updateGarage({rideHeight:Number(e.target.value)})}/></label><button className="ws-choice" onClick={()=>updateGarage({rideHeight:0})}>Origine</button></details>
                  <details><summary>Freins</summary><div className="ws-grid-2">{['Origine','Sport','Compétition','Carbone'].map((name,i)=><button key={name} className={`ws-choice${garage.brakeTier===i?' active':''}`} onClick={()=>{updateGarage({brakeTier:i});setPartFocus(f=>({angle:1.48,seq:f.seq+1}));}}>{name}</button>)}</div><label>Répartition avant : {garage.brakeBias}%<input type="range" min={45} max={75} value={garage.brakeBias} onChange={e=>updateGarage({brakeBias:Number(e.target.value)})}/></label><label><input type="checkbox" checked={garage.absEnabled} onChange={e=>updateGarage({absEnabled:e.target.checked})}/> ABS</label></details>
                  <details><summary>Compartiments mécaniques</summary><button className="ws-choice" onClick={()=>{setHoodOpen(v=>!v);setTrunkOpen(false);setPartFocus(f=>({angle:2.65,seq:f.seq+1}));}}>{hoodOpen?'Fermer':'Ouvrir'} le capot</button><button className="ws-choice" onClick={()=>{setTrunkOpen(v=>!v);setHoodOpen(false);setPartFocus(f=>({angle:0.45,seq:f.seq+1}));}}>{trunkOpen?'Fermer':'Ouvrir'} le compartiment arrière</button></details>
                </div>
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

                {/* Atelier Réparation Carrosserie (rayures, bosses & remise à neuf showroom!) */}
                <div className="ws-upgrade-card" style={{ borderColor: activeCarDamagePct > 0 ? '#f59e0b' : 'rgba(16,185,129,0.45)', background: activeCarDamagePct > 0 ? 'rgba(120,53,15,0.28)' : 'rgba(6,78,59,0.22)' }}>
                  <div className="ws-upgrade-info">
                    <div className="ws-upgrade-title">Réparation carrosserie</div>
                    <div style={{ fontSize: 10, color: activeCarDamagePct > 0 ? '#fcd34d' : '#6ee7b7' }}>
                      {activeCarDamagePct > 0
                        ? `État : ${100 - activeCarDamagePct}% (${activeCarDamagePct}% rayures / bosses)`
                        : 'État : 100% — Peinture showroom intacte'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ws-buy-btn"
                    disabled={activeCarDamagePct <= 0}
                    style={{ background: activeCarDamagePct > 0 ? '#f59e0b' : '#059669', color: '#0f172a' }}
                    onClick={repairActiveCar}
                  >
                    {activeCarDamagePct > 0 ? `RÉPARER (${repairCost} CR)` : 'NEUF ✓'}
                  </button>
                </div>

                <details className="ws-field buzz-part" open><summary><span>⚙️</span> Bloc moteur (coffre arrière ouvert)</summary>
                  <div className="ws-grid-2">
                    {ENGINE_BLOCKS.map((eb) => (
                      <button
                        key={eb.id}
                        type="button"
                        className={`ws-choice${garage.engineBlock === eb.id ? ' active' : ''}`}
                        onClick={() => {
                          setTrunkOpen(true);
                          updateGarage({ engineBlock: eb.id });
                        }}
                        title={eb.desc}
                      >
                        {eb.label}
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ws-field buzz-part" open><summary><span>💨</span> Turbo / Compresseur</summary>
                  <div className="ws-grid-2">
                    {TURBO_OPTIONS.map((tb) => (
                      <button
                        key={tb.id}
                        type="button"
                        className={`ws-choice${garage.turbo === tb.id ? ' active' : ''}`}
                        onClick={() => {
                          setTrunkOpen(true);
                          updateGarage({ turbo: tb.id });
                        }}
                        title={tb.desc}
                      >
                        {tb.label}
                      </button>
                    ))}
                  </div>
                </details>

                <details className="ws-field buzz-part"><summary><span>🔩</span> Filtre à air</summary>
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

                <WorkshopCarousel>{(['auto','manual'] as const).map(mode=><button key={mode} type="button" className={`ws-choice${controlsCfg.transmission===mode?' active':''}`} onClick={()=>updateControls({transmission:mode})}>{mode==='auto'?'Boîte auto':'Boîte manuelle'}</button>)}</WorkshopCarousel>
                {upgradeItems.map((u) => {
                  const tier = garage[u.key];
                  const cost = upgradeCost(tier);
                  const maxed = tier >= 3;
                  const canAfford = garage.credits >= cost;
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
                        disabled={maxed || !canAfford}
                        onClick={() => buyUpgrade(u.key)}
                      >
                        {maxed ? 'MAX' : `${cost} CR`}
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
                  <div className="ws-field-label">Mode de course BUZZ Racing</div>
                  <div className="ws-grid-3">
                    {(['race', 'drift', 'drag', 'timetrial', 'freeroam', 'checkpoints'] as RaceMode[]).map((m) => (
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
                  <div className="ws-grid-3">
                    {(['auto', 'sunrise', 'day', 'sunset', 'night'] as TimeOfDay[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`ws-choice${meta.timeOfDay === t ? ' active' : ''}`}
                        onClick={() => updateMeta({ timeOfDay: t })}
                      >
                        {TIME_META[t]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ws-field">
                  <div className="ws-field-label">Météo</div>
                  <div className="ws-grid-2">
                    {(['clear', 'rain', 'fog', 'aurora'] as WeatherMode[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        className={`ws-choice${meta.weather === w ? ' active' : ''}`}
                        onClick={() => updateMeta({ weather: w })}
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
                      placeholder="Rechercher ou n° (1-500)..."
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
                      ['all', `Tous (${TOTAL_CAR_CIRCUITS})`],
                      ['circuit', `Racing (${circuitCounts.circuit})`],
                      ['speed', `Vitesse (${circuitCounts.speed})`],
                      ['drift', `Drift (${circuitCounts.drift})`],
                      ['city_gp', `Ville (${circuitCounts.city_gp})`],
                      ['touge', `Touge (${circuitCounts.touge})`],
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
                          <div style={{ fontSize: 11, fontWeight: 900, color: '#0f172a' }}>{c.name}</div>
                          <div style={{ fontSize: 10, fontWeight: 700, color: '#475569' }}>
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
            {(tab === "style" || tab === "workshop") ? <div className="buzz-preview-actions"><button type="button" onClick={()=>finishStyle(false)}>Annuler</button><button type="button" onClick={()=>finishStyle(true)}>Valider</button></div> : <button
              type="button"
              className="ws-launch-btn"
              onClick={() => {
                setMpRaceActive(false);
                if (routeReady) setGarageDeparting(true); else { setHubStep('mode'); setPhase('hub'); }
              }}
            >
              {routeReady ? "Lancer la course solo" : "Choisir ma course →"}
            </button>}
          </div>
        </aside>
        )}

        <div className="race-garage-stage">
          <RaceGaragePreview
            paused={paused}
            resolution={resolution}
            onResolution={setResolution}
            partFocus={partFocus}
            customParts={garage.customParts}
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
            rideHeight={garage.rideHeight}
            hoodOpen={hoodOpen}
            trunkOpen={trunkOpen}
            engineBlock={garage.engineBlock}
            turbo={garage.turbo}
            airFilter={garage.airFilter}
            livery={garage.livery}
            vinylId={garage.vinylId}
            wheelScale={garage.wheelScale}
            tireWidthScale={garage.tireWidthScale}
            frontBumper={garage.frontBumper}
            rearBumper={garage.rearBumper}
            mirrorStyle={garage.mirrorStyle}
            damagePct={activeCarDamagePct}
            departing={garageDeparting}
            skipEntry={garageVisited}
            onEntryComplete={() => setGarageVisited(true)}
            workshop={vehicleConfirmed && !garageDeparting}
            onWorkshopReady={() => {setLiftReady(true);}}
            onDepartureComplete={() => setPhase("race")}
          />

          {!routeReady && !vehicleConfirmed && garageVisited && <div style={{position:'absolute',top:12,left:'50%',transform:'translateX(-50%)',width:'min(76vw,850px)',zIndex:80,pointerEvents:'auto',touchAction:'none',userSelect:'none'}} onMouseLeave={()=>setCarPreviewId(null)}>
            <div style={{display:'flex',touchAction:'pan-y',gap:5,justifyContent:'center',alignItems:'flex-start',padding:5,height:105}} aria-label="Sélection des véhicules" onPointerDown={e=>{wheelTouch.current=e.clientX;wheelDragging.current=true;wheelMoved.current=false;}} onPointerMove={e=>{if(!wheelDragging.current)return;const dx=e.clientX-wheelTouch.current;if(Math.abs(dx)>18){wheelMoved.current=true;const steps=Math.trunc(dx/18);wheelTouch.current+=steps*18;setWheelIndex(i=>((i-steps)%wheelCars.length+wheelCars.length)%wheelCars.length);}}} onPointerUp={()=>{wheelDragging.current=false;}} onPointerCancel={()=>{wheelDragging.current=false;}} onPointerLeave={()=>{wheelDragging.current=false;}} onClickCapture={e=>{if(wheelMoved.current){e.preventDefault();e.stopPropagation();wheelMoved.current=false;}}} onWheel={e=>{e.stopPropagation();setWheelIndex(i=>(i+((e.deltaY||e.deltaX)>0?1:-1)+wheelCars.length)%wheelCars.length);}}><button className="buzz-car-arrow" aria-label="Voiture précédente" type="button" onClick={()=>setWheelIndex(i=>(i-1+wheelCars.length)%wheelCars.length)}>‹</button>{[-2,-1,0,1,2].map((offset)=>wheelCars[(wheelIndex+offset+wheelCars.length)%wheelCars.length]).map((car,i)=><button key={car.id} type="button" aria-pressed={garage.modelKey===car.id} onMouseEnter={()=>setCarPreviewId(car.id)} onFocus={()=>{if(!window.matchMedia('(hover: none)').matches)setCarPreviewId(car.id);}} onBlur={()=>setCarPreviewId(null)} onClick={e=>{setWheelIndex(wheelCars.findIndex(c=>c.id===car.id));const request=++carSelectionRequest.current;setCarPreviewId(null);void prepareSuppliedCar(car.id).then(ok=>{if(ok && request===carSelectionRequest.current)updateGarage({modelKey:car.id,paintIdx:car.defaultPaintIdx,spoiler:'none',kit:'stock'});});}} style={{flex:'0 1 105px',minWidth:0,transform:`translateY(${(2-Math.abs(i-2))*12}px) scale(${1-Math.abs(i-2)*.13})`,transition:'transform .09s',background:'#111c29',color:'white',border:garage.modelKey===car.id?'2px solid #38bdf8':'1px solid #405065',borderRadius:18,padding:4,fontSize:10}}><img draggable={false} src={UPLOADED_CAR_IMAGES[car.id]} alt="" style={{width:"100%",height:53,objectFit:'cover',borderRadius:4}}/>{car.label}</button>)}<button className="buzz-car-arrow" aria-label="Voiture suivante" type="button" onClick={()=>setWheelIndex(i=>(i+1)%wheelCars.length)}>›</button></div>
            <div aria-hidden={!carPreview} style={{position:'absolute',top:'100%',left:'50%',transform:`translateX(-50%) scale(${carPreview?1:.94})`,opacity:carPreview?1:0,transition:'opacity 160ms ease, transform 160ms ease',pointerEvents:'none',width:'min(300px,65vw)',background:'#101a27',border:'1px solid #38bdf8',borderRadius:10,padding:7,color:'white',textAlign:'center',boxShadow:'0 8px 24px #0009'}}>{carPreview && <><img src={UPLOADED_CAR_IMAGES[carPreview.id]} alt={carPreview.label} style={{width:'100%',height:'auto',maxHeight:'24vh',objectFit:'contain',borderRadius:6}}/><div style={{fontSize:13,fontWeight:700}}>{carPreview.label}</div></>}</div>
          </div>}
          <nav className="buzz-garage-icons buzz-top-icons" aria-label="Garage">
            {([{id:'cars',icon:'🚘',label:'Voitures'},{id:'style',icon:'🎨',label:'Style'},{id:'workshop',icon:'🔧',label:'Atelier'},{id:'race',icon:'⚙',label:'Réglages'},{id:'multi',icon:'♟',label:'Multi'}] as const).filter(item => !(routeReady || vehicleConfirmed) ? false : liftReady && !garageDeparting && !panelOpen && (item.id === 'style' || item.id === 'workshop')).map(item => <button key={item.id} type="button" title={item.label} aria-label={item.label} aria-pressed={panelOpen && tab === item.id} onClick={() => {if(item.id === 'cars'){setShowroomOpen(true);return;} if(item.id==='style'){if(panelOpen && tab==='style')finishStyle(false);else openStyle();return;} if(styleBaseline.current){saveGarageConfig(garage);styleBaseline.current=null;}setPanelOpen(!(panelOpen && tab === item.id));setTab(item.id);}}>{item.icon}</button>)}
          </nav>
          <div style={{position:'absolute',bottom:12,right:12,zIndex:50}}>
            {!panelOpen && (!routeReady || liftReady) && !garageDeparting && (
              <button
                type="button"
                className="ws-launch-btn"
                style={{ width: 'auto', minHeight: 32, padding: '0 12px', pointerEvents: 'auto', background:'#ed8b19', color:'#171717', fontSize:12 }}
                onClick={() => {if(routeReady){setMpRaceActive(false);setGarageDeparting(true);}else if(!vehicleConfirmed){setCarPreviewId(null);setVehicleConfirmed(true);setLiftReady(true);openStyle();}else{setGarageVisited(true);setHubStep('mode');setPhase('hub');}}}
              >
                {routeReady ? 'Lancer la course' : vehicleConfirmed ? 'Choisir ma course →' : 'Choisir ce véhicule'}
              </button>
            )}
          </div>
        </div>

        {showroomOpen && !routeReady && (
          <CarShowroomGrid
            cars={UPLOADED_CAR_CATALOG}
            selectedCarId={garage.modelKey}
            unlockedIds={garage.unlockedCars}
            credits={garage.credits}
            points={meta.championshipPoints}
            onSelect={(car) => {
              const request = ++carSelectionRequest.current;
              void prepareSuppliedCar(car.id).then(ok => {
              if (!ok || request !== carSelectionRequest.current) return;
              updateGarage({
                modelKey: car.id,
                paintIdx: Math.min(PAINT_PALETTE.length - 1, car.defaultPaintIdx),
                spoiler: car.defaultSpoiler,
              });
              setShowroomOpen(false);
              });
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
    <div className="relative w-full h-full overflow-hidden bg-[#060b14] select-none">
      <div ref={containerRef} className="w-full h-full" />

      {/* ULTRA-CLEAN CORNER HUD (no bulky top banner — unobstructed circuit & realistic pedals!) */}
      <div className="race-min-hud-tl">
        <div className="race-min-pill" style={hud.isOpenCity ? {display:"none"} : undefined}>
          {hud.isOpenCity ? (
            <span>{hud.cityName} · <b>LIBRE</b></span>
          ) : (
            <span>
              POS <b>{hud.rank}/{hud.totalCars}</b> · TOUR <b>{hud.lap}/{hud.totalLaps}</b>
            </span>
          )}
        </div>
        <button
          type="button"
          className="race-min-icon-btn"
          aria-label="Pause"
          onClick={() => setLocalPaused((p) => !p)}
        >
          ⏸
        </button>
        <button
          type="button"
          className="race-min-icon-btn"
          aria-label="Caméra"
          onClick={() => setCamView((prev) => ((prev + 1) % 4) as CamView)}
        >
          {CAM_LABELS[camView].slice(0, 3).toUpperCase()}
        </button>
      </div>

      {/* Top-right compact Speed + Gear (Manual/Auto) + NOS bar ONLY */}
      <div className="race-min-hud-tr">
        <div className="race-speed-pill">
          <div className="race-speed-top">
            <span className="race-speed-val">{Math.round(hud.speedKmh)}</span>
            <span className="race-gear-tag">
              {hud.gear === 0 ? 'R' : hud.gear}
              <small>{hud.manualMode ? 'M' : 'A'}</small>
            </span>
          </div>
          <div className="race-nos-bar">
            <div className="race-nos-fill" style={{ width: `${Math.round(hud.nos)}%` }} />
          </div>
          <div className="race-nos-lbl">NOS {Math.round(hud.nos)}%</div>
        </div>
        {hud.svgPath && (
          <div className="race-tiny-map">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <path d={hud.svgPath} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="5.5" strokeLinejoin="round" />
              {hud.rivalMaps.map(([rx, ry], i) => (
                <circle key={i} cx={rx} cy={ry} r="3.4" fill="#f97316" />
              ))}
              <circle cx={hud.playerMap[0]} cy={hud.playerMap[1]} r="4.8" fill="#38bdf8" stroke="#fff" strokeWidth="1.4" />
            </svg>
          </div>
        )}
      </div>

      {/* Live Drift Combo Badge (appears ONLY while actively drifting!) */}
      {hud.driftCombo > 15 && (
        <div className="race-drift-pop">
          <span>DRIFT +{hud.driftCombo}</span>
          <b>x{hud.driftMult}</b>
        </div>
      )}

      {/* Countdown Lights Overlay */}
      {hud.countdown >= 0 && (
        <div className="absolute inset-x-0 top-[26%] flex flex-col items-center pointer-events-none z-30">
          <div className="flex gap-2.5 bg-[#09111d]/90 border border-slate-500/40 px-4 py-2 rounded-2xl">
            {[0, 1, 2, 3, 4].map((idx) => {
              const isGo = hud.countdown === 0;
              const isRed = !isGo && idx < 4 - hud.countdown;
              return (
                <span
                  key={idx}
                  className={`w-3.5 h-3.5 rounded-full ${
                    isGo ? 'bg-emerald-400' : isRed ? 'bg-rose-500' : 'bg-slate-700'
                  }`}
                />
              );
            })}
          </div>
          <div className="mt-1.5 font-display text-5xl font-black text-white drop-shadow">
            {hud.countdown === 0 ? 'GO!' : hud.countdown}
          </div>
        </div>
      )}

      {/* Wrong-way warning */}
      {hud.wrongWay && (
        <div className="absolute top-[22%] left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-rose-600/90 text-white font-display font-extrabold text-sm tracking-wide pointer-events-none z-30">
          SENS INTERDIT
        </div>
      )}

      {/* Auto-landscape nudge when smartphone is held vertically */}
      {isPortraitMobile && !localPaused && (
        <div className="race-rotate-bar">
          <span>Tournez le téléphone en paysage pour mieux jouer</span>
          <button type="button" onClick={() => void requestLandscapeFullscreen()}>
            Paysage
          </button>
        </div>
      )}

      {/* Realistic Animated Smartphone Car Controls (Pedals, Handbrake Lever, RIGHT-hand Joystick / Wheel / Gyro, NOS, Gears, Edit Mode) */}
      {(isTouchDevice || showPcPedals) && !localPaused && (
        <MobileCarControls
          settings={controlsCfg}
          editMode={editTouchMode}
          onUpdateSettings={updateControls}
          onSteerChange={(val) => {
            inputsRef.current.analogSteer = val;
          }}
          onPedalChange={(pedal, active) => {
            const inp = inputsRef.current;
            if (pedal === 'gas') {
              inp.throttleCount = Math.max(0, inp.throttleCount + (active ? 1 : -1));
              inp.throttle = inp.throttleCount > 0;
            } else if (pedal === 'brake') {
              inp.brakeCount = Math.max(0, inp.brakeCount + (active ? 1 : -1));
              inp.brake = inp.brakeCount > 0;
            } else if (pedal === 'clutch') {
              inp.clutch = active;
            } else if (pedal === 'handbrake') {
              inp.driftCount = Math.max(0, inp.driftCount + (active ? 1 : -1));
              inp.drift = inp.driftCount > 0;
            } else if (pedal === 'nos') {
              inp.nosCount = Math.max(0, inp.nosCount + (active ? 1 : -1));
              inp.nos = inp.nosCount > 0;
            }
          }}
          onAction={(action) => {
            if (action === 'pause') setLocalPaused(true);
            else if (action === 'cam') setCamView((prev) => ((prev + 1) % 4) as CamView);
            else if (action === 'lights') setLightsOn((v) => !v);
            else if (action === 'horn') audioRef.current?.horn();
            else if (action === 'driftAssist') updateControls({ driftAssist: !controlsRef.current.driftAssist });
            else if (action === 'gearUp') handleShiftGear(1);
            else if (action === 'gearDown') handleShiftGear(-1);
          }}
          lightsOn={lightsOn}
          gyroReady={gyroReady}
          onRequestGyro={() => void chooseSteerMode('gyro')}
          onAudioUnlock={() => audioRef.current?.unlock()}
        />
      )}

      {/* Done bar when dragging mobile controls in edit mode */}
      {editTouchMode && !localPaused && (
        <div className="race-edit-bar">
          <span>Glissez chaque commande pour la placer</span>
          <button type="button" onClick={() => updateControls({ offsets: {} })}>Réinit.</button>
          <button type="button" className="done" onClick={() => setEditTouchMode(false)}>Valider</button>
        </div>
      )}

      {/* Clean Pause & Controls Modal */}
      {localPaused && (
        <div className="race-pause-backdrop">
          <div className="race-pause-modal">
            <div className="race-pause-head">
              <span>Pause &amp; Commandes</span>
              <button type="button" onClick={() => setLocalPaused(false)}>✕</button>
            </div>
            <div className="race-pause-scroll">
              <div className="race-pause-actions">
                <button type="button" className="hub-btn-primary" onClick={() => setLocalPaused(false)}>Reprendre</button>
                <button type="button" className="hub-btn-secondary" onClick={() => { setLocalPaused(false); setGarageDeparting(false); setLiftReady(false); setPanelOpen(false); setRouteReady(true); setGarageVisited(true); setPhase('garage'); }}>Garage</button>
                <button type="button" className="hub-btn-secondary" onClick={() => { setLocalPaused(false); setGarageDeparting(false); setHubStep('mode'); setPhase('hub'); }}>Courses</button>
              </div>

              <div className="hub-setup-grid">
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Boîte de vitesse</span>
                  <div className="hub-seg">
                    <button type="button" className={`hub-chip${controlsCfg.transmission === 'auto' ? ' active' : ''}`} onClick={() => updateControls({ transmission: 'auto' })}>Auto</button>
                    <button type="button" className={`hub-chip${controlsCfg.transmission === 'manual' ? ' active' : ''}`} onClick={() => updateControls({ transmission: 'manual' })}>Manuelle</button>
                  </div>
                </div>
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Direction assistée</span>
                  <div className="hub-seg">
                    <button type="button" className={`hub-chip${controlsCfg.steeringAssist ? ' active' : ''}`} onClick={() => updateControls({ steeringAssist: true })}>Assistée</button>
                    <button type="button" className={`hub-chip${!controlsCfg.steeringAssist ? ' active' : ''}`} onClick={() => updateControls({ steeringAssist: false })}>Non assistée</button>
                  </div>
                </div>
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Aide au drift / Embrayage</span>
                  <div className="hub-seg">
                    <button type="button" className={`hub-chip${controlsCfg.driftAssist ? ' active' : ''}`} onClick={() => updateControls({ driftAssist: !controlsCfg.driftAssist })}>
                      Drift: {controlsCfg.driftAssist ? 'ON' : 'OFF'}
                    </button>
                    <button type="button" className={`hub-chip${controlsCfg.clutchEnabled ? ' active' : ''}`} onClick={() => updateControls({ clutchEnabled: !controlsCfg.clutchEnabled })}>
                      Embrayage: {controlsCfg.clutchEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Disposition mobile</span>
                  <div className="hub-seg">
                    <button type="button" className={`hub-chip${controlsCfg.handedness === 'right' ? ' active' : ''}`} onClick={() => updateControls({ handedness: 'right' })}>Droitier</button>
                    <button type="button" className={`hub-chip${controlsCfg.handedness === 'left' ? ' active' : ''}`} onClick={() => updateControls({ handedness: 'left' })}>Gaucher</button>
                  </div>
                </div>
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Direction tactile</span>
                  <div className="hub-seg">
                    <button type="button" className={`hub-chip${controlsCfg.steerType === 'joystick' ? ' active' : ''}`} onClick={() => updateControls({ steerType: 'joystick' })}>Joystick</button>
                    <button type="button" className={`hub-chip${controlsCfg.steerType === 'wheel' ? ' active' : ''}`} onClick={() => updateControls({ steerType: 'wheel' })}>Volant</button>
                    <button type="button" className={`hub-chip${controlsCfg.steerType === 'gyro' ? ' active' : ''}`} onClick={() => { updateControls({ steerType: 'gyro' }); void chooseSteerMode('gyro'); }}>Gyro</button>
                  </div>
                </div>
                <div className="hub-setup-item">
                  <span className="hub-setup-lbl">Qualité affichage</span>
                  <div className="hub-seg">
                    {(['auto', 'low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((g) => (
                      <button key={g} type="button" className={`hub-chip${meta.graphics === g ? ' active' : ''}`} onClick={() => updateMeta({ graphics: g })}>
                        {GRAPHICS_META[g].label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="race-sliders-row">
                <label>
                  Taille pédales ({Math.round(controlsCfg.touchScale * 100)}%)
                  <input type="range" min={0.72} max={1.35} step={0.05} value={controlsCfg.touchScale} onChange={(e) => updateControls({ touchScale: Number(e.target.value) })} />
                </label>
                <label>
                  Transparence ({Math.round(controlsCfg.touchOpacity * 100)}%)
                  <input type="range" min={0.42} max={1.0} step={0.05} value={controlsCfg.touchOpacity} onChange={(e) => updateControls({ touchOpacity: Number(e.target.value) })} />
                </label>
              </div>

              <div className="hub-seg">
                <button type="button" className="hub-chip" onClick={() => { setLocalPaused(false); setEditTouchMode(true); setShowPcPedals(true); }}>
                  Éditer positions
                </button>
                <button type="button" className="hub-chip" onClick={() => setShowPcPedals((v) => !v)}>
                  Pédales écran: {showPcPedals ? 'ON' : 'OFF'}
                </button>
                <button type="button" className="hub-chip" onClick={() => void requestLandscapeFullscreen()}>
                  Plein écran / Paysage
                </button>
                <button type="button" className="hub-chip" onClick={() => updateControls({ ...DEFAULT_CONTROLS_SETTINGS, keys: { ...DEFAULT_CONTROLS_SETTINGS.keys }, offsets: {} })}>
                  Réinitialiser
                </button>
              </div>

              <div className="race-keybinds-grid">
                {CONTROL_ACTION_LABELS.map(({ action, label }) => (
                  <button
                    key={action}
                    type="button"
                    className={`race-key-btn${rebindingAction === action ? ' waiting' : ''}`}
                    onClick={() => setRebindingAction(action)}
                  >
                    <span>{label}</span>
                    <b>{rebindingAction === action ? 'Touche…' : formatKeyCode(controlsCfg.keys[action])}</b>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RacingGame;
