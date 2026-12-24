import * as THREE from 'three';
import { isSoftwareGl } from '../../three/coreEngine';
import { GalaxyDefinition, QualityPreset } from './types';

function createEarthTextures() {
  // Day albedo (continents, oceans, mountain tints, deserts, polar ice)
  const w = 1024;
  const h = 512;
  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = w;
  dayCanvas.height = h;
  const dctx = dayCanvas.getContext('2d')!;

  const oceanGrad = dctx.createLinearGradient(0, 0, 0, h);
  oceanGrad.addColorStop(0, '#0f3057');
  oceanGrad.addColorStop(0.2, '#0b3c75');
  oceanGrad.addColorStop(0.5, '#074f9e');
  oceanGrad.addColorStop(0.8, '#0b3c75');
  oceanGrad.addColorStop(1, '#0f3057');
  dctx.fillStyle = oceanGrad;
  dctx.fillRect(0, 0, w, h);

  // Deterministic pseudo-continents
  const blobs = [
    // Americas
    [220, 155, 88, 62, '#1f6f43'], [255, 225, 42, 34, '#2d7a46'], [295, 310, 58, 78, '#21693d'],
    // Europe & Africa
    [515, 138, 64, 42, '#2b7a4b'], [525, 240, 68, 74, '#b89652'], [545, 305, 46, 56, '#266d40'],
    // Asia
    [665, 148, 132, 68, '#2c7844'], [715, 198, 76, 46, '#b08f54'], [795, 240, 38, 28, '#2d7a46'],
    // Australia
    [825, 338, 52, 36, '#b07b42'],
  ] as const;

  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = w;
  nightCanvas.height = h;
  const nctx = nightCanvas.getContext('2d')!;
  nctx.fillStyle = '#000000';
  nctx.fillRect(0, 0, w, h);

  for (const [bx, by, rx, ry, col] of blobs) {
    dctx.fillStyle = col;
    dctx.beginPath();
    dctx.ellipse(bx, by, rx, ry, 0.15, 0, Math.PI * 2);
    dctx.fill();
    // Subtle jagged coastline speckles
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const sx = bx + Math.cos(a) * rx * (0.72 + Math.sin(i * 3.1) * 0.28);
      const sy = by + Math.sin(a) * ry * (0.72 + Math.cos(i * 2.7) * 0.28);
      dctx.beginPath();
      dctx.arc(sx, sy, 14 + (i % 5) * 4, 0, Math.PI * 2);
      dctx.fill();
    }
    // Glowing city lights along continents
    nctx.fillStyle = 'rgba(255, 214, 120, 0.85)';
    for (let i = 0; i < 36; i++) {
      const cx = bx + (Math.sin(i * 12.7 + bx) * 0.65) * rx;
      const cy = by + (Math.cos(i * 8.3 + by) * 0.65) * ry;
      nctx.beginPath();
      nctx.arc(cx, cy, 1.3 + (i % 3) * 0.7, 0, Math.PI * 2);
      nctx.fill();
    }
  }

  // Polar ice caps
  dctx.fillStyle = '#dbeafe';
  dctx.fillRect(0, 0, w, 34);
  dctx.fillRect(0, h - 38, w, 38);

  // Clouds texture
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = w;
  cloudCanvas.height = h;
  const cctx = cloudCanvas.getContext('2d')!;
  cctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 85; i++) {
    const x = (i * 137) % w;
    const y = 30 + ((i * 89) % (h - 60));
    const rx = 28 + (i % 7) * 14;
    const ry = 8 + (i % 4) * 5;
    cctx.fillStyle = 'rgba(240,249,255,0.28)';
    cctx.beginPath();
    cctx.ellipse(x, y, rx, ry, (i % 5 - 2) * 0.08, 0, Math.PI * 2);
    cctx.fill();
  }

  const dayTex = new THREE.CanvasTexture(dayCanvas);
  dayTex.colorSpace = THREE.SRGBColorSpace;
  const nightTex = new THREE.CanvasTexture(nightCanvas);
  nightTex.colorSpace = THREE.SRGBColorSpace;
  const cloudTex = new THREE.CanvasTexture(cloudCanvas);
  cloudTex.colorSpace = THREE.SRGBColorSpace;

  return { dayTex, nightTex, cloudTex };
}

