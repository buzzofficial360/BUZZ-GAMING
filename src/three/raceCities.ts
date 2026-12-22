import type { TrackThemeId } from './trackBuilder';

export type LandmarkStyle =
  | 'eiffel'
  | 'sagrada'
  | 'brandenburg'
  | 'belfry'
  | 'atomium'
  | 'galata'
  | 'belem'
  | 'bigben'
  | 'notredame'
  | 'artdeco'
  | 'empire'
  | 'erasmus'
  | 'goldengate'
  | 'tokyotower'
  | 'ramparts';

export interface CityPalette {
  skyTop: string;
  skyBottom: string;
  fog: number;
  sun: number;
  accent: string;
  buildingA: number;
  buildingB: number;
  buildingC: number;
  roof: number;
  road: number;
  water: number;
}

export interface CityDefinition {
  id: string;
  name: string;
  country: string;
  code: string;
  osmFile: string;
  landmarkName: string;
  landmarkStyle: LandmarkStyle;
  theme: TrackThemeId;
  description: string;
  palette: CityPalette;
}

export const CITY_CATALOG: CityDefinition[] = [
  {
    id: 'barcelone',
    name: 'Barcelone',
    country: 'Espagne',
    code: 'ES',
    osmFile: 'Barcelona.osm.pbf',
    landmarkName: 'Sagrada Familia',
    landmarkStyle: 'sagrada',
    theme: 'coastal',
    description: 'Eixample en damier, front de mer méditerranéen et grandes diagonales rapides.',
    palette: { skyTop: '#1d4ed8', skyBottom: '#fdba74', fog: 0xd8c9b8, sun: 0xffedd5, accent: '#f97316', buildingA: 0xd6bfa2, buildingB: 0xc2a384, buildingC: 0xe6d4be, roof: 0x9a4b35, road: 0x262930, water: 0x1e6b91 },
  },
  {
    id: 'berlin',
    name: 'Berlin',
    country: 'Allemagne',
    code: 'DE',
    osmFile: 'Berlin.osm.pbf',
    landmarkName: 'Porte de Brandebourg',
    landmarkStyle: 'brandenburg',
    theme: 'city_night',
    description: 'Larges avenues berlinoises, boulevard historique, tunnel sous Tiergarten et ponts.',
    palette: { skyTop: '#1e293b', skyBottom: '#64748b', fog: 0x94a3b8, sun: 0xf1f5f9, accent: '#facc15', buildingA: 0x8b95a5, buildingB: 0x6b7280, buildingC: 0xb2bcc9, roof: 0x334155, road: 0x23262d, water: 0x284e68 },
  },
  {
    id: 'bruges',
    name: 'Bruges',
    country: 'Belgique',
    code: 'BE',
    osmFile: 'Bruegge.osm.pbf',
    landmarkName: 'Beffroi de Bruges',
    landmarkStyle: 'belfry',
    theme: 'harbor',
    description: 'Canaux pavés, ponts historiques en pierre, ruelles techniques et place du marché.',
    palette: { skyTop: '#334155', skyBottom: '#cbd5e1', fog: 0xb8c2ce, sun: 0xfef3c7, accent: '#e11d48', buildingA: 0xa66f54, buildingB: 0xc9a98b, buildingC: 0x8c563f, roof: 0x5c2d23, road: 0x2c2f36, water: 0x2b505e },
  },
  {
    id: 'bruxelles',
    name: 'Bruxelles',
    country: 'Belgique',
    code: 'BE',
    osmFile: 'Bruessel.osm.pbf',
    landmarkName: 'Atomium',
    landmarkStyle: 'atomium',
    theme: 'city_night',
    description: 'Tunnels de la Petite Ceinture, quartier européen moderne et avenues boisées.',
    palette: { skyTop: '#1e3a5f', skyBottom: '#93c5fd', fog: 0xa5b4c4, sun: 0xf8fafc, accent: '#38bdf8', buildingA: 0x7e8a9c, buildingB: 0x9aa3b2, buildingC: 0x64748b, roof: 0x2c3545, road: 0x252830, water: 0x245573 },
  },
  {
    id: 'istanbul',
    name: 'Istanbul',
    country: 'Turquie',
    code: 'TR',
    osmFile: 'Istanbul.osm.pbf',
    landmarkName: 'Tour de Galata',
    landmarkStyle: 'galata',
    theme: 'coastal',
    description: 'Rives du Bosphore, grands ponts suspendus, pentes techniques et avenues côtières.',
    palette: { skyTop: '#0f172a', skyBottom: '#f59e0b', fog: 0xc7a78e, sun: 0xfde68a, accent: '#ef4444', buildingA: 0xcfb89b, buildingB: 0xa6896d, buildingC: 0xe3d1b8, roof: 0x8f3f2c, road: 0x272a30, water: 0x155275 },
  },
  {
    id: 'lisbonne',
    name: 'Lisbonne',
    country: 'Portugal',
    code: 'PT',
    osmFile: 'Lisbon.osm.pbf',
    landmarkName: 'Tour de Belém',
    landmarkStyle: 'belem',
    theme: 'coastal',
    description: 'Collines panoramiques, ruelles pentues, façades pastel et viaduc sur le Tage.',
    palette: { skyTop: '#2563eb', skyBottom: '#fef08a', fog: 0xdccbb4, sun: 0xffedd5, accent: '#eab308', buildingA: 0xe8c391, buildingB: 0xd99b82, buildingC: 0xf0e1cc, roof: 0xa84c32, road: 0x2a2c32, water: 0x1d6896 },
  },
  {
    id: 'londres',
    name: 'Londres',
    country: 'Royaume-Uni',
    code: 'GB',
    osmFile: 'London.osm.pbf',
    landmarkName: 'Big Ben',
    landmarkStyle: 'bigben',
    theme: 'harbor',
    description: 'Quais de la Tamise, ponts monumentaux, artères rapides et virages londoniens.',
    palette: { skyTop: '#1e293b', skyBottom: '#94a3b8', fog: 0x9aa5b4, sun: 0xe2e8f0, accent: '#dc2626', buildingA: 0x8f887d, buildingB: 0x6b7280, buildingC: 0xa89f91, roof: 0x334155, road: 0x202328, water: 0x234454 },
  },
  {
    id: 'marseille',
    name: 'Marseille',
    country: 'France',
    code: 'FR',
    osmFile: 'Marseille.osm.pbf',
    landmarkName: 'Notre-Dame de la Garde',
    landmarkStyle: 'notredame',
    theme: 'coastal',
    description: 'Corniche Kennedy en bord de mer, tunnels urbains et épingles méditerranéennes.',
    palette: { skyTop: '#0284c7', skyBottom: '#bae6fd', fog: 0xc2d4e2, sun: 0xfef9c3, accent: '#0ea5e9', buildingA: 0xe3d1b6, buildingB: 0xc9b196, buildingC: 0xede3d2, roof: 0xa8553a, road: 0x262930, water: 0x0c6fa1 },
  },
  {
    id: 'miami',
    name: 'Miami',
    country: 'États-Unis',
    code: 'US',
    osmFile: 'Miami.osm.pbf',
    landmarkName: 'Ocean Drive Art Déco',
    landmarkStyle: 'artdeco',
    theme: 'coastal',
    description: 'Boulevards bordés de palmiers, néons pastel, causeways et grandes lignes droites.',
    palette: { skyTop: '#4c1d95', skyBottom: '#f472b6', fog: 0x3b2c54, sun: 0xfbcfe8, accent: '#00e5ff', buildingA: 0xf9a8d4, buildingB: 0x67e8f9, buildingC: 0xf8fafc, roof: 0x312e81, road: 0x1e222b, water: 0x0e7490 },
  },
  {
    id: 'new_york',
    name: 'New York',
    country: 'États-Unis',
    code: 'US',
    osmFile: 'NewYork.osm.pbf',
    landmarkName: 'Empire State',
    landmarkStyle: 'empire',
    theme: 'city_night',
    description: 'Manhattan en grille géante, gratte-ciel, ponts de Brooklyn et avenues express.',
    palette: { skyTop: '#090d1a', skyBottom: '#334155', fog: 0x1f2937, sun: 0xfef08a, accent: '#facc15', buildingA: 0x475569, buildingB: 0x334155, buildingC: 0x64748b, roof: 0x1e293b, road: 0x181c22, water: 0x17324a },
  },
  {
    id: 'paris',
    name: 'Paris',
    country: 'France',
    code: 'FR',
    osmFile: 'Paris.osm.pbf',
    landmarkName: 'Tour Eiffel',
    landmarkStyle: 'eiffel',
    theme: 'city_night',
    description: 'Champs-Élysées, quais de Seine, périphérique rapide, ponts et tunnels parisiens.',
    palette: { skyTop: '#1e3a8a', skyBottom: '#fb923c', fog: 0xb9aec4, sun: 0xffedd5, accent: '#ff007a', buildingA: 0xdccbb2, buildingB: 0xc9b69b, buildingC: 0xe6dac5, roof: 0x475569, road: 0x22252c, water: 0x1d4e70 },
  },
  {
    id: 'rotterdam',
    name: 'Rotterdam',
    country: 'Pays-Bas',
    code: 'NL',
    osmFile: 'Rotterdam.osm.pbf',
    landmarkName: 'Pont Érasme',
    landmarkStyle: 'erasmus',
    theme: 'harbor',
    description: 'Architecture futuriste, quais portuaires géants, pont haubané et larges rocades.',
    palette: { skyTop: '#0f172a', skyBottom: '#60a5fa', fog: 0x7c90a8, sun: 0xf1f5f9, accent: '#22d3ee', buildingA: 0x64748b, buildingB: 0x94a3b8, buildingC: 0x475569, roof: 0x1e293b, road: 0x1f242c, water: 0x1b4b6b },
  },
  {
    id: 'san_francisco',
    name: 'San Francisco',
    country: 'États-Unis',
    code: 'US',
    osmFile: 'SanFrancisco.osm.pbf',
    landmarkName: 'Golden Gate Bridge',
    landmarkStyle: 'goldengate',
    theme: 'coastal',
    description: 'Côtes abruptes, virages en lacets, baie brumeuse et traversée du pont rouge.',
    palette: { skyTop: '#0369a1', skyBottom: '#fdba74', fog: 0xcbd5e1, sun: 0xfef3c7, accent: '#ea580c', buildingA: 0xd1c4b4, buildingB: 0x9aa5b1, buildingC: 0xe8dfd5, roof: 0x7c2d12, road: 0x252830, water: 0x155e75 },
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japon',
    code: 'JP',
    osmFile: 'Tokyo.osm.pbf',
    landmarkName: 'Tokyo Tower',
    landmarkStyle: 'tokyotower',
    theme: 'cyber_ring',
    description: 'Autoroute urbaine nocturne, viaducs néon, échangeurs techniques et bayshore.',
    palette: { skyTop: '#070a18', skyBottom: '#311b52', fog: 0x1a1533, sun: 0x38bdf8, accent: '#ff007a', buildingA: 0x1f2937, buildingB: 0x312e81, buildingC: 0x0f172a, roof: 0x111827, road: 0x141720, water: 0x0c2d48 },
  },
  {
    id: 'dubrovnik',
    name: 'Dubrovnik',
    country: 'Croatie',
    code: 'HR',
    osmFile: 'croatia-latest.osm.pbf',
    landmarkName: 'Remparts de Dubrovnik',
    landmarkStyle: 'ramparts',
    theme: 'coastal',
    description: 'Route côtière adriatique, remparts en pierre dorée, tunnels et épingles rapides.',
    palette: { skyTop: '#0284c7', skyBottom: '#fde68a', fog: 0xd2c9b8, sun: 0xfef9c3, accent: '#f97316', buildingA: 0xe3d5bf, buildingB: 0xd1be9e, buildingC: 0xede4d5, roof: 0xb45309, road: 0x262930, water: 0x0369a1 },
  },
];

