import { createRng } from './levelGenerator';
import {
  BoardState,
  BoardVfxEvent,
  BoosterKind,
  LevelSpec,
  MatchResolutionResult,
  ObstacleCell,
  ObstacleKind,
  SpaceObjectKind,
  SpecialKind,
  TileData,
} from './types';

const CELL_KEY = (r: number, c: number) => `${r},${c}`;

const SPECIAL_RANK: Record<SpecialKind, number> = {
  none: 0,
  beam_h: 1,
  beam_v: 1,
  satellite: 2,
  cosmic_blast: 3,
  multi_lightning: 3,
  supernova: 4,
  black_hole: 5,
  galactic_phenomenon: 6,
};

// Rich fusion naming registry (extensible to hundreds of visual combinations)
const FUSION_CHAINS: Record<string, string> = {
  'star+star': 'Étoile → Soleil',
  'sun+sun': 'Soleil → Supernova',
  'supernova+supernova': 'Supernova → Vortex Cosmique',
  'beam_h+beam_v': 'Croix Ionique',
  'beam_h+beam_h': 'Double Rayon',
  'beam_v+beam_v': 'Double Rayon',
  'beam_h+satellite': 'Satellite Foudroyant',
  'beam_v+satellite': 'Satellite Foudroyant',
  'satellite+satellite': 'Nuée Orbitale',
  'beam_h+cosmic_blast': 'Rayon Nova 3×L',
  'beam_v+cosmic_blast': 'Rayon Nova 3×C',
  'beam_h+multi_lightning': 'Orage Galactique',
  'beam_v+multi_lightning': 'Orage Galactique',
  'cosmic_blast+cosmic_blast': 'Détonation Stellaire',
  'cosmic_blast+multi_lightning': 'Tempête de Plasma',
  'multi_lightning+multi_lightning': 'Éclair Infini',
  'supernova+beam_h': 'Supernova Linéaire',
  'supernova+beam_v': 'Supernova Linéaire',
  'supernova+satellite': 'Pluie de Satellites',
  'supernova+cosmic_blast': 'Effondrement Solaire',
  'supernova+multi_lightning': 'Orage de Supernova',
  'black_hole+beam_h': 'Singularité Laser',
  'black_hole+beam_v': 'Singularité Laser',
  'black_hole+satellite': 'Flotte du Néant',
  'black_hole+cosmic_blast': 'Implosion Cosmique',
  'black_hole+multi_lightning': 'Éclair d’Horizon',
  'black_hole+supernova': 'Quasar Absolu',
  'black_hole+black_hole': 'Big Bang Intergalactique',
  'galactic_phenomenon+any': 'Apothéose Galactique',
};

const SPECIAL_CREATION_TITLES: Record<Exclude<SpecialKind, 'none'>, { title: string; color: string }> = {
  beam_h: { title: 'Rayon Électrique H', color: '#00c2ff' },
  beam_v: { title: 'Rayon Électrique V', color: '#00c2ff' },
  satellite: { title: 'Satellite Destructeur', color: '#facc15' },
  cosmic_blast: { title: 'Explosion Cosmique (L)', color: '#fb923c' },
  multi_lightning: { title: 'Éclair Multidirectionnel (T)', color: '#38bdf8' },
  supernova: { title: 'Supernova Forgée', color: '#fb7185' },
  black_hole: { title: 'Trou Noir Créé', color: '#a855f7' },
  galactic_phenomenon: { title: 'Phénomène Galactique', color: '#f472b6' },
};

function getFusionTitle(a: SpecialKind, b: SpecialKind, kind: SpaceObjectKind): string {
  if (a === 'none' && b !== 'none') {
    return SPECIAL_CREATION_TITLES[b].title;
  }
  if (b === 'none' && a !== 'none') {
    return SPECIAL_CREATION_TITLES[a].title;
  }
  if (a === 'galactic_phenomenon' || b === 'galactic_phenomenon') {
    return FUSION_CHAINS['galactic_phenomenon+any'];
  }
  const k1 = `${a}+${b}`;
  const k2 = `${b}+${a}`;
  if (FUSION_CHAINS[k1]) return FUSION_CHAINS[k1];
  if (FUSION_CHAINS[k2]) return FUSION_CHAINS[k2];
  if (kind === 'star') return 'Étoile → Soleil';
  if (kind === 'sun') return 'Soleil → Supernova';
  if (kind === 'energy_sphere') return 'Flux → Vortex';
  return 'Fusion Cosmique';
}

function makeTile(board: BoardState, kind: SpaceObjectKind, r: number, c: number, special: SpecialKind = 'none', fusedTier = 0): TileData {
  return {
    id: board.nextTileId++,
    kind,
    special,
    row: r,
    col: c,
    fusedTier,
  };
}