function createSpiralGalaxyPoints(colorHexA: string, colorHexB: string, count: number, radius: number): THREE.Points {
  const pos = new Float32Array(count * 3);
  const cols = new Float32Array(count * 3);
  const cA = new THREE.Color(colorHexA);
  const cB = new THREE.Color(colorHexB);
  const cT = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const arm = i % 4;
    const t = Math.pow(i / count, 0.72);
    const r = t * radius;
    const a = arm * (Math.PI / 2) + t * 5.8 + (Math.random() - 0.5) * 0.45;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 0.35 * (1 - t * 0.6);
    pos[i * 3 + 2] = Math.sin(a) * r;
    cT.lerpColors(cA, cB, t);
    cols[i * 3] = cT.r;
    cols[i * 3 + 1] = cT.g;
    cols[i * 3 + 2] = cT.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.14,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
}

function buildSatelliteMesh(): THREE.Group {
  const g = new THREE.Group();
  const bus = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.14, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 }),
  );
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x00c2ff,
    emissiveIntensity: 0.45,
    metalness: 0.6,
    roughness: 0.22,
  });
  const wL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.14), wingMat);
  wL.position.x = -0.3;
  const wR = wL.clone();
  wR.position.x = 0.3;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
  );
  beacon.position.y = 0.11;
  g.add(bus, wL, wR, beacon);
  return g;
}

