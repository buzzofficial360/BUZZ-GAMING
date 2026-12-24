import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isSoftwareGl } from '../../three/coreEngine';
import { buildSpaceObject3D, OBJECT_COLORS } from './objectFactory3D';
import {
  BoardState,
  BoardVfxEvent,
  GalaxyDefinition,
  ObstacleKind,
  QualityPreset,
  TileData,
} from './types';

interface PieceVisual {
  id: number;
  group: THREE.Group;
  targetPos: THREE.Vector3;
  targetScale: number;
  special: string;
  phase: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  pullCenter?: THREE.Vector3;
}

interface TransientEffect {
  obj: THREE.Object3D;
  life: number;
  maxLife: number;
  kind: 'beam' | 'ring' | 'bolt' | 'flash';
}

export interface BoardInteractionHandlers {
  onSwap: (r1: number, c1: number, r2: number, c2: number) => void;
  onTileClick: (r: number, c: number) => void;
}

const CELL_SIZE = 1.04;
const TMP_POS = new THREE.Vector3();

function disposeObstacleGroup(group: THREE.Group) {
  group.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.isMesh) {
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    }
  });
}

function buildMartianCharacter(hp: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'char_body';
  // Cute emerald-green Martian head & rounded silver spacesuit collar
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.25,
    roughness: 0.22,
    clearcoat: 0.9,
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 22, 18), skinMat);
  head.scale.set(1.06, 0.95, 0.92);
  head.position.set(0, 0.03, 0.08);
  g.add(head);

  // Silver suit collar / shoulders
  const suitMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.25 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.16, 16), suitMat);
  torso.position.set(0, -0.2, 0.06);
  g.add(torso);

  // Big glossy almond eyes + bright white catchlights
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x020617, roughness: 0.05, clearcoat: 1 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.095, 0.095].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), eyeMat);
    eye.scale.set(0.86, 1.15, 0.65);
    eye.position.set(ex, 0.06, 0.28);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), glintMat);
    glint.position.set(ex - 0.018, 0.095, 0.325);
    g.add(eye, glint);
  });

  // Bouncy glowing antennas
  const tipMat = new THREE.MeshBasicMaterial({ color: hp <= 1 ? 0xfb7185 : 0xfde047 });
  [-0.14, 0.14].forEach((ax, idx) => {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), skinMat);
    stalk.position.set(ax, 0.29, 0.06);
    stalk.rotation.z = idx === 0 ? 0.32 : -0.32;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), tipMat);
    tip.position.set(ax + (idx === 0 ? -0.032 : 0.032), 0.37, 0.06);
    g.add(stalk, tip);
  });

  // Crackable helmet / visor armor stages (broken layer-by-layer by adjacent matches!)
  if (hp >= 2) {
    // Space battle helmet visor covering upper head/eyes
    const helmetMat = new THREE.MeshPhysicalMaterial({
      color: hp >= 3 ? 0x94a3b8 : 0x67e8f9,
      transparent: true,
      opacity: hp >= 3 ? 0.68 : 0.44,
      roughness: 0.08,
      metalness: hp >= 3 ? 0.65 : 0.25,
      clearcoat: 1,
    });
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.35, 20, 16), helmetMat);
    visor.position.set(0, 0.04, 0.1);
    g.add(visor);

    // Metallic rim band around the helmet
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.036, 8, 26),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18 }),
    );
    rim.rotation.x = Math.PI * 0.46;
    rim.position.set(0, -0.14, 0.1);
    g.add(rim);
  }
  if (hp >= 3) {
    // Heavy cyan armor crest bar across visor
    const crest = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.07, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
    );
    crest.position.set(0, 0.11, 0.39);
    g.add(crest);
  }
  if (hp >= 4) {
    // Golden fortress energy shield ring
    const shieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.038, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 }),
    );
    shieldRing.position.z = 0.22;
    g.add(shieldRing);
  }

  return g;
}

function buildAstroBotCharacter(hp: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'char_body';
  // Adorable original pearl-white & cobalt-blue domed Astro-Robot companion
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.18, metalness: 0.25, clearcoat: 1 });
  const cobaltMat = new THREE.MeshPhysicalMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.28, roughness: 0.2, metalness: 0.55 });

  // Cylindrical ribbed body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.28, 18), whiteMat);
  body.position.set(0, -0.11, 0.08);
  g.add(body);

  // Side cobalt thruster legs
  [-0.25, 0.25].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.26, 0.12), cobaltMat);
    leg.position.set(lx, -0.13, 0.08);
    g.add(leg);
  });

  // Rounded gleaming dome head
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), cobaltMat);
  dome.position.set(0, 0.02, 0.08);
  g.add(dome);

  // Glowing electric-cyan main optic lens + tiny amber status light
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x00e1ff }),
  );
  lens.position.set(0, 0.13, 0.26);
  const lensRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.072, 0.015, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }),
  );
  lensRing.position.set(0, 0.13, 0.25);
  const amber = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 8, 8),
    new THREE.MeshBasicMaterial({ color: hp <= 1 ? 0xfb7185 : 0xfacc15 }),
  );
  amber.position.set(0.11, 0.09, 0.25);
  g.add(lens, lensRing, amber);

  // Chest panel vent bar
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.08, 0.04),
    cobaltMat,
  );
  panel.position.set(0, -0.1, 0.29);
  g.add(panel);

  // Crackable battle armor / energy dome stages (1–4 hits!)
  if (hp >= 2) {
    // Semi-transparent armored energy helmet shield
    const armorMat = new THREE.MeshPhysicalMaterial({
      color: hp >= 3 ? 0xf59e0b : 0x38bdf8,
      transparent: true,
      opacity: hp >= 3 ? 0.52 : 0.32,
      roughness: 0.1,
      clearcoat: 1,
    });
    const shieldDome = new THREE.Mesh(new THREE.OctahedronGeometry(0.41, 1), armorMat);
    shieldDome.position.set(0, 0.0, 0.14);
    g.add(shieldDome);
  }
  if (hp >= 3) {
    // Solid metallic visor bar blocking the robot's lens
    const visorBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.085, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.86, roughness: 0.2 }),
    );
    visorBar.position.set(0, 0.12, 0.39);
    g.add(visorBar);
  }
  if (hp >= 4) {
    // Twin golden fortress containment rings
    const rA = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.036, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    rA.position.z = 0.2;
    const rB = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.025, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x00e1ff }),
    );
    rB.rotation.x = Math.PI / 3;
    rB.position.z = 0.2;
    g.add(rA, rB);
  }

  return g;
}