export type UrbanRouteKind = 'grand_tour' | 'downtown' | 'sprint' | 'technical' | 'fast_ring';

export interface UrbanCircuitSpec {
  id: string;
  cityId: string;
  cityName: string;
  countryCode: string;
  osmFile: string;
  landmarkName: string;
  landmarkStyle: LandmarkStyle;
  kind: UrbanRouteKind;
  kindLabel: string;
  name: string;
  trackLevel: number; // Maps directly into the 500-circuit generator for race mode
  approxLengthM: number;
  turns: number;
  surface: string;
  difficultyLabel: string;
  waypoints: Array<[number, number]>; // Normalized -1..1 for exact SVG minimap
}

const URBAN_KIND_META: Record<UrbanRouteKind, { label: string; suffix: string; lenMult: number; turns: number; diff: string }> = {
  grand_tour: { label: 'Grand Tour', suffix: 'Grand Tour', lenMult: 1.45, turns: 18, diff: 'Intermédiaire' },
  downtown: { label: 'Centre-ville', suffix: 'Centre-Ville', lenMult: 0.95, turns: 14, diff: 'Normal' },
  sprint: { label: 'Sprint quartiers', suffix: 'Sprint Quartiers', lenMult: 1.15, turns: 10, diff: 'Rapide' },
  technical: { label: 'Technique', suffix: 'Épingles Techniques', lenMult: 0.88, turns: 22, diff: 'Expert' },
  fast_ring: { label: 'Rapide / Périph', suffix: 'Périphérique Express', lenMult: 1.62, turns: 8, diff: 'Vitesse Max' },
};

