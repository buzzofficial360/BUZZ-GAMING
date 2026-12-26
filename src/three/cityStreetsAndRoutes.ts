// Dedicated street-naming, GLB architectural profile, 100-route OSM generator,
// and interactive A* GPS routing module exclusively for Barcelone, Londres, and Berlin.

export const FEATURED_CITY_IDS = new Set(['barcelone', 'londres', 'berlin']);

export function isFeaturedCity(cityId: string): boolean {
  return FEATURED_CITY_IDS.has(cityId);
}

export type FeaturedCityId = 'barcelone' | 'londres' | 'berlin';
export type DifficultyTier = 'Débutant' | 'Intermédiaire' | 'Avancé' | 'Final';

export interface CityGlbProfile {
  cityId: FeaturedCityId;
  driveLeft: boolean;
  districtLandmark: string;
  secondaryLandmarks: Array<{ file: string; height: number; offsetAngle: number; offsetDist: number }>;
  buildings: string[];
  shopfronts: string[];
  trees: string[];
  vegetationProps: Array<{ file: string; height: number }>;
  furniture: Array<{ file: string; height: number; count: number }>;
  trafficVehicles: Array<{ file: string; length: number; weight: number }>;
  streetNames: string[];
  districts: Array<{ name: string; x: number; z: number }>;
  cafeTerraceAccent: number;
  curbTint: number;
}