export function createBoard(spec: LevelSpec): BoardState {
  const rng = createRng(spec.seed ^ 0x51a7b3);
  const holes: boolean[][] = Array.from({ length: spec.rows }, () => Array(spec.cols).fill(false));
  for (const [r, c] of spec.holes) {
    if (r >= 0 && r < spec.rows && c >= 0 && c < spec.cols) holes[r][c] = true;
  }

  const obstacles: ObstacleCell[][] = Array.from({ length: spec.rows }, () =>
    Array.from({ length: spec.cols }, () => ({ kind: 'none', hp: 0 })),
  );
  for (const obs of spec.obstacles) {
    if (obs.r >= 0 && obs.r < spec.rows && obs.c >= 0 && obs.c < spec.cols && !holes[obs.r][obs.c]) {
      obstacles[obs.r][obs.c] = { kind: obs.kind, hp: obs.hp };
    }
  }

  const portalMap = new Map<string, [number, number]>();
  for (const p of spec.portals) {
    portalMap.set(CELL_KEY(p.from[0], p.from[1]), p.to);
  }

  const board: BoardState = {
    spec,
    grid: Array.from({ length: spec.rows }, () => Array<TileData | null>(spec.cols).fill(null)),
    obstacles,
    holes,
    portalMap,
    nextTileId: 1,
  };

  // Fill avoiding starting 3-in-a-row matches
  for (let r = 0; r < spec.rows; r++) {
    for (let c = 0; c < spec.cols; c++) {
      if (holes[r][c]) continue;
      let chosen: SpaceObjectKind = spec.objectTypes[0];
      for (let attempt = 0; attempt < 24; attempt++) {
        const candidate = spec.objectTypes[Math.floor(rng() * spec.objectTypes.length)];
        const left2 =
          c >= 2 &&
          board.grid[r][c - 1]?.kind === candidate &&
          board.grid[r][c - 2]?.kind === candidate;
        const up2 =
          r >= 2 &&
          board.grid[r - 1][c]?.kind === candidate &&
          board.grid[r - 2][c]?.kind === candidate;
        if (!left2 && !up2) {
          chosen = candidate;
          break;
        }
        chosen = candidate;
      }
      board.grid[r][c] = makeTile(board, chosen, r, c);
    }
  }

  // Guarantee at least one valid starting move
  if (!findHintMove(board)) {
    shuffleBoardTiles(board, rng);
  }
  return board;
}

export function isAdjacent(r1: number, c1: number, r2: number, c2: number): boolean {
  return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

export function inBounds(board: BoardState, r: number, c: number): boolean {
  return r >= 0 && r < board.spec.rows && c >= 0 && c < board.spec.cols && !board.holes[r][c];
}

interface MatchGroup {
  cells: Array<[number, number]>;
  kind: SpaceObjectKind;
  specialToSpawn: SpecialKind;
  anchor: [number, number];
  isSquare: boolean;
  isL: boolean;
  isT: boolean;
  fusedTier: number;
}

interface Run {
  orientation: 'h' | 'v';
  kind: SpaceObjectKind;
  cells: Array<[number, number]>;
}

function findRuns(board: BoardState): Run[] {
  const runs: Run[] = [];
  const { rows, cols } = board.spec;

  // Horizontal runs
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const tile = board.grid[r][c];
      if (!tile || board.holes[r][c]) {
        c++;
        continue;
      }
      let end = c + 1;
      while (end < cols && board.grid[r][end] && !board.holes[r][end] && board.grid[r][end]!.kind === tile.kind) {
        end++;
      }
      if (end - c >= 3) {
        const cells: Array<[number, number]> = [];
        for (let k = c; k < end; k++) cells.push([r, k]);
        runs.push({ orientation: 'h', kind: tile.kind, cells });
      }
      c = end;
    }
  }

  // Vertical runs
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const tile = board.grid[r][c];
      if (!tile || board.holes[r][c]) {
        r++;
        continue;
      }
      let end = r + 1;
      while (end < rows && board.grid[end][c] && !board.holes[end][c] && board.grid[end][c]!.kind === tile.kind) {
        end++;
      }
      if (end - r >= 3) {
        const cells: Array<[number, number]> = [];
        for (let k = r; k < end; k++) cells.push([k, c]);
        runs.push({ orientation: 'v', kind: tile.kind, cells });
      }
      r = end;
    }
  }

  return runs;
}

function findSquares(board: BoardState): Array<{ cells: Array<[number, number]>; kind: SpaceObjectKind }> {
  const out: Array<{ cells: Array<[number, number]>; kind: SpaceObjectKind }> = [];
  const { rows, cols } = board.spec;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = board.grid[r][c];
      const b = board.grid[r][c + 1];
      const d = board.grid[r + 1][c];
      const e = board.grid[r + 1][c + 1];
      if (!a || !b || !d || !e) continue;
      if (board.holes[r][c] || board.holes[r][c + 1] || board.holes[r + 1][c] || board.holes[r + 1][c + 1]) continue;
      if (a.kind === b.kind && a.kind === d.kind && a.kind === e.kind) {
        out.push({
          kind: a.kind,
          cells: [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]],
        });
      }
    }
  }
  return out;
}