const URBAN_KINDS: UrbanRouteKind[] = ['grand_tour', 'downtown', 'sprint', 'technical', 'fast_ring'];

function makeDeterministicWaypoints(seed: number, kind: UrbanRouteKind): Array<[number, number]> {
  const count = kind === 'technical' ? 18 : kind === 'fast_ring' ? 10 : kind === 'sprint' ? 12 : 14;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const waveA = Math.sin(a * (kind === 'technical' ? 4 : 2) + seed * 0.7);
    const waveB = Math.cos(a * (kind === 'downtown' ? 3 : 2) - seed * 1.1);
    const amp = kind === 'technical' ? 0.28 : kind === 'fast_ring' ? 0.1 : kind === 'sprint' ? 0.22 : 0.18;
    const rx = kind === 'fast_ring' ? 0.86 : kind === 'sprint' ? 0.9 : 0.78;
    const ry = kind === 'fast_ring' ? 0.58 : kind === 'sprint' ? 0.44 : 0.72;
    const r = 1 + waveA * amp + waveB * (amp * 0.5);
    pts.push([
      Number((Math.cos(a) * rx * r * 0.82).toFixed(3)),
      Number((Math.sin(a) * ry * r * 0.82).toFixed(3)),
    ]);
  }
  return pts;
}