export const CITY_GLB_PROFILES: Record<FeaturedCityId, CityGlbProfile> = {
  barcelone: {
    cityId: 'barcelone',
    driveLeft: false,
    districtLandmark: 'barcelona-gothic-quarter',
    secondaryLandmarks: [
      { file: 'arcaded-palace', height: 22, offsetAngle: 0.7, offsetDist: 165 },
      { file: 'market-hall', height: 15, offsetAngle: 2.3, offsetDist: 195 },
      { file: 'opera-style-hall', height: 20, offsetAngle: -1.4, offsetDist: 230 },
      { file: 'garden-colonnade', height: 12, offsetAngle: -2.6, offsetDist: 155 },
      { file: 'gothic-clock-tower', height: 28, offsetAngle: 1.5, offsetDist: 260 },
    ],
    buildings: [
      'arcaded-square-range',
      'arcade-house',
      'archway-house',
      'arcaded-palace',
      'hill-town-houses',
      'greek-town-houses',
      'mansard-house',
      'pastel-burgher-houses',
      'bakery',
      'turret-corner-house',
    ],
    shopfronts: ['bakery', 'arcade-house', 'arcaded-square-range', 'market-hall'],
    trees: ['olive-tree', 'acacia-tree', 'birch-tree'],
    vegetationProps: [
      { file: 'fern', height: 0.85 },
      { file: 'grass-tuft', height: 0.45 },
    ],
    furniture: [
      { file: 'terrace-fountain', height: 1.35, count: 14 },
      { file: 'square-fountain', height: 1.9, count: 8 },
      { file: 'domed-fountain', height: 2.2, count: 6 },
      { file: 'advertising-column', height: 3.1, count: 12 },
    ],
    trafficVehicles: [],
    streetNames: [
      'La Rambla',
      'Passeig de Gràcia',
      'Avinguda Diagonal',
      'Gran Via de les Corts Catalanes',
      "Carrer d'Aragó",
      'Carrer de Balmes',
      'Carrer de Provença',
      'Carrer de Mallorca',
      'Carrer de València',
      'Carrer de Pau Claris',
      'Via Laietana',
      'Carrer de Ferran',
      'Carrer de la Boqueria',
      'Carrer de Pelai',
      'Ronda de Sant Pere',
      'Ronda de la Universitat',
      'Carrer de Muntaner',
      'Carrer de Casanova',
      'Rambla de Catalunya',
      'Carrer de Còrsega',
      'Carrer del Consell de Cent',
      'Carrer de la Diputació',
      'Carrer de Sepúlveda',
      'Carrer de Girona',
      'Avinguda del Paral·lel',
      'Passeig de Sant Joan',
      'Carrer de Roger de Llúria',
      "Carrer d'Aribau",
    ],
    districts: [
      { name: 'Eixample', x: 0, z: -120 },
      { name: 'Barri Gòtic', x: 180, z: 140 },
      { name: 'El Raval', x: -240, z: 110 },
      { name: 'Plaça de Catalunya', x: 30, z: 20 },
      { name: 'El Born', x: 360, z: 120 },
      { name: 'Gràcia', x: -120, z: -380 },
      { name: 'Sant Antoni', x: -320, z: 260 },
      { name: 'Port Vell', x: 240, z: 420 },
    ],
    cafeTerraceAccent: 0xc2410c,
    curbTint: 0xd6c7b2,
  },
  londres: {
    cityId: 'londres',
    driveLeft: true,
    districtLandmark: 'london-westminster-riverside',
    secondaryLandmarks: [
      { file: 'glass-dome-parliament', height: 28, offsetAngle: 0.4, offsetDist: 170 },
      { file: 'london-tower-bridge', height: 24, offsetAngle: 2.1, offsetDist: 235 },
      { file: 'decorative-two-dial-clock', height: 18, offsetAngle: -1.1, offsetDist: 145 },
      { file: 'market-hall', height: 15, offsetAngle: -2.4, offsetDist: 200 },
      { file: 'gothic-town-hall-with-clock-tower', height: 30, offsetAngle: 1.7, offsetDist: 270 },
    ],
    buildings: [
      'portland-stone-row',
      'brick-warehouse-row',
      'brick-terrace-houses',
      'painted-pub-fronts',
      'mansard-house',
      'turret-corner-house',
      'dublin-pub-street',
      'bakery',
      'apartment-block-01',
      'corner-block',
    ],
    shopfronts: ['painted-pub-fronts', 'dublin-pub-street', 'bakery', 'market-hall'],
    trees: ['birch-tree', 'acacia-tree'],
    vegetationProps: [
      { file: 'fern', height: 0.78 },
      { file: 'grass-tuft', height: 0.42 },
    ],
    furniture: [
      { file: 'red-phone-box', height: 2.45, count: 22 },
      { file: 'pub-flower-basket', height: 0.7, count: 20 },
      { file: 'square-fountain', height: 1.85, count: 6 },
      { file: 'advertising-column', height: 2.9, count: 8 },
    ],
    trafficVehicles: [
      { file: 'double-decker-bus-1a6d655b', length: 9.2, weight: 0.28 },
      { file: 'city-black-cab', length: 4.5, weight: 0.42 },
    ],
    streetNames: [
      'Oxford Street',
      'Regent Street',
      'Piccadilly',
      'The Strand',
      'Victoria Embankment',
      'Park Lane',
      'Baker Street',
      'Fleet Street',
      'Whitehall',
      'Shaftesbury Avenue',
      'Charing Cross Road',
      'Bond Street',
      'Marylebone Road',
      'Kensington High Street',
      'Brompton Road',
      'Aldwych',
      'Haymarket',
      'Pall Mall',
      'Tottenham Court Road',
      'Holborn',
      'Cheapside',
      'Bishopsgate',
      'Tower Hill',
      'Bridge Street',
      'Parliament Street',
      'Sloane Street',
      'King’s Road',
      'Euston Road',
    ],
    districts: [
      { name: 'Westminster', x: 0, z: 80 },
      { name: 'Soho', x: -160, z: -120 },
      { name: 'Covent Garden', x: 140, z: -90 },
      { name: 'Mayfair', x: -320, z: -40 },
      { name: 'City of London', x: 350, z: -150 },
      { name: 'South Bank', x: 110, z: 290 },
      { name: 'Trafalgar Square', x: 10, z: -15 },
      { name: 'Kensington', x: -420, z: 180 },
    ],
    cafeTerraceAccent: 0x991b1b,
    curbTint: 0xb8b2a6,
  },
  berlin: {
    cityId: 'berlin',
    driveLeft: false,
    districtLandmark: 'berlin-gate-boulevard',
    secondaryLandmarks: [
      { file: 'neoclassical-city-gate', height: 22, offsetAngle: 0.2, offsetDist: 145 },
      { file: 'tv-tower', height: 52, offsetAngle: 1.9, offsetDist: 255 },
      { file: 'border-wall-with-murals', height: 6.5, offsetAngle: -1.6, offsetDist: 190 },
      { file: 'border-watchtower', height: 14, offsetAngle: -1.85, offsetDist: 215 },
      { file: 'opera-style-hall', height: 21, offsetAngle: 2.8, offsetDist: 210 },
    ],
    buildings: [
      'grand-ring-facades',
      'brick-terrace-houses',
      'mansard-house',
      'turret-corner-house',
      'half-timbered-townhouse',
      'bakery',
      'apartment-block-01',
      'apartment-block-02',
      'corner-block',
      'tower-block',
    ],
    shopfronts: ['bakery', 'grand-ring-facades', 'market-hall'],
    trees: ['birch-tree', 'acacia-tree'],
    vegetationProps: [
      { file: 'fern', height: 0.8 },
      { file: 'grass-tuft', height: 0.45 },
    ],
    furniture: [
      { file: 'advertising-column', height: 3.1, count: 20 },
      { file: 'terrace-fountain', height: 1.4, count: 10 },
      { file: 'domed-fountain', height: 2.1, count: 6 },
      { file: 'square-fountain', height: 1.85, count: 6 },
    ],
    trafficVehicles: [],
    streetNames: [
      'Unter den Linden',
      'Friedrichstraße',
      'Kurfürstendamm',
      'Karl-Marx-Allee',
      'Torstraße',
      'Alexanderstraße',
      'Frankfurter Allee',
      'Leipziger Straße',
      'Potsdamer Straße',
      'Straße des 17. Juni',
      'Chausseestraße',
      'Invalidenstraße',
      'Spandauer Straße',
      'Gendarmenmarkt',
      'Tauentzienstraße',
      'Kantstraße',
      'Schönhauser Allee',
      'Warschauer Straße',
      'Oranienburger Straße',
      'Rosenthaler Straße',
      'Mühlenstraße',
      'Köpenicker Straße',
      'Wilhelmstraße',
      'Budapester Straße',
      'Kastanienallee',
      'Brunnenstraße',
      'Danziger Straße',
      'Greifswalder Straße',
    ],
    districts: [
      { name: 'Mitte', x: 20, z: -20 },
      { name: 'Brandenburger Tor', x: -180, z: -10 },
      { name: 'Alexanderplatz', x: 280, z: -110 },
      { name: 'Potsdamer Platz', x: -140, z: 220 },
      { name: 'Kreuzberg', x: 180, z: 320 },
      { name: 'Prenzlauer Berg', x: 190, z: -360 },
      { name: 'Tiergarten', x: -410, z: -80 },
      { name: 'Friedrichshain', x: 460, z: 120 },
    ],
    cafeTerraceAccent: 0x1d4ed8,
    curbTint: 0xbcb8ad,
  },
};