export function detectMatchGroups(
  board: BoardState,
  preferredAnchors: Array<[number, number]> = [],
): MatchGroup[] {
  const runs = findRuns(board);
  const squares = findSquares(board);
  if (runs.length === 0 && squares.length === 0) return [];

  // Merge connected runs & squares of the same kind via union-find
  type Component = {
    kind: SpaceObjectKind;
    cellMap: Map<string, [number, number]>;
    hRuns: Run[];
    vRuns: Run[];
    hasSquare: boolean;
  };

  const components: Component[] = [];
  const cellToComp = new Map<string, Component>();

  const attachCells = (cells: Array<[number, number]>, kind: SpaceObjectKind): Component => {
    const matching = new Set<Component>();
    for (const [r, c] of cells) {
      const existing = cellToComp.get(CELL_KEY(r, c));
      if (existing && existing.kind === kind) matching.add(existing);
    }
    let target: Component;
    if (matching.size === 0) {
      target = { kind, cellMap: new Map(), hRuns: [], vRuns: [], hasSquare: false };
      components.push(target);
    } else {
      const arr = Array.from(matching);
      target = arr[0];
      for (let i = 1; i < arr.length; i++) {
        const other = arr[i];
        other.cellMap.forEach((coord, key) => {
          target.cellMap.set(key, coord);
          cellToComp.set(key, target);
        });
        target.hRuns.push(...other.hRuns);
        target.vRuns.push(...other.vRuns);
        target.hasSquare = target.hasSquare || other.hasSquare;
        const idx = components.indexOf(other);
        if (idx >= 0) components.splice(idx, 1);
      }
    }
    for (const [r, c] of cells) {
      const key = CELL_KEY(r, c);
      target.cellMap.set(key, [r, c]);
      cellToComp.set(key, target);
    }
    return target;
  };

  for (const run of runs) {
    const comp = attachCells(run.cells, run.kind);
    if (run.orientation === 'h') comp.hRuns.push(run);
    else comp.vRuns.push(run);
  }
  for (const sq of squares) {
    const comp = attachCells(sq.cells, sq.kind);
    comp.hasSquare = true;
  }

  const groups: MatchGroup[] = [];
  for (const comp of components) {
    const cells = Array.from(comp.cellMap.values());
    const count = cells.length;
    const maxH = comp.hRuns.reduce((m, x) => Math.max(m, x.cells.length), 0);
    const maxV = comp.vRuns.reduce((m, x) => Math.max(m, x.cells.length), 0);
    const hasCross = comp.hRuns.length > 0 && comp.vRuns.length > 0;

    // Detect L vs T intersection
    let isL = false;
    let isT = false;
    if (hasCross) {
      const h = comp.hRuns[0];
      const v = comp.vRuns[0];
      const inter = h.cells.find(([hr, hc]) => v.cells.some(([vr, vc]) => vr === hr && vc === hc));
      if (inter) {
        const atHEnd =
          (inter[0] === h.cells[0][0] && inter[1] === h.cells[0][1]) ||
          (inter[0] === h.cells[h.cells.length - 1][0] && inter[1] === h.cells[h.cells.length - 1][1]);
        const atVEnd =
          (inter[0] === v.cells[0][0] && inter[1] === v.cells[0][1]) ||
          (inter[0] === v.cells[v.cells.length - 1][0] && inter[1] === v.cells[v.cells.length - 1][1]);
        if (atHEnd && atVEnd) isL = true;
        else isT = true;
      }
    }

    let specialToSpawn: SpecialKind = 'none';
    let fusedTier = 0;

    if (count >= 7) {
      specialToSpawn = 'galactic_phenomenon';
      fusedTier = 4;
    } else if (count === 6) {
      specialToSpawn = 'black_hole';
      fusedTier = 4;
    } else if (maxH >= 5 || maxV >= 5) {
      specialToSpawn = 'supernova';
      fusedTier = 3;
    } else if (isT) {
      specialToSpawn = 'multi_lightning';
      fusedTier = 2;
    } else if (isL) {
      specialToSpawn = 'cosmic_blast';
      fusedTier = 2;
    } else if (comp.hasSquare && maxH < 4 && maxV < 4) {
      specialToSpawn = 'satellite';
      fusedTier = 1;
    } else if (maxH === 4) {
      specialToSpawn = 'beam_h';
      fusedTier = 1;
    } else if (maxV === 4) {
      specialToSpawn = 'beam_v';
      fusedTier = 1;
    }

    // Choose anchor closest to player's swapped tile if available
    let anchor: [number, number] = cells[Math.floor(cells.length / 2)];
    for (const pref of preferredAnchors) {
      if (comp.cellMap.has(CELL_KEY(pref[0], pref[1]))) {
        anchor = pref;
        break;
      }
    }

    groups.push({
      cells,
      kind: comp.kind,
      specialToSpawn,
      anchor,
      isSquare: comp.hasSquare,
      isL,
      isT,
      fusedTier,
    });
  }

  return groups;
}

export function trySwapTiles(board: BoardState, r1: number, c1: number, r2: number, c2: number): boolean {
  if (!inBounds(board, r1, c1) || !inBounds(board, r2, c2) || !isAdjacent(r1, c1, r2, c2)) {
    return false;
  }
  const t1 = board.grid[r1][c1];
  const t2 = board.grid[r2][c2];
  if (!t1 || !t2) return false;
  // Plasma lock freezes tile until adjacent match breaks it
  if (board.obstacles[r1][c1].kind === 'plasma_lock' || board.obstacles[r2][c2].kind === 'plasma_lock') {
    return false;
  }

  board.grid[r1][c1] = t2;
  board.grid[r2][c2] = t1;
  t2.row = r1;
  t2.col = c1;
  t1.row = r2;
  t1.col = c2;
  return true;
}