// 15 cities × 5 distinct urban circuits = 75 urban tracks
export const URBAN_CIRCUITS: UrbanCircuitSpec[] = CITY_CATALOG.flatMap((city, cIdx) =>
  URBAN_KINDS.map((kind, kIdx) => {
    const meta = URBAN_KIND_META[kind];
    const seed = cIdx * 17 + kIdx * 7 + 1;
    const trackLevel = 1 + ((cIdx * 5 + kIdx) * 6) % 490;
    const approxLengthM = Math.round((2150 + (cIdx % 5) * 320 + kIdx * 180) * meta.lenMult);
    return {
      id: `${city.id}_${kind}`,
      cityId: city.id,
      cityName: city.name,
      countryCode: city.code,
      osmFile: city.osmFile,
      landmarkName: city.landmarkName,
      landmarkStyle: city.landmarkStyle,
      kind,
      kindLabel: meta.label,
      name: `${city.name} · ${meta.suffix}`,
      trackLevel,
      approxLengthM,
      turns: meta.turns + (cIdx % 4),
      surface: kind === 'technical' && city.id === 'bruges' ? 'Pavés & Asphalte' : 'Asphalte urbain',
      difficultyLabel: meta.diff,
      waypoints: makeDeterministicWaypoints(seed, kind),
    };
  }),
);

export function getCityById(id: string): CityDefinition {
  return CITY_CATALOG.find((c) => c.id === id) ?? CITY_CATALOG[10]; // default Paris
}

export function buildMinimapSvgPath(points: Array<[number, number]>, closed = true): {
  path: string;
  startX: number;
  startY: number;
} {
  if (points.length === 0) return { path: '', startX: 50, startY: 50 };
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const span = Math.max(0.01, Math.max(maxX - minX, maxY - minY));
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const norm = points.map(([x, y]) => [
    50 + ((x - cx) / span) * 76,
    50 + ((y - cy) / span) * 72,
  ]);
  const cmds = norm.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  if (closed) cmds.push('Z');
  return {
    path: cmds.join(' '),
    startX: norm[0][0],
    startY: norm[0][1],
  };
}

const previewCache = new Map<string, string>();

