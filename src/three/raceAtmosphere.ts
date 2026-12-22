import * as THREE from 'three';
import type { BuiltSplineTrack } from './trackBuilder';
import type { WeatherMode } from './raceSettings';

export interface RaceAtmosphereController {
  group: THREE.Group;
  setStartLights: (litCount: number, isGo: boolean) => void;
  setCheckeredFinishActive: (active: boolean) => void;
  update: (dt: number, elapsed: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

/**
 * Rich motorsport life exclusively for RacingGame:
 * - Tiered grandstands with canopies & BUZZ MOTORSPORT banners
 * - Pit lane garages & race control tower
 * - Animated spectators cheering & waving colored flags
 * - Animated race marshals waving green/checkered flags
 * - Outer-corner safety barriers (Tecpro/Armco only on high-curvature apexes)
 * - F1/GT 5-red-lights-out starting gantry synced to countdown
 * - Gradient atmospheric Sky Dome (day / sunset / night)
 * - GPU-efficient falling rain streaks
 */
export function buildRaceAtmosphere(
  track: BuiltSplineTrack,
  opts: {
    mood: 'day' | 'sunset' | 'night';
    weather: WeatherMode;
    crowdCount: number;
    rainCount: number;
    enableCheckpoints: boolean;
  },
): RaceAtmosphereController {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // 1. Atmospheric gradient Sky Dome (renders beautifully on every GPU)
  const topCol = opts.mood === 'night' ? 0x050b18 : opts.mood === 'sunset' ? 0x243b68 : 0x2f76c7;
  const midCol = opts.mood === 'night' ? 0x0f1b34 : opts.mood === 'sunset' ? 0xc26e5a : 0x7cb6ec;
  const horCol = opts.mood === 'night' ? 0x1b2742 : opts.mood === 'sunset' ? 0xf2ad78 : 0xd4e9f9;
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(topCol) },
        uMid: { value: new THREE.Color(midCol) },
        uHor: { value: new THREE.Color(horCol) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = mix(uHor, uMid, smoothstep(-0.04, 0.28, h));
          col = mix(col, uTop, smoothstep(0.24, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1450, 28, 16)), skyMat);
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // Subtle stars on night races
  if (opts.mood === 'night') {
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.18 + Math.random() * 0.82);
      const r = 1280;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = trackGeo(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      trackMat(new THREE.PointsMaterial({ color: 0xe6f0ff, size: 3.4, transparent: true, opacity: 0.72, depthWrite: false })),
    );
    group.add(stars);
  }

  // 2. Starting Grid Painted Boxes + 5-Light F1/GT Start Signal Bar
  const startFrame = track.getFrameAtU(0);
  const gantryAngle = Math.atan2(startFrame.tangent.x, startFrame.tangent.z);
  const startLightsGroup = new THREE.Group();
  startLightsGroup.position.copy(startFrame.pos);
  startLightsGroup.rotation.y = gantryAngle;
  group.add(startLightsGroup);