export function revertSwap(board: BoardState, r1: number, c1: number, r2: number, c2: number): void {
  const t1 = board.grid[r1][c1];
  const t2 = board.grid[r2][c2];
  board.grid[r1][c1] = t2;
  board.grid[r2][c2] = t1;
  if (t2) {
    t2.row = r1;
    t2.col = c1;
  }
  if (t1) {
    t1.row = r2;
    t1.col = c2;
  }
}

export function isValidMove(board: BoardState, r1: number, c1: number, r2: number, c2: number): boolean {
  if (!inBounds(board, r1, c1) || !inBounds(board, r2, c2) || !isAdjacent(r1, c1, r2, c2)) {
    return false;
  }
  const t1 = board.grid[r1][c1];
  const t2 = board.grid[r2][c2];
  if (!t1 || !t2) return false;
  if (board.obstacles[r1][c1].kind === 'plasma_lock' || board.obstacles[r2][c2].kind === 'plasma_lock') {
    return false;
  }
  // Special + Special or Black Hole / Galactic Phenomenon always allowed (reverse combos included!)
  if (
    t1.special === 'black_hole' ||
    t2.special === 'black_hole' ||
    t1.special === 'galactic_phenomenon' ||
    t2.special === 'galactic_phenomenon' ||
    (t1.special !== 'none' && t2.special !== 'none')
  ) {
    return true;
  }

  trySwapTiles(board, r1, c1, r2, c2);
  const valid = detectMatchGroups(board, [[r1, c1], [r2, c2]]).length > 0;
  revertSwap(board, r1, c1, r2, c2);
  return valid;
}

export function findHintMove(board: BoardState): { from: [number, number]; to: [number, number] } | null {
  const { rows, cols } = board.spec;
  let bestScore = -1;
  let best: { from: [number, number]; to: [number, number] } | null = null;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dirs: Array<[number, number]> = [[0, 1], [1, 0]];
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(board, r, c) || !inBounds(board, nr, nc)) continue;
        const t1 = board.grid[r][c];
        const t2 = board.grid[nr][nc];
        if (!t1 || !t2) continue;
        if (board.obstacles[r][c].kind === 'plasma_lock' || board.obstacles[nr][nc].kind === 'plasma_lock') {
          continue;
        }
        if (t1.special !== 'none' && t2.special !== 'none') {
          return { from: [r, c], to: [nr, nc] };
        }
        trySwapTiles(board, r, c, nr, nc);
        const groups = detectMatchGroups(board, [[r, c], [nr, nc]]);
        revertSwap(board, r, c, nr, nc);
        if (groups.length > 0) {
          const val = groups.reduce((s, g) => s + g.cells.length + SPECIAL_RANK[g.specialToSpawn] * 4, 0);
          if (val > bestScore) {
            bestScore = val;
            best = { from: [r, c], to: [nr, nc] };
          }
        }
      }
    }
  }
  return best;
}

function collectLine(board: BoardState, row: number, col: number, dir: 'h' | 'v'): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  if (dir === 'h') {
    for (let c = 0; c < board.spec.cols; c++) if (!board.holes[row][c]) out.push([row, c]);
  } else {
    for (let r = 0; r < board.spec.rows; r++) if (!board.holes[r][col]) out.push([r, col]);
  }
  return out;
}

function collectSquareArea(board: BoardState, row: number, col: number, radius: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let r = row - radius; r <= row + radius; r++) {
    for (let c = col - radius; c <= col + radius; c++) {
      if (inBounds(board, r, c)) out.push([r, c]);
    }
  }
  return out;
}

function collectByKind(board: BoardState, kind: SpaceObjectKind): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let r = 0; r < board.spec.rows; r++) {
    for (let c = 0; c < board.spec.cols; c++) {
      const t = board.grid[r][c];
      if (t && t.kind === kind) out.push([r, c]);
    }
  }
  return out;
}

function collectAll(board: BoardState): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let r = 0; r < board.spec.rows; r++) {
    for (let c = 0; c < board.spec.cols; c++) {
      if (inBounds(board, r, c) && board.grid[r][c]) out.push([r, c]);
    }
  }
  return out;
}

function addDamageToObstacle(
  board: BoardState,
  r: number,
  c: number,
  obsCleared: Partial<Record<Exclude<ObstacleKind, 'none'>, number>>,
  vfx: BoardVfxEvent[],
) {
  if (!inBounds(board, r, c)) return;
  const obs = board.obstacles[r][c];
  if (obs.kind === 'none') return;
  obs.hp -= 1;
  vfx.push({ type: 'obstacle_hit', cells: [[r, c]], color: '#7dd3fc' });
  if (obs.hp <= 0) {
    obsCleared[obs.kind] = (obsCleared[obs.kind] ?? 0) + 1;
    obs.kind = 'none';
    obs.hp = 0;
  }
}