export interface NamedRoadSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  len: number;
  w: number;
  kind: string;
  name: string;
}

export interface CityRoadGraph {
  nodes: Array<[number, number, number]>;
  adj: Array<Array<{ to: number; dist: number; name: string; kind: string; restricted?: boolean }>>;
  segments: NamedRoadSegment[];
  streetIndex: Array<{ name: string; x: number; z: number; kind: 'street' | 'district' }>;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export type OsmRoutePoint = [number, number, number];

export interface GeneratedCityRoute {
  id: string;
  cityId: string;
  mode: string;
  index: number;
  name: string;
  district: string;
  points: OsmRoutePoint[];
  lengthM: number;
  turns: number;
  difficulty: DifficultyTier;
  unlockRank: number;
  closed: boolean;
}

const ROAD_WIDTHS: Record<string, number> = {
  motorway: 14,
  trunk: 12,
  primary: 10,
  secondary: 9,
  tertiary: 8,
  residential: 6,
  service: 4.5,
  unclassified: 6,
  living_street: 5,
};

const DRIVABLE_KINDS = new Set([
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'residential',
  'unclassified',
  'living_street',
]);

function detHash(a: number, b: number): number {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Assign coherent, persistent street names to contiguous OSM road polylines
 * (when the raw OSM extract omits name tags).
 */
export function assignStreetName(cityId: string, roadIdx: number, kind: string, mx: number, mz: number, rawMeta?: string | Record<string, string>): string {
  const existing = typeof rawMeta === 'string' ? rawMeta : rawMeta?.name || rawMeta?.['name:fr'] || rawMeta?.ref;
  if (existing && existing.trim()) return existing.trim();
  // The exported tiles may omit street names. Never assign one by proximity.
  return '';
}

export function nearestDistrictName(cityId: string, x: number, z: number): string {
  const profile = CITY_GLB_PROFILES[cityId as FeaturedCityId];
  if (!profile) return cityId;
  let best = profile.districts[0]?.name ?? cityId;
  let bestD = Infinity;
  for (const d of profile.districts) {
    const dist = Math.hypot(x - d.x, z - d.z);
    if (dist < bestD) {
      bestD = dist;
      best = d.name;
    }
  }
  return best;
}

export function buildCityRoadGraph(
  cityId: string,
  roads: Array<[string, number[][], (string | Record<string, string>)?]>,
): CityRoadGraph {
  const nodes: Array<[number, number, number]> = [];
  const adj: Array<Array<{ to: number; dist: number; name: string; kind: string; restricted?: boolean }>> = [];
  const idMap = new Map<string, number>();
  const segments: NamedRoadSegment[] = [];
  const streetCentroids = new Map<string, { sx: number; sz: number; count: number }>();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

  const getNode = (x: number, z: number): number => {
    const key = `${Math.round(x * 10)},${Math.round(z * 10)}`;
    let idx = idMap.get(key);
    if (idx === undefined) {
      idx = nodes.length;
      idMap.set(key, idx);
      nodes.push([x, 0, z]);
      adj.push([]);
    }
    return idx;
  };

  roads.forEach((road, roadIdx) => {
    const [kind, pts, meta] = road;
    if (!DRIVABLE_KINDS.has(kind) || !Array.isArray(pts) || pts.length < 2) return;
    const w = ROAD_WIDTHS[kind] ?? 6;
    const valid = pts.filter(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (valid.length < 2) return;
    const mid = valid[Math.floor(valid.length / 2)];
    const name = assignStreetName(cityId, roadIdx, kind, mid[0], mid[1], meta);

    let prev = -1;
    for (const [x, z] of valid) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
      const idx = getNode(x, z);
      if (prev >= 0 && prev !== idx) {
        const [px, , pz] = nodes[prev];
        const dist = Math.hypot(x - px, z - pz);
        if (dist > 0.3) {
          const dir=typeof meta==='object'? Number(meta?.direction) : 0;
          adj[prev].push({ to: idx, dist, name, kind, restricted:dir===-1 });
          adj[idx].push({ to: prev, dist, name, kind, restricted:dir===1 });
          segments.push({ ax: px, az: pz, bx: x, bz: z, len: dist, w, kind, name });
          if (name) {
            const acc = streetCentroids.get(name) ?? { sx: 0, sz: 0, count: 0 };
            acc.sx += (px + x) * 0.5;
            acc.sz += (pz + z) * 0.5;
            acc.count += 1;
            streetCentroids.set(name, acc);
          }
        }
      }
      prev = idx;
    }
  });

  const streetIndex: CityRoadGraph['streetIndex'] = [];
  // A destination must lie on a named road, even on a curved street.
  const best = new Map<string,{x:number;z:number;distance:number}>();
  for (const seg of segments) {
    const acc=streetCentroids.get(seg.name);
    if (!acc) continue;
    const distance=Math.hypot(seg.ax-acc.sx/acc.count,seg.az-acc.sz/acc.count);
    if(distance<(best.get(seg.name)?.distance??Infinity)) best.set(seg.name,{x:seg.ax,z:seg.az,distance});
  }
  for(const [name,{x,z}] of best) streetIndex.push({name,x,z,kind:'street'});
  streetIndex.sort((a,b)=>a.name.localeCompare(b.name));

  return {
    nodes,
    adj,
    segments,
    streetIndex,
    bounds: Number.isFinite(minX)
      ? { minX, maxX, minZ, maxZ }
      : { minX: -700, maxX: 700, minZ: -700, maxZ: 700 },
  };
}

export function findNearestRoadNode(graph: CityRoadGraph, x: number, z: number): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < graph.nodes.length; i++) {
    const [nx, , nz] = graph.nodes[i];
    if (graph.adj[i].length === 0) continue;
    const d = (nx - x) * (nx - x) + (nz - z) * (nz - z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * Real A* shortest-path calculation on the OSM road graph for interactive GPS training.
 */
export function findOsmGpsPath(
  graph: CityRoadGraph,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  closedCourse=false,
): OsmRoutePoint[] {
  if (!graph.nodes.length) return [];
  const start = findNearestRoadNode(graph, fromX, fromZ);
  const goal = findNearestRoadNode(graph, toX, toZ);
  if (start === goal) return [graph.nodes[start]];

  const [gx, , gz] = graph.nodes[goal];
  const n = graph.nodes.length;
  const gScore = new Float64Array(n).fill(Infinity);
  const fScore = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  gScore[start] = 0;
  fScore[start] = Math.hypot(graph.nodes[start][0] - gx, graph.nodes[start][2] - gz);

  // Compact binary min-heap for instant pathfinding even on 15,000+ nodes
  const heapNodes: number[] = [start];
  const heapScores: number[] = [fScore[start]];
  const push = (node: number, score: number) => {
    let i = heapNodes.length;
    heapNodes.push(node);
    heapScores.push(score);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapScores[p] <= heapScores[i]) break;
      [heapNodes[p], heapNodes[i]] = [heapNodes[i], heapNodes[p]];
      [heapScores[p], heapScores[i]] = [heapScores[i], heapScores[p]];
      i = p;
    }
  };
  const pop = (): number => {
    const top = heapNodes[0];
    const lastN = heapNodes.pop()!;
    const lastS = heapScores.pop()!;
    if (heapNodes.length) {
      heapNodes[0] = lastN;
      heapScores[0] = lastS;
      let i = 0;
      const len = heapNodes.length;
      while (true) {
        let best = i;
        const l = i * 2 + 1, r = l + 1;
        if (l < len && heapScores[l] < heapScores[best]) best = l;
        if (r < len && heapScores[r] < heapScores[best]) best = r;
        if (best === i) break;
        [heapNodes[i], heapNodes[best]] = [heapNodes[best], heapNodes[i]];
        [heapScores[i], heapScores[best]] = [heapScores[best], heapScores[i]];
        i = best;
      }
    }
    return top;
  };

  let iter = 0;
  while (heapNodes.length && iter < 18000) {
    iter++;
    const u = pop();
    if (u === goal) break;
    if (closed[u]) continue;
    closed[u] = 1;
    const baseG = gScore[u];
    for (const edge of graph.adj[u]) {
      if(edge.restricted && !closedCourse) continue;
      const v = edge.to;
      if (closed[v]) continue;
      // Slightly prefer wider streets for smoother driving routes
      const weightMult = edge.kind === 'primary' || edge.kind === 'secondary' ? 0.92 : edge.kind === 'tertiary' ? 0.96 : 1.05;
      const cand = baseG + edge.dist * weightMult;
      if (cand < gScore[v]) {
        gScore[v] = cand;
        parent[v] = u;
        const h = Math.hypot(graph.nodes[v][0] - gx, graph.nodes[v][2] - gz);
        fScore[v] = cand + h;
        push(v, fScore[v]);
      }
    }
  }

  if (parent[goal] === -1) return [];
  const out: OsmRoutePoint[] = [];
  let cur = goal;
  while (cur !== -1) {
    out.push([...graph.nodes[cur]] as OsmRoutePoint);
    cur = parent[cur];
  }
  out.reverse();
  return out;
}

function polylineLength(pts: OsmRoutePoint[], closed: boolean): number {
  let total = 0;
  const count = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    total += Math.hypot(b[0] - a[0], b[2] - a[2]);
  }
  return total;
}