function buildObstacleGroup(kind: Exclude<ObstacleKind, 'none'>, hp: number): THREE.Group {
  const clampedHp = Math.max(1, Math.min(4, hp));
  const group = new THREE.Group();

  // Backing dark cosmic pad so armored Martian & Astro-Robot stand out crystal clear
  if (kind === 'martian' || kind === 'astro_bot') {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.92, 0.1),
      new THREE.MeshStandardMaterial({
        color: kind === 'martian' ? 0x064e3b : 0x1e3a8a,
        emissive: kind === 'martian' ? 0x047857 : 0x1d4ed8,
        emissiveIntensity: 0.28,
        metalness: 0.35,
        roughness: 0.45,
        transparent: true,
        opacity: 0.88,
      }),
    );
    pad.position.z = -0.02;
    group.add(pad);
    group.add(kind === 'martian' ? buildMartianCharacter(clampedHp) : buildAstroBotCharacter(clampedHp));

    // Crisp glowing durability pips (1–4 hits left!)
    const pipSpacing = 0.18;
    const pipOffsetX = -((clampedHp - 1) * pipSpacing) / 2;
    const pipGeo = new THREE.SphereGeometry(0.056, 10, 10);
    const pipMat = new THREE.MeshBasicMaterial({
      color: clampedHp >= 4 ? 0xfde047 : clampedHp === 1 ? 0xfb7185 : 0x67e8f9,
    });
    for (let i = 0; i < clampedHp; i++) {
      const pip = new THREE.Mesh(pipGeo, pipMat);
      pip.position.set(pipOffsetX + i * pipSpacing, -0.39, 0.38);
      group.add(pip);
    }
    group.userData = { kind, hp: clampedHp, phase: Math.random() * Math.PI * 2 };
    return group;
  }

  const palette =
    kind === 'ice'
      ? { base: 0x38bdf8, light: 0xbae6fd, pip: 0xe0f2fe, emissive: 0x0284c7 }
      : kind === 'shield'
        ? { base: 0xf59e0b, light: 0xfde047, pip: 0xfef08a, emissive: 0xd97706 }
        : kind === 'dark_matter'
          ? { base: 0x4c1d95, light: 0xc084fc, pip: 0xe9d5ff, emissive: 0x7e22ce }
          : { base: 0x00e1ff, light: 0x67e8f9, pip: 0xffffff, emissive: 0x0891b2 };

  if (kind === 'plasma_lock') {
    // Interlocking glowing energy ring(s) based on remaining hits (1–4)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.042 + clampedHp * 0.012, 10, 28),
      new THREE.MeshBasicMaterial({ color: clampedHp >= 3 ? palette.light : palette.base, transparent: true, opacity: 0.92 }),
    );
    group.add(ring);
    if (clampedHp >= 2) {
      const inner = new THREE.Mesh(
        new THREE.TorusGeometry(0.37, 0.026, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 }),
      );
      group.add(inner);
    }
    if (clampedHp >= 3) {
      const crossA = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.055, 0.06),
        new THREE.MeshBasicMaterial({ color: palette.base, transparent: true, opacity: 0.85 }),
      );
      crossA.rotation.z = Math.PI / 4;
      group.add(crossA);
    }
    if (clampedHp >= 4) {
      const crossB = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.055, 0.06),
        new THREE.MeshBasicMaterial({ color: palette.light, transparent: true, opacity: 0.9 }),
      );
      crossB.rotation.z = -Math.PI / 4;
      group.add(crossB);
    }
  } else {
    // Main crystalline / armored translucent block
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.18 + clampedHp * 0.03),
      new THREE.MeshPhysicalMaterial({
        color: clampedHp >= 3 ? palette.base : clampedHp === 2 ? palette.base : palette.light,
        emissive: palette.emissive,
        emissiveIntensity: kind === 'dark_matter' ? 0.4 + clampedHp * 0.12 : 0.12 + clampedHp * 0.08,
        transparent: true,
        opacity: kind === 'shield' ? 0.24 + clampedHp * 0.09 : 0.28 + clampedHp * 0.12,
        roughness: kind === 'ice' ? 0.06 : 0.24,
        metalness: kind === 'shield' ? 0.65 : 0.2,
        clearcoat: 1,
      }),
    );
    group.add(shell);

    // Outer luminous beveled frame edge so multi-hit blocks pop off the board
    const borderMat = new THREE.MeshBasicMaterial({
      color: clampedHp >= 4 ? 0xfde047 : palette.light,
      transparent: true,
      opacity: 0.55 + clampedHp * 0.11,
    });
    const thick = 0.045 + clampedHp * 0.012;
    const zFront = 0.12 + clampedHp * 0.018;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.96, thick, 0.04), borderMat);
    topBar.position.set(0, 0.455, zFront);
    const botBar = topBar.clone();
    botBar.position.y = -0.455;
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(thick, 0.96, 0.04), borderMat);
    leftBar.position.set(-0.455, 0, zFront);
    const rightBar = leftBar.clone();
    rightBar.position.x = 0.455;
    group.add(topBar, botBar, leftBar, rightBar);

    // Visible diagonal crack lines on weakened HP=1/2 blockers vs armor braces on HP=3/4
    if (clampedHp === 1) {
      const crackMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.032, 0.03), crackMat);
      c1.rotation.z = 0.62;
      c1.position.set(-0.08, 0.04, zFront + 0.01);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.026, 0.03), crackMat);
      c2.rotation.z = -0.78;
      c2.position.set(0.16, -0.09, zFront + 0.01);
      group.add(c1, c2);
    } else if (clampedHp >= 3) {
      const braceMat = new THREE.MeshBasicMaterial({
        color: clampedHp === 4 ? 0xfde047 : palette.base,
        transparent: true,
        opacity: 0.78,
      });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.045, 0.035), braceMat);
      b1.rotation.z = Math.PI / 4;
      b1.position.z = zFront;
      group.add(b1);
      if (clampedHp === 4) {
        const b2 = b1.clone();
        b2.rotation.z = -Math.PI / 4;
        group.add(b2);
      }
    }
  }

  // Crisp glowing durability pips (1..4 dots) showing exact hits left to break!
  const pipCount = clampedHp;
  const pipSpacing = 0.19;
  const pipOffsetX = -((pipCount - 1) * pipSpacing) / 2;
  const pipY = kind === 'plasma_lock' ? -0.45 : -0.34;
  const pipZ = kind === 'plasma_lock' ? 0.09 : 0.22;
  const pipGeo = new THREE.SphereGeometry(0.056, 10, 10);
  const pipMat = new THREE.MeshBasicMaterial({ color: clampedHp >= 4 ? 0xfde047 : palette.pip });
  for (let i = 0; i < pipCount; i++) {
    const pip = new THREE.Mesh(pipGeo, pipMat);
    pip.position.set(pipOffsetX + i * pipSpacing, pipY, pipZ);
    group.add(pip);
  }

  group.userData = { kind, hp: clampedHp };
  return group;
}