function triggerSpecialArea(
  board: BoardState,
  r: number,
  c: number,
  special: SpecialKind,
  kind: SpaceObjectKind,
  vfx: BoardVfxEvent[],
): Array<[number, number]> {
  switch (special) {
    case 'beam_h': {
      const cells = collectLine(board, r, c, 'h');
      vfx.push({ type: 'beam_h', cells, origin: [r, c], color: '#00c2ff' });
      return cells;
    }
    case 'beam_v': {
      const cells = collectLine(board, r, c, 'v');
      vfx.push({ type: 'beam_v', cells, origin: [r, c], color: '#00c2ff' });
      return cells;
    }
    case 'satellite': {
      // Hits 3x3 cross + 4 random priority cells
      const area: Array<[number, number]> = [];
      for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (inBounds(board, r + dr, c + dc)) area.push([r + dr, c + dc]);
      }
      // Also seek obstacle cells anywhere on board
      for (let rr = 0; rr < board.spec.rows && area.length < 9; rr++) {
        for (let cc = 0; cc < board.spec.cols && area.length < 9; cc++) {
          if (board.obstacles[rr][cc].kind !== 'none' && !area.some(([ar, ac]) => ar === rr && ac === cc)) {
            area.push([rr, cc]);
          }
        }
      }
      vfx.push({ type: 'satellite', cells: area, origin: [r, c], color: '#facc15' });
      return area;
    }
    case 'cosmic_blast': {
      const area = collectSquareArea(board, r, c, 2);
      vfx.push({ type: 'cosmic_blast', cells: area, origin: [r, c], color: '#f97316' });
      return area;
    }
    case 'multi_lightning': {
      const cells = [
        ...collectLine(board, r, c, 'h'),
        ...collectLine(board, r, c, 'v'),
      ];
      vfx.push({ type: 'lightning', cells, origin: [r, c], color: '#38bdf8', secondaryColor: '#facc15' });
      return cells;
    }
    case 'supernova': {
      const area = collectSquareArea(board, r, c, 2);
      const line = [...collectLine(board, r, c, 'h'), ...collectLine(board, r, c, 'v')];
      const merged = [...area, ...line];
      vfx.push({ type: 'supernova', cells: merged, origin: [r, c], color: '#fb7185', secondaryColor: '#fde047' });
      return merged;
    }
    case 'black_hole': {
      const pulled = collectByKind(board, kind);
      const ring = collectSquareArea(board, r, c, 1);
      vfx.push({ type: 'black_hole', cells: [...pulled, ...ring], origin: [r, c], color: '#a855f7', targetKind: kind });
      return [...pulled, ...ring];
    }
    case 'galactic_phenomenon': {
      const all = collectAll(board);
      vfx.push({ type: 'galactic_phenomenon', cells: all, origin: [r, c], color: '#00c2ff', secondaryColor: '#f472b6' });
      return all;
    }
    default:
      return [];
  }
}