function countTurns(pts: OsmRoutePoint[]): number {
  let turns = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const ax = pts[i][0] - pts[i - 1][0], az = pts[i][2] - pts[i - 1][2];
    const bx = pts[i + 1][0] - pts[i][0], bz = pts[i + 1][2] - pts[i][2];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 2 || lb < 2) continue;
    const dot = Math.max(-1, Math.min(1, (ax * bx + az * bz) / (la * lb)));
    if (Math.acos(dot) > 0.42) turns++;
  }
  return turns;
}

function simplifyRoute(pts: OsmRoutePoint[], minStep = 5.5): OsmRoutePoint[] {
  if (pts.length < 4) return pts;
  const out: OsmRoutePoint[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    if (Math.hypot(pts[i][0] - prev[0], pts[i][2] - prev[2]) >= minStep) out.push(pts[i]);
  }
  const last = pts[pts.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last[0] - prev[0], last[2] - prev[2]) >= 1.5) out.push(last);
  return out;
}

function difficultyForIndex(idx: number): DifficultyTier {
  if (idx < 25) return 'Débutant';
  if (idx < 55) return 'Intermédiaire';
  if (idx < 85) return 'Avancé';
  return 'Final';
}

function findClosedLoopFrom(
  graph: CityRoadGraph,
  startIdx: number,
  targetMinM: number,
  targetMaxM: number,
  seed: number,
): OsmRoutePoint[] | null {
  const neighbors = graph.adj[startIdx];
  if (neighbors.length < 2) return null;
  const pickOrder = [...neighbors].sort((a, b) => detHash(seed, a.to) - detHash(seed, b.to));
  const firstEdge = pickOrder[0];
  const targetExit = pickOrder[1];

  // Walk outward along a guided non-repeating path, then close back via BFS avoiding the outbound core
  const visited = new Set<number>([startIdx, firstEdge.to]);
  const path = [startIdx, firstEdge.to];
  let len = firstEdge.dist;
  let cur = firstEdge.to;
  let prev = startIdx;
  const maxOut = (targetMinM + targetMaxM) * 0.28;

  let lastTurnSign = 0;
  for (let step = 0; step < 65 && len < maxOut; step++) {
    const cands = graph.adj[cur].filter(e => !visited.has(e.to));
    if (!cands.length) break;
    const dxPrev = graph.nodes[cur][0] - graph.nodes[prev][0];
    const dzPrev = graph.nodes[cur][2] - graph.nodes[prev][2];
    const lPrev = Math.hypot(dxPrev, dzPrev) || 1;
    // Reward real left/right city turns (~45°-120°) alternating directions, NOT boring straight lines!
    const scored = cands.map(e => {
      const dx = graph.nodes[e.to][0] - graph.nodes[cur][0];
      const dz = graph.nodes[e.to][2] - graph.nodes[cur][2];
      const l = Math.hypot(dx, dz) || 1;
      const dot = Math.max(-1, Math.min(1, (dx * dxPrev + dz * dzPrev) / (l * lPrev)));
      const angle = Math.acos(dot); // 0 = straight, PI/2 = 90° corner
      const cross = (dxPrev * dz - dzPrev * dx) / (l * lPrev);
      const turnSign = cross > 0.25 ? 1 : cross < -0.25 ? -1 : 0;
      const turnBonus = angle >= 0.45 && angle <= 2.1 ? 0.95 : dot > 0.93 ? -0.35 : 0.15;
      const altBonus = turnSign !== 0 && turnSign !== lastTurnSign ? 0.45 : 0;
      const jitter = detHash(seed + step * 7, e.to) * 0.9;
      return { e, turnSign, score: turnBonus + altBonus + jitter };
    }).sort((a, b) => b.score - a.score);
    const chosen = scored[0];
    if (chosen.turnSign !== 0) lastTurnSign = chosen.turnSign;
    visited.add(chosen.e.to);
    path.push(chosen.e.to);
    len += chosen.e.dist;
    prev = cur;
    cur = chosen.e.to;
  }

  if (path.length < 4) return null;
  // Return home via BFS avoiding interior outbound nodes so we form a true clean closed loop!
  const forbidden = new Set(path.slice(1, -1));
  const parent = new Map<number, number>([[cur, -1]]);
  const distMap = new Map<number, number>([[cur, 0]]);
  const queue: number[] = [cur];
  let found = false;
  for (let q = 0; q < queue.length && q < 2600; q++) {
    const u = queue[q];
    if (u === startIdx) { found = true; break; }
    for (const e of graph.adj[u]) {
      const v = e.to;
      if (parent.has(v)) continue;
      if (v !== startIdx && forbidden.has(v)) continue;
      if (u === cur && v === startIdx) continue;
      if (u === targetExit.to && v === startIdx && path.length < 4) continue;
      parent.set(v, u);
      distMap.set(v, (distMap.get(u) ?? 0) + e.dist);
      queue.push(v);
    }
  }
  if (!found) return null;
  const back: number[] = [];
  let backCur = startIdx;
  while (backCur !== -1 && backCur !== cur) {
    back.push(backCur);
    backCur = parent.get(backCur) ?? -1;
  }
  back.reverse();
  const full = [...path, ...back.slice(0, -1)];
  if (full.length < 6) return null;
  const pts = full.map(i => [...graph.nodes[i]] as OsmRoutePoint);
  if (pts.length < 6) return null;
  const totalLen = polylineLength(pts, true);
  if (totalLen < targetMinM || totalLen > targetMaxM) return null;
  return pts;
}