function drawLandmarkSilhouette(g: CanvasRenderingContext2D, style: LandmarkStyle, cx: number, baseY: number, color: string) {
  g.fillStyle = color;
  g.strokeStyle = color;
  if (style === 'eiffel') {
    g.beginPath();
    g.moveTo(cx - 28, baseY);
    g.quadraticCurveTo(cx - 10, baseY - 58, cx - 3, baseY - 122);
    g.lineTo(cx + 3, baseY - 122);
    g.quadraticCurveTo(cx + 10, baseY - 58, cx + 28, baseY);
    g.closePath();
    g.fill();
  } else if (style === 'goldengate') {
    for (const tx of [-70, 70]) {
      g.fillRect(cx + tx - 4, baseY - 92, 8, 92);
    }
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - 140, baseY - 22);
    g.quadraticCurveTo(cx - 70, baseY - 82, cx, baseY - 24);
    g.quadraticCurveTo(cx + 70, baseY - 82, cx + 140, baseY - 22);
    g.stroke();
    g.fillRect(cx - 150, baseY - 26, 300, 6);
  } else if (style === 'bigben') {
    g.fillRect(cx - 14, baseY - 102, 28, 102);
    g.beginPath();
    g.moveTo(cx - 16, baseY - 102);
    g.lineTo(cx, baseY - 134);
    g.lineTo(cx + 16, baseY - 102);
    g.closePath();
    g.fill();
    g.fillStyle = '#fde68a';
    g.beginPath();
    g.arc(cx, baseY - 84, 6, 0, Math.PI * 2);
    g.fill();
  } else if (style === 'atomium') {
    const spheres = [
      [0, -45], [-26, -70], [26, -70], [0, -96], [-26, -24], [26, -24],
    ];
    g.lineWidth = 2.5;
    for (const [sx, sy] of spheres) {
      g.beginPath();
      g.moveTo(cx, baseY - 45);
      g.lineTo(cx + sx, baseY + sy);
      g.stroke();
    }
    for (const [sx, sy] of spheres) {
      g.beginPath();
      g.arc(cx + sx, baseY + sy, 8, 0, Math.PI * 2);
      g.fill();
    }
  } else if (style === 'empire' || style === 'tokyotower') {
    g.fillRect(cx - 22, baseY - 76, 44, 76);
    g.fillRect(cx - 14, baseY - 104, 28, 28);
    g.fillRect(cx - 6, baseY - 126, 12, 22);
    g.fillRect(cx - 2, baseY - 144, 4, 18);
  } else if (style === 'sagrada') {
    for (const tx of [-28, -10, 10, 28]) {
      g.beginPath();
      g.moveTo(cx + tx - 7, baseY);
      g.lineTo(cx + tx, baseY - (Math.abs(tx) < 15 ? 118 : 96));
      g.lineTo(cx + tx + 7, baseY);
      g.closePath();
      g.fill();
    }
  } else if (style === 'erasmus') {
    g.beginPath();
    g.moveTo(cx - 20, baseY);
    g.lineTo(cx + 8, baseY - 110);
    g.lineTo(cx + 16, baseY - 110);
    g.lineTo(cx - 10, baseY);
    g.closePath();
    g.fill();
    g.lineWidth = 1.5;
    for (let i = 1; i <= 6; i++) {
      g.beginPath();
      g.moveTo(cx + 12, baseY - 108 + i * 10);
      g.lineTo(cx + 45 + i * 16, baseY);
      g.stroke();
    }
  } else {
    // Classic monument tower/arch silhouette
    g.fillRect(cx - 32, baseY - 58, 64, 58);
    g.beginPath();
    g.moveTo(cx - 22, baseY - 58);
    g.lineTo(cx, baseY - 106);
    g.lineTo(cx + 22, baseY - 58);
    g.closePath();
    g.fill();
  }
}