/** Execute a direct Special + Special (or Black Hole + Normal) swap fusion! */
export function resolveSpecialSwap(
  board: BoardState,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  comboStep: number,
): MatchResolutionResult | null {
  const t1 = board.grid[r1][c1];
  const t2 = board.grid[r2][c2];
  if (!t1 || !t2) return null;

  const isDualSpecial = t1.special !== 'none' && t2.special !== 'none';
  const isHoleSwap = t1.special === 'black_hole' || t2.special === 'black_hole';
  const isGalacticSwap = t1.special === 'galactic_phenomenon' || t2.special === 'galactic_phenomenon';
  if (!isDualSpecial && !isHoleSwap && !isGalacticSwap) return null;

  const vfx: BoardVfxEvent[] = [];
  const toClear = new Map<string, [number, number]>();
  const collected: Partial<Record<SpaceObjectKind, number>> = {};
  const obstaclesCleared: Partial<Record<Exclude<ObstacleKind, 'none'>, number>> = {};
  const fusionTitle = getFusionTitle(t1.special, t2.special, t1.kind);

  const enqueue = (cells: Array<[number, number]>) => {
    for (const [r, c] of cells) {
      if (inBounds(board, r, c)) toClear.set(CELL_KEY(r, c), [r, c]);
    }
  };

  enqueue([[r1, c1], [r2, c2]]);
  vfx.push({
    type: 'fusion',
    cells: [[r1, c1], [r2, c2]],
    origin: [r1, c1],
    label: fusionTitle,
    color: '#fde047',
  });

  if (isGalacticSwap || (t1.special === 'black_hole' && t2.special === 'black_hole')) {
    enqueue(collectAll(board));
    vfx.push({ type: 'galactic_phenomenon', cells: collectAll(board), origin: [r1, c1], color: '#00c2ff', secondaryColor: '#f472b6' });
  } else if (isHoleSwap && !isDualSpecial) {
    const targetKind = t1.special === 'black_hole' ? t2.kind : t1.kind;
    enqueue(collectByKind(board, targetKind));
    vfx.push({ type: 'black_hole', cells: collectByKind(board, targetKind), origin: [r1, c1], color: '#a855f7', targetKind });
  } else if (isHoleSwap && isDualSpecial) {
    // Convert all tiles of matching color into blast lines!
    const targetKind = t1.special === 'black_hole' ? t2.kind : t1.kind;
    const same = collectByKind(board, targetKind);
    for (const [sr, sc] of same) {
      enqueue(collectLine(board, sr, sc, Math.random() < 0.5 ? 'h' : 'v'));
    }
    vfx.push({ type: 'supernova', cells: Array.from(toClear.values()), origin: [r1, c1], color: '#a855f7', secondaryColor: '#facc15' });
  } else {
    // Dual special fusion combos
    if (
      (t1.special === 'beam_h' || t1.special === 'beam_v') &&
      (t2.special === 'beam_h' || t2.special === 'beam_v')
    ) {
      enqueue(collectLine(board, r1, c1, 'h'));
      enqueue(collectLine(board, r1, c1, 'v'));
      vfx.push({ type: 'lightning', cells: Array.from(toClear.values()), origin: [r1, c1], color: '#00c2ff', secondaryColor: '#fde047' });
    } else if (t1.special === 'supernova' || t2.special === 'supernova') {
      for (let d = -1; d <= 1; d++) {
        if (inBounds(board, r1 + d, c1)) enqueue(collectLine(board, r1 + d, c1, 'h'));
        if (inBounds(board, r1, c1 + d)) enqueue(collectLine(board, r1, c1 + d, 'v'));
      }
      vfx.push({ type: 'supernova', cells: Array.from(toClear.values()), origin: [r1, c1], color: '#fb7185', secondaryColor: '#fde047' });
    } else {
      enqueue(triggerSpecialArea(board, r1, c1, t1.special, t1.kind, vfx));
      enqueue(triggerSpecialArea(board, r2, c2, t2.special, t2.kind, vfx));
      enqueue(collectSquareArea(board, r1, c1, 2));
    }
  }

  // Chain trigger any special tiles caught inside blast
  const processedSpecials = new Set<string>([CELL_KEY(r1, c1), CELL_KEY(r2, c2)]);
  let expanded = true;
  let guard = 0;
  while (expanded && guard++ < 6) {
    expanded = false;
    for (const [key, [rr, cc]] of Array.from(toClear.entries())) {
      if (processedSpecials.has(key)) continue;
      const tile = board.grid[rr][cc];
      if (tile && tile.special !== 'none') {
        processedSpecials.add(key);
        enqueue(triggerSpecialArea(board, rr, cc, tile.special, tile.kind, vfx));
        expanded = true;
      }
    }
  }

  // Execute clears
  let clearedCount = 0;
  toClear.forEach(([rr, cc]) => {
    const tile = board.grid[rr][cc];
    if (tile) {
      collected[tile.kind] = (collected[tile.kind] ?? 0) + 1;
      board.grid[rr][cc] = null;
      clearedCount++;
    }
    addDamageToObstacle(board, rr, cc, obstaclesCleared, vfx);
  });

  vfx.push({ type: 'shockwave', cells: [[r1, c1]], origin: [r1, c1], color: '#38bdf8' });
  const mult = 1 + comboStep * 0.45 + (board.spec.mechanic === 'chain_amp' ? 0.35 : 0);
  const scoreGain = Math.round(clearedCount * 110 * mult);
  const bossDamage = board.spec.isBossLevel ? Math.round(clearedCount * 24 * mult) : 0;

  return {
    clearedCount,
    scoreGain,
    comboStep,
    collected,
    obstaclesCleared,
    bossDamage,
    createdSpecials: [],
    vfx,
    fusionTitle,
    chainBonus: Math.round(clearedCount * 25),
  };
}