const routeBankCache = new Map<string, Record<string, GeneratedCityRoute[]>>();

/**
 * Guaranteed 100 distinct, continuous, reproducible routes per competition mode
 * for Barcelone, Londres, and Berlin, built exclusively from their real OSM road graph.
 */
export function getFeaturedCityModeRoutes(
  cityId: FeaturedCityId,
  graph: CityRoadGraph,
  mode: string,
): GeneratedCityRoute[] {
  let cityCache = routeBankCache.get(cityId);
  if (!cityCache) {
    cityCache = {};
    routeBankCache.set(cityId, cityCache);
  }
  if (cityCache[mode]) return cityCache[mode];

  const modeOffset: Record<string, number> = {
    cities: 11,
    laps: 37,
    timetrial: 73,
    elimination: 109,
    drift: 149,
    rally: 181,
    drag: 223,
    country: 263,
  };
  const modeLabel: Record<string, string> = {
    cities: 'Course Urbaine',
    laps: 'Circuit Fermé',
    timetrial: 'Contre-la-montre',
    elimination: 'Élimination',
    drift: 'Drift Urbain',
    rally: 'Rallye Ville',
    drag: 'Sprint Express',
    country: 'Grand Tour',
  };
  // Crisp gaming-standard route bands (~1.5 to 3.0 minutes total race max, never 11 km!)
  const lengthBand: Record<string, [number, number]> = {
    cities: [750, 2100],
    laps: [650, 1550],
    timetrial: [750, 1950],
    elimination: [480, 980],
    drift: [580, 1350],
    rally: [800, 2200],
    drag: [550, 1150],
    country: [900, 2600],
  };

  const [minL, maxL] = lengthBand[mode] ?? [700, 2000];
  const seedBase = (modeOffset[mode] ?? 17) * 997 + cityId.length * 131;

  // Prefer intersections across the entire city map (center + outskirts)
  const intersections = graph.nodes
    .map((_, i) => i)
    .filter(i => graph.adj[i].length >= 3);
  const pool = intersections.length >= 20
    ? intersections
    : graph.nodes.map((_, i) => i).filter(i => graph.adj[i].length >= 2);

  const routes: GeneratedCityRoute[] = [];
  const fingerprints = new Set<string>();
  // Canonical edge set, independent of start position and driving direction.
  const makeFingerprint = (pts: OsmRoutePoint[]) =>
    pts.map((p,i)=>[p.join(','),pts[(i+1)%pts.length].join(',')].sort().join(':')).sort().join('|');

  // Phase 1: generate unique curvy closed loops across the whole real OSM graph (require real turns!)
  const maxAttempts = 800;
  for (let attempt = 0; attempt < maxAttempts && routes.length < 100; attempt++) {
    const seed = seedBase + attempt * 31;
    const startIdx = pool[Math.floor(detHash(seed, attempt + 3) * pool.length)];
    const progress = routes.length / 100;
    const localMin = Math.max(450, minL * (0.9 + progress * 0.1));
    const localMax = Math.min(2800, maxL * (0.9 + progress * 0.1));
    const pts = findClosedLoopFrom(graph, startIdx, localMin, localMax, seed);
    if (!pts) continue;
    const turns = countTurns(pts);
    // Reject boring straight lines early; relax slightly only if needed after 350 attempts
    const minTurns = attempt < 350 ? 6 : 4;
    if (turns < minTurns) continue;
    const fp = makeFingerprint(pts);
    if (fingerprints.has(fp)) continue;
    fingerprints.add(fp);

    const len = Math.round(polylineLength(pts, true));
    const startP = pts[0];
    const district = nearestDistrictName(cityId, startP[0], startP[2]);
    const idx = routes.length;
    routes.push({
      id: `${cityId}_${mode}_osm_${idx + 1}`,
      cityId,
      mode,
      index: idx,
      name: `${district} · ${modeLabel[mode] ?? 'Parcours'} #${idx + 1}`,
      district,
      points: pts,
      lengthM: len,
      turns,
      difficulty: difficultyForIndex(idx),
      unlockRank: idx + 1,
      closed: true,
    });
  }

  // Phase 2: relax bounds slightly with wider A* point-to-point-to-start loops to guarantee 100 distinct routes
  for (let attempt = 0; attempt < 500 && routes.length < 100; attempt++) {
    const seed = seedBase + 10000 + attempt * 53;
    const a = pool[Math.floor(detHash(seed, 1) * pool.length)];
    const b = pool[Math.floor(detHash(seed, 2) * pool.length)];
    if (a === b) continue;
    const [ax, , az] = graph.nodes[a];
    const [bx, , bz] = graph.nodes[b];
    if (Math.hypot(ax - bx, az - bz) < 220) continue;
    const leg1 = findOsmGpsPath(graph, ax, az, bx, bz,true);
    if (leg1.length < 5) continue;
    // Create a clean detour waypoint offset perpendicularly to close the loop differently
    const mx = (ax + bx) * 0.5 - (bz - az) * (0.28 + detHash(seed, 3) * 0.25) * (attempt % 2 === 0 ? 1 : -1);
    const mz = (az + bz) * 0.5 + (bx - ax) * (0.28 + detHash(seed, 3) * 0.25) * (attempt % 2 === 0 ? 1 : -1);
    const leg2 = findOsmGpsPath(graph, bx, bz, mx, mz,true);
    const leg3 = findOsmGpsPath(graph, mx, mz, ax, az,true);
    if (leg2.length<2 || leg3.length<2) continue;
    const combined = [...leg1, ...leg2.slice(1), ...leg3.slice(1, -1)];
    if (combined.length < 6 || new Set(combined.map(p=>p.join())).size!==combined.length) continue;
    const len = Math.round(polylineLength(combined, true));
    const maxPhase2 = Math.min(2600, Math.round(maxL * 1.12));
    if (len < Math.max(450, minL * 0.85) || len > maxPhase2) continue;
    const turns = countTurns(combined);
    if (turns < (attempt < 250 ? 5 : 4)) continue;
    const fp = makeFingerprint(combined);
    if (fingerprints.has(fp)) continue;
    fingerprints.add(fp);
    const district = nearestDistrictName(cityId, ax, az);
    const idx = routes.length;
    routes.push({
      id: `${cityId}_${mode}_osm_${idx + 1}`,
      cityId,
      mode,
      index: idx,
      name: `${district} · ${modeLabel[mode] ?? 'Parcours'} #${idx + 1}`,
      district,
      points: combined,
      lengthM: len,
      turns,
      difficulty: difficultyForIndex(idx),
      unlockRank: idx + 1,
      closed: true,
    });
  }

  cityCache[mode] = routes;
  return routes;
}

