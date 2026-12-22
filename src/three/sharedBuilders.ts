import * as THREE from 'three';

export function buildSupercar(bodyColor = 0xe11d48, accentColor = 0x00aaff): THREE.Group {
  const car = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x181c22, metalness: 0.35, roughness: 0.55 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1624,
    metalness: 0.9,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, metalness: 0.92, roughness: 0.18 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, emissive: 0xe0f2fe, emissiveIntensity: 2.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff1133, emissiveIntensity: 2.0 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, metalness: 0.6, roughness: 0.25, emissive: accentColor, emissiveIntensity: 0.25 });

  // Lower sculpted body profile extruded along X
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.1, 0.28);
  bodyShape.lineTo(2.0, 0.28);
  bodyShape.quadraticCurveTo(2.25, 0.32, 2.22, 0.52);
  bodyShape.lineTo(1.7, 0.74);
  bodyShape.lineTo(0.85, 0.84);
  bodyShape.lineTo(0.18, 1.18);
  bodyShape.lineTo(-0.9, 1.18);
  bodyShape.lineTo(-1.68, 0.84);
  bodyShape.lineTo(-2.14, 0.74);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  bodyGeo.center();
  bodyGeo.rotateY(Math.PI / 2); // Front faces -Z
  const body = new THREE.Mesh(bodyGeo, paintMat);
  body.position.y = 0.62;
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);

  // Side skirts & front splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.42), carbonMat);
  splitter.position.set(0, 0.26, -2.02);
  car.add(splitter);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 0.28), carbonMat);
  diffuser.position.set(0, 0.3, 2.02);
  car.add(diffuser);

  // Canopy glass
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.32, 1.62), glassMat);
  canopy.position.set(0, 0.99, 0.16);
  canopy.scale.set(0.95, 0.9, 1.0);
  car.add(canopy);

  // Center aero stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 4.08), accentMat);
  stripe.position.set(0, 0.85, -0.05);
  car.add(stripe);

  // Rear wing
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.42), carbonMat);
  wingBlade.position.set(0, 1.16, 1.88);
  wingBlade.rotation.x = 0.12;
  wingBlade.castShadow = true;
  car.add(wingBlade);
  for (const sx of [-0.58, 0.58]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.22), carbonMat);
    pylon.position.set(sx, 0.96, 1.84);
    car.add(pylon);
    const sidePlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.48), accentMat);
    sidePlate.position.set(sx > 0 ? 0.95 : -0.95, 1.16, 1.88);
    car.add(sidePlate);
  }

  // Headlights & Taillights
  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.12), headMat);
    hl.position.set(sx, 0.62, -2.14);
    car.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.1), tailMat);
    tl.position.set(sx, 0.68, 2.13);
    car.add(tl);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.2, 12), rimMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(sx * 0.42, 0.34, 2.16);
    car.add(exhaust);
  }

  // 4 detailed wheels
  const wheelCoords: Array<[number, number, number]> = [
    [-0.92, 0.36, -1.28],
    [0.92, 0.36, -1.28],
    [-0.95, 0.38, 1.24],
    [0.95, 0.38, 1.24],
  ];
  wheelCoords.forEach(([x, y, z], i) => {
    const wg = new THREE.Group();
    const r = i >= 2 ? 0.38 : 0.35;
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.32, 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.34, 14), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, 0.37, 8), accentMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    wg.position.set(x, y, z);
    wg.name = `wheel_${i}`;
    car.add(wg);
  });

  // Underglow flame stubs for nitro
  const nitroMat = new THREE.MeshBasicMaterial({ color: 0x00d9ff, transparent: true, opacity: 0 });
  const nitroLeft = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.8, 10), nitroMat);
  nitroLeft.rotation.x = Math.PI / 2;
  nitroLeft.position.set(-0.26, 0.34, 2.58);
  nitroLeft.name = 'nitro_l';
  const nitroRight = nitroLeft.clone();
  nitroRight.position.x = 0.26;
  nitroRight.name = 'nitro_r';
  car.add(nitroLeft, nitroRight);

  return car;
}