export function getTrackPreviewBanner(params: {
  key: string;
  skyTop: string;
  skyBottom: string;
  accent: string;
  road?: string;
  landmarkStyle?: LandmarkStyle;
  label: string;
  sublabel: string;
  modeTag?: string;
}): string {
  const cached = previewCache.get(params.key);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';
  const w = 640;
  const h = 240;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;

  // Rich atmospheric sky gradient
  const sky = g.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, params.skyTop);
  sky.addColorStop(1, params.skyBottom);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  // Soft horizon glow sun
  const sun = g.createRadialGradient(w * 0.7, h * 0.44, 6, w * 0.7, h * 0.44, 150);
  sun.addColorStop(0, 'rgba(255,255,255,0.65)');
  sun.addColorStop(0.4, 'rgba(255,255,255,0.18)');
  sun.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);

  // Distant city/mountain skyline
  const horizonY = h * 0.62;
  g.fillStyle = 'rgba(15, 23, 42, 0.55)';
  let bx = 0;
  let hash = 0;
  for (let i = 0; i < params.key.length; i++) hash = (hash * 31 + params.key.charCodeAt(i)) >>> 0;
  while (bx < w) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const bw = 20 + (hash % 36);
    const bh = 24 + ((hash >> 8) % 68);
    g.fillRect(bx, horizonY - bh, bw - 2, bh + 10);
    // Warm lit window grid
    g.fillStyle = 'rgba(254, 240, 138, 0.35)';
    for (let wy = horizonY - bh + 6; wy < horizonY - 6; wy += 9) {
      for (let wx = bx + 4; wx < bx + bw - 8; wx += 7) {
        if (((wx + wy + hash) & 3) === 0) g.fillRect(wx, wy, 3, 4);
      }
    }
    g.fillStyle = 'rgba(15, 23, 42, 0.55)';
    bx += bw;
  }

  // Iconic city landmark silhouette
  if (params.landmarkStyle) {
    drawLandmarkSilhouette(g, params.landmarkStyle, w * 0.66, horizonY + 4, 'rgba(15, 23, 42, 0.85)');
  }

  // Ground plane
  g.fillStyle = '#0f172a';
  g.fillRect(0, horizonY, w, h - horizonY);

  // Sweeping racing asphalt road perspective
  g.fillStyle = params.road ?? '#1e2430';
  g.beginPath();
  g.moveTo(w * 0.44, horizonY);
  g.lineTo(w * 0.56, horizonY);
  g.lineTo(w * 0.94, h);
  g.lineTo(w * 0.06, h);
  g.closePath();
  g.fill();

  // Red/white racing curb stripes on road edges
  for (let i = 0; i < 8; i++) {
    const t0 = i / 8;
    const t1 = (i + 1) / 8;
    const y0 = horizonY + (h - horizonY) * t0 * t0;
    const y1 = horizonY + (h - horizonY) * t1 * t1;
    const xl0 = w * 0.44 - (w * 0.38) * t0 * t0;
    const xl1 = w * 0.44 - (w * 0.38) * t1 * t1;
    const xr0 = w * 0.56 + (w * 0.38) * t0 * t0;
    const xr1 = w * 0.56 + (w * 0.38) * t1 * t1;
    g.fillStyle = i % 2 === 0 ? '#ef4444' : '#f8fafc';
    g.beginPath();
    g.moveTo(xl0 - 3, y0); g.lineTo(xl0 + 4, y0); g.lineTo(xl1 + 8, y1); g.lineTo(xl1 - 6, y1);
    g.closePath(); g.fill();
    g.beginPath();
    g.moveTo(xr0 - 4, y0); g.lineTo(xr0 + 3, y0); g.lineTo(xr1 + 6, y1); g.lineTo(xr1 - 8, y1);
    g.closePath(); g.fill();
  }

  // Center dashed line & accent glow strip
  g.strokeStyle = 'rgba(248, 250, 252, 0.85)';
  g.lineWidth = 3;
  g.setLineDash([12, 12]);
  g.beginPath();
  g.moveTo(w * 0.5, horizonY + 4);
  g.lineTo(w * 0.5, h);
  g.stroke();
  g.setLineDash([]);

  // Crisp left vignette for title legibility
  const vig = g.createLinearGradient(0, 0, w * 0.58, 0);
  vig.addColorStop(0, 'rgba(9, 13, 24, 0.88)');
  vig.addColorStop(1, 'rgba(9, 13, 24, 0)');
  g.fillStyle = vig;
  g.fillRect(0, 0, w, h);

  if (params.modeTag) {
    g.fillStyle = '#facc15';
    g.fillRect(22, 22, Math.max(90, params.modeTag.length * 8.8 + 18), 22);
    g.fillStyle = '#0f172a';
    g.font = '900 11px sans-serif';
    g.fillText(params.modeTag.toUpperCase(), 31, 37);
  }

  g.fillStyle = '#ffffff';
  g.font = 'italic 900 32px sans-serif';
  g.fillText(params.label.toUpperCase(), 22, h - 46);
  g.fillStyle = params.accent;
  g.fillRect(22, h - 38, 92, 4);
  g.fillStyle = '#e2e8f0';
  g.font = '700 14px sans-serif';
  g.fillText(params.sublabel, 22, h - 18);

  const url = c.toDataURL('image/jpeg', 0.82);
  previewCache.set(params.key, url);
  return url;
}
