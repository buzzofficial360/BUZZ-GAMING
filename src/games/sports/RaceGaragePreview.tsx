import { applyCustomWheels, applyVinyl, applyCustomParts, applyMechanicalParts, getEngineLayout, updateCustomPaint, updateUnderGlow, type CustomParts } from './CustomParts';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createPbrMaterial } from '../../three/assetLoader';
import { isSoftwareGl } from '../../three/coreEngine';
import {
  addCarSpoiler,
  applyCarDamageVisual,
  buildSportCar,
  isSuppliedCarReady,
  prepareSuppliedCar,
  updateCarMaterialsInPlace,
  type BodyKit,
  type BumperStyle,
  type CarMesh,
  type MirrorStyle,
  type PaintFinish,
  type RimStyle,
} from '../../three/raceVehicles';
import { UPLOADED_CAR_CATALOG } from '../../three/raceSettings';
import type { AirFilterId, EngineBlockId, LiveryId, TurboId } from '../../three/raceSettings';

export interface RaceGaragePreviewProps {
  customParts?: CustomParts;
  vinylId?: string;
  partFocus?: {angle:number;seq:number};
  paused?: boolean;
  resolution?: string;
  onResolution?: (value: string) => void;
  modelKey: string;
  paintHex: number;
  rimHex: number;
  finish: PaintFinish;
  rimStyle: RimStyle;
  glassTint: number;
  neonHex: number;
  kit: BodyKit;
  spoiler: 'none' | 'sport' | 'gt';
  doorOpen: boolean;
  rideHeight?: number;
  hoodOpen: boolean;
  trunkOpen: boolean;
  engineBlock: EngineBlockId;
  turbo: TurboId;
  airFilter: AirFilterId;
  livery: LiveryId;
  wheelScale: number;
  tireWidthScale: number;
  frontBumper: BumperStyle;
  rearBumper: BumperStyle;
  mirrorStyle: MirrorStyle;
  damagePct?: number;
  onReady?: () => void;
  departing?: boolean;
  skipEntry?: boolean;
  workshop?: boolean;
  onEntryComplete?: () => void;
  onWorkshopReady?: () => void;
  onDepartureComplete?: () => void;
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      if (!child.userData.__sharedGeo) {
        child.geometry.dispose();
      }
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m.userData?.__sharedMat) {
          m.dispose();
        }
      }
    }
  });
}

function createStudioFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  // Refined dark-slate polished epoxy studio concrete
  g.fillStyle = '#242933';
  g.fillRect(0, 0, size, size);

  for (let i = 0; i < 48; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 34 + Math.random() * 110;
    const grad = g.createRadialGradient(x, y, 4, x, y, r);
    const light = Math.random() > 0.5;
    grad.addColorStop(0, light ? 'rgba(130,148,175,0.09)' : 'rgba(14,18,24,0.14)');
    grad.addColorStop(1, 'rgba(36,41,51,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = 0.02 + Math.random() * 0.04;
    g.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(8,10,14,${a})`;
    g.fillRect(x, y, 2, 2);
  }

  // Architectural tile seams
  g.strokeStyle = 'rgba(12, 16, 22, 0.55)';
  g.lineWidth = 2;
  for (let i = 0; i <= 2; i++) {
    const p = (i * size) / 2;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, size);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p);
    g.lineTo(size, p);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRibbedWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b2029';
  g.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    const grad = g.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#12161d');
    grad.addColorStop(0.28, '#262d39');
    grad.addColorStop(0.55, '#1d222c');
    grad.addColorStop(0.88, '#13171e');
    grad.addColorStop(1, '#12161d');
    g.fillStyle = grad;
    g.fillRect(x, 0, 16, 256);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0f141c';
  g.fillRect(0, 0, 1024, 256);

  // Subtle metallic frame accent bar
  const bar = g.createLinearGradient(80, 0, 944, 0);
  bar.addColorStop(0, '#0284c7');
  bar.addColorStop(0.5, '#38bdf8');
  bar.addColorStop(1, '#ff007a');
  g.fillStyle = bar;
  g.fillRect(110, 198, 804, 6);

  g.fillStyle = '#f8fafc';
  g.font = 'italic 900 92px sans-serif';
  g.textAlign = 'center';
  g.fillText('BUZZ360', 512, 126);
  g.fillStyle = '#94a3b8';
  g.font = '700 32px sans-serif';
  g.letterSpacing = '14px';
  g.fillText('MOTORSPORT ATELIER', 512, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTelemetryScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0b1220';
  g.fillRect(0, 0, 512, 320);

  g.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  g.lineWidth = 2;
  for (let y = 40; y < 300; y += 45) {
    g.beginPath();
    g.moveTo(28, y);
    g.lineTo(484, y);
    g.stroke();
  }

  // Dyno torque/power curve
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(32, 250);
  g.bezierCurveTo(140, 210, 260, 110, 468, 72);
  g.stroke();

  g.strokeStyle = '#ff007a';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(32, 210);
  g.bezierCurveTo(150, 165, 310, 145, 468, 172);
  g.stroke();

  g.fillStyle = '#e2e8f0';
  g.font = '700 22px monospace';
  g.fillText('DYNO LIVE · BUZZ360', 32, 34);
  g.fillStyle = '#38bdf8';
  g.font = '700 18px monospace';
  g.fillText('PUISSANCE  ████████', 32, 296);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 512);
  const grad = g.createRadialGradient(128, 256, 30, 128, 256, 196);
  grad.addColorStop(0, 'rgba(6, 8, 12, 0.85)');
  grad.addColorStop(0.55, 'rgba(10, 12, 18, 0.48)');
  grad.addColorStop(0.84, 'rgba(14, 18, 24, 0.14)');
  grad.addColorStop(1, 'rgba(14, 18, 24, 0)');
  g.fillStyle = grad;
  g.save();
  g.translate(128, 256);
  g.scale(0.68, 1.24);
  g.translate(-128, -256);
  g.fillRect(-100, -100, 460, 720);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildToolCabinet(scene: THREE.Scene, x: number, z: number, rotY: number) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = rotY;
  const redMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.55, roughness: 0.28 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x11151d, metalness: 0.5, roughness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 0.68), redMat);
  body.position.y = 0.62;
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  // Stainless steel butcher worktop
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.055, 0.72), chromeMat);
  top.position.y = 1.17;
  grp.add(top);

  // Chrome drawer handles
  for (let row = 0; row < 5; row++) {
    const dy = 0.24 + row * 0.18;
    for (const side of [-0.52, 0.52]) {
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.025, 0.03), chromeMat);
      pull.position.set(side, dy, 0.355);
      grp.add(pull);
    }
  }
  // Caster wheels
  for (const sx of [-0.9, 0.9]) {
    for (const sz of [-0.24, 0.24]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), darkMat);
      c.rotation.z = Math.PI / 2;
      c.position.set(sx, 0.06, sz);
      grp.add(c);
    }
  }
  scene.add(grp);
}

function buildTireRack(scene: THREE.Scene, x: number, z: number, rotY: number) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = rotY;
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x333c4a, metalness: 0.72, roughness: 0.38 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111317, metalness: 0.08, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c4, metalness: 0.88, roughness: 0.22 });

  for (const sx of [-1.05, 1.05]) {
    for (const sz of [-0.34, 0.34]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.35, 0.055), steelMat);
      post.position.set(sx, 1.175, sz);
      grp.add(post);
    }
  }
  for (const sy of [0.32, 1.25]) {
    for (const sz of [-0.24, 0.24]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.045, 0.045), steelMat);
      bar.position.set(0, sy, sz);
      grp.add(bar);
    }
    // 4 Mounted slick race tires per row
    for (let i = 0; i < 4; i++) {
      const tx = -0.69 + i * 0.46;
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.30, 22), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(tx, sy + 0.36, 0);
      tire.castShadow = true;
      grp.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 16), rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(tx, sy + 0.36, 0);
      grp.add(rim);
    }
  }
  scene.add(grp);
}

function buildTelemetryCart(scene: THREE.Scene, x: number, z: number, rotY: number, screenTex: THREE.Texture) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = rotY;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1c232f, metalness: 0.65, roughness: 0.36 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.4, roughness: 0.32 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.62), frameMat);
  base.position.y = 0.14;
  grp.add(base);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.56), frameMat);
  desk.position.y = 1.02;
  grp.add(desk);
  for (const sx of [-0.4, 0.4]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.92, 0.055), frameMat);
    leg.position.set(sx, 0.58, -0.2);
    grp.add(leg);
  }
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.62, 0.065), accentMat);
  mast.position.set(0, 1.32, -0.2);
  grp.add(mast);

  const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.68, 0.045), frameMat);
  monitor.position.set(0, 1.58, -0.15);
  grp.add(monitor);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 0.60),
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }),
  );
  screen.position.set(0, 1.58, -0.125);
  grp.add(screen);

  scene.add(grp);
}

function buildWallCabinet(scene: THREE.Scene, x: number, z: number) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.48, roughness: 0.36 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.25 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.35, 0.56), darkMat);
  box.position.y = 1.18;
  box.castShadow = true;
  box.receiveShadow = true;
  grp.add(box);
  for (const sx of [-0.08, 0.08]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.52, 0.04), trimMat);
    handle.position.set(sx, 1.24, 0.295);
    grp.add(handle);
  }
  scene.add(grp);
}

export function RaceGaragePreview(props: RaceGaragePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const deckYawRef = useRef(0);

  const sceneStateRef = useRef<{
    carAnchor: THREE.Group | null;
    currentCar: THREE.Group | null;
    carObj: CarMesh | null;
    hoodPivot: THREE.Group | null;
    trunkPivot: THREE.Group | null;
    engineBay: THREE.Group | null;
    frunkBay: THREE.Group | null;
    currentModelKey: string;
    dropY: number;
    dropVel: number;
    dropPitch: number;
    squash: number;
    ringPulse: number;
    bounced: boolean;
    targetYaw: number | null;
    rebuildCar: (dropMode: 'none' | 'car' | 'part') => void;
    triggerDrop: (height: number, pitch?: number) => void;
    updateMaterials: () => void;
    updateDamage: () => void;
    markShadowsDirty: () => void;
  }>({
    carAnchor: null,
    currentCar: null,
    carObj: null,
    hoodPivot: null,
    trunkPivot: null,
    engineBay: null,
    frunkBay: null,
    currentModelKey: '',
    dropY: 0,
    dropVel: 0,
    dropPitch: 0,
    squash: 0,
    ringPulse: 0,
    bounced: false,
    targetYaw: null,
    rebuildCar: () => {},
    triggerDrop: () => {},
    updateMaterials: () => {},
    updateDamage: () => {},
    markShadowsDirty: () => {},
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1f2633);
    scene.fog = new THREE.Fog(0x1f2633, 45, 145);

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 180);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setPixelRatio(Math.min(1.25, window.devicePixelRatio || 1));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.cursor = 'grab';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const disposables: Array<{ dispose: () => void }> = [];
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      disposables.push(t);
      return t;
    };

    // High-end car photography studio lighting rig
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x1e2530, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(5.5, 10.5, 7.2);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 8;
    key.shadow.camera.bottom = -8;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xcbe2ff, 0.95);
    fill.position.set(-7.5, 5.5, 4.5);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xeef6ff, 1.15);
    rim.position.set(-3.5, 6.5, -7.8);
    scene.add(rim);

    // 1. Sleek polished epoxy-concrete floor
    const floorTex = trackTex(createStudioFloorTexture());
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.36,
      metalness: 0.22,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 28), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z=5.5; floor.receiveShadow = true;
    scene.add(floor);

    // Circular brushed-steel showroom turntable plinth + subtle warm-white LED edge ring
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.55, 3.68, 0.045, 72),
      new THREE.MeshStandardMaterial({ color: 0x252b33, metalness: 0.65, roughness: 0.23 }),
    );
    plinth.position.y = 0.0225;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const plinthRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.62, 0.026, 10, 84),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.2 }),
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.038;
    plinthRing.visible = false;

    // Recessed LED source with a soft, texture-based light spill on the floor.
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = glowCanvas.height = 512;
    const gc = glowCanvas.getContext('2d')!;
    const grad = gc.createRadialGradient(256,256,0,256,256,256);
    for (const [stop,alpha] of [[0,0],[0.68,0],[0.76,0.12],[0.80,0.55],[0.83,0.30],[0.90,0.09],[1,0]]) {
      grad.addColorStop(stop, `rgba(0,170,255,${alpha})`);
    }
    gc.fillStyle=grad; gc.fillRect(0,0,512,512);
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(9.1,9.1),new THREE.MeshBasicMaterial({map:trackTex(new THREE.CanvasTexture(glowCanvas)),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
    spill.rotation.x=-Math.PI/2; spill.position.y=0.009; scene.add(spill);
    const ledRing = new THREE.Mesh(new THREE.TorusGeometry(3.64,0.012,8,96),new THREE.MeshBasicMaterial({color:0x9beaff,toneMapped:false}));
    ledRing.rotation.x=Math.PI/2; ledRing.position.y=0.019; scene.add(ledRing);
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2; const light=new THREE.PointLight(0x009dff,2.4,2.4,2);
      light.position.set(Math.cos(a)*3.6,0.16,Math.sin(a)*3.6); scene.add(light);
    }

    // Expanding landing pulse ring shown when a car drops onto the turntable plateau
    const impactRingMat = new THREE.MeshBasicMaterial({
      color: 0xff007a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const impactRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.05, 72), impactRingMat);
    impactRing.rotation.x = -Math.PI / 2;
    impactRing.position.y = 0.052;
    impactRing.visible = false;
    scene.add(impactRing);

    // Baked AO contact shadow directly beneath the car on top of turntable (attached to carAnchor later)
    const shadowTex = trackTex(createContactShadowTexture());
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 5.7),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.004;

    // 2. Dark slate acoustic ribbed atelier walls & illuminated vertical pillars

    const wallTex = trackTex(createRibbedWallTexture());
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.56,
      metalness: 0.32,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x2c3442,
      roughness: 0.38,
      metalness: 0.72,
    });
    const stripLedMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff, toneMapped: false });
    const cyanLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(30, 8.6, 0.35), wallMat);
    backWall.position.set(0, 4.3, -8.6);
    backWall.receiveShadow = true;
    // Real opening in the facade, not a shutter in front of a solid wall.
    for (const x of [-8.85, 8.85]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(12.3, 8.6, 0.35), wallMat);
      wing.position.set(x, 4.3, -8.6); scene.add(wing);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.4, 4.2, 0.35), wallMat);
    lintel.position.set(0, 6.5, -8.6); scene.add(lintel);
    backWall.geometry.dispose();

    // Vertical structural steel pillars with recessed glowing vertical LED light bars
    for (const bx of [-9.5, -4.8, 4.8, 9.5]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 8.6, 0.32), steelMat);
      col.position.set(bx, 4.3, -8.35);
      scene.add(col);
      const ledStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 6.8), cyanLedMat);
      ledStrip.position.set(bx, 3.8, -8.18);
      scene.add(ledStrip);
    }

    // Side atelier walls
    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 8.6, 34), wallMat);
      sideWall.position.set(side * 7.8, 4.3, 4);
      scene.add(sideWall);
      for (const bz of [-5.5, 0, 5.5]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 8.6, 0.28), steelMat);
        col.position.set(side * 7.55, 4.3, bz);
        scene.add(col);
        const led = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 5.8), stripLedMat);
        led.position.set(side * 7.39, 3.5, bz);
        led.rotation.y = -side * Math.PI / 2;
        scene.add(led);
      }
    }

    // Overhead dark studio ceiling + luminous photography LED softbox light grid!
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 34),
      new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.9 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0,7.4,3);
    scene.add(ceiling);

    // Sleek overhead softbox light hexagon/grid giving mirror-sharp reflections across the car hood & roof!
    for (const z of [-2.8, 0, 2.8]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.26), steelMat);
      rail.position.set(0, 6.4, z);
      scene.add(rail);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 0.22), stripLedMat);
      glow.rotation.x = Math.PI / 2;
      glow.position.set(0, 6.35, z);
      scene.add(glow);
    }
    for (const x of [-3.5, 3.5]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 5.9), steelMat);
      rail.position.set(x, 6.4, 0);
      scene.add(rail);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 5.7), stripLedMat);
      glow.rotation.x = Math.PI / 2;
      glow.position.set(x, 6.35, 0);
      scene.add(glow);
    }

    // Illuminated BUZZ360 Motorsport Atelier wall signage above bay door
    const signTex = trackTex(createSignLogoTexture());
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.4),
      new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }),
    );
    signBoard.position.set(0, 5.65, -8.38);
    scene.add(signBoard);

    // Animated sleek dark glass-and-aluminum sectional atelier door behind the car
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.72, roughness: 0.3 });
    const shutterGroup = new THREE.Group();
    shutterGroup.position.set(0,0,-8.35);
    const slatMat = new THREE.MeshStandardMaterial({color:0x727d89,metalness:0.88,roughness:0.28});
    for(let i=0;i<18;i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(5.35,0.235,0.13),slatMat);
      slat.position.y=0.12+i*0.24; shutterGroup.add(slat);
      const seam = new THREE.Mesh(new THREE.BoxGeometry(5.35,0.025,0.16),frameMat);
      seam.position.y=i*0.24; shutterGroup.add(seam);
    }
    const rallyArt=document.createElement('canvas'); rallyArt.width=1024; rallyArt.height=512;
    const art=rallyArt.getContext('2d')!;
    art.fillStyle='#10251e';art.fillRect(0,0,1024,512);
    for(let i=0;i<36;i++){art.strokeStyle=['#00ff79','#126c42','#b8ff35'][i%3];art.lineWidth=12+i%5*7;art.beginPath();art.moveTo((i*137)%1024-100,512);art.lineTo((i*137)%1024+250,0);art.stroke();}
    art.textAlign='center';art.lineJoin='round';art.font='italic 900 150px Impact, sans-serif';art.strokeStyle='#07130c';art.lineWidth=24;art.strokeText('GARAGE',512,210,960);art.fillStyle='#c7ff43';art.fillText('GARAGE',512,210,960);art.font='italic 900 170px Impact, sans-serif';art.strokeText('BUZZ 360',512,400,960);art.fillStyle='#00ff91';art.fillText('BUZZ 360',512,400,960);
    const rallyTex=trackTex(new THREE.CanvasTexture(rallyArt));rallyTex.colorSpace=THREE.SRGBColorSpace;
    for(const side of [-1,1]){const tag=new THREE.Mesh(new THREE.PlaneGeometry(5.33,4.29),new THREE.MeshBasicMaterial({map:rallyTex}));tag.position.set(0,2.16,side*0.095);tag.rotation.y=side<0?Math.PI:0;shutterGroup.add(tag);}
    scene.add(shutterGroup);
    const exitDoor=shutterGroup.clone(); exitDoor.position.z=19.35; scene.add(exitDoor);
    for(const x of [-7.05,7.05]) {
      const wall=new THREE.Mesh(new THREE.BoxGeometry(8.7,8.6,0.35),wallMat); wall.position.set(x,4.3,19.6); scene.add(wall);
    }
    const exitLintel=lintel.clone(); exitLintel.position.z=19.6; scene.add(exitLintel);


    const outsideLight = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 4.2),
      new THREE.MeshBasicMaterial({ color: 0xe6f2ff }),
    );
    outsideLight.position.set(0, 2.1, -8.45);
    outsideLight.geometry.dispose(); outsideLight.material.dispose();
    const road = new THREE.Mesh(new THREE.PlaneGeometry(7, 110), createPbrMaterial('asphalt', {repeatX:2,repeatY:28,normalScale:0.68,fallbackColor:0x171a1e,tint:0x202020,roughness:0.86,metalness:0.08,anisotropy:4,isAlive:()=>true}));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.012, -63.3); scene.add(road);
    const curbLed=new THREE.MeshBasicMaterial({color:0x9caab5});
    for(const x of [-3.3,3.3]) for(let z=-116;z<-9;z+=2.8){const led=new THREE.Mesh(new THREE.BoxGeometry(.13,.025,.32),curbLed);led.position.set(x,.04,z);scene.add(led);}
    for(const x of [-3.3,3.3]) for(let z=15;z<37;z+=2.8){const led=new THREE.Mesh(new THREE.BoxGeometry(.13,.025,.32),curbLed);led.position.set(x,.04,z);scene.add(led);}
    for (let z = -11; z > -118; z -= 4) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 1.8), curbLed);
      dash.position.set(0, 0.025, z); scene.add(dash);
    }

    // Exterior facade, canopy and architectural lighting, clear of the animated doorway.
    const exteriorBox = (w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      mesh.position.set(x,y,z); mesh.receiveShadow=true; scene.add(mesh); return mesh;
    };
    const cladding = new THREE.MeshStandardMaterial({color:0x222b36,metalness:0.55,roughness:0.42});
    const glazing = new THREE.MeshStandardMaterial({color:0x334d65,metalness:0.65,roughness:0.18});
    exteriorBox(12.8,0.32,2.7,0,4.65,-9.85,cladding);
    exteriorBox(12.4,0.07,0.08,0,4.45,-11.16,cyanLedMat);
    for (const side of [-1,1]) {
      exteriorBox(0.38,4.6,0.55,side*3.0,2.3,-8.98,cladding);
      exteriorBox(0.07,4.0,0.08,side*3.0,2.2,-9.28,cyanLedMat);
      for(let i=0;i<3;i++) {
        exteriorBox(1.7,2.7,0.12,side*(4.4+i*2.0),2.15,-8.86,glazing);
        exteriorBox(0.12,2.85,0.18,side*(5.3+i*2.0),2.15,-8.95,cladding);
      }
      
    }
    const exitRoad=road.clone(); exitRoad.geometry=new THREE.PlaneGeometry(7,24); exitRoad.position.z=31.5;
    // Pit lane visible through the exit shutter; no additional loading screen.
    const pitAsphalt=road.clone(); pitAsphalt.geometry=new THREE.PlaneGeometry(90,14); pitAsphalt.position.set(0,0.015,36); scene.add(pitAsphalt);
    const pitMark=new THREE.MeshBasicMaterial({color:0xf2f2e9});
    for(const side of [-1,1]) {
      for(let n=1;n<=4;n++) {
        const x=side*n*9;
        exteriorBox(8.7,4.7,9,x,2.35,15,cladding);
        exteriorBox(7.7,3.7,.12,x,1.95,19.57,steelMat);
        exteriorBox(8.8,.22,1.2,x,4.8,19.6,cladding);
        exteriorBox(7.8,.08,.08,x,4.35,19.7,cyanLedMat);
        exteriorBox(.12,.025,9,x-4.1,.035,25,pitMark);
      }
      exteriorBox(45,.035,.15,side*22.5,.04,30,pitMark);
    }
    const vergeMat=new THREE.MeshStandardMaterial({color:0x30353b,roughness:0.98});
    for(const side of [-1,1]) {
      
      for(let z=-16;z>=-112;z-=12) {
        exteriorBox(0.13,5.5,0.13,side*4.4,2.75,z,steelMat);
        exteriorBox(1.15,0.13,0.28,side*3.9,5.5,z,steelMat);
        exteriorBox(0.8,0.07,0.25,side*3.75,5.4,z,stripLedMat);
        const pool=new THREE.Mesh(new THREE.CircleGeometry(4.5,24),new THREE.MeshBasicMaterial({color:0xffe6bc,transparent:true,opacity:0.075,depthWrite:false}));
        pool.rotation.x=-Math.PI/2;pool.position.set(side*2.1,0.035,z);scene.add(pool);
      }
    }
    // Parking and landscaping, using existing lightweight game assets.
    const grassMat=new THREE.MeshStandardMaterial({color:0x477b32,roughness:1});
    const buildingMat=new THREE.MeshStandardMaterial({color:0x303b48,roughness:0.85});
    const windowMat=new THREE.MeshBasicMaterial({color:0x9a8059});
    const parkingSlots: {x:number;z:number;side:number}[]=[];
    for(const side of [-1,1]) {
      exteriorBox(8.2,0.22,116,side*21,0.24,-60,grassMat);
      exteriorBox(9.5,0.06,12,side*11.7,0.03,-15.8,new THREE.MeshStandardMaterial({color:0x493d30,roughness:1}));
      exteriorBox(10.2,0.24,110,side*11.7,0.13,-63,vergeMat);
      exteriorBox(5.2,0.22,30,side*19.5,0.24,34,grassMat);
      exteriorBox(10.2,0.12,30,side*11.7,0.065,34,vergeMat);
      for(let z=-20;z>=-110;z-=5.5) {
        if(Math.round((-z-20)/5.5)%3!==2) parkingSlots.push({x:side*11.5,z:z-2.75,side});
      }
      for(let z=-25;z>=-105;z-=20) {
        exteriorBox(8,5.5,12,side*25,2.75,z,buildingMat);
        for(let k=0;k<3;k++) exteriorBox(0.06,0.9,1.8,side*20.97,3.2,z-3+k*3,windowMat);
      }
    }
    for(const side of [-1,1])for(const z of [25,40,55]){exteriorBox(8,5.5,10,side*20,2.75,z,buildingMat);for(let k=0;k<3;k++)exteriorBox(0.06,1,1.6,side*15.97,3,z-3+k*3,windowMat);}
    const parkingLoader=new GLTFLoader();
    const parkedAssets=new THREE.Group();scene.add(parkedAssets);
    let parkingAlive=true; let pendingAssets=0;
    const addParkingModels=(url:string, placements:{x:number;z:number;side:number}[], target:number, tree:boolean)=>{
      pendingAssets++; parkingLoader.load(url,gltf=>{
        pendingAssets--;
        if(!parkingAlive){disposeObject3D(gltf.scene);return;}
        const source=gltf.scene;
        const bounds=new THREE.Box3().setFromObject(source);
        const size=bounds.getSize(new THREE.Vector3());
        const center=bounds.getCenter(new THREE.Vector3());
        const scale=target/Math.max(0.01,tree?size.y:Math.max(size.x,size.z));
        source.scale.multiplyScalar(scale);
        source.position.sub(center.multiplyScalar(scale));
        source.position.y+=size.y*scale/2;
        placements.forEach((slot,i)=>{
          const holder=new THREE.Group();holder.position.set(slot.x,tree?0.22:0.14,slot.z);
          holder.rotation.y=tree?i*1.7:slot.side*Math.PI/2;
          holder.add(source.clone(true));parkedAssets.add(holder);
        });
      },undefined,err=>{pendingAssets--;console.warn('BUZZ parking asset',url,err);});
    };
    pendingAssets++;
    parkingLoader.load('/assets/models/refresh/sidewalk-block.glb',gltf=>{
      pendingAssets--; if(!parkingAlive){disposeObject3D(gltf.scene);return;}
      const source=gltf.scene; const bounds=new THREE.Box3().setFromObject(source); const center=bounds.getCenter(new THREE.Vector3()); const size=bounds.getSize(new THREE.Vector3());
      source.position.sub(new THREE.Vector3(center.x,bounds.min.y,center.z));
      for(const side of [-1,1]) for(const [start,end] of [[20,44]]) for(let z=start;z<end;z+=4){
        const length=Math.min(4,end-z);const holder=new THREE.Group();holder.add(source.clone(true));holder.scale.set(2.4/size.x,0.18/size.y,length/size.z);holder.position.set(side*4.85,0,z+length/2);parkedAssets.add(holder);
      }
      // Reuse the original GLB paving mesh for both parking areas, without JPG planes.
      for(const side of [-1,1]) for(const [start,end] of [[19,49]]) {
        for(let x=0;x<10;x+=4) for(let z=start;z<end;z+=4) {
          const width=Math.min(4,10-x), length=Math.min(4,end-z);
          const holder=new THREE.Group(); holder.add(source.clone(true));
          holder.scale.set(width/size.x,0.135/size.y,length/size.z);
          holder.position.set(side*(6.7+x+width/2),0.26,z+length/2);
          parkedAssets.add(holder);
        }
      }
    },undefined,err=>{pendingAssets--;console.error('BUZZ sidewalk GLB',err);});
    const sports=['hypercar','wedge-supercar','gt-race-supercar','electric-hypercar','electric-super-gt','endurance-prototype','v12-grand-tourer','front-engine-track-supercar','american-v8-supercar','gt-race-car','black-sports-car','orange-sports-car','v12-grand-coupe','classic-v8-fastback','electric-sports-saloon','drag-coupe'];
    const slots=parkingSlots.sort((a,b)=>b.z-a.z);
    // Stagger loading to avoid a burst of simultaneous GLB decoding.
    const parkingTimers:number[]=[]; pendingAssets+=0;
    sports.slice(0,0).forEach((name,i)=>{if(slots[i])parkingTimers.push(window.setTimeout(()=>{pendingAssets--; if(parkingAlive)addParkingModels('/assets/models/refresh/cars/'+name+'.glb',[slots[i]],4.3,false);},i*40));});
    addParkingModels('/assets/models/refresh/cars/four-door-super-saloon.glb',[{x:-7,z:23,side:-1}],4.3,false);
    addParkingModels('/assets/models/refresh/cars/pocket-rocket-hatch.glb',[{x:7,z:29,side:1}],3.8,false);
    const treeSlots=[-1,1].flatMap(side=>[[21,47]].flatMap(([start,end])=>Array.from({length:Math.floor((end-start)/3.7)+1},(_,i)=>({x:side*18.5,z:start+i*3.7,side}))));
    addParkingModels('/assets/models/refresh/birch-tree.glb',treeSlots.filter((_,i)=>i%2===0),4.4,true);
    addParkingModels('/assets/models/refresh/acacia-tree.glb',treeSlots.filter((_,i)=>i%2===1),4.0,true);
    // Original grass GLB accents behind the paving, not on it.
    addParkingModels('/assets/models/refresh/grass-tuft.glb',treeSlots.map(slot=>({...slot,x:slot.side*18.1,z:slot.z+0.6})),0.48,true);
    if(false) addParkingModels('/assets/models/refresh/grass-tuft.glb',[-1,1].flatMap(side=>Array.from({length:100},(_,i)=>({side,x:side*(7.1+(i%10)*0.95),z:-21.3+Math.floor(i/10)*1.12}))),0.28,true);
    const approachLights=[-1,1].map(side=>{const light=new THREE.PointLight(0xffefd9,35,18,2);light.position.set(side*3.75,5.3,-16);scene.add(light);return light;}); scene.add(exitRoad);
    for(const side of [-1,1]) for(let z=16;z<=32;z+=5) {
      exteriorBox(0.13,4.6,0.13,side*3.9,2.3,z,steelMat);
      exteriorBox(0.75,0.12,0.35,side*3.65,4.6,z,stripLedMat);
      const lamp=new THREE.PointLight(0xffefd9,16,10,2); lamp.position.set(side*3.65,4.4,z); scene.add(lamp);
    }
    const outsideSign = new THREE.Mesh(new THREE.PlaneGeometry(5.6,1.4),new THREE.MeshBasicMaterial({map:signTex,toneMapped:false}));
    outsideSign.rotation.y=Math.PI; outsideSign.position.set(0,5.65,-8.82); scene.add(outsideSign);
    for (const side of [-1,1]) {
      for (const z of [-5,0,5]) {
        const lamp = new THREE.PointLight(0xe4f2ff,12,12,2);
        lamp.position.set(side*6.5,5.6,z); scene.add(lamp);
        exteriorBox(3.5,0.07,0.24,side*6.5,6.1,z,stripLedMat);
      }
      for(let z=-13;z>=-23;z-=2.7) {
        exteriorBox(2.7,0.015,0.065,side*5.2,0.135,z,stripLedMat);
      }
      const entryLamp=new THREE.PointLight(0xbde9ff,18,10,2);
      entryLamp.position.set(side*3.4,4.0,-10.0); scene.add(entryLamp);
    }
    // Diagonal architectural glass-pavilion skylight trusses framing the rear backdrop (Forza Horizon studio vibe)
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x3b4556, metalness: 0.78, roughness: 0.32 });
    const skyGlassMat = new THREE.MeshBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.16 });
    for (const side of [-1, 1]) {
      const bayGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.2), skyGlassMat);
      bayGlass.position.set(side * 6.9, 3.6, -8.36);
      scene.add(bayGlass);
      const diagA = new THREE.Mesh(new THREE.BoxGeometry(0.14, 6.2, 0.14), trussMat);
      diagA.position.set(side * 6.9, 3.6, -8.28);
      diagA.rotation.z = side * 0.62;
      scene.add(diagA);
      const diagB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 6.2, 0.14), trussMat);
      diagB.position.set(side * 6.9, 3.6, -8.28);
      diagB.rotation.z = -side * 0.62;
      scene.add(diagB);
    }

    // 3. Clean professional motorsport equipment (zero cardboard boxes!)
    const screenTex = trackTex(createTelemetryScreenTexture());

    
    
    
    
    



    // Vehicle anchor sitting flush on top of showroom turntable plinth (y = 0.045)
    const carAnchor = new THREE.Group();
    carAnchor.position.y = 0.045;
    carAnchor.add(contactShadow);
    scene.add(carAnchor);
    sceneStateRef.current.carAnchor = carAnchor;

    const markShadowsDirty = () => {
      if (!isSoftwareGl) renderer.shadowMap.needsUpdate = true;
    };
    sceneStateRef.current.markShadowsDirty = markShadowsDirty;

    const triggerDrop = (height: number, pitchAmt = 0.06) => {
      const st = sceneStateRef.current;
      st.dropY = height;
      st.dropVel = -1.2;
      st.dropPitch = pitchAmt;
      st.squash = 0;
      st.bounced = false;
    };
    sceneStateRef.current.triggerDrop = triggerDrop;

    const rebuildCar = (dropMode: 'none' | 'car' | 'part') => {
      const st = sceneStateRef.current;
      if (!st.carAnchor) return;
      const p = propsRef.current;
      if (!isSuppliedCarReady(p.modelKey)) return;
      if (st.currentCar) {
        st.carAnchor.remove(st.currentCar);
        disposeObject3D(st.currentCar);
        st.currentCar = null;
        st.carObj = null;
      }
      const built = buildSportCar(p.modelKey, p.paintHex, p.rimHex, p.kit, {
        finish: p.finish,
        rimStyle: p.rimStyle,
        tint: p.glassTint,
        neon: 0,
        engineBlock: p.engineBlock,
        turbo: p.turbo,
        airFilter: p.airFilter,
        livery: p.livery,
        wheelScale: p.wheelScale,
        tireWidthScale: p.tireWidthScale,
        frontBumper: p.frontBumper,
        rearBumper: p.rearBumper,
        mirrorStyle: p.mirrorStyle,
        detailed: true,
      });
      if (p.spoiler !== 'none') {
        addCarSpoiler(built.bodyGroup, p.modelKey, p.spoiler, p.paintHex);
      }
      applyCarDamageVisual(built, p.damagePct ?? 0);
      st.carAnchor.add(built.root);
      applyCustomParts(built.bodyGroup,p.customParts,p.paintHex);
      updateUnderGlow(built.root,p.neonHex);
      applyCustomWheels(built.wheels,p.customParts?.rim);
      applyVinyl(built.bodyGroup,p.vinylId);
      st.currentCar = built.root;
      st.carObj = built;
      st.hoodPivot = built.hoodPivot ?? null;
      st.trunkPivot = built.trunkPivot ?? null;
      st.engineBay = built.engineBay ?? null;
      st.frunkBay = built.frunkBay ?? null;
      markShadowsDirty();
      if (dropMode === 'car') {
        triggerDrop(2.45, 0.085);
      } else if (dropMode === 'part') {
        triggerDrop(0.68, 0.042);
      }
    };
    sceneStateRef.current.rebuildCar = rebuildCar;

    const updateMaterials = () => {
      const st = sceneStateRef.current;
      if (!st.carObj) return;
      const p = propsRef.current;
      updateCarMaterialsInPlace(st.carObj, p.paintHex, p.rimHex, p.finish, p.glassTint, 0);
      updateCustomPaint(st.carObj.bodyGroup,p.paintHex);
      updateUnderGlow(st.carObj.root,p.neonHex);
      applyCarDamageVisual(st.carObj, p.damagePct ?? 0);
    };
    sceneStateRef.current.updateMaterials = updateMaterials;

    const updateDamage = () => {
      const st = sceneStateRef.current;
      if (!st.carObj) return;
      applyCarDamageVisual(st.carObj, propsRef.current.damagePct ?? 0);
    };
    sceneStateRef.current.updateDamage = updateDamage;

    let alive = true;
    // Keep a single consistent studio; never swap the building during entry.
    let carReady = false;
    void prepareSuppliedCar(propsRef.current.modelKey).then(ok => { if (alive && ok) { rebuildCar('none'); carReady = true; } }).catch(() => {});
    propsRef.current.onReady?.();
    let carYaw = -0.62;
    let lastPartFocus=0;
    let deckYaw=0; let focusUntil=0; let focusActive=false; let smoothRadius=5.5; let smoothLook=1.05; let smoothHeight=1.6;
    let lastShadowYaw = carYaw;
    let pitch = 0.16;
    let distance = 7.0; let focusDistance=5.5; const orbitTarget=new THREE.Vector3(); const lookTarget=new THREE.Vector3();
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let lastUserTouch = -10;
    const activePointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist = 0;

    const el = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      sceneStateRef.current.targetYaw = null;
      if (activePointers.size === 1) {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        el.style.cursor = 'grabbing';
      } else if (activePointers.size === 2) {
        const pts = [...activePointers.values()];
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
      lastUserTouch = performance.now() * 0.001;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        const pts = [...activePointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist > 0) {
          distance = THREE.MathUtils.clamp(distance - (d - lastPinchDist) * 0.015, 3.4, 7.8);
        }
        lastPinchDist = d;
        lastUserTouch = performance.now() * 0.001;
        return;
      }
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      carYaw += dx * 0.0085;
      pitch = THREE.MathUtils.clamp(pitch + dy * 0.006, 0.04, 0.85);
      lastUserTouch = performance.now() * 0.001;
    };
    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = 0;
      if (activePointers.size === 0) {
        dragging = false;
        el.style.cursor = 'grab';
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      distance = THREE.MathUtils.clamp(distance + e.deltaY * 0.0045, 3.4, 7.8);
      lastUserTouch = performance.now() * 0.001;
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    const lift = new THREE.Group();
    const liftDeck = new THREE.Group();
    for(const source of [plinth,ledRing]) liftDeck.add(source.clone());
    lift.add(liftDeck); lift.add(spill.clone()); lift.position.set(0,0,13);/* second plateau removed */
    for(let i=0;i<4;i++){const a=i*Math.PI/2;const light=new THREE.PointLight(0x009dff,2.4,2.4,2);light.position.set(Math.cos(a)*3.6,.16,13+Math.sin(a)*3.6);scene.add(light);}
    const equipmentLoader=new GLTFLoader();
    const addEquipment=(name:string,x:number,z:number,w:number,h:number,d:number,ready?:(root:THREE.Object3D)=>void)=>{
      pendingAssets++; equipmentLoader.load('/assets/models/refresh/'+name,gltf=>{
        pendingAssets--;
        if(!alive){disposeObject3D(gltf.scene);return;}
        const root=gltf.scene; const bounds=new THREE.Box3().setFromObject(root);const size=bounds.getSize(new THREE.Vector3());
        if(Math.min(size.x,size.y,size.z)<0.00001){disposeObject3D(root);return;}
        const holder=new THREE.Group(); holder.add(root);holder.scale.set(w/size.x,h/size.y,d/size.z);
        root.position.sub(new THREE.Vector3((bounds.min.x+bounds.max.x)/2,bounds.min.y,(bounds.min.z+bounds.max.z)/2));
        holder.position.set(x,0,z);scene.add(holder);ready?.(root);
      },undefined,err=>{pendingAssets--;console.warn('BUZZ equipment',name,err);});
    };
    // Use the independently animated deck and fixed columns to avoid moving the entire imported lift.

    addEquipment('buzz17-diagnostic.glb',4.2,11,0.9,1.5,0.8);
    addEquipment('buzz17-crane.glb',-5.3,13,1.4,2,1.8);
    // Extract individual original workshop objects, never the enclosing building.
    pendingAssets++;
    equipmentLoader.load('/assets/models/refresh/auto-repair-garage.glb',gltf=>{
      pendingAssets--; if(!alive){disposeObject3D(gltf.scene);return;}
      for(const [name,x,z,angle] of [['Tool_Chest_30',-6.1,-5.5,Math.PI/2],['Tool_Chest_31',6.1,-5.5,-Math.PI/2],['Tool_Chest_31',6.2,6.5,-Math.PI/2],['Tyre_Rack_42',-6.0,8,Math.PI/2]] as const){
        const original=gltf.scene.getObjectByName(name); if(!original)continue;
        const item=original.clone(true);item.position.set(0,0,0);item.rotation.set(0,0,0);
        const bounds=new THREE.Box3().setFromObject(item);const center=bounds.getCenter(new THREE.Vector3());
        item.position.sub(new THREE.Vector3(center.x,bounds.min.y,center.z));
        const holder=new THREE.Group();holder.add(item);holder.rotation.y=angle;holder.position.set(x,0,z);scene.add(holder);
      }
    },undefined,()=>{pendingAssets--;});
    for(const side of [-1,1]){

      buildToolCabinet(scene,side*4.5,-7.7,0);
      buildWallCabinet(scene,side*1.35,-7.7);

      const name=side<0?'cars/front-engine-track-supercar.glb':'cars/wedge-supercar.glb';
      addEquipment(name,side*5.0,side<0?-1.5:1.5,2.0,1.15,4.4,root=>{if(root.parent)root.parent.rotation.y=side<0?0:Math.PI;});
    }
    pendingAssets++;
    equipmentLoader.load('/assets/models/refresh/alloy-wheel.glb',gltf=>{
      pendingAssets--;if(!alive){disposeObject3D(gltf.scene);return;}
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const wheel=gltf.scene.clone(true);const holder=new THREE.Group();holder.add(wheel);
        holder.rotation.z=i<3?Math.PI/2:side*0.16;
        const bounds=new THREE.Box3().setFromObject(holder);const c=bounds.getCenter(new THREE.Vector3());
        holder.position.set(side*(i<3?6.15:5.48)-c.x,(i<3?i*0.245:0)-bounds.min.y,3.8-c.z);scene.add(holder);
      }
    },undefined,()=>{pendingAssets--;});
    for(const [side,image] of [[-1,'electric-super-gt_3f08989e.webp'],[1,'v12-grand-coupe_9794da4c.webp']] as const) {
      pendingAssets++; const tex=trackTex(new THREE.TextureLoader().load('/assets/aistudio/'+image,()=>{pendingAssets--;},undefined,()=>{pendingAssets--;})); tex.colorSpace=THREE.SRGBColorSpace;
      const poster=new THREE.Mesh(new THREE.PlaneGeometry(4.5,2.55),new THREE.MeshBasicMaterial({map:tex}));
      poster.position.set(side*7.60,3.8,-2.8);poster.rotation.y=-side*Math.PI/2;scene.add(poster);
    }

    // Large original automotive street-art murals, facing the interior.
    for(const [side,z,accent,secondary] of [[-1,2.8,'#00ff99','#8b5cf6'],[1,2.8,'#ff497d','#00d9ff'],[-1,12,'#ffb000','#ff316b'],[1,12,'#00cfff','#c8ff32']] as const){
      const art=document.createElement('canvas');art.width=1536;art.height=768;const g=art.getContext('2d')!;
      g.fillStyle='#11151c';g.fillRect(0,0,1536,768);
      for(let i=0;i<90;i++){g.globalAlpha=.25+(i%4)*.12;g.strokeStyle=i%2?accent:secondary;g.lineWidth=5+i%9*4;g.beginPath();g.moveTo((i*193)%1536,(i*71)%768);g.lineTo((i*193)%1536+230,(i*71)%768-110);g.stroke();}g.globalAlpha=1;
      g.save();g.translate(80,85);g.scale(1.34,1.34);
      const shape=(pts:number[][],fill:string,stroke='#0a0c12',width=8)=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=width;g.lineJoin='round';g.stroke();};
      g.shadowColor=accent;g.shadowBlur=28;g.fillStyle=accent;g.fillRect(160,375,720,14);g.shadowBlur=0;
      shape([[65,320],[105,265],[270,225],[390,130],[650,115],[795,215],[925,245],[980,315],[960,365],[75,365]],accent);
      shape([[315,225],[410,145],[635,135],[750,220]],'#162a40','#e6faff',5);
      shape([[110,290],[285,255],[540,260],[800,230],[925,260],[760,310],[330,330]],secondary);
      shape([[760,210],[785,160],[925,150],[935,168],[815,180],[805,220]],'#252735');
      shape([[70,345],[290,350],[775,345],[970,330],[990,367],[80,383]],'#252735',accent,4);
      for(const x of [255,790]){g.beginPath();g.arc(x,350,84,0,Math.PI*2);g.fillStyle='#0a0b10';g.fill();g.strokeStyle='#e7e9ef';g.lineWidth=8;g.stroke();g.beginPath();g.arc(x,350,58,0,Math.PI*2);g.fillStyle='#475569';g.fill();for(let i=0;i<10;i++){const a=i*Math.PI/5;g.strokeStyle='#dbeafe';g.lineWidth=9;g.beginPath();g.moveTo(x+Math.cos(a)*12,350+Math.sin(a)*12);g.lineTo(x+Math.cos(a)*52,350+Math.sin(a)*52);g.stroke();}g.beginPath();g.arc(x,350,15,0,Math.PI*2);g.fillStyle=secondary;g.fill();}
      shape([[92,277],[178,257],[150,281],[90,293]],'#e7ffff',accent,3);shape([[890,252],[950,270],[955,286],[900,274]],'#ff244d',secondary,3);g.restore();
      const tex=trackTex(new THREE.CanvasTexture(art));tex.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(5.1,3.9),new THREE.MeshBasicMaterial({map:tex}));mesh.position.set(side*7.39,4.5,z);mesh.rotation.y=-side*Math.PI/2;scene.add(mesh);
    }
    for(const [i,name] of ['front-bumper(1).glb','front-bumper(1).glb','ultimate_car_spoiler_pack__game-ready.glb'].entries()){
      addEquipment(name,i===1?5.8:-5.8,10.5+i*2.2,2.0,.48,.65,root=>{root.traverse(n=>{if(n instanceof THREE.Mesh){const tint=[0x00b8ff,0xff315f,0x9cff22][i];n.material=Array.isArray(n.material)?n.material.map(m=>{const c=m.clone();if(c instanceof THREE.MeshStandardMaterial)c.color.setHex(tint);return c;}):n.material.clone();if(n.material instanceof THREE.MeshStandardMaterial)n.material.color.setHex(tint);}});});
    }
    let cinematicTime = 13;
    let entrySent = false;
    let workshopTime = 0;
    let workshopSent = false;
    let departureTime = -1;
    let departureSent = false;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const skip = document.createElement('button');
    skip.textContent = 'Passer l’animation ›';
    skip.style.cssText = 'position:absolute;bottom:65px;right:12px;z-index:60;padding:10px 16px;border:1px solid #ffffff66;border-radius:12px;background:#142133;color:white;cursor:pointer';
    container.appendChild(skip);
    const loading=document.createElement("div"); loading.style.cssText="position:absolute;inset:0;z-index:90;background:#101722;color:white;display:grid;place-items:center;font:700 20px sans-serif;pointer-events:auto"; container.appendChild(loading); let countdown=propsRef.current.skipEntry ? 3 : 0;
    let catalogReady=false; let failedCars=0; let warmed=false;
    void (async()=>{catalogReady=true;})();
    loading.style.position='fixed'; loading.style.zIndex='1000'; loading.style.background='linear-gradient(180deg,#07101c55,#07101cee),url(/assets/aistudio/gt-race-supercar_c77dd79c.webp) center/cover no-repeat';
    loading.style.fontSize='clamp(28px,6vw,72px)'; loading.style.textShadow='0 3px 12px #000';
    skip.onclick = () => { if (propsRef.current.departing) { departureTime = 5; } else { cinematicTime = 13; } };
    const counter=document.createElement('div');loading.appendChild(counter);
    const choices=document.createElement('div');choices.style.cssText='display:flex;gap:8px;position:absolute;bottom:15%;left:50%;transform:translateX(-50%);font:600 15px sans-serif;pointer-events:auto';loading.appendChild(choices);
    for(const value of ['720','1080','ultra']){const b=document.createElement('button');b.textContent=value==='ultra'?'Ultra HD':value+'p';b.style.cssText='padding:10px 16px;border-radius:20px;background:#142133;color:white;border:1px solid #67e8f9;cursor:pointer';b.onclick=()=>propsRef.current.onResolution?.(value);choices.appendChild(b);}
    let lastResolution='';
    let rafId = 0;
    let prevTime = performance.now();

    const animate = () => {
      if (!alive) return;
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, (now - prevTime) * 0.001);
      prevTime = now;

      const resolution=propsRef.current.resolution||'ultra';
      if(resolution!==lastResolution){lastResolution=resolution;renderer.setPixelRatio(resolution==='ultra'?Math.min(1.5,window.devicePixelRatio||1):Math.min(2,(resolution==='720'?720:1080)/Math.max(1,container.clientHeight)));}
      if(propsRef.current.paused)return;
      const elapsed = now * 0.001;

      const st = sceneStateRef.current;

      if(propsRef.current.workshop && propsRef.current.partFocus && propsRef.current.partFocus.seq!==lastPartFocus){
        lastPartFocus=propsRef.current.partFocus.seq;
        st.targetYaw=propsRef.current.partFocus.angle+deckYaw;
        focusActive=true;
        focusUntil=Infinity;
        const a=propsRef.current.partFocus.angle;
        const isWheelSide=Math.abs(a-1.57)<0.18 || Math.abs(a-1.48)<0.12;
        focusDistance=isWheelSide ? 3.25 : 4.25;
      }
      if(focusActive && !propsRef.current.partFocus){focusActive=false;focusUntil=0;st.targetYaw=-0.62;lastPartFocus=-1;}
      if (st.targetYaw !== null && !dragging) {
        let diff = st.targetYaw - carYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        carYaw += diff * Math.min(1, dt * 3.4);
        if (Math.abs(diff) < 0.015) st.targetYaw = null;
      } else if (!dragging && !propsRef.current.workshop && cinematicTime>=4.8 && elapsed - lastUserTouch > 2.2) {
        carYaw -= dt * 0.22;
      }

      if (st.carAnchor) {
        st.carAnchor.rotation.y = propsRef.current.workshop?0:carYaw;
        if (!isSoftwareGl && Math.abs(carYaw - lastShadowYaw) > 0.08) {
          lastShadowYaw = carYaw;
          renderer.shadowMap.needsUpdate = true;
        }
      }

      // Real gravity drop + suspension bounce landing onto the showroom turntable plateau
      if (st.currentCar) {
        if (st.dropY > 0 || Math.abs(st.dropVel) > 0.01) {
          st.dropVel -= 19.5 * dt;
          st.dropY += st.dropVel * dt;
          if (st.dropY <= 0) {
            st.dropY = 0;
            if (!st.bounced && Math.abs(st.dropVel) > 1.4) {
              st.bounced = true;
              st.dropVel = -st.dropVel * 0.28;
              st.squash = -0.055;
              st.ringPulse = 1.0;
            } else {
              st.dropVel = 0;
            }
          }
          st.dropPitch += (0 - st.dropPitch) * Math.min(1, dt * 2.2);
          st.currentCar.position.set(0, st.dropY, 0);
          st.currentCar.rotation.x = st.dropPitch;
        } else {
          st.currentCar.position.set(0, 0, 0);
          st.currentCar.rotation.x *= Math.max(0, 1 - dt * 12);
        }
        // Subtle suspension compression squash/settle on impact
        st.squash += (0 - st.squash) * Math.min(1, dt * 11);
        const sy = 1 + st.squash;
        const sxz = 1 - st.squash * 0.35;
        st.currentCar.scale.set(sxz, sy, sxz);

        // Contact shadow scales & fades naturally as car falls toward the plateau
        const shAlpha = THREE.MathUtils.clamp(1 - st.dropY * 0.28, 0.25, 1);
        const shScale = THREE.MathUtils.clamp(1 + st.dropY * 0.14, 1, 1.42);
        contactShadow.scale.set(shScale, shScale, 1);
        (contactShadow.material as THREE.MeshBasicMaterial).opacity = shAlpha;
      }

      if (st.ringPulse > 0) {
        st.ringPulse = Math.max(0, st.ringPulse - dt * 1.9);
        const t = 1 - st.ringPulse;
        impactRing.visible = st.ringPulse > 0.01;
        const rs = 0.85 + t * 0.62;
        impactRing.scale.set(rs, rs, 1);
        impactRingMat.opacity = st.ringPulse * 0.72;
      } else {
        impactRing.visible = false;
      }

      if (propsRef.current.departing && departureTime < 0 && warmed && carReady && catalogReady && pendingAssets===0) departureTime = 0;
      if (departureTime >= 0) departureTime += dt;
      else if (warmed && carReady && catalogReady && pendingAssets===0 && countdown>=3) cinematicTime += dt;
      const loaded=carReady && catalogReady && pendingAssets===0;
      if(loaded && !warmed){renderer.compile(scene,camera);renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera);warmed=true;prevTime=performance.now();}
      const assetsReady=loaded && warmed; if(assetsReady) countdown=3;
      loading.style.display=assetsReady?"none":"grid"; counter.textContent="Chargement…";
      if (reducedMotion && countdown>=3) { cinematicTime = 13; if (departureTime >= 0) departureTime = 5; }
      const entering = false;
      if (countdown>=3 && !entering && !entrySent) { entrySent = true; propsRef.current.onEntryComplete?.(); }
      if (carReady && countdown>=3 && !entering && propsRef.current.workshop && departureTime < 0) workshopTime = 2.8;
      if (countdown>=3 && reducedMotion && propsRef.current.workshop) workshopTime = 2.8;
      if (workshopTime >= 2.8 && !workshopSent) { workshopSent = true; propsRef.current.onWorkshopReady?.(); }
      const leaving = departureTime >= 0;
      skip.style.display = countdown>=3 && (entering || leaving) ? 'block' : 'none';
      const targetDoorY = ((entering && cinematicTime >= 1.65) || (!entering && propsRef.current.doorOpen)) ? 4.5 : 0;
      shutterGroup.position.y += (targetDoorY - shutterGroup.position.y) * Math.min(1, dt * 7.5);
      exitDoor.position.y += ((leaving ? 4.5 : 0)-exitDoor.position.y)*Math.min(1,dt*7.5);

      // Front hood / engine bay reveal ONLY when opened!
      if (st.hoodPivot) {
        if (st.currentCar) st.currentCar.userData.__hoodManualOpen = propsRef.current.hoodOpen;
        const damageTilt = (propsRef.current.damagePct ?? 0) > 45 ? -((propsRef.current.damagePct ?? 0) - 45) * 0.004 : 0;
        const targetHood = propsRef.current.hoodOpen ? -1.02 : damageTilt;
        st.hoodPivot.rotation.x += (targetHood - st.hoodPivot.rotation.x) * Math.min(1, dt * 9.5);
        if (st.frunkBay) {
          st.frunkBay.visible = Math.abs(st.hoodPivot.rotation.x) > 0.05 || propsRef.current.hoodOpen;
        }
      }

      // Rear trunk / engine deck reveal ONLY when opened!
      if (st.trunkPivot) {
        const targetTrunk = propsRef.current.trunkOpen ? 1.05 : 0;
        st.trunkPivot.rotation.x += (targetTrunk - st.trunkPivot.rotation.x) * Math.min(1, dt * 9.5);
        if (st.engineBay) {
          st.engineBay.visible = Math.abs(st.trunkPivot.rotation.x) > 0.05 || propsRef.current.trunkOpen;
        }
      }

      // Keep camera cleanly in the open showroom front zone with zero walls between lens and car
      const cy = 0.72 + Math.sin(pitch) * distance;
      const horiz = Math.cos(pitch) * distance;
      camera.position.set(0,Math.max(1.8,cy),horiz);
      camera.lookAt(0,1.05,0);
      if (st.carAnchor && entering) {
        const t=cinematicTime;
        const q=THREE.MathUtils.clamp(t/1.65,0,1);
        const approach=1-Math.pow(1-q,2);
        const u=THREE.MathUtils.smoothstep(t,2.35,4.6);
        const z=t<1.65 ? -108+96*approach : -12*(1-u);
        st.carAnchor.position.set(0,0.045*u,z); st.carAnchor.rotation.y=0;
        if(st.currentCar) {st.currentCar.position.y=0;st.currentCar.rotation.x=countdown>=2 && countdown<3 && assetsReady ? Math.sin(now*0.045)*0.004 : 0;}
        const spin=t<1.65 ? 35*(1-q) : (t>2.35 && t<4.6 ? 7 : 0);
        for(const wheel of st.carObj?.wheels ?? []) wheel.pivot.rotation.x+=dt*spin;
        for(const light of approachLights) light.position.z=Math.min(-16,z);
        const outside=1-THREE.MathUtils.smoothstep(t,2.35,4.6);
        const orbit=THREE.MathUtils.smoothstep(t,0.1,1.6);
        const angle=0.28+(Math.PI-0.60)*orbit;
        const radius=7.4-1.0*(1-outside);
        camera.position.set(Math.sin(angle)*radius,1.65+0.85*orbit,z+Math.cos(angle)*radius);
        camera.lookAt(0,1.15,z+2.2*orbit);
      } else if(st.carAnchor && leaving) {
        const down=THREE.MathUtils.smoothstep(departureTime,0,0.8);
        const u=THREE.MathUtils.smoothstep(departureTime,0.8,2.8);
        liftDeck.rotation.y=deckYaw*(1-down);
        const z=36*u;
        st.carAnchor.position.set(0,0.045*(1-THREE.MathUtils.smoothstep(u,0.18,0.35)),z);st.carAnchor.rotation.y=carYaw*(1-down);
        if(u>0) for(const wheel of st.carObj?.wheels ?? []) wheel.pivot.rotation.x+=dt*9;
        camera.position.set(3.6,2.5,z-5);camera.lookAt(0,1,z);
      } else if(st.carAnchor && propsRef.current.workshop) {
        st.carAnchor.position.set(0,0.045,0);
        // FREEZE turntable whenever focusing a part/wheels/tires, dragging, opening engine bay, or moving camera!
        const bayOpen = propsRef.current.hoodOpen || propsRef.current.trunkOpen;
        if(!focusActive && !bayOpen && elapsed>focusUntil && !dragging && st.targetYaw===null && elapsed - lastUserTouch > 1.8) {
          deckYaw+=dt*.14;
        }
        deckYawRef.current = deckYaw;
        st.carAnchor.rotation.y=deckYaw;
        plinth.rotation.y=deckYaw;ledRing.rotation.set(Math.PI/2,0,0);
        const close=focusActive && !dragging;
        const wheelClose=close && focusDistance<=3.4;
        const blend=1-Math.exp(-dt*4.2);
        const targetDist=close ? focusDistance : Math.min(distance, 5.6);
        smoothRadius=THREE.MathUtils.lerp(smoothRadius,targetDist,blend);
        smoothLook=THREE.MathUtils.lerp(smoothLook,wheelClose?0.42:close?0.80:1.02,blend);
        smoothHeight=THREE.MathUtils.lerp(smoothHeight,wheelClose?0.52:close?1.22:1.58,blend);
        orbitTarget.set(Math.sin(carYaw)*smoothRadius,smoothHeight+Math.sin(pitch)*smoothRadius*(wheelClose?0.22:0.55),Math.cos(carYaw)*smoothRadius);
        camera.position.copy(orbitTarget);
        lookTarget.set(0,smoothLook,0);
        camera.lookAt(lookTarget);
      } else if(st.carAnchor) {st.carAnchor.position.set(0,0.045,0);}
      if (st.carObj) st.carObj.bodyGroup.position.y = propsRef.current.rideHeight ?? 0;
      renderer.render(scene, camera);
      if (leaving && departureTime >= 3 && !departureSent) {
        departureSent = true; propsRef.current.onDepartureComplete?.();
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      alive = false; loading.remove(); skip.remove();
      parkingAlive = false; parkingTimers.forEach(window.clearTimeout);
      cancelAnimationFrame(rafId);
      ro.disconnect();
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      if (sceneStateRef.current.currentCar) {
        disposeObject3D(sceneStateRef.current.currentCar);
      }
      disposeObject3D(scene);
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  // Geometry rebuild ONLY when modelKey actually changes (no slow full rebuild on part/wheel/spoiler switches!)
  const hasMountedRef = useRef(false);
  useEffect(() => {
    const st = sceneStateRef.current;
    const isModelChange = st.currentModelKey !== props.modelKey;
    st.currentModelKey = props.modelKey;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (!isModelChange) return;
    if(isSuppliedCarReady(props.modelKey)){st.rebuildCar('none');return;}
    let cancelled=false; void prepareSuppliedCar(props.modelKey).then(ok=>{if(!cancelled && ok) st.rebuildCar('none');}).catch(() => {}); return ()=>{cancelled=true;};
  }, [props.modelKey]);

  // Fast IN-PLACE wheel diameter & tire width adjustment (zero rebuild!)
  useEffect(() => {
    const car = sceneStateRef.current.carObj;
    if (!car) return;
    const ws = THREE.MathUtils.clamp(props.wheelScale ?? 1, 0.84, 1.24);
    const tw = THREE.MathUtils.clamp(props.tireWidthScale ?? 1, 0.78, 1.42);
    for (const w of car.wheels) {
      w.pivot.scale.set(tw, ws, ws);
    }
  }, [props.wheelScale, props.tireWidthScale]);

  // Fast IN-PLACE spoiler toggle (zero rebuild!)
  useEffect(() => {
    const car = sceneStateRef.current.carObj;
    if (!car) return;
    const old = car.bodyGroup.getObjectByName('buzz-inline-spoiler');
    if (old) car.bodyGroup.remove(old);
    if (props.spoiler && props.spoiler !== 'none') {
      const grp = new THREE.Group();
      grp.name = 'buzz-inline-spoiler';
      addCarSpoiler(grp, props.modelKey, props.spoiler, props.paintHex);
      car.bodyGroup.add(grp);
    }
  }, [props.spoiler, props.modelKey, props.paintHex]);

  // Swap real GLB engine block (v6-engine-block(1).glb), turbo, and air filter IN-PLACE inside the open bay
  useEffect(() => {
    const st = sceneStateRef.current;
    const layout = getEngineLayout(props.modelKey);
    const activeBay = layout === 'front' ? st.frunkBay : st.engineBay;
    const inactiveBay = layout === 'front' ? st.engineBay : st.frunkBay;
    if (inactiveBay) {
      const stale = inactiveBay.getObjectByName('buzz-mechanical-glb');
      if (stale) inactiveBay.remove(stale);
    }
    applyMechanicalParts(
      activeBay,
      props.engineBlock || 'i4_turbo',
      props.turbo || 'none',
      props.airFilter || 'stock',
      layout,
    );
  }, [props.modelKey, props.engineBlock, props.turbo, props.airFilter, props.hoodOpen, props.trunkOpen]);

  useEffect(() => { const car=sceneStateRef.current.carObj; if(car){applyCustomParts(car.bodyGroup,props.customParts,props.paintHex);} }, [props.customParts]);

  useEffect(() => { const car=sceneStateRef.current.carObj; if(car) applyCustomWheels(car.wheels,props.customParts?.rim); }, [props.customParts?.rim]);
  useEffect(() => { const car=sceneStateRef.current.carObj; if(car) applyVinyl(car.bodyGroup,props.vinylId); }, [props.vinylId]);

  // Ultra-fast <1ms in-place material mutation (ZERO geometry rebuild lag!)
  useEffect(() => {
    sceneStateRef.current.updateMaterials();
  }, [props.paintHex, props.rimHex, props.finish, props.glassTint, props.neonHex]);

  // Live visible scratches / scuffs / dents preview & instant showroom repair restore
  useEffect(() => {
    sceneStateRef.current.updateDamage();
  }, [props.damagePct]);

  // Smoothly align camera to FRONT (+Z) when opening front engine bay, or REAR (-Z) when opening rear engine bay
  useEffect(() => {
    if (props.trunkOpen) sceneStateRef.current.targetYaw = Math.PI - 0.42 + deckYawRef.current;
  }, [props.trunkOpen]);

  useEffect(() => {
    if (props.hoodOpen) sceneStateRef.current.targetYaw = 0.42 + deckYawRef.current;
  }, [props.hoodOpen]);

  return <div ref={containerRef} className="w-full h-full" />;
}