  const housing = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 0.92, 0.45)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.45, metalness: 0.6 })),
  );
  housing.position.set(0, 6.75, 0.52);
  startLightsGroup.add(housing);

  const startLampMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 5; i++) {
    const lampMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x261215 }));
    startLampMats.push(lampMat);
    const lens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.28, 16)), lampMat);
    lens.position.set((i - 2) * 1.05, 6.75, 0.76);
    startLightsGroup.add(lens);
    const lensBack = lens.clone();
    lensBack.position.z = 0.28;
    lensBack.rotation.y = Math.PI;
    startLightsGroup.add(lensBack);
  }

  // Painted starting grid slots behind the line
  const gridSlotMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.72, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  for (let i = 0; i < 6; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -1 : 1;
    const slotU = (1 - (8 + row * 8) / track.length + 1) % 1;
    const sf = track.getFrameAtU(slotU);
    const sp = sf.pos.clone().addScaledVector(sf.right, col * 3.1);
    const bar = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.5, 0.22)), gridSlotMat);
    bar.rotation.x = -Math.PI / 2;
    bar.rotation.z = -Math.atan2(sf.tangent.x, sf.tangent.z);
    bar.position.set(sp.x, sf.pos.y + 0.08, sp.z);
    group.add(bar);
  }

  // 3. Main Grandstand (Left side of start straight) + Pit Lane Building (Right side)
  const standMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85 }));
  const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.35 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.35, metalness: 0.75 }));
  const bayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x18212e,
      emissive: opts.mood === 'night' ? 0x26486e : 0x0c1724,
      emissiveIntensity: opts.mood === 'night' ? 1.2 : 0.35,
      roughness: 0.65,
    }),
  );

  // Original motorsport sponsor fascia banner texture
  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 1024;
  bannerCanvas.height = 128;
  const bc = bannerCanvas.getContext('2d')!;
  bc.fillStyle = '#0c1d33';
  bc.fillRect(0, 0, 1024, 128);
  bc.fillStyle = '#0284c7';
  bc.fillRect(0, 0, 1024, 10);
  bc.fillRect(0, 118, 1024, 10);
  bc.fillStyle = '#f8fafc';
  bc.font = 'bold 48px sans-serif';
  bc.textAlign = 'center';
  bc.textBaseline = 'middle';
  bc.fillText('BUZZ MOTORSPORT  ·  GT SERIES  ·  APEX', 512, 66);
  const bannerTex = new THREE.CanvasTexture(bannerCanvas);
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(bannerTex);
  const fasciaMat = trackMat(new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.5 }));

  const placeComplexAtU = (u: number, side: number, isPit: boolean) => {
    const f = track.getFrameAtU(u);
    const offset = track.roadHalfWidth + 14.5;
    const p = f.pos.clone().addScaledVector(f.right, side * offset);
    p.y = track.surfaceHeight(f.pos.y, offset, p.x, p.z);
    const angle = Math.atan2(f.tangent.x, f.tangent.z) + (side > 0 ? Math.PI : 0);
    const g = new THREE.Group();
    g.position.copy(p);
    g.rotation.y = angle;
    if (isPit) {
      // Pit lane building with 6 open glowing garages + race control deck
      const mainBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 6.2, 42)), standMat);
      mainBlock.position.set(0, 3.1, 0);
      mainBlock.receiveShadow = true;
      g.add(mainBlock);
      for (let i = 0; i < 6; i++) {
        const door = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 3.4)), bayMat);
        door.rotation.y = Math.PI / 2;
        door.position.set(5.06, 1.8, -16 + i * 6.4);
        g.add(door);
      }
      const controlDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.5, 4.2, 11)), steelMat);
      controlDeck.position.set(0, 8.2, 10);
      g.add(controlDeck);
      const fascia = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(38, 1.5)), fasciaMat);
      fascia.rotation.y = Math.PI / 2;
      fascia.position.set(5.12, 5.4, 0);
      g.add(fascia);
    } else {
      // Tiered Grandstand with steel pillars & sloping canopy roof
      for (let t = 0; t < 5; t++) {
        const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.05 + t * 0.9, 44)), standMat);
        step.position.set(-2.5 - t * 2.0, (1.05 + t * 0.9) * 0.5, 0);
        step.receiveShadow = true;
        g.add(step);
      }
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.5, 0.45, 45)), canopyMat);
      roof.position.set(-6.0, 9.2, 0);
      roof.rotation.z = -0.14;
      g.add(roof);
      for (const z of [-20, 0, 20]) {
        const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 9.2, 0.45)), steelMat);
        col.position.set(-10.8, 4.6, z);
        g.add(col);
      }
      const banner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(42, 1.35)), fasciaMat);
      banner.rotation.y = Math.PI / 2;
      banner.position.set(-0.2, 8.6, 0);
      g.add(banner);
    }
    group.add(g);
  };

  placeComplexAtU(0.99, -1, false);
  placeComplexAtU(0.03, -1, false);
  placeComplexAtU(0.01, 1, true);

  // 4. Outer-corner safety barriers (Tecpro red/white stripes ONLY on sharp curves!)
  const barrierRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 }));
  const barrierWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 }));
  const barrierGeo = trackGeo(new THREE.BoxGeometry(0.65, 1.0, 3.6));
  const redMats: THREE.Matrix4[] = [];
  const whiteMats: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const nSamples = track.samples.length;
  for (let i = 0; i < nSamples; i += 4) {
    const a = track.samples[i];
    const b = track.samples[(i + 12) % nSamples];
    if (a.pos.y > 22) continue;
    const crossY = a.tangent.x * b.tangent.z - a.tangent.z * b.tangent.x;
    if (Math.abs(crossY) < 0.24) continue; // Only place barriers on genuine sharp corners!
    const outerSide = crossY > 0 ? -1 : 1;
    const off = track.roadHalfWidth + 1.5;
    const bp = a.pos.clone().addScaledVector(a.right, outerSide * off);
    bp.y = track.surfaceHeight(a.pos.y, off, bp.x, bp.z) + 0.5;
    dummy.position.copy(bp);
    dummy.rotation.set(0, Math.atan2(a.tangent.x, a.tangent.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    if (((i / 4) | 0) % 2 === 0) redMats.push(dummy.matrix.clone());
    else whiteMats.push(dummy.matrix.clone());
  }
  if (redMats.length) {
    const im = new THREE.InstancedMesh(barrierGeo, barrierRedMat, redMats.length);
    redMats.forEach((m, idx) => im.setMatrixAt(idx, m));
    im.computeBoundingSphere();
    group.add(im);
  }
  if (whiteMats.length) {
    const im = new THREE.InstancedMesh(barrierGeo, barrierWhiteMat, whiteMats.length);
    whiteMats.forEach((m, idx) => im.setMatrixAt(idx, m));
    im.computeBoundingSphere();
    group.add(im);
  }

  // 5. Animated Crowd Spectators & Waving Flags
  const crowdGeo = trackGeo(new THREE.CapsuleGeometry(0.24, 0.92, 3, 6));
  const crowdMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }));
  const crowdCount = Math.max(20, opts.crowdCount);
  const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
  const crowdBases: Array<{ x: number; y: number; z: number; phase: number; yaw: number }> = [];
  const palette = [0xef4444, 0x3b82f6, 0xfacc15, 0x10b981, 0xf8fafc, 0xf97316, 0xa855f7];
  const colorTmp = new THREE.Color();
  for (let i = 0; i < crowdCount; i++) {
    let x = 0;
    let y = 0;
    let z = 0;
    let yaw = 0;
    if (i < crowdCount * 0.65) {
      // Grandstand seating rows near start/finish
      const u = i % 2 === 0 ? 0.985 + ((i * 17) % 100) * 0.0002 : 0.01 + ((i * 23) % 100) * 0.00025;
      const tier = i % 5;
      const f = track.getFrameAtU(u % 1);
      const off = track.roadHalfWidth + 13.0 + tier * 2.0;
      const p = f.pos.clone().addScaledVector(f.right, -off);
      x = p.x;
      z = p.z;
      y = track.surfaceHeight(f.pos.y, off, x, z) + 1.45 + tier * 0.9;
      yaw = Math.atan2(f.right.x, f.right.z);
    } else {
      // Trackside fans along scenic curves
      const u = (i * 0.137) % 1;
      const f = track.getFrameAtU(u);
      const side = i % 2 === 0 ? 1 : -1;
      const off = track.roadHalfWidth + 5.2 + (i % 3) * 1.4;
      const p = f.pos.clone().addScaledVector(f.right, side * off);
      x = p.x;
      z = p.z;
      y = track.surfaceHeight(f.pos.y, off, x, z) + 0.72;
      yaw = Math.atan2(-f.right.x * side, -f.right.z * side);
    }
    crowdBases.push({ x, y, z, phase: i * 1.73, yaw });
    colorTmp.setHex(palette[i % palette.length]);
    crowdMesh.setColorAt(i, colorTmp);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(i, dummy.matrix);
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);

  // 6. Animated Race Marshals with waving flags (Start/Finish + corners)
  const flagPivots: THREE.Group[] = [];
  const flagMats: THREE.MeshBasicMaterial[] = [];
  const marshalVestMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.75 }));
  const marshalHeadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe4b99c, roughness: 0.8 }));
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.7, roughness: 0.3 }));

  const checkerCanvas = document.createElement('canvas');
  checkerCanvas.width = 64;
  checkerCanvas.height = 48;
  const cc = checkerCanvas.getContext('2d')!;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 3; gy++) {
      cc.fillStyle = (gx + gy) % 2 === 0 ? '#ffffff' : '#111827';
      cc.fillRect(gx * 16, gy * 16, 16, 16);
    }
  }
  const checkerTex = new THREE.CanvasTexture(checkerCanvas);
  checkerTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(checkerTex);

  const marshalUs = [0.002, 0.25, 0.5, 0.75];
  marshalUs.forEach((mu, idx) => {
    const f = track.getFrameAtU(mu);
    const side = idx === 0 ? 1 : idx % 2 === 0 ? -1 : 1;
    const off = track.roadHalfWidth + 3.0;
    const p = f.pos.clone().addScaledVector(f.right, side * off);
    p.y = track.surfaceHeight(f.pos.y, off, p.x, p.z);
    const mg = new THREE.Group();
    mg.position.copy(p);
    mg.rotation.y = Math.atan2(-f.right.x * side, -f.right.z * side);
    const body = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.24, 0.95, 4, 8)), marshalVestMat);
    body.position.y = 0.78;
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 8)), marshalHeadMat);
    head.position.y = 1.56;
    mg.add(body, head);

    const armPivot = new THREE.Group();
    armPivot.position.set(0.26, 1.25, 0);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.025, 1.45, 6)), poleMat);
    pole.position.y = 0.65;
    const fMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0xffffff : idx === 2 ? 0xfacc15 : 0x22c55e,
        map: idx === 0 ? checkerTex : null,
        side: THREE.DoubleSide,
      }),
    );
    flagMats.push(fMat);
    const flag = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.75, 0.52)), fMat);
    flag.position.set(0.38, 1.12, 0);
    armPivot.add(pole, flag);
    mg.add(armPivot);
    flagPivots.push(armPivot);
    group.add(mg);
  });

  // 7. Checkpoint Glowing Portals (when mode === 'checkpoints')
  if (opts.enableCheckpoints) {
    const cpMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
    for (let i = 1; i <= 5; i++) {
      const f = track.getFrameAtU(i / 6);
      const arch = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(track.roadHalfWidth + 0.8, 0.28, 8, 28, Math.PI)), cpMat);
      arch.position.copy(f.pos).add(new THREE.Vector3(0, 0.2, 0));
      arch.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
      group.add(arch);
    }
  }

  // 8. Rain Streaks System (centered dynamically around player car)
  let rainLines: THREE.LineSegments | null = null;
  let rainPos: Float32Array | null = null;
  const rainCount = opts.weather === 'rain' ? Math.max(120, opts.rainCount) : 0;
  if (rainCount > 0) {
    rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 68;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 68;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.14;
      rainPos[i * 6 + 4] = ry - 1.35;
      rainPos[i * 6 + 5] = rz - 0.14;
    }
    const rGeo = trackGeo(new THREE.BufferGeometry());
    rGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rMat = trackMat(new THREE.LineBasicMaterial({ color: 0xcbe6ff, transparent: true, opacity: 0.42 }));
    rainLines = new THREE.LineSegments(rGeo, rMat);
    rainLines.frustumCulled = false;
    group.add(rainLines);
  }

  let finishActive = false;
  let animTick = 0;

  return {
    group,
    setStartLights(litCount, isGo) {
      for (let i = 0; i < startLampMats.length; i++) {
        if (isGo) startLampMats[i].color.setHex(0x22c55e);
        else if (i < litCount) startLampMats[i].color.setHex(0xff2035);
        else startLampMats[i].color.setHex(0x241215);
      }
    },
    setCheckeredFinishActive(active) {
      finishActive = active;
      if (active && flagMats[0]) {
        flagMats[0].color.setHex(0xffffff);
        flagMats[0].map = checkerTex;
        flagMats[0].needsUpdate = true;
      }
    },
    update(dt, elapsed, playerPos) {
      skyDome.position.copy(playerPos);

      // Update waving marshals smoothly
      flagPivots.forEach((fp, idx) => {
        const rate = finishActive && idx === 0 ? 14 : 6.2;
        fp.rotation.z = -0.35 + Math.sin(elapsed * rate + idx * 1.4) * 0.55;
      });

      // Throttle crowd bounce to ~20 Hz for silky mobile perf
      animTick += dt;
      if (animTick >= 0.05) {
        animTick = 0;
        for (let i = 0; i < crowdBases.length; i++) {
          const b = crowdBases[i];
          const bounce = Math.abs(Math.sin(elapsed * 4.5 + b.phase)) * 0.22;
          dummy.position.set(b.x, b.y + bounce, b.z);
          dummy.rotation.set(0, b.yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          crowdMesh.setMatrixAt(i, dummy.matrix);
        }
        crowdMesh.instanceMatrix.needsUpdate = true;
      }

      // Falling rain loop following player camera volume
      if (rainLines && rainPos) {
        rainLines.position.set(playerPos.x, playerPos.y, playerPos.z);
        for (let i = 0; i < rainCount; i++) {
          let y = rainPos[i * 6 + 1] - 34 * dt;
          if (y < -2) {
            y = 26 + Math.random() * 4;
            const rx = (Math.random() - 0.5) * 68;
            const rz = (Math.random() - 0.5) * 68;
            rainPos[i * 6] = rx;
            rainPos[i * 6 + 2] = rz;
            rainPos[i * 6 + 3] = rx - 0.14;
            rainPos[i * 6 + 5] = rz - 0.14;
          }
          rainPos[i * 6 + 1] = y;
          rainPos[i * 6 + 4] = y - 1.35;
        }
        rainLines.geometry.attributes.position.needsUpdate = true;
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