/** Resolve all standard matches + chain specials on the current board */
export function resolveMatchesOnBoard(
  board: BoardState,
  comboStep: number,
  preferredAnchors: Array<[number, number]> = [],
): MatchResolutionResult | null {
  const groups = detectMatchGroups(board, preferredAnchors);
  if (groups.length === 0) return null;

  const vfx: BoardVfxEvent[] = [];
  const toClear = new Map<string, [number, number]>();
  const spawnedMap = new Map<string, { r: number; c: number; special: SpecialKind; kind: SpaceObjectKind; tier: number }>();
  const collected: Partial<Record<SpaceObjectKind, number>> = {};
  const obstaclesCleared: Partial<Record<Exclude<ObstacleKind, 'none'>, number>> = {};
  const createdSpecials: MatchResolutionResult['createdSpecials'] = [];
  let fusionTitle: string | undefined;
  let bestSpawnedRank = 0;

  const enqueue = (cells: Array<[number, number]>) => {
    for (const [r, c] of cells) {
      if (inBounds(board, r, c)) toClear.set(CELL_KEY(r, c), [r, c]);
    }
  };

  for (const g of groups) {
    enqueue(g.cells);
    vfx.push({
      type: 'match',
      cells: g.cells,
      origin: g.anchor,
      targetKind: g.kind,
    });
    if (g.specialToSpawn !== 'none') {
      const creation = SPECIAL_CREATION_TITLES[g.specialToSpawn];
      spawnedMap.set(CELL_KEY(g.anchor[0], g.anchor[1]), {
        r: g.anchor[0],
        c: g.anchor[1],
        special: g.specialToSpawn,
        kind: g.kind,
        tier: g.fusedTier,
      });
      createdSpecials.push({
        r: g.anchor[0],
        c: g.anchor[1],
        special: g.specialToSpawn,
        kind: g.kind,
      });
      if (
        !bestSpawnedRank ||
        SPECIAL_RANK[g.specialToSpawn] > bestSpawnedRank
      ) {
        bestSpawnedRank = SPECIAL_RANK[g.specialToSpawn];
        fusionTitle = getFusionTitle('none', g.specialToSpawn, g.kind);
      }
      vfx.push({
        type: 'fusion',
        cells: g.cells,
        origin: g.anchor,
        label: creation.title,
        color: creation.color,
      });
    }
  }

  // Chain trigger any pre-existing specials inside cleared cells
  const processedSpecials = new Set<string>();
  let expanded = true;
  let guard = 0;
  while (expanded && guard++ < 6) {
    expanded = false;
    for (const [key, [rr, cc]] of Array.from(toClear.entries())) {
      if (processedSpecials.has(key)) continue;
      const tile = board.grid[rr][cc];
      if (tile && tile.special !== 'none') {
        processedSpecials.add(key);
        enqueue(triggerSpecialArea(board, rr, cc, tile.special, tile.kind, vfx));
        expanded = true;
      }
    }
  }

  // Adjacent obstacle splash damage (for ice/shield/plasma_lock next to match)
  const hitObsKeys = new Set<string>();
  toClear.forEach(([rr, cc]) => {
    hitObsKeys.add(CELL_KEY(rr, cc));
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = rr + dr;
      const nc = cc + dc;
      if (inBounds(board, nr, nc) && board.obstacles[nr][nc].kind !== 'none') {
        hitObsKeys.add(CELL_KEY(nr, nc));
      }
    }
  });

  // Clear tiles & respawn newly forged specials
  let clearedCount = 0;
  toClear.forEach(([rr, cc]) => {
    const tile = board.grid[rr][cc];
    if (tile) {
      collected[tile.kind] = (collected[tile.kind] ?? 0) + 1;
      board.grid[rr][cc] = null;
      clearedCount++;
    }
  });

  spawnedMap.forEach((sp) => {
    board.grid[sp.r][sp.c] = makeTile(board, sp.kind, sp.r, sp.c, sp.special, sp.tier);
  });

  hitObsKeys.forEach((key) => {
    const [rr, cc] = key.split(',').map(Number);
    addDamageToObstacle(board, rr, cc, obstaclesCleared, vfx);
  });

  if (comboStep >= 2) {
    vfx.push({ type: 'star_rain', cells: Array.from(toClear.values()).slice(0, 6), color: '#fde047' });
  }
  if (comboStep >= 3) {
    vfx.push({ type: 'meteor_storm', cells: Array.from(toClear.values()).slice(0, 4), color: '#38bdf8' });
  }

  const mechBoost = board.spec.mechanic === 'chain_amp' ? 0.3 : board.spec.mechanic === 'double_charge' ? 0.2 : 0;
  const mult = 1 + comboStep * 0.4 + mechBoost;
  const scoreGain = Math.round(clearedCount * 65 * mult + createdSpecials.length * 160);
  const bossDamage = board.spec.isBossLevel
    ? Math.round((clearedCount * 16 + createdSpecials.length * 60) * mult)
    : 0;

  if (bossDamage > 0) {
    vfx.push({ type: 'boss_hit', cells: [], color: '#fb7185' });
  }

  return {
    clearedCount,
    scoreGain,
    comboStep,
    collected,
    obstaclesCleared,
    bossDamage,
    createdSpecials,
    vfx,
    fusionTitle,
    chainBonus: comboStep > 0 ? Math.round(comboStep * 120) : 0,
  };
}

/** Apply gravity, portal warps, and spawn fresh spatial objects at the top */
export function applyGravityAndRefill(board: BoardState): Array<{ tile: TileData; fromRow: number; fromCol: number; toRow: number; toCol: number; isNew: boolean }> {
  const { rows, cols, objectTypes } = board.spec;
  const moves: Array<{ tile: TileData; fromRow: number; fromCol: number; toRow: number; toCol: number; isNew: boolean }> = [];

  // Optional portal warp from bottom exit back to top entry if empty
  board.portalMap.forEach((to, fromKey) => {
    const [fr, fc] = fromKey.split(',').map(Number);
    const [tr, tc] = to;
    if (inBounds(board, fr, fc) && inBounds(board, tr, tc)) {
      if (board.grid[fr][fc] && !board.grid[tr][tc]) {
        const moved = board.grid[fr][fc]!;
        board.grid[fr][fc] = null;
        board.grid[tr][tc] = moved;
        moved.row = tr;
        moved.col = tc;
        moves.push({ tile: moved, fromRow: fr, fromCol: fc, toRow: tr, toCol: tc, isNew: false });
      }
    }
  });

  for (let c = 0; c < cols; c++) {
    let writeRow = rows - 1;
    while (writeRow >= 0 && board.holes[writeRow][c]) writeRow--;

    for (let r = rows - 1; r >= 0; r--) {
      if (board.holes[r][c]) continue;
      const tile = board.grid[r][c];
      if (tile) {
        if (r !== writeRow) {
          board.grid[writeRow][c] = tile;
          board.grid[r][c] = null;
          moves.push({ tile, fromRow: r, fromCol: c, toRow: writeRow, toCol: c, isNew: false });
          tile.row = writeRow;
          tile.col = c;
        }
        writeRow--;
        while (writeRow >= 0 && board.holes[writeRow][c]) writeRow--;
      }
    }

    let spawnOffset = 1;
    for (let r = writeRow; r >= 0; r--) {
      if (board.holes[r][c]) continue;
      const kind = objectTypes[Math.floor(Math.random() * objectTypes.length)];
      const tile = makeTile(board, kind, r, c);
      board.grid[r][c] = tile;
      moves.push({ tile, fromRow: -spawnOffset, fromCol: c, toRow: r, toCol: c, isNew: true });
      spawnOffset++;
    }
  }

  return moves;
}