export function buildKart(color = 0xf97316, accent = 0x00aaff): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.4, roughness: 0.24, clearcoat: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.6, metalness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.14 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.92 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.3, metalness: 0.5 });

  // Chassis slab
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 1.92), darkMat);
  chassis.position.y = 0.3;
  chassis.castShadow = true;
  g.add(chassis);

  // Sculpted nose cone
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.3, 0.92), bodyMat);
  nose.position.set(0, 0.46, -0.78);
  nose.rotation.x = 0.22;
  nose.castShadow = true;
  g.add(nose);

  // Side pods
  for (const sx of [-0.62, 0.62]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 1.08), bodyMat);
    pod.position.set(sx, 0.38, -0.05);
    pod.castShadow = true;
    g.add(pod);
  }

  // Bucket seat
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.66, 0.16), darkMat);
  seatBack.position.set(0, 0.68, 0.32);
  seatBack.rotation.x = -0.18;
  g.add(seatBack);

  // Helmeted driver
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.52, 12), accentMat);
  torso.position.set(0, 0.68, 0.05);
  torso.castShadow = true;
  g.add(torso);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), bodyMat);
  helmet.position.set(0, 1.12, 0.04);
  helmet.castShadow = true;
  g.add(helmet);
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 14, 10, 0, Math.PI, 0.35, 0.9),
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, metalness: 0.92, roughness: 0.05, clearcoat: 1 }),
  );
  visor.position.set(0, 1.12, -0.05);
  visor.rotation.y = Math.PI;
  g.add(visor);

  // Steering column & wheel
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.48, 8), chromeMat);
  col.position.set(0, 0.65, -0.45);
  col.rotation.x = 0.55;
  g.add(col);
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 18), darkMat);
  steering.position.set(0, 0.82, -0.32);
  steering.rotation.x = -0.7;
  g.add(steering);

  // Rear twin exhausts & mini wing
  for (const sx of [-0.28, 0.28]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.56, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.35;
    pipe.position.set(sx, 0.55, 0.95);
    g.add(pipe);
  }
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.28), accentMat);
  wing.position.set(0, 0.88, 0.92);
  g.add(wing);

  // Wide slick wheels
  const wheelPos: Array<[number, number, number, number]> = [
    [-0.78, 0.28, -0.68, 0.26],
    [0.78, 0.28, -0.68, 0.26],
    [-0.84, 0.33, 0.62, 0.33],
    [0.84, 0.33, 0.62, 0.33],
  ];
  wheelPos.forEach(([x, y, z, r], i) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(x, y, z);
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.32, 12), chromeMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(x, y, z);
    tire.name = `kwheel_${i}`;
    g.add(tire, rim);
  });

  return g;
}

export function buildSuperbike(color = 0x0ea5e9): THREE.Group {
  const g = new THREE.Group();
  const fairingMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.65, roughness: 0.16, clearcoat: 1 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.7, roughness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.95, roughness: 0.12 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.5, roughness: 0.05, clearcoat: 1 });

  // Wheels
  for (const z of [-1.02, 0.98]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 14, 24), tireMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.55, z);
    wheel.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 12), chromeMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(0, 0.55, z);
    g.add(wheel, rim);
  }

  // Body & fairing
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 1.48), frameMat);
  core.position.set(0, 0.86, 0.02);
  core.castShadow = true;
  g.add(core);
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), fairingMat);
  tank.scale.set(0.85, 0.78, 1.6);
  tank.position.set(0, 1.12, -0.24);
  tank.castShadow = true;
  g.add(tank);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 14), fairingMat);
  nose.rotation.x = -Math.PI / 2 - 0.18;
  nose.position.set(0, 1.06, -0.92);
  nose.castShadow = true;
  g.add(nose);
  const screen = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), glassMat);
  screen.scale.set(0.9, 0.7, 1.3);
  screen.position.set(0, 1.28, -0.78);
  g.add(screen);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.72), fairingMat);
  tail.position.set(0, 1.16, 0.86);
  tail.rotation.x = 0.26;
  g.add(tail);

  // Forks & handlebars
  for (const sx of [-0.14, 0.14]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.86, 8), chromeMat);
    fork.position.set(sx, 0.88, -0.84);
    fork.rotation.x = 0.42;
    g.add(fork);
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.95, 10), chromeMat);
    exh.rotation.x = Math.PI / 2 - 0.18;
    exh.position.set(sx * 2.0, 0.65, 0.62);
    g.add(exh);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), frameMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.22, -0.62);
  g.add(bar);

  // Headlight
  const hl = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x38bdf8, emissiveIntensity: 2.5 }),
  );
  hl.position.set(0, 1.04, -1.24);
  g.add(hl);

  return g;
}