export class SpaceBackdrop3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private earthGroup: THREE.Group;
  private earthMesh: THREE.Mesh;
  private cloudsMesh: THREE.Mesh;
  private auroraMat: THREE.ShaderMaterial;
  private nebulaMat: THREE.ShaderMaterial;
  private orbitsGroup: THREE.Group;
  private satellites: Array<{ pivot: THREE.Group; speed: number }> = [];
  private lightningLines: Array<{ line: THREE.Line; timer: number; nextTrigger: number }> = [];
  private shootingStars: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
  private bgGalaxies: THREE.Points[] = [];
  private warpGroup: THREE.Group;
  private warpActive = false;
  private warpProgress = 0;
  private hubMode = true;
  private disposed = false;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private visible = true;
  private onContextLost: (e: Event) => void;
  private resizeObserver: ResizeObserver;
  private quality: QualityPreset;

  constructor(container: HTMLElement, initialGalaxy: GalaxyDefinition, quality: QualityPreset) {
    this.container = container;
    this.quality = quality;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && quality !== 'low',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(this.computeDpr());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.onContextLost = (e) => {
      e.preventDefault();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialGalaxy.palette.bgHex);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 180);
    this.camera.position.set(0, 0.9, 7.9);
    this.camera.lookAt(0, 0, 0);

    // Lighting
    const hemi = new THREE.HemisphereLight(0x9bd7ff, 0x0b1630, 0.85);
    const sun = new THREE.DirectionalLight(0xfff5e1, 2.4);
    sun.position.set(10, 6, 8);
    const rim = new THREE.DirectionalLight(0x00c2ff, 1.35);
    rim.position.set(-9, 3, -6);
    this.scene.add(hemi, sun, rim);

    // Multicolored Nebula dome shader
    this.nebulaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(initialGalaxy.palette.nebulaA) },
        uColorB: { value: new THREE.Color(initialGalaxy.palette.nebulaB) },
        uAccent: { value: new THREE.Color(initialGalaxy.palette.primary) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uAccent;
        varying vec3 vDir;

        float hash(vec3 p) {
          return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        }
        float noise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = hash(i);
          float n100 = hash(i + vec3(1.0, 0.0, 0.0));
          float n010 = hash(i + vec3(0.0, 1.0, 0.0));
          float n110 = hash(i + vec3(1.0, 1.0, 0.0));
          float n001 = hash(i + vec3(0.0, 0.0, 1.0));
          float n101 = hash(i + vec3(1.0, 0.0, 1.0));
          float n011 = hash(i + vec3(0.0, 1.0, 1.0));
          float n111 = hash(i + vec3(1.0, 1.0, 1.0));
          return mix(
            mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
            mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
            f.z
          );
        }
        void main() {
          vec3 d = normalize(vDir);
          float n1 = noise(d * 2.8 + vec3(uTime * 0.02, -uTime * 0.015, 0.0));
          float n2 = noise(d * 5.6 - vec3(0.0, uTime * 0.025, uTime * 0.01));
          float band = smoothstep(0.25, 0.85, n1 * 0.65 + n2 * 0.35);
          vec3 col = mix(vec3(0.015, 0.025, 0.065), uColorA, band * 0.62);
          col = mix(col, uColorB, smoothstep(0.45, 0.92, n2) * 0.48);
          float glow = pow(max(0.0, 1.0 - abs(d.y + 0.15)), 4.0) * band * 0.25;
          col += uAccent * glow;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(68, 28, 18), this.nebulaMat);
    this.scene.add(skyDome);

    // Deep starfield
    const starCount = quality === 'low' ? 600 : isSoftwareGl ? 900 : 1800;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 18 + Math.random() * 44;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = Math.random();
      starCol[i * 3] = tint > 0.7 ? 0.8 : 1;
      starCol[i * 3 + 1] = tint > 0.4 ? 0.92 : 0.82;
      starCol[i * 3 + 2] = 1;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    sGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    this.scene.add(
      new THREE.Points(
        sGeo,
        new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false }),
      ),
    );

    // Distant swirling spiral galaxies
    const g1 = createSpiralGalaxyPoints(initialGalaxy.palette.primary, initialGalaxy.palette.secondary, 420, 7.5);
    g1.position.set(-14, 5.5, -24);
    g1.rotation.set(0.85, 0.3, 0.4);
    const g2 = createSpiralGalaxyPoints(initialGalaxy.palette.accent, initialGalaxy.palette.nebulaB, 340, 6.2);
    g2.position.set(16, -4.5, -28);
    g2.rotation.set(1.1, -0.4, -0.5);
    this.bgGalaxies.push(g1, g2);
    this.scene.add(g1, g2);

    // Rotating 360° Realistic Procedural Earth
    this.earthGroup = new THREE.Group();
    this.earthGroup.position.set(0, -0.1, 0);
    this.earthGroup.rotation.z = 0.22;
    this.earthGroup.scale.setScalar(1.08);
    const { dayTex, nightTex, cloudTex } = createEarthTextures();

    this.earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.35, 48, 36),
      new THREE.MeshPhysicalMaterial({
        map: dayTex,
        emissiveMap: nightTex,
        emissive: new THREE.Color(0xffd27a),
        emissiveIntensity: 0.55,
        roughness: 0.48,
        metalness: 0.08,
        clearcoat: 0.32,
      }),
    );
    this.cloudsMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.41, 36, 28),
      new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );

    // Atmospheric Fresnel Glow Shell
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x00c2ff) } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float rim = 1.0 - max(0.0, dot(normalize(vViewPos), vNormal));
          float alpha = pow(rim, 3.0) * 0.85;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(2.6, 36, 28), atmoMat);

    // Shimmering Aurora Borealis Ribbons around North & South poles
    this.auroraMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(0x2dd4bf) },
        uColorB: { value: new THREE.Color(0x38bdf8) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        void main() {
          float wave = sin(vUv.x * 24.0 + uTime * 1.8) * 0.5 + 0.5;
          float wave2 = cos(vUv.x * 16.0 - uTime * 1.3) * 0.5 + 0.5;
          float vert = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
          float alpha = vert * (0.28 + 0.55 * wave * wave2);
          vec3 col = mix(uColorA, uColorB, wave2);
          gl_FragColor = vec4(col, alpha * 0.65);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const northAurora = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 0.92, 0.55, 48, 1, true),
      this.auroraMat,
    );
    northAurora.position.y = 2.15;
    const southAurora = northAurora.clone();
    southAurora.position.y = -2.15;
    southAurora.rotation.x = Math.PI;

    this.earthGroup.add(this.earthMesh, this.cloudsMesh, atmoMesh, northAurora, southAurora);
    this.scene.add(this.earthGroup);

    // Luminous Electric-Blue Orbital Rings + Animated Satellites
    this.orbitsGroup = new THREE.Group();
    const orbitConfigs = [
      { r: 3.35, tiltX: Math.PI * 0.44, tiltZ: 0.25, speed: 0.38, color: 0x00c2ff },
      { r: 3.95, tiltX: Math.PI * 0.58, tiltZ: -0.45, speed: -0.26, color: 0x38bdf8 },
      { r: 4.55, tiltX: Math.PI * 0.36, tiltZ: 0.65, speed: 0.19, color: 0x818cf8 },
    ];
    for (const cfg of orbitConfigs) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.r, 0.02, 8, 96),
        new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.62 }),
      );
      ring.rotation.x = cfg.tiltX;
      ring.rotation.z = cfg.tiltZ;
      this.orbitsGroup.add(ring);

      const pivot = new THREE.Group();
      pivot.rotation.x = cfg.tiltX - Math.PI / 2;
      pivot.rotation.z = cfg.tiltZ;
      const sat = buildSatelliteMesh();
      sat.position.set(cfg.r, 0, 0);
      pivot.add(sat);
      this.orbitsGroup.add(pivot);
      this.satellites.push({ pivot, speed: cfg.speed });
    }
    this.scene.add(this.orbitsGroup);

    // Electric Lightning Arcs around orbital ring
    for (let i = 0; i < 3; i++) {
      const pts = Array.from({ length: 14 }, () => new THREE.Vector3());
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: i === 2 ? 0xfde047 : 0x00e1ff, transparent: true, opacity: 0 }),
      );
      this.scene.add(line);
      this.lightningLines.push({ line, timer: 0, nextTrigger: 0.8 + i * 1.4 });
    }

    // Shooting stars pool
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.04, 1.8, 6),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0 }),
      );
      m.rotation.z = Math.PI * 0.35;
      this.scene.add(m);
      this.shootingStars.push({ mesh: m, vel: new THREE.Vector3(-8, -3.5, 0), life: -Math.random() * 5 });
    }

    // Intergalactic Hyperspace Warp Tunnel (shown during galaxy travel)
    this.warpGroup = new THREE.Group();
    this.warpGroup.visible = false;
    for (let i = 0; i < 24; i++) {
      const col = i % 3 === 0 ? 0x00e1ff : i % 3 === 1 ? 0xa855f7 : 0xfde047;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6 + (i % 4) * 0.25, 0.055, 8, 42),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78 }),
      );
      ring.position.z = 8 - i * 2.2;
      this.warpGroup.add(ring);
    }
    this.scene.add(this.warpGroup);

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

  public setGalaxyTheme(galaxy: GalaxyDefinition) {
    this.scene.background = new THREE.Color(galaxy.palette.bgHex);
    this.nebulaMat.uniforms.uColorA.value.set(galaxy.palette.nebulaA);
    this.nebulaMat.uniforms.uColorB.value.set(galaxy.palette.nebulaB);
    this.nebulaMat.uniforms.uAccent.value.set(galaxy.palette.primary);
    this.auroraMat.uniforms.uColorA.value.set(galaxy.palette.primary);
    this.auroraMat.uniforms.uColorB.value.set(galaxy.palette.accent);
  }

  public setVisible(v: boolean) {
    this.visible = v;
  }

  public setHubMode(isHub: boolean) {
    this.hubMode = isHub;
  }

  public triggerWarpTransition() {
    this.warpActive = true;
    this.warpProgress = 0;
    this.warpGroup.visible = true;
  }

  private refreshLightningBolt(line: THREE.Line, phase: number) {
    const pos = line.geometry.attributes.position as THREE.BufferAttribute;
    const baseAngle = phase * 2.1;
    const r = 3.38;
    for (let i = 0; i < pos.count; i++) {
      const t = i / (pos.count - 1);
      const a = baseAngle + t * 1.45;
      const jitter = (i === 0 || i === pos.count - 1 ? 0 : 1) * (Math.random() - 0.5) * 0.42;
      pos.setXYZ(
        i,
        Math.cos(a) * (r + jitter),
        Math.sin(t * 4.5 + phase) * 0.75 + jitter,
        Math.sin(a) * (r + jitter),
      );
    }
    pos.needsUpdate = true;
  }

  private resize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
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

    if (!this.visible && !this.warpActive) {
      this.scheduleNext(this.tick);
      return;
    }

    this.nebulaMat.uniforms.uTime.value = this.elapsed;
    this.auroraMat.uniforms.uTime.value = this.elapsed;

    // Smooth Earth 360° rotation + graceful framing shift (right of title on wide hub screen)
    this.earthMesh.rotation.y += dt * 0.16;
    this.cloudsMesh.rotation.y += dt * 0.21;
    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    const targetEarthX = this.hubMode && aspect > 1.25 ? 1.55 : 0;
    const targetEarthScale = this.hubMode ? 1.12 : 0.9;
    this.earthGroup.position.x = THREE.MathUtils.damp(this.earthGroup.position.x, targetEarthX, 3.2, dt);
    this.earthGroup.position.y = -0.08 + Math.sin(this.elapsed * 0.55) * 0.08;
    const nextScale = THREE.MathUtils.damp(this.earthGroup.scale.x, targetEarthScale, 3.2, dt);
    this.earthGroup.scale.setScalar(nextScale);
    this.orbitsGroup.position.x = this.earthGroup.position.x;
    this.orbitsGroup.scale.setScalar(nextScale / 1.08);

    // Orbit satellites
    for (const s of this.satellites) {
      s.pivot.rotation.y += dt * s.speed;
    }
    // Slowly rotate background galaxies
    for (let i = 0; i < this.bgGalaxies.length; i++) {
      this.bgGalaxies[i].rotation.y += dt * (i === 0 ? 0.06 : -0.05);
    }

    // Electric arcs flashing along orbits
    for (const arc of this.lightningLines) {
      arc.nextTrigger -= dt;
      if (arc.nextTrigger <= 0) {
        this.refreshLightningBolt(arc.line, this.elapsed);
        arc.timer = 0.22;
        arc.nextTrigger = 1.6 + Math.random() * 2.8;
      }
      if (arc.timer > 0) {
        arc.timer -= dt;
        (arc.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, arc.timer / 0.22) * 0.9;
      } else {
        (arc.line.material as THREE.LineBasicMaterial).opacity = 0;
      }
    }

    // Shooting stars
    for (const st of this.shootingStars) {
      st.life += dt;
      const mat = st.mesh.material as THREE.MeshBasicMaterial;
      if (st.life > 0 && st.life < 1.2) {
        st.mesh.position.addScaledVector(st.vel, dt);
        mat.opacity = Math.sin((st.life / 1.2) * Math.PI) * 0.9;
      } else if (st.life >= 1.2) {
        st.mesh.position.set(8 + Math.random() * 14, 6 + Math.random() * 7, -8 - Math.random() * 14);
        st.life = -1.5 - Math.random() * 4;
        mat.opacity = 0;
      }
    }

    // Hyperspace Warp Tunnel effect
    if (this.warpActive) {
      this.warpProgress += dt;
      this.camera.fov = THREE.MathUtils.lerp(48, 86, Math.sin(Math.min(1, this.warpProgress / 1.35) * Math.PI));
      this.camera.updateProjectionMatrix();
      this.warpGroup.children.forEach((child, idx) => {
        child.position.z += dt * 42;
        child.rotation.z += dt * (idx % 2 === 0 ? 1.8 : -1.8);
        if (child.position.z > 12) child.position.z -= 52;
      });
      if (this.warpProgress >= 1.35) {
        this.warpActive = false;
        this.warpGroup.visible = false;
        this.camera.fov = 48;
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Gentle orbital camera breathing
      this.camera.position.x = Math.sin(this.elapsed * 0.14) * 0.65;
      this.camera.position.y = 1.25 + Math.cos(this.elapsed * 0.18) * 0.25;
      this.camera.lookAt(0, -0.05, 0);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNext(this.tick);
  };

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material;
      const cleanMat = (x: THREE.Material) => {
        const rec = x as unknown as Record<string, unknown>;
        for (const k of ['map', 'emissiveMap']) {
          if (rec[k] instanceof THREE.Texture) (rec[k] as THREE.Texture).dispose();
        }
        x.dispose();
      };
      if (Array.isArray(mat)) mat.forEach(cleanMat);
      else if (mat) cleanMat(mat);
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