/** Execute a player booster power at target cell */
export function applyBooster(
  board: BoardState,
  booster: BoosterKind,
  row: number,
  col: number,
): MatchResolutionResult {
  const vfx: BoardVfxEvent[] = [];
  const collected: Partial<Record<SpaceObjectKind, number>> = {};
  const obstaclesCleared: Partial<Record<Exclude<ObstacleKind, 'none'>, number>> = {};
  let targets: Array<[number, number]> = [];

  if (booster === 'hammer') {
    targets = [[row, col]];
    vfx.push({ type: 'cosmic_blast', cells: targets, origin: [row, col], color: '#fb923c' });
  } else if (booster === 'beam_cross') {
    targets = [...collectLine(board, row, col, 'h'), ...collectLine(board, row, col, 'v')];
    vfx.push({ type: 'lightning', cells: targets, origin: [row, col], color: '#00c2ff', secondaryColor: '#facc15' });
  } else if (booster === 'nova_bomb') {
    targets = collectSquareArea(board, row, col, 1);
    vfx.push({ type: 'supernova', cells: targets, origin: [row, col], color: '#fb7185', secondaryColor: '#fde047' });
  } else if (booster === 'black_hole_orb') {
    const t = board.grid[row]?.[col];
    targets = t ? collectByKind(board, t.kind) : collectSquareArea(board, row, col, 2);
    vfx.push({ type: 'black_hole', cells: targets, origin: [row, col], color: '#a855f7', targetKind: t?.kind });
  } else if (booster === 'shuffle_vortex') {
    shuffleBoardTiles(board);
    vfx.push({ type: 'shuffle', cells: [], color: '#38bdf8' });
    return {
      clearedCount: 0,
      scoreGain: 0,
      comboStep: 0,
      collected,
      obstaclesCleared,
      bossDamage: 0,
      createdSpecials: [],
      vfx,
      chainBonus: 0,
    };
  }

  let clearedCount = 0;
  const seen = new Set<string>();
  for (const [r, c] of targets) {
    const k = CELL_KEY(r, c);
    if (seen.has(k) || !inBounds(board, r, c)) continue;
    seen.add(k);
    const t = board.grid[r][c];
    if (t) {
      collected[t.kind] = (collected[t.kind] ?? 0) + 1;
      board.grid[r][c] = null;
      clearedCount++;
    }
    addDamageToObstacle(board, r, c, obstaclesCleared, vfx);
  }

  const scoreGain = clearedCount * 85;
  const bossDamage = board.spec.isBossLevel ? clearedCount * 22 : 0;

  return {
    clearedCount,
    scoreGain,
    comboStep: 1,
    collected,
    obstaclesCleared,
    bossDamage,
    createdSpecials: [],
    vfx,
    chainBonus: 0,
  };
}

export function shuffleBoardTiles(board: BoardState, rng: () => number = Math.random): void {
  const tiles: TileData[] = [];
  const coords: Array<[number, number]> = [];
  for (let r = 0; r < board.spec.rows; r++) {
    for (let c = 0; c < board.spec.cols; c++) {
      const t = board.grid[r][c];
      if (t && !board.holes[r][c]) {
        tiles.push(t);
        coords.push([r, c]);
      }
    }
  }
  for (let pass = 0; pass < 6; pass++) {
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = tiles[i];
      tiles[i] = tiles[j];
      tiles[j] = tmp;
    }
    for (let i = 0; i < coords.length; i++) {
      const [r, c] = coords[i];
      board.grid[r][c] = tiles[i];
      tiles[i].row = r;
      tiles[i].col = c;
    }
    if (findHintMove(board)) break;
  }
}

export function countRemainingObstacles(board: BoardState): number {
  let count = 0;
  for (let r = 0; r < board.spec.rows; r++) {
    for (let c = 0; c < board.spec.cols; c++) {
      if (board.obstacles[r][c].kind !== 'none') count++;
    }
  }
  return count;
}

export function applyBossCounter(board: BoardState): [number, number] | null {
  const candidates: Array<[number, number]> = [];
  for (let r = 0; r < board.spec.rows; r++) {
    for (let c = 0; c < board.spec.cols; c++) {
      if (inBounds(board, r, c) && board.obstacles[r][c].kind === 'none') {
        candidates.push([r, c]);
      }
    }
  }
  if (candidates.length === 0) return null;
  const [r, c] = candidates[Math.floor(Math.random() * candidates.length)];
  board.obstacles[r][c] = { kind: 'dark_matter', hp: 1 };
  return [r, c];
}