export function buildBowlingPin(): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.13, 0.0),
    new THREE.Vector2(0.18, 0.22),
    new THREE.Vector2(0.19, 0.44),
    new THREE.Vector2(0.12, 0.68),
    new THREE.Vector2(0.075, 0.84),
    new THREE.Vector2(0.085, 0.98),
    new THREE.Vector2(0.105, 1.1),
    new THREE.Vector2(0.095, 1.2),
    new THREE.Vector2(0.0, 1.24),
  ];
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf9fafb, roughness: 0.14, metalness: 0.02, clearcoat: 0.9 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 });
  const pin = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), whiteMat);
  pin.castShadow = true;
  pin.receiveShadow = true;
  g.add(pin);
  for (const y of [0.86, 0.94]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.045, 20), redMat);
    band.position.y = y;
    g.add(band);
  }
  return g;
}

export function buildChessPiece(
  type: 'P' | 'R' | 'N' | 'B' | 'Q' | 'K',
  isWhite: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const mat = isWhite
    ? new THREE.MeshPhysicalMaterial({ color: 0xf1ece0, roughness: 0.22, metalness: 0.06, clearcoat: 0.55 })
    : new THREE.MeshPhysicalMaterial({ color: 0x1d232c, roughness: 0.22, metalness: 0.18, clearcoat: 0.65 });

  let profile: THREE.Vector2[];
  if (type === 'P') {
    profile = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.32, 0), new THREE.Vector2(0.32, 0.08),
      new THREE.Vector2(0.24, 0.14), new THREE.Vector2(0.14, 0.55), new THREE.Vector2(0.18, 0.62),
      new THREE.Vector2(0.11, 0.68), new THREE.Vector2(0.18, 0.8), new THREE.Vector2(0.15, 0.92), new THREE.Vector2(0, 0.96),
    ];
  } else if (type === 'R') {
    profile = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.35, 0), new THREE.Vector2(0.35, 0.1),
      new THREE.Vector2(0.26, 0.18), new THREE.Vector2(0.2, 0.72), new THREE.Vector2(0.28, 0.82),
      new THREE.Vector2(0.28, 1.05), new THREE.Vector2(0.2, 1.05), new THREE.Vector2(0.2, 0.96), new THREE.Vector2(0, 0.96),
    ];
  } else if (type === 'N') {
    profile = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.35, 0), new THREE.Vector2(0.35, 0.1),
      new THREE.Vector2(0.26, 0.2), new THREE.Vector2(0.18, 0.44), new THREE.Vector2(0, 0.44),
    ];
  } else if (type === 'B') {
    profile = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.34, 0), new THREE.Vector2(0.34, 0.1),
      new THREE.Vector2(0.25, 0.18), new THREE.Vector2(0.13, 0.75), new THREE.Vector2(0.22, 0.82),
      new THREE.Vector2(0.1, 0.9), new THREE.Vector2(0.19, 1.08), new THREE.Vector2(0.08, 1.24),
      new THREE.Vector2(0.06, 1.3), new THREE.Vector2(0, 1.32),
    ];
  } else if (type === 'Q') {
    profile = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.37, 0), new THREE.Vector2(0.37, 0.11),
      new THREE.Vector2(0.27, 0.22), new THREE.Vector2(0.15, 0.88), new THREE.Vector2(0.26, 0.96),
      new THREE.Vector2(0.14, 1.04), new THREE.Vector2(0.24, 1.26), new THREE.Vector2(0.14, 1.36),
      new THREE.Vector2(0.07, 1.46), new THREE.Vector2(0, 1.48),
    ];
  } else {
    profile = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.38, 0), new THREE.Vector2(0.38, 0.12),
      new THREE.Vector2(0.28, 0.24), new THREE.Vector2(0.16, 0.95), new THREE.Vector2(0.28, 1.04),
      new THREE.Vector2(0.16, 1.12), new THREE.Vector2(0.22, 1.34), new THREE.Vector2(0.12, 1.4), new THREE.Vector2(0, 1.42),
    ];
  }

  const lathe = new THREE.Mesh(new THREE.LatheGeometry(profile, 22), mat);
  lathe.castShadow = true;
  lathe.receiveShadow = true;
  g.add(lathe);

  if (type === 'N') {
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.28), mat);
    neck.position.set(0, 0.64, 0.04);
    neck.rotation.x = -0.25;
    neck.castShadow = true;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.42), mat);
    snout.position.set(0, 0.96, -0.14);
    snout.rotation.x = 0.28;
    snout.castShadow = true;
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.12), mat);
    mane.position.set(0, 0.92, 0.18);
    g.add(neck, snout, mane);
  } else if (type === 'K') {
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });
    const cv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.07), gold);
    cv.position.y = 1.56;
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.06), gold);
    ch.position.y = 1.6;
    g.add(cv, ch);
  } else if (type === 'R') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.08), mat);
      merlon.position.set(Math.cos(a) * 0.23, 1.09, Math.sin(a) * 0.23);
      merlon.rotation.y = -a + Math.PI / 2;
      g.add(merlon);
    }
  } else if (type === 'Q') {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 }),
    );
    orb.position.y = 1.52;
    g.add(orb);
  }
  return g;
}