export class BoardRenderer3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture;
  private boardGroup: THREE.Group;
  private frameGroup: THREE.Group;
  private tilesGroup: THREE.Group;
  private obstaclesGroup: THREE.Group;
  private portalsGroup: THREE.Group;
  private vfxGroup: THREE.Group;
  private hitPlanes: THREE.Mesh[] = [];
  private pieceMap = new Map<number, PieceVisual>();
  private obstacleMap = new Map<string, { group: THREE.Group; kind: string; hp: number }>();
  private particles: BurstParticle[] = [];
  private effects: TransientEffect[] = [];
  private selectRing: THREE.Mesh;
  private hintRingA: THREE.Mesh;
  private hintRingB: THREE.Mesh;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private dragStartCell: [number, number] | null = null;
  private dragStartXY: { x: number; y: number } | null = null;
  private selectedCell: [number, number] | null = null;
  private hintMove: { from: [number, number]; to: [number, number] } | null = null;
  private rows = 8;
  private cols = 8;
  private quality: QualityPreset;
  private galaxy: GalaxyDefinition;
  private handlers: BoardInteractionHandlers;
  private disposed = false;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private shakeMag = 0;
  private baseCamPos = new THREE.Vector3(0, -0.35, 11.4);
  private resizeObserver: ResizeObserver;
  private sharedShardGeo = new THREE.OctahedronGeometry(0.085, 0);
  private onContextLost: (e: Event) => void;
  private bgStarPoints: THREE.Points;

  constructor(
    container: HTMLElement,
    galaxy: GalaxyDefinition,
    quality: QualityPreset,
    handlers: BoardInteractionHandlers,
  ) {
    this.container = container;
    this.galaxy = galaxy;
    this.quality = quality;
    this.handlers = handlers;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && quality !== 'low',
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(this.computeDpr());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.onContextLost = (e) => {
      e.preventDefault();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 100);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(0, 0, 0);

    // Rich crisp studio-space lighting
    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x16213e, 1.15);
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(6, 9, 10);
    const rim = new THREE.DirectionalLight(new THREE.Color(galaxy.palette.primary), 1.4);
    rim.position.set(-7, -3, 6);
    this.scene.add(hemi, key, rim);

    // Subtle galaxy dust motes behind board
    const dustCount = quality === 'low' ? 140 : 280;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 26;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      dustPos[i * 3 + 2] = -3 - Math.random() * 14;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.bgStarPoints = new THREE.Points(
      dGeo,
      new THREE.PointsMaterial({
        color: new THREE.Color(galaxy.palette.accent),
        size: 0.09,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    this.scene.add(this.bgStarPoints);

    this.boardGroup = new THREE.Group();
    this.frameGroup = new THREE.Group();
    this.portalsGroup = new THREE.Group();
    this.tilesGroup = new THREE.Group();
    this.obstaclesGroup = new THREE.Group();
    this.vfxGroup = new THREE.Group();
    this.boardGroup.add(this.frameGroup, this.portalsGroup, this.tilesGroup, this.obstaclesGroup, this.vfxGroup);
    this.scene.add(this.boardGroup);

    // Selection & hint rings
    this.selectRing = new THREE.Mesh(
      new THREE.RingGeometry(0.41, 0.49, 28),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
    );
    this.selectRing.visible = false;
    this.boardGroup.add(this.selectRing);

    const hintMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    this.hintRingA = new THREE.Mesh(new THREE.RingGeometry(0.43, 0.5, 24), hintMat);
    this.hintRingB = new THREE.Mesh(new THREE.RingGeometry(0.43, 0.5, 24), hintMat.clone());
    this.hintRingA.visible = false;
    this.hintRingB.visible = false;
    this.boardGroup.add(this.hintRingA, this.hintRingB);

    // Pointer listeners for click-click & smooth drag/touch swap
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointermove', this.handlePointerMove);
    el.addEventListener('pointerup', this.handlePointerUp);
    el.addEventListener('pointercancel', this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.tick(this.lastTime);
  }

  private computeDpr() {
    if (isSoftwareGl || this.quality === 'low') return 1;
    if (this.quality === 'medium') return Math.min(window.devicePixelRatio || 1, 1.35);
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  public setQuality(q: QualityPreset) {
    this.quality = q;
    this.renderer.setPixelRatio(this.computeDpr());
  }

  private cellToWorld(r: number, c: number, z = 0): THREE.Vector3 {
    const ox = ((this.cols - 1) * CELL_SIZE) / 2;
    const oy = ((this.rows - 1) * CELL_SIZE) / 2;
    return new THREE.Vector3(c * CELL_SIZE - ox, oy - r * CELL_SIZE, z);
  }

  private fitCamera() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    // Leave slim margin for edge HUD + sleek right-side orb rail while maximizing board height
    const sideReserve = w >= 640 ? 1.55 : 0.9;
    const boardW = this.cols * CELL_SIZE + sideReserve;
    const boardH = this.rows * CELL_SIZE + 0.62;
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const distV = boardH / (2 * Math.tan(vFovRad / 2));
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);
    const distH = boardW / (2 * Math.tan(hFovRad / 2));
    const dist = Math.max(distV, distH) * 0.99;
    this.baseCamPos.set(w >= 640 ? 0.12 : 0, 0.0, Math.max(7.4, dist));
    this.camera.position.copy(this.baseCamPos);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public buildBoardFrame(board: BoardState, galaxy: GalaxyDefinition) {
    this.galaxy = galaxy;
    this.rows = board.spec.rows;
    this.cols = board.spec.cols;
    this.frameGroup.clear();
    this.portalsGroup.clear();
    this.hitPlanes = [];
    this.clearPieces();
    this.clearObstacles();

    // Update ambient dust tint
    (this.bgStarPoints.material as THREE.PointsMaterial).color.set(galaxy.palette.accent);

    const fw = this.cols * CELL_SIZE + 0.56;
    const fh = this.rows * CELL_SIZE + 0.56;

    // Backing bevel slab
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(fw, fh, 0.34),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(galaxy.palette.bgHex).lerp(new THREE.Color('#0c172c'), 0.65),
        metalness: 0.45,
        roughness: 0.5,
      }),
    );
    back.position.z = -0.52;
    this.frameGroup.add(back);

    // Outer luminous border rails
    const railMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(galaxy.palette.frameHex),
      emissive: new THREE.Color(galaxy.palette.primary),
      emissiveIntensity: 0.32,
      metalness: 0.72,
      roughness: 0.24,
      clearcoat: 0.8,
    });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.2, 0.14, 0.46), railMat);
    topRail.position.set(0, fh / 2 + 0.04, -0.34);
    const botRail = topRail.clone();
    botRail.position.y = -fh / 2 - 0.04;
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, fh + 0.2, 0.46), railMat);
    leftRail.position.set(-fw / 2 - 0.04, 0, -0.34);
    const rightRail = leftRail.clone();
    rightRail.position.x = fw / 2 + 0.04;
    this.frameGroup.add(topRail, botRail, leftRail, rightRail);

    // Grid cell pads + invisible raycast planes
    const cellMatA = new THREE.MeshStandardMaterial({ color: 0x0d1b36, metalness: 0.25, roughness: 0.65, transparent: true, opacity: 0.88 });
    const cellMatB = new THREE.MeshStandardMaterial({ color: 0x132648, metalness: 0.25, roughness: 0.62, transparent: true, opacity: 0.88 });
    const padGeo = new THREE.BoxGeometry(CELL_SIZE - 0.08, CELL_SIZE - 0.08, 0.08);
    const hitGeo = new THREE.PlaneGeometry(CELL_SIZE, CELL_SIZE);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (board.holes[r][c]) continue;
        const pos = this.cellToWorld(r, c, -0.3);
        const pad = new THREE.Mesh(padGeo, (r + c) % 2 === 0 ? cellMatA : cellMatB);
        pad.position.copy(pos);
        this.frameGroup.add(pad);

        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.position.set(pos.x, pos.y, 0.25);
        hit.userData = { r, c };
        this.frameGroup.add(hit);
        this.hitPlanes.push(hit);
      }
    }

    // Interdimensional portal rings
    board.spec.portals.forEach((p, idx) => {
      const col = idx % 2 === 0 ? 0x00e1ff : 0xc084fc;
      [p.from, p.to].forEach(([r, c]) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.46, 0.04, 10, 28),
          new THREE.MeshBasicMaterial({ color: col }),
        );
        const wp = this.cellToWorld(r, c, -0.2);
        ring.position.copy(wp);
        this.portalsGroup.add(ring);
      });
    });

    this.fitCamera();
    this.syncBoardState(board, true);
  }

  private clearPieces() {
    this.pieceMap.forEach((p) => this.disposeObject(p.group));
    this.pieceMap.clear();
    this.tilesGroup.clear();
  }

  private clearObstacles() {
    this.obstacleMap.forEach((o) => disposeObstacleGroup(o.group));
    this.obstacleMap.clear();
    this.obstaclesGroup.clear();
  }

  private disposeObject(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const m = child as THREE.Mesh;
      // Do not dispose shared cached geometry/textures — just unique per-piece materials if non-shared
      if (m.isMesh && m.material && !Array.isArray(m.material)) {
        const mat = m.material;
        if (mat.name === 'disposable') mat.dispose();
      }
    });
  }

  public syncBoardState(board: BoardState, instant = false) {
    const aliveIds = new Set<number>();

    for (let r = 0; r < board.spec.rows; r++) {
      for (let c = 0; c < board.spec.cols; c++) {
        const tile: TileData | null = board.grid[r][c];
        if (!tile) continue;
        aliveIds.add(tile.id);

        const targetPos = this.cellToWorld(r, c, 0.08);
        let vis = this.pieceMap.get(tile.id);

        if (!vis || vis.special !== tile.special) {
          if (vis) {
            this.tilesGroup.remove(vis.group);
            this.pieceMap.delete(tile.id);
          }
          const group = buildSpaceObject3D(tile.kind, tile.special);
          const isNewlyForgedSpecial = !instant && tile.special !== 'none';
          if (instant || isNewlyForgedSpecial) {
            group.position.copy(targetPos);
            if (isNewlyForgedSpecial) {
              // Dramatic Candy-Crush-style overshoot pop right where the 4+/L/T match fused!
              group.scale.setScalar(1.75);
            }
          } else {
            // Spawn new falling pieces slightly above top edge for juicy waterfall drop
            group.position.set(targetPos.x, targetPos.y + 3.6, targetPos.z);
          }
          this.tilesGroup.add(group);
          vis = {
            id: tile.id,
            group,
            targetPos,
            targetScale: tile.special !== 'none' ? 1.2 : 1.1,
            special: tile.special,
            phase: (tile.id * 1.37) % (Math.PI * 2),
          };
          this.pieceMap.set(tile.id, vis);
        } else {
          vis.targetPos.copy(targetPos);
          vis.targetScale = tile.special !== 'none' ? 1.18 : 1.1;
          if (instant) vis.group.position.copy(targetPos);
        }
      }
    }

    // Remove cleared pieces
    for (const [id, vis] of Array.from(this.pieceMap.entries())) {
      if (!aliveIds.has(id)) {
        this.tilesGroup.remove(vis.group);
        this.pieceMap.delete(id);
      }
    }

    // Sync multi-hit obstacles with crack transitions & impact recoil
    const aliveObs = new Set<string>();
    for (let r = 0; r < board.spec.rows; r++) {
      for (let c = 0; c < board.spec.cols; c++) {
        const obs = board.obstacles[r][c];
        if (obs.kind === 'none') continue;
        const key = `${r},${c}`;
        aliveObs.add(key);
        const existing = this.obstacleMap.get(key);
        if (!existing || existing.kind !== obs.kind || existing.hp !== obs.hp) {
          const tookHit = Boolean(existing && existing.hp > obs.hp && !instant);
          if (existing) {
            this.obstaclesGroup.remove(existing.group);
            disposeObstacleGroup(existing.group);
          }
          const group = buildObstacleGroup(obs.kind, obs.hp);
          const pos = this.cellToWorld(r, c, obs.kind === 'plasma_lock' ? 0.34 : 0.04);
          group.position.copy(pos);
          if (tookHit) {
            group.scale.setScalar(1.24);
            this.spawnBurst(new THREE.Vector3(pos.x, pos.y, 0.35), new THREE.Color(obs.kind === 'shield' ? 0xfde047 : 0x7dd3fc), 6, 3.8);
          }
          this.obstaclesGroup.add(group);
          this.obstacleMap.set(key, { group, kind: obs.kind, hp: obs.hp });
        }
      }
    }
    for (const [key, item] of Array.from(this.obstacleMap.entries())) {
      if (!aliveObs.has(key)) {
        if (!instant) {
          const wp = item.group.position;
          this.spawnBurst(new THREE.Vector3(wp.x, wp.y, 0.38), new THREE.Color(0xffffff), 10, 4.6);
        }
        this.obstaclesGroup.remove(item.group);
        disposeObstacleGroup(item.group);
        this.obstacleMap.delete(key);
      }
    }
  }

  public setSelectedCell(cell: [number, number] | null) {
    this.selectedCell = cell;
    if (!cell) {
      this.selectRing.visible = false;
      return;
    }
    const pos = this.cellToWorld(cell[0], cell[1], 0.38);
    this.selectRing.position.copy(pos);
    this.selectRing.visible = true;
  }

  public setHintMove(hint: { from: [number, number]; to: [number, number] } | null) {
    this.hintMove = hint;
    if (!hint) {
      this.hintRingA.visible = false;
      this.hintRingB.visible = false;
      return;
    }
    this.hintRingA.position.copy(this.cellToWorld(hint.from[0], hint.from[1], 0.36));
    this.hintRingB.position.copy(this.cellToWorld(hint.to[0], hint.to[1], 0.36));
    this.hintRingA.visible = true;
    this.hintRingB.visible = true;
  }

  public playVfxEvents(events: BoardVfxEvent[]) {
    const maxParticles = this.quality === 'low' ? 70 : isSoftwareGl ? 90 : 180;

    for (const ev of events) {
      const colHex = ev.color ?? (ev.targetKind ? OBJECT_COLORS[ev.targetKind].accent : this.galaxy.palette.primary);
      const color = new THREE.Color(colHex);

      if (ev.type === 'match' || ev.type === 'obstacle_hit') {
        const stride = this.particles.length > maxParticles * 0.7 ? 2 : 1;
        for (let i = 0; i < ev.cells.length; i += stride) {
          if (this.particles.length >= maxParticles) break;
          const [r, c] = ev.cells[i];
          const wp = this.cellToWorld(r, c, 0.2);
          this.spawnBurst(wp, color, ev.type === 'obstacle_hit' ? 4 : 6, 3.3);
        }
      } else if (ev.type === 'fusion') {
        const [or, oc] = ev.origin ?? [Math.floor(this.rows / 2), Math.floor(this.cols / 2)];
        const wp = this.cellToWorld(or, oc, 0.45);
        const haloGold = new THREE.Mesh(
          new THREE.RingGeometry(0.16, 0.48, 36),
          new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 1, side: THREE.DoubleSide }),
        );
        haloGold.position.copy(wp);
        this.vfxGroup.add(haloGold);
        this.effects.push({ obj: haloGold, life: 0.48, maxLife: 0.48, kind: 'ring' });
        this.spawnBurst(wp, new THREE.Color(0xfde047), 12, 4.5);
        this.spawnBurst(wp, new THREE.Color(0x00e1ff), 8, 3.6);
        this.shakeMag = Math.max(this.shakeMag, 0.14);
      } else if (ev.type === 'beam_h' || ev.type === 'beam_v') {
        const [or, oc] = ev.origin ?? [0, 0];
        const wp = this.cellToWorld(or, oc, 0.45);
        const len = (ev.type === 'beam_h' ? this.cols : this.rows) * CELL_SIZE + 1.2;
        const outer = new THREE.Mesh(
          new THREE.BoxGeometry(ev.type === 'beam_h' ? len : 0.46, ev.type === 'beam_v' ? len : 0.46, 0.16),
          new THREE.MeshBasicMaterial({ color: 0x00e1ff, transparent: true, opacity: 0.88 }),
        );
        outer.position.set(ev.type === 'beam_h' ? 0 : wp.x, ev.type === 'beam_v' ? 0 : wp.y, 0.44);
        const core = new THREE.Mesh(
          new THREE.BoxGeometry(ev.type === 'beam_h' ? len : 0.16, ev.type === 'beam_v' ? len : 0.16, 0.22),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }),
        );
        core.position.set(ev.type === 'beam_h' ? 0 : wp.x, ev.type === 'beam_v' ? 0 : wp.y, 0.48);
        this.vfxGroup.add(outer, core);
        this.effects.push({ obj: outer, life: 0.44, maxLife: 0.44, kind: 'beam' });
        this.effects.push({ obj: core, life: 0.34, maxLife: 0.34, kind: 'beam' });
        for (const [r, c] of ev.cells.slice(0, 9)) {
          if (this.particles.length >= maxParticles) break;
          this.spawnBurst(this.cellToWorld(r, c, 0.32), new THREE.Color(0x38bdf8), 3, 3.8);
        }
        this.shakeMag = Math.max(this.shakeMag, 0.24);
      } else if (ev.type === 'lightning') {
        const [or, oc] = ev.origin ?? [Math.floor(this.rows / 2), Math.floor(this.cols / 2)];
        const wp = this.cellToWorld(or, oc, 0.5);
        this.spawnLightningBolt(new THREE.Vector3(-this.cols * 0.56, wp.y, 0.52), new THREE.Vector3(this.cols * 0.56, wp.y, 0.52), 0x00e1ff);
        this.spawnLightningBolt(new THREE.Vector3(-this.cols * 0.56, wp.y, 0.56), new THREE.Vector3(this.cols * 0.56, wp.y, 0.56), 0xffffff);
        this.spawnLightningBolt(new THREE.Vector3(wp.x, -this.rows * 0.56, 0.52), new THREE.Vector3(wp.x, this.rows * 0.56, 0.52), 0xfde047);
        this.spawnLightningBolt(new THREE.Vector3(wp.x, -this.rows * 0.56, 0.56), new THREE.Vector3(wp.x, this.rows * 0.56, 0.56), 0xffffff);
        const flash = new THREE.Mesh(
          new THREE.RingGeometry(0.18, 0.52, 32),
          new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 1, side: THREE.DoubleSide }),
        );
        flash.position.copy(wp);
        this.vfxGroup.add(flash);
        this.effects.push({ obj: flash, life: 0.45, maxLife: 0.45, kind: 'ring' });
        this.shakeMag = Math.max(this.shakeMag, 0.3);
      } else if (ev.type === 'cosmic_blast' || ev.type === 'supernova' || ev.type === 'shockwave') {
        const [or, oc] = ev.origin ?? [Math.floor(this.rows / 2), Math.floor(this.cols / 2)];
        const wp = this.cellToWorld(or, oc, 0.48);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.18, ev.type === 'supernova' ? 0.65 : 0.44, 36),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.98, side: THREE.DoubleSide }),
        );
        ring.position.copy(wp);
        this.vfxGroup.add(ring);
        this.effects.push({ obj: ring, life: 0.58, maxLife: 0.58, kind: 'ring' });
        if (ev.type === 'supernova' || ev.type === 'cosmic_blast') {
          const innerRing = new THREE.Mesh(
            new THREE.RingGeometry(0.08, 0.35, 32),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
          );
          innerRing.position.copy(wp);
          this.vfxGroup.add(innerRing);
          this.effects.push({ obj: innerRing, life: 0.4, maxLife: 0.4, kind: 'ring' });
        }
        this.spawnBurst(wp, color, ev.type === 'supernova' ? 22 : 14, 5.4);
        this.shakeMag = Math.max(this.shakeMag, ev.type === 'supernova' ? 0.38 : 0.24);
      } else if (ev.type === 'black_hole') {
        const [or, oc] = ev.origin ?? [Math.floor(this.rows / 2), Math.floor(this.cols / 2)];
        const center = this.cellToWorld(or, oc, 0.5);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.55, 0.1, 12, 32),
          new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.95 }),
        );
        ring.position.copy(center);
        this.vfxGroup.add(ring);
        this.effects.push({ obj: ring, life: 0.78, maxLife: 0.78, kind: 'ring' });
        for (const [r, c] of ev.cells.slice(0, 18)) {
          if (this.particles.length >= maxParticles) break;
          const wp = this.cellToWorld(r, c, 0.25);
          this.spawnBurst(wp, new THREE.Color(0xc084fc), 2, 1.5, center);
        }
        this.shakeMag = Math.max(this.shakeMag, 0.32);
      } else if (ev.type === 'galactic_phenomenon') {
        const center = new THREE.Vector3(0, 0, 0.55);
        const flashA = new THREE.Mesh(
          new THREE.RingGeometry(0.3, 1.25, 42),
          new THREE.MeshBasicMaterial({ color: 0x00e1ff, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
        );
        const flashB = new THREE.Mesh(
          new THREE.RingGeometry(0.2, 0.85, 36),
          new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
        );
        flashA.position.copy(center);
        flashB.position.copy(center);
        this.vfxGroup.add(flashA, flashB);
        this.effects.push({ obj: flashA, life: 0.95, maxLife: 0.95, kind: 'ring' });
        this.effects.push({ obj: flashB, life: 0.72, maxLife: 0.72, kind: 'ring' });
        this.spawnBurst(center, new THREE.Color(0xf472b6), 26, 6.2);
        this.spawnBurst(center, new THREE.Color(0xfde047), 16, 4.8);
        this.shakeMag = Math.max(this.shakeMag, 0.45);
      } else if (ev.type === 'star_rain' || ev.type === 'meteor_storm') {
        const rainColor = ev.type === 'star_rain' ? new THREE.Color(0xfde047) : new THREE.Color(0x38bdf8);
        for (let i = 0; i < 8; i++) {
          if (this.particles.length >= maxParticles) break;
          const p = new THREE.Vector3((Math.random() - 0.5) * this.cols, this.rows * 0.65, 0.6);
          const m = new THREE.Mesh(this.sharedShardGeo, new THREE.MeshBasicMaterial({ color: rainColor, transparent: true, opacity: 0.95 }));
          m.position.copy(p);
          this.vfxGroup.add(m);
          this.particles.push({ mesh: m, vel: new THREE.Vector3(-2.4, -7.2, 0), life: 0.85, maxLife: 0.85 });
        }
      } else if (ev.type === 'satellite') {
        for (const [r, c] of ev.cells.slice(0, 8)) {
          const wp = this.cellToWorld(r, c, 0.42);
          this.spawnBurst(wp, new THREE.Color(0xfacc15), 5, 3.8);
        }
        this.shakeMag = Math.max(this.shakeMag, 0.22);
      }
    }
  }

  private spawnLightningBolt(a: THREE.Vector3, b: THREE.Vector3, colorHex: number) {
    const segs = 14;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 0.36;
        p.y += (Math.random() - 0.5) * 0.36;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 1 }));
    this.vfxGroup.add(line);
    this.effects.push({ obj: line, life: 0.34, maxLife: 0.34, kind: 'bolt' });
  }

  private spawnBurst(origin: THREE.Vector3, color: THREE.Color, count: number, speed: number, pullCenter?: THREE.Vector3) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sharedShardGeo, mat);
      mesh.position.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.2) * speed * 0.7;
      const vel = new THREE.Vector3(Math.cos(a) * speed * (0.5 + Math.random() * 0.6), Math.sin(a) * speed * (0.5 + Math.random() * 0.6), elev);
      this.vfxGroup.add(mesh);
      this.particles.push({ mesh, vel, life: 0.55 + Math.random() * 0.25, maxLife: 0.75, pullCenter: pullCenter?.clone() });
    }
  }

  private pickCell(clientX: number, clientY: number): [number, number] | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitPlanes, false);
    if (hits.length === 0) return null;
    const { r, c } = hits[0].object.userData as { r: number; c: number };
    return [r, c];
  }

  private handlePointerDown = (e: PointerEvent) => {
    const cell = this.pickCell(e.clientX, e.clientY);
    if (!cell) return;
    this.dragStartCell = cell;
    this.dragStartXY = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.dragStartCell || !this.dragStartXY) return;
    const dx = e.clientX - this.dragStartXY.x;
    const dy = e.clientY - this.dragStartXY.y;
    const thresh = 22;
    if (Math.hypot(dx, dy) >= thresh) {
      const [r, c] = this.dragStartCell;
      let tr = r;
      let tc = c;
      if (Math.abs(dx) > Math.abs(dy)) tc += dx > 0 ? 1 : -1;
      else tr += dy > 0 ? 1 : -1;
      this.dragStartCell = null;
      this.dragStartXY = null;
      if (tr >= 0 && tr < this.rows && tc >= 0 && tc < this.cols) {
        this.handlers.onSwap(r, c, tr, tc);
      }
    }
  };

  private handlePointerUp = () => {
    if (this.dragStartCell) {
      const [r, c] = this.dragStartCell;
      this.handlers.onTileClick(r, c);
    }
    this.dragStartCell = null;
    this.dragStartXY = null;
  };

  private resize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.fitCamera();
  }

  private scheduleNext(fn: (now: number) => void) {
    if (this.disposed) return;
    if (isSoftwareGl) {
      window.requestAnimationFrame(() => window.setTimeout(() => fn(performance.now()), 32));
    } else {
      this.rafId = window.requestAnimationFrame(fn);
    }
  }

  private tick = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Gentle living animation on every 3D object
    this.pieceMap.forEach((vis) => {
      vis.group.position.x = THREE.MathUtils.damp(vis.group.position.x, vis.targetPos.x, 14, dt);
      vis.group.position.y = THREE.MathUtils.damp(vis.group.position.y, vis.targetPos.y, 12, dt);
      vis.group.position.z = THREE.MathUtils.damp(vis.group.position.z, vis.targetPos.z, 14, dt);

      const isSelected =
        this.selectedCell !== null &&
        Math.abs(vis.targetPos.x - this.cellToWorld(this.selectedCell[0], this.selectedCell[1]).x) < 0.1 &&
        Math.abs(vis.targetPos.y - this.cellToWorld(this.selectedCell[0], this.selectedCell[1]).y) < 0.1;

      const wantScale = isSelected ? vis.targetScale * (1.16 + Math.sin(this.elapsed * 7) * 0.05) : vis.targetScale;
      const curScale = THREE.MathUtils.damp(vis.group.scale.x, wantScale, 12, dt);
      vis.group.scale.setScalar(curScale);

      const body = vis.group.getObjectByName('model_body');
      if (body) {
        const k = vis.group.userData.kind;
        if (k === 'mini_galaxy' || k === 'black_hole' || k === 'energy_sphere') {
          // Mesmerizing vortex objects keep a smooth gentle spin
          body.rotation.y += dt * (k === 'mini_galaxy' ? 0.9 : 0.6);
        } else {
          // Planets, moons, stars, crystals & meteorites sway gracefully facing the player
          body.rotation.y = Math.sin(this.elapsed * 0.85 + vis.phase) * 0.24;
          body.rotation.z = Math.sin(this.elapsed * 0.62 + vis.phase) * 0.08;
        }
        body.position.y = Math.sin(this.elapsed * 2.0 + vis.phase) * 0.028;
      }
      const overlay = vis.group.getObjectByName('special_overlay');
      if (overlay) {
        overlay.rotation.z += dt * (overlay.userData.spin || 2.0);
      }
    });

    // Pulse selection & hint rings
    if (this.selectRing.visible) {
      const s = 1 + Math.sin(this.elapsed * 8) * 0.06;
      this.selectRing.scale.setScalar(s);
    }
    if (this.hintMove) {
      const hs = 0.96 + Math.sin(this.elapsed * 6) * 0.12;
      this.hintRingA.scale.setScalar(hs);
      this.hintRingB.scale.setScalar(hs);
    }

    // Smoothly settle hit-recoil and gently animate Martian / Astro-Robot blockers
    this.obstacleMap.forEach((o) => {
      if (Math.abs(o.group.scale.x - 1) > 0.005) {
        const s = THREE.MathUtils.damp(o.group.scale.x, 1, 14, dt);
        o.group.scale.setScalar(s);
      }
      if (o.kind === 'martian' || o.kind === 'astro_bot') {
        const ch = o.group.getObjectByName('char_body');
        if (ch) {
          const ph = Number(o.group.userData.phase) || 0;
          ch.position.y = Math.sin(this.elapsed * 2.6 + ph) * 0.032;
          ch.rotation.z = Math.sin(this.elapsed * 1.9 + ph) * 0.075;
        }
      }
    });

    // Rotate portals
    this.portalsGroup.children.forEach((child, i) => {
      child.rotation.z += dt * (i % 2 === 0 ? 1.8 : -1.8);
    });

    // Update burst / suction particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.vfxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      if (p.pullCenter) {
        TMP_POS.subVectors(p.pullCenter, p.mesh.position).normalize().multiplyScalar(8.5);
        p.vel.lerp(TMP_POS, dt * 5);
      } else {
        p.vel.y -= dt * 3.8;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 3;
      const ratio = Math.max(0, p.life / p.maxLife);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
      p.mesh.scale.setScalar(0.5 + ratio * 0.8);
    }

    // Update transient beam / ring / lightning effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.vfxGroup.remove(fx.obj);
        const m = fx.obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material && !Array.isArray(m.material)) m.material.dispose();
        this.effects.splice(i, 1);
        continue;
      }
      const t = 1 - fx.life / fx.maxLife;
      const mat = (fx.obj as THREE.Mesh).material as THREE.Material & { opacity?: number };
      if ('opacity' in mat) mat.opacity = 1 - t;
      if (fx.kind === 'ring') {
        fx.obj.scale.setScalar(1 + t * 5.2);
      }
    }

    // Soft camera shake decay
    if (this.shakeMag > 0.005) {
      this.camera.position.set(
        this.baseCamPos.x + (Math.random() - 0.5) * this.shakeMag,
        this.baseCamPos.y + (Math.random() - 0.5) * this.shakeMag,
        this.baseCamPos.z,
      );
      this.shakeMag = THREE.MathUtils.damp(this.shakeMag, 0, 10, dt);
    } else {
      this.camera.position.copy(this.baseCamPos);
    }

    this.bgStarPoints.rotation.z += dt * 0.015;
    this.renderer.render(this.scene, this.camera);
    this.scheduleNext(this.tick);
  };

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlePointerDown);
    el.removeEventListener('pointermove', this.handlePointerMove);
    el.removeEventListener('pointerup', this.handlePointerUp);
    el.removeEventListener('pointercancel', this.handlePointerUp);
    el.removeEventListener('webglcontextlost', this.onContextLost);
    this.clearPieces();
    this.clearObstacles();
    this.sharedShardGeo.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
  }
}