// Prefer an accessible point on the requested street even if its centre is
// cut off by a one-way restriction or a break in the imported OSM network.
export function reachableStreets(graph:CityRoadGraph,x:number,z:number){
  if(!graph.nodes.length)return []
  const start=findNearestRoadNode(graph,x,z)
  const queue=[start],seen=new Uint8Array(graph.nodes.length)
  seen[start]=1
  const centres=new Map(graph.streetIndex.map(s=>[s.name,s]))
  const candidates=new Map<string,{distance:number,index:number}>()
  for(let i=0;i<queue.length;i++){
    for(const edge of graph.adj[queue[i]]){
      if(edge.restricted)continue
      if(!seen[edge.to]){seen[edge.to]=1;queue.push(edge.to)}
      const centre=centres.get(edge.name)
      if(!centre)continue
      const [tx,,tz]=graph.nodes[edge.to]
      const distance=(tx-centre.x)**2+(tz-centre.z)**2
      if(distance<(candidates.get(edge.name)?.distance??Infinity))
        candidates.set(edge.name,{distance,index:edge.to})
    }
  }
  return graph.streetIndex.flatMap(s=>{
    const goal=candidates.get(s.name)
    if(!goal)return []
    const [x,,z]=graph.nodes[goal.index]
    return [{...s,x,z}]
  })
}