export function buildJigsawPieceGeometry(
  size = 1.0,
  depth = 0.14,
  tabs: { top: number; right: number; bottom: number; left: number },
): THREE.ExtrudeGeometry {
  const s = size / 2;
  const r = size * 0.18;
  const shape = new THREE.Shape();
  shape.moveTo(-s, -s);
  // Bottom edge
  if (tabs.bottom !== 0) {
    const dir = tabs.bottom;
    shape.lineTo(-r * 0.65, -s);
    shape.bezierCurveTo(-r * 1.1, -s - dir * r * 1.35, r * 1.1, -s - dir * r * 1.35, r * 0.65, -s);
  }
  shape.lineTo(s, -s);
  // Right edge
  if (tabs.right !== 0) {
    const dir = tabs.right;
    shape.lineTo(s, -r * 0.65);
    shape.bezierCurveTo(s + dir * r * 1.35, -r * 1.1, s + dir * r * 1.35, r * 1.1, s, r * 0.65);
  }
  shape.lineTo(s, s);
  // Top edge
  if (tabs.top !== 0) {
    const dir = tabs.top;
    shape.lineTo(r * 0.65, s);
    shape.bezierCurveTo(r * 1.1, s + dir * r * 1.35, -r * 1.1, s + dir * r * 1.35, -r * 0.65, s);
  }
  shape.lineTo(-s, s);
  // Left edge
  if (tabs.left !== 0) {
    const dir = tabs.left;
    shape.lineTo(-s, r * 0.65);
    shape.bezierCurveTo(-s - dir * r * 1.35, r * 1.1, -s - dir * r * 1.35, -r * 1.1, -s, -r * 0.65);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function buildAthleteModel(jerseyColor = 0x0077ff, skinColor = 0xd9a07b): THREE.Group {
  const g = new THREE.Group();
  const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.55 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.6 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.28), jerseyMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  g.add(torso);

  // Pelvis / Shorts
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.28, 0.28), shortsMat);
  pelvis.position.y = 0.78;
  g.add(pelvis);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), skinMat);
  head.position.y = 1.84;
  head.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshStandardMaterial({ color: 0x1f1916, roughness: 0.85 }),
  );
  hair.position.y = 1.86;
  g.add(head, hair);

  // Articulated legs
  const legGeo = new THREE.CapsuleGeometry(0.09, 0.48, 6, 10);
  const legL = new THREE.Group();
  legL.position.set(-0.15, 0.72, 0);
  const lMesh = new THREE.Mesh(legGeo, skinMat);
  lMesh.position.y = -0.34;
  lMesh.castShadow = true;
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.3), shoeMat);
  shoeL.position.set(0, -0.68, -0.06);
  legL.add(lMesh, shoeL);
  legL.name = 'leg_l';

  const legR = legL.clone();
  legR.position.x = 0.15;
  legR.name = 'leg_r';

  // Articulated arms
  const armGeo = new THREE.CapsuleGeometry(0.07, 0.44, 6, 10);
  const armL = new THREE.Group();
  armL.position.set(-0.36, 1.5, 0);
  const aMesh = new THREE.Mesh(armGeo, skinMat);
  aMesh.position.y = -0.26;
  aMesh.castShadow = true;
  armL.add(aMesh);
  armL.name = 'arm_l';

  const armR = armL.clone();
  armR.position.x = 0.36;
  armR.name = 'arm_r';

  g.add(legL, legR, armL, armR);
  return g;
}

