import * as THREE from 'three';
import { loadModelClone, type ModelKey } from './assetLoader';
import type { BuiltSplineTrack, TrackObstacle } from './trackBuilder';

type Frame = BuiltSplineTrack['samples'][number];
type Site = { p: THREE.Vector3; angle: number; w: number; d: number; h: number; kind: number; side: number };
type Batch = { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[] };

export function buildRaceCity(
  group: THREE.Group,
  samples: Frame[],
  length: number,
  halfWidth: number,
  variant: number,
  night: boolean,
  _terrainY: number,
  surface: (y: number, l: number, x?: number, z?: number) => number,
  obstacles: TrackObstacle[],
  isAlive: () => boolean,
  low: boolean,
) {
  const wide = typeof window !== 'undefined' && window.innerWidth >= 1050;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const sphere = new THREE.SphereGeometry(1, 12, 8);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const mat = (color: number, roughness = 0.8, metalness = 0, emit = 0) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive: emit,
      emissiveIntensity: night ? 0.65 : 0,
    });
  const plaster = [mat(0xc4b39b), mat(0xa36751), mat(0xd0c8b7), mat(0x9a8b73), mat(0x817b72)];
  const roofM = [mat(0x703529), mat(0x44464a), mat(0x714e3d)];
  const windowM = mat(night ? 0xe2c597 : 0x52768d, 0.23, 0.30, night ? 0xcf9d51 : 0);
  const frameM = mat(0x353c42);
  const stone = mat(0xa4a09a);
  const door = mat(0x574737);
  const walk = mat(0x918b82);
  const black = mat(0x303339);
  const green = mat(0x52654d);
  const wood = mat(0x735440);
  const dummy = new THREE.Object3D();
  const batches = new Map<string, Batch>();

  function part(
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    p: THREE.Vector3,
    scale: THREE.Vector3,
    a = 0,
    rx = 0,
    rz = 0,
  ) {
    const key = geo.uuid + m.uuid;
    let b = batches.get(key);
    if (!b) {
      b = { geo, mat: m, matrices: [] };
      batches.set(key, b);
    }
    dummy.position.copy(p);
    dummy.scale.copy(scale);
    dummy.rotation.set(rx, a, rz, 'YXZ');
    dummy.updateMatrix();
    b.matrices.push(dummy.matrix.clone());
  }

  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  function local(site: Site, x: number, y: number, z: number) {
    return v(x, y, z).applyAxisAngle(v(0, 1, 0), site.angle).add(site.p);
  }

  const sites: Site[] = [];
  const sh = new THREE.Shape();
  sh.moveTo(-0.5, 0);
  sh.lineTo(0.5, 0);
  sh.lineTo(0, 1);
  sh.closePath();
  const gable = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false });
  gable.translate(0, 0, -0.5);

  function free(p: THREE.Vector3, w: number, d: number, a: number, margin: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let i = 0; i < samples.length; i += 2) {
      const q = samples[i].pos;
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      if (Math.hypot(Math.max(0, Math.abs(c * dx - s * dz) - w / 2), Math.max(0, Math.abs(s * dx + c * dz) - d / 2)) < halfWidth + margin) {
        return false;
      }
    }
    return !sites.some((t) => Math.hypot(t.p.x - p.x, t.p.z - p.z) < Math.min(Math.hypot(t.w, t.d) + Math.hypot(w, d), 38) * 0.43);
  }

  const n = Math.max(12, Math.floor(length / (low ? 34 : 24)));
  const towerSites: Site[][] = [[], [], []];
  const shopCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let signM = mat(0x32564a);
  const signLabels = ['CAFÉ • MARKET', 'GARAGE GT', 'BISTRO • BAR', 'HÔTEL ROYAL'];
  const signColors = ['#1f3d38', '#1e293b', '#4a1d24', '#1d2d50'];
  const signMats: THREE.Material[] = [];
  if (shopCanvas) {
    for (let sIdx = 0; sIdx < signLabels.length; sIdx++) {
      const sc = document.createElement('canvas');
      sc.width = 512;
      sc.height = 128;
      const c = sc.getContext('2d')!;
      c.fillStyle = signColors[sIdx];
      c.fillRect(0, 0, 512, 128);
      c.strokeStyle = '#f5d08a';
      c.lineWidth = 6;
      c.strokeRect(6, 6, 500, 116);
      c.fillStyle = '#fff5e1';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold 50px Arial';
      c.fillText(signLabels[sIdx], 256, 65);
      const tex = new THREE.CanvasTexture(sc);
      tex.colorSpace = THREE.SRGBColorSpace;
      signMats.push(
        new THREE.MeshStandardMaterial({
          map: tex,
          color: 0xffffff,
          roughness: 0.55,
          emissive: night ? 0x6b5d3f : 0,
          emissiveIntensity: night ? 0.55 : 0,
        }),
      );
    }
  } else {
    signMats.push(signM);
  }

  function house(t: Site, index: number) {
    const w = t.w;
    const d = t.d;
    const h = t.h;
    const m = plaster[index % plaster.length];
    const roof = roofM[index % roofM.length];
    const add = (
      g: THREE.BufferGeometry,
      ma: THREE.Material,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      rz = 0,
    ) => part(g, ma, local(t, x, y, z), v(sx, sy, sz), t.angle, 0, rz);
    add(box, m, 0, h / 2, 0, w, h, d);
    add(box, stone, 0, 0.24, 0, w + 0.12, 0.48, d + 0.12);
    const rise = Math.min(3.1, w * 0.26);
    const slant = Math.hypot(w / 2 + 0.4, rise);
    const tilt = Math.atan2(rise, w / 2 + 0.4);
    add(gable, m, 0, h, 0, w, rise, d);
    for (const s of [-1, 1]) add(box, roof, s * (w / 4 + 0.2), h + rise / 2, 0, slant, 0.19, d + 0.65, -s * tilt);
    add(box, roof, 0, h + rise + 0.08, 0, 0.18, 0.20, d + 0.72);
    add(box, m, w * 0.29, h + rise * 0.72, -d * 0.24, 0.62, 1.58, 0.69);
    add(box, stone, w * 0.29, h + rise * 0.72 + 0.82, -d * 0.24, 0.82, 0.16, 0.9);
    const face = d / 2 + 0.075;
    add(box, door, 0, 1.20, face, 1.12, 2.38, 0.12);
    add(box, frameM, 0, 2.43, face, 1.34, 0.16, 0.24);
    add(box, stone, 0, 0.14, face + 0.38, 1.65, 0.25, 0.78);
    const floors = Math.max(1, Math.floor((h - 0.7) / 2.7));
    for (let f = 0; f < floors; f++) {
      for (const sx of [-1, 1]) {
        const x = sx * w * 0.28;
        const y = 1.6 + f * 2.7;
        add(box, frameM, x, y, face, 1.34, 1.54, 0.12);
        add(box, windowM, x, y, face + 0.08, 1.12, 1.28, 0.07);
        add(box, frameM, x, y, face + 0.14, 0.06, 1.3, 0.04);
        add(box, stone, x, y - 0.82, face + 0.18, 1.55, 0.12, 0.34);
      }
    }
    if (index % 3 === 0) {
      add(box, green, 0, 2.75, face + 0.48, 2.2, 0.18, 1.1);
      for (const sx of [-1, 1]) add(box, wood, sx * 0.99, 1.47, face + 0.92, 0.09, 2.6, 0.09);
    }
  }

  const awningColors = [mat(0x9b2c2c, 0.85), mat(0x1e4e5f, 0.85), mat(0x2f5d42, 0.85), mat(0x7c4a1d, 0.85)];
  const metalTrim = mat(0x525b66, 0.38, 0.65);

  function addTowerDetails(t: Site, idx: number) {
    const { w, d, h } = t;
    // Solid concrete foundation plinth grounded safely into terrain slopes
    part(box, stone, local(t, 0, -0.5, 0), v(w + 0.6, 2.2, d + 0.6), t.angle);
    // Projecting mid-building cornice bands & top parapet cornice
    const bands = Math.max(1, Math.min(4, Math.floor(h / 11)));
    for (let b = 1; b <= bands; b++) {
      const by = (h / (bands + 1)) * b;
      part(box, stone, local(t, 0, by, 0), v(w + 0.55, 0.42, d + 0.55), t.angle);
    }
    part(box, stone, local(t, 0, h + 0.35, 0), v(w + 0.9, 0.85, d + 0.9), t.angle);
    part(box, frameM, local(t, 0, h + 0.82, 0), v(w + 0.45, 0.28, d + 0.45), t.angle);

    // Street-facing balconies with thin metallic railings
    const face = d / 2;
    const balcFloors = Math.min(4, Math.floor((h - 6) / 6.5));
    for (let f = 0; f < balcFloors; f++) {
      const by = 6.2 + f * 6.4;
      for (const sx of [-1, 1]) {
        const bx = sx * w * 0.27;
        part(box, stone, local(t, bx, by, face + 0.55), v(w * 0.28, 0.22, 1.15), t.angle);
        part(box, metalTrim, local(t, bx, by + 0.52, face + 1.05), v(w * 0.28, 0.08, 0.08), t.angle);
        for (const px of [-0.42, 0, 0.42]) {
          part(box, metalTrim, local(t, bx + px * w * 0.28, by + 0.28, face + 1.05), v(0.06, 0.46, 0.06), t.angle);
        }
      }
    }

    // Rooftop penthouse mechanical room, AC/HVAC units & radio spire antenna
    const phW = w * 0.36;
    const phD = d * 0.36;
    part(box, stone, local(t, -w * 0.16, h + 2.0, -d * 0.12), v(phW, 2.4, phD), t.angle);
    part(box, metalTrim, local(t, w * 0.24, h + 1.35, d * 0.16), v(2.2, 1.15, 1.6), t.angle);
    part(cyl, black, local(t, w * 0.24, h + 1.98, d * 0.16), v(0.55, 0.18, 0.55), t.angle);
    if (idx % 2 === 0) {
      part(cyl, metalTrim, local(t, -w * 0.18, h + 6.2, -d * 0.12), v(0.11, 6.2, 0.11), t.angle);
      part(sphere, mat(0xef4444, 0.3, 0.1, 0xef4444), local(t, -w * 0.18, h + 9.4, -d * 0.12), v(0.24, 0.24, 0.24), t.angle);
    }
  }

  function shop(t: Site, index: number) {
    const f = t.d / 2 + 0.12;
    part(box, black, local(t, 0, 1.75, f), v(t.w * 0.88, 3.35, 0.28), t.angle);
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * t.w * 0.29;
      part(box, windowM, local(t, x, 1.62, f + 0.16), v(t.w * 0.25, 2.6, 0.14), t.angle);
      part(box, frameM, local(t, x, 1.62, f + 0.24), v(0.10, 2.62, 0.08), t.angle);
    }
    const signMaterial = signMats[index % signMats.length];
    part(box, signMaterial, local(t, 0, 3.62, f + 0.22), v(t.w * 0.88, 0.78, 0.16), t.angle);
    part(box, awningColors[index % awningColors.length], local(t, 0, 3.04, f + 0.85), v(t.w * 0.92, 0.14, 1.65), t.angle, 0.24);
    for (const sx of [-0.42, 0.42]) {
      part(cyl, metalTrim, local(t, sx * t.w, 1.48, f + 1.45), v(0.06, 2.85, 0.06), t.angle);
    }
  }

  for (let i = 0; i < n; i++) {
    for (const side of [-1, 1]) {
      const f = samples[Math.floor(((i + 0.14) / n) * samples.length)];
      if (f.pos.y > 6) continue;
      const residential = (Math.floor(i / 7) + variant) % 4 === 2 || i % 8 === 5;
      const w = residential ? 9.4 + (i % 3) * 1.5 : 15 + ((i * 7) % 8);
      const d = residential ? 7.4 + (i % 3) : 12 + ((i * 11) % 6);
      const a = Math.atan2(-f.right.x * side, -f.right.z * side);
      const offset = halfWidth + 4.8 + d / 2;
      const p = f.pos.clone().addScaledVector(f.right, side * offset);
      p.y = surface(f.pos.y, offset, p.x, p.z);
      if (!free(p, w, d, a, 1.9)) continue;
      const kind = residential ? -1 : (i + variant + (side > 0 ? 1 : 0)) % 3;
      const h = residential ? 5.4 + (i % 2) * 2.4 : 17 + ((i * 13) % 27);
      const t: Site = { p, angle: a, w, d, h, kind, side };
      sites.push(t);
      obstacles.push({ x: p.x, z: p.z, y: p.y, radius: Math.hypot(w, d) / 2, halfX: w / 2 + 0.18, halfZ: d / 2 + 0.18, angle: a, height: h + 4, kind: 'building' });
      if (residential) house(t, i + variant);
      else {
        towerSites[kind].push(t);
        addTowerDetails(t, i + variant);
        if (i % 3 !== 1) shop(t, i);
      }
    }
  }

  if (wide && !low) {
    for (let i = 0; i < n; i += 2) {
      const f = samples[Math.floor(((i + 0.35) / n) * samples.length)];
      if (f.pos.y > 6) continue;
      for (const side of [-1, 1]) {
        const w = 19 + (i % 4) * 4;
        const d = 18;
        const h = 35 + ((i * 17) % 58);
        const a = Math.atan2(-f.right.x * side, -f.right.z * side);
        const offset = halfWidth + 37 + d / 2;
        const p = f.pos.clone().addScaledVector(f.right, side * offset);
        p.y = surface(f.pos.y, offset, p.x, p.z);
        if (!free(p, w, d, a, 6)) continue;
        const kind = (i + variant + (side > 0 ? 1 : 0)) % 3;
        const t: Site = { p, w, d, h, angle: a, kind, side };
        sites.push(t);
        towerSites[kind].push(t);
        obstacles.push({ x: p.x, z: p.z, y: p.y, radius: Math.hypot(w, d) / 2, halfX: w / 2, halfZ: d / 2, angle: a, height: h, kind: 'building' });
      }
    }
  }

  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    if (Math.max(a.pos.y, b.pos.y) > 20) continue;
    for (const side of [-1, 1]) {
      const k = positions.length / 3;
      for (const f of [a, b]) {
        for (const offset of [halfWidth + 0.55, halfWidth + 3.9]) {
          const p = f.pos.clone().addScaledVector(f.right, side * offset);
          p.y = surface(f.pos.y, offset, p.x, p.z) + 0.014;
          positions.push(...p.toArray());
        }
      }
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const walkGeo = new THREE.BufferGeometry();
  walkGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  walkGeo.setIndex(indices);
  walkGeo.computeVertexNormals();
  walk.side = THREE.DoubleSide;
  const walkMesh = new THREE.Mesh(walkGeo, walk);
  walkMesh.receiveShadow = true;
  group.add(walkMesh);

  const skinM = [mat(0xd7a078, 0.62), mat(0x9a6248, 0.65), mat(0xf0c7aa, 0.6), mat(0x6e4230, 0.68)];
  const shirtM = [mat(0x2563eb, 0.72), mat(0xdc2626, 0.75), mat(0x16a34a, 0.78), mat(0xf59e0b, 0.72), mat(0xe2e8f0, 0.75), mat(0x7c3aed, 0.74)];
  const hairM = [mat(0x1c1917, 0.85), mat(0x5b3a29, 0.82), mat(0xb48a54, 0.78)];
  const pants = mat(0x2c3645, 0.84);
  const capMat = mat(0xe11d48, 0.7);
  const people = Math.floor(length / (low ? 48 : 26));
  for (let i = 0; i < people; i++) {
    const f = samples[Math.floor(((i + 0.25) / people) * samples.length)];
    if (f.pos.y > 14) continue;
    const side = i % 2 ? 1 : -1;
    const offset = halfWidth + 2.25 + (i % 3) * 0.48;
    const p = f.pos.clone().addScaledVector(f.right, side * offset);
    let safe = true;
    for (let j = 0; j < samples.length; j += 5) {
      const q = samples[j];
      if (Math.hypot(p.x - q.pos.x, p.z - q.pos.z) < halfWidth + 0.9) {
        safe = false;
        break;
      }
    }
    if (!safe) continue;
    p.y = surface(f.pos.y, offset, p.x, p.z) + 0.02;
    // Face spectators directly toward the racing road!
    const a = Math.atan2(-f.right.x * side, -f.right.z * side) + ((i % 5) - 2) * 0.16;
    const hScale = 0.92 + ((i * 19) % 10) * 0.018;
    const t: Site = { p, angle: a, w: 1, d: 1, h: 1.75 * hScale, kind: 0, side };
    const add = (
      g: THREE.BufferGeometry,
      m: THREE.Material,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      rx = 0,
      rz = 0,
    ) => part(g, m, local(t, x * hScale, y * hScale, z * hScale), v(sx * hScale, sy * hScale, sz * hScale), a, rx, rz);
    const skin = skinM[i % skinM.length];
    const shirt = shirtM[i % shirtM.length];
    const hair = hairM[i % hairM.length];
    const cheering = i % 3 === 0;
    // Organic head, hair/cap & tapered neck
    add(sphere, skin, 0, 1.56, 0, 0.102, 0.128, 0.108);
    add(cyl, skin, 0, 1.43, 0, 0.048, 0.09, 0.048);
    add(sphere, hair, 0, 1.61, -0.025, 0.106, 0.088, 0.11);
    if (i % 4 === 1) {
      add(sphere, capMat, 0, 1.64, 0.01, 0.112, 0.055, 0.116);
      add(box, capMat, 0, 1.61, 0.11, 0.13, 0.018, 0.09);
    }
    // Natural rounded shoulders, chest & hips
    add(sphere, shirt, 0, 1.29, 0, 0.215, 0.11, 0.115);
    add(cyl, shirt, 0, 1.12, 0, 0.165, 0.34, 0.11);
    add(sphere, pants, 0, 0.90, 0, 0.155, 0.12, 0.105);
    for (const s of [-1, 1]) {
      // Legs with natural stance + shoes
      add(cyl, pants, s * 0.088, 0.46, s * 0.04, 0.068, 0.78, 0.068, s * 0.06);
      add(sphere, black, s * 0.088, 0.065, 0.06 + s * 0.02, 0.072, 0.055, 0.135);
      // Arms: cheering raised arm vs relaxed natural pose
      if (cheering && s === 1) {
        add(cyl, shirt, 0.23, 1.48, 0.06, 0.05, 0.30, 0.05, -0.35, -0.45);
        add(cyl, skin, 0.29, 1.72, 0.14, 0.04, 0.26, 0.04, -0.25, -0.25);
      } else {
        add(cyl, shirt, s * 0.215, 1.15, -s * 0.02, 0.052, 0.28, 0.052, 0.08, s * 0.16);
        add(cyl, skin, s * 0.245, 0.93, 0.04, 0.04, 0.24, 0.04, -0.28, s * 0.08);
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const f = samples[Math.floor(((i + 0.55) / n) * samples.length)];
    if (f.pos.y > 12) continue;
    const side = i % 2 ? 1 : -1;
    const o = halfWidth + 3.55;
    const p = f.pos.clone().addScaledVector(f.right, side * o);
    p.y = surface(f.pos.y, o, p.x, p.z) + 0.06;
    part(cyl, frameM, p.clone().add(v(0, 3.1, 0)), v(0.075, 6.2, 0.075));
    const a = Math.atan2(f.tangent.x, f.tangent.z);
    const lamp = p.clone().addScaledVector(f.right, -side * 0.6).add(v(0, 6.15, 0));
    part(box, frameM, lamp, v(1.4, 0.09, 0.16), a);
    part(box, windowM, lamp.clone().add(v(0, -0.07, 0)), v(0.43, 0.11, 0.21), a);
    obstacles.push({ x: p.x, z: p.z, y: p.y, radius: 0.15, kind: 'lamp' });
    if (i % 3 === 0) {
      part(box, stone, p.clone().addScaledVector(f.tangent, 3).add(v(0, 0.35, 0)), v(0.85, 0.70, 0.85), a);
      part(sphere, green, p.clone().addScaledVector(f.tangent, 3).add(v(0, 0.85, 0)), v(0.55, 0.53, 0.55));
    }
  }

  for (const b of batches.values()) {
    const obj = new THREE.InstancedMesh(b.geo, b.mat, b.matrices.length);
    b.matrices.forEach((m, i) => obj.setMatrixAt(i, m));
    obj.instanceMatrix.needsUpdate = true;
    obj.computeBoundingSphere();
    obj.receiveShadow = true;
    obj.castShadow = !low && b.matrices.length < 100;
    group.add(obj);
  }

  const keys: ModelKey[] = ['building_2', 'building_3', 'building_4'];
  void Promise.all(
    keys.map(async (key, k) => {
      const list = towerSites[k];
      if (!list.length) return;
      let placeholderMat: THREE.Material = plaster[k];
      if (typeof document !== 'undefined') {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 1024;
        const c = canvas.getContext('2d')!;
        // Rich architectural facade palette (Haussmann sandstone, warm brick, modern glass tower)
        const baseWall = ['#c2b49d', '#9a6b59', '#4f6478'][k % 3];
        const spandrel = ['#a89a82', '#7d5243', '#364859'][k % 3];
        c.fillStyle = baseWall;
        c.fillRect(0, 0, 512, 1024);
        // Subtle horizontal masonry/curtain-wall bands
        for (let y = 0; y < 1024; y += 64) {
          c.fillStyle = spandrel;
          c.fillRect(0, y, 512, 12);
          c.fillStyle = 'rgba(255,255,255,0.08)';
          c.fillRect(0, y + 12, 512, 4);
        }
        // Detailed double-pane reflective windows with lit/dark variation
        for (let row = 0; row < 15; row++) {
          const y = 20 + row * 64;
          for (let col = 0; col < 8; col++) {
            const x = 14 + col * 61;
            const lit = ((row * 7 + col * 13 + k * 5) % 9) < (night ? 5 : 2);
            // Recessed outer frame
            c.fillStyle = '#2b323b';
            c.fillRect(x - 2, y - 2, 44, 42);
            // Glass gradient
            const grad = c.createLinearGradient(x, y, x + 40, y + 38);
            if (lit) {
              grad.addColorStop(0, night ? '#fde68a' : '#dbeafe');
              grad.addColorStop(1, night ? '#d97706' : '#93c5fd');
            } else {
              grad.addColorStop(0, '#647d92');
              grad.addColorStop(0.48, '#3b4e60');
              grad.addColorStop(1, '#263340');
            }
            c.fillStyle = grad;
            c.fillRect(x, y, 40, 38);
            // Center mullion + diagonal sky highlight sheen
            c.fillStyle = 'rgba(255,255,255,0.16)';
            c.beginPath();
            c.moveTo(x + 2, y + 2);
            c.lineTo(x + 18, y + 2);
            c.lineTo(x + 4, y + 24);
            c.closePath();
            c.fill();
            c.fillStyle = '#2d353e';
            c.fillRect(x + 19, y, 2, 38);
            c.fillRect(x, y + 18, 40, 2);
          }
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        placeholderMat = new THREE.MeshStandardMaterial({ map: tex, roughness: k === 2 ? 0.34 : 0.72, metalness: k === 2 ? 0.45 : 0.1 });
      }
      const placeholder = new THREE.InstancedMesh(box, placeholderMat, list.length);
      list.forEach((t, i) => {
        dummy.position.copy(t.p).add(v(0, t.h * 0.5, 0));
        dummy.scale.set(t.w, t.h, t.d);
        dummy.rotation.set(0, t.angle, 0);
        dummy.updateMatrix();
        placeholder.setMatrixAt(i, dummy.matrix);
      });
      placeholder.computeBoundingSphere();
      group.add(placeholder);
      placeholder.receiveShadow = true;
      try {
        const { root } = await loadModelClone(key, { targetHeight: 20, castShadow: false });
        if (!isAlive()) return;
        root.updateMatrixWorld(true);
        const size = new THREE.Box3().setFromObject(root).getSize(v(0, 0, 0));
        const matrices = list.map((t) => {
          dummy.position.copy(t.p);
          dummy.rotation.set(0, t.angle, 0);
          dummy.scale.set(t.w / Math.max(0.1, size.x), t.h / Math.max(0.1, size.y), t.d / Math.max(0.1, size.z));
          dummy.updateMatrix();
          return dummy.matrix.clone();
        });
        root.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const source = Array.isArray(o.material) ? o.material : [o.material];
          const mats = source.map((m) => {
            const copy = m.clone();
            if (copy instanceof THREE.MeshStandardMaterial) {
              copy.roughness = Math.min(0.91, Math.max(0.28, copy.roughness));
              const name = copy.name.toLowerCase();
              if (name.includes('blue') || name.includes('yellow')) {
                copy.metalness = 0.20;
                copy.roughness = 0.36;
                if (night) {
                  copy.emissive.copy(copy.color).multiplyScalar(0.37);
                  copy.emissiveIntensity = 0.9;
                }
              } else {
                copy.color.multiplyScalar(0.84);
                copy.metalness = 0.05;
              }
            }
            return copy;
          });
          const instances = new THREE.InstancedMesh(
            o.geometry,
            Array.isArray(o.material) ? mats : mats[0],
            list.length,
          );
          instances.userData.__sharedGeo = true;
          matrices.forEach((m, i) => instances.setMatrixAt(i, m.clone().multiply(o.matrixWorld)));
          instances.computeBoundingSphere();
          instances.receiveShadow = true;
          group.add(instances);
        });
        group.remove(placeholder);
        if (placeholderMat !== plaster[k]) {
          if (placeholderMat instanceof THREE.MeshStandardMaterial) placeholderMat.map?.dispose();
          placeholderMat.dispose();
        }
      } catch {
        // Textured fallback remains if model cannot load
      }
    }),
  );
}