export function buildHandModel(color = 0xe8d8c8): {
  group: THREE.Group;
  setPose: (pose: 'rock' | 'paper' | 'scissors' | 'idle') => void;
} {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.36, metalness: 0.08, clearcoat: 0.32 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x0077ff, metalness: 0.45, roughness: 0.35 });

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.45, 16), cuffMat);
  wrist.position.y = -0.58;
  wrist.castShadow = true;
  group.add(wrist);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.88, 0.28), mat);
  palm.position.y = 0;
  palm.castShadow = true;
  group.add(palm);

  const fingers: THREE.Group[] = [];
  const xOffsets = [-0.32, -0.1, 0.12, 0.33];
  const lengths = [0.62, 0.72, 0.66, 0.52];

  for (let i = 0; i < 4; i++) {
    const fBase = new THREE.Group();
    fBase.position.set(xOffsets[i], 0.42, 0);
    const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, lengths[i] * 0.48, 6, 10), mat);
    seg1.position.y = lengths[i] * 0.26;
    seg1.castShadow = true;
    const tipGroup = new THREE.Group();
    tipGroup.position.y = lengths[i] * 0.52;
    const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, lengths[i] * 0.38, 6, 10), mat);
    seg2.position.y = lengths[i] * 0.2;
    seg2.castShadow = true;
    tipGroup.add(seg2);
    fBase.add(seg1, tipGroup);
    fBase.userData.tip = tipGroup;
    group.add(fBase);
    fingers.push(fBase);
  }

  const thumb = new THREE.Group();
  thumb.position.set(-0.46, -0.05, 0.08);
  const tSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.46, 6, 10), mat);
  tSeg.position.y = 0.24;
  tSeg.castShadow = true;
  thumb.add(tSeg);
  group.add(thumb);

  const setPose = (pose: 'rock' | 'paper' | 'scissors' | 'idle') => {
    if (pose === 'paper') {
      fingers.forEach((f, i) => {
        f.rotation.x = 0.02;
        f.rotation.z = (1.5 - i) * 0.08;
        (f.userData.tip as THREE.Group).rotation.x = 0;
      });
      thumb.rotation.set(0, 0, 0.65);
    } else if (pose === 'rock') {
      fingers.forEach((f) => {
        f.rotation.x = 1.45;
        f.rotation.z = 0;
        (f.userData.tip as THREE.Group).rotation.x = 1.35;
      });
      thumb.rotation.set(0.95, 0.2, -0.65);
    } else if (pose === 'scissors') {
      fingers.forEach((f, i) => {
        if (i === 0 || i === 1) {
          f.rotation.x = 0.04;
          f.rotation.z = i === 0 ? 0.26 : -0.22;
          (f.userData.tip as THREE.Group).rotation.x = 0;
        } else {
          f.rotation.x = 1.48;
          f.rotation.z = 0;
          (f.userData.tip as THREE.Group).rotation.x = 1.35;
        }
      });
      thumb.rotation.set(0.95, 0.1, -0.65);
    } else {
      fingers.forEach((f) => {
        f.rotation.x = 0.28;
        f.rotation.z = 0;
        (f.userData.tip as THREE.Group).rotation.x = 0.22;
      });
      thumb.rotation.set(0.15, 0, 0.42);
    }
  };

  setPose('idle');
  return { group, setPose };
}
