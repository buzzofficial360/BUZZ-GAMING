import { seededRand } from '../src/core/levelConfig.ts';

function shuffleInPlace(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
function cloneGrid(grid) { return grid.map((row) => [...row]); }
function canPlace(grid, r, c, v, size, box) {
  for (let i = 0; i < size; i++) if (grid[r][i] === v || grid[i][c] === v) return false;
  const r0 = Math.floor(r / box) * box, c0 = Math.floor(c / box) * box;
  for (let rr = r0; rr < r0 + box; rr++) for (let cc = c0; cc < c0 + box; cc++) if (grid[rr][cc] === v) return false;
  return true;
}
function countSolutions(puzzle, size, box, limit = 2) {
  const grid = cloneGrid(puzzle);
  let count = 0;
  const walk = () => {
    let br = -1, bc = -1;
    for (let r = 0; r < size && br < 0; r++) for (let c = 0; c < size; c++) if (grid[r][c] === 0) { br = r; bc = c; break; }
    if (br < 0) { count++; return count >= limit; }
    for (let v = 1; v <= size; v++) {
      if (!canPlace(grid, br, bc, v, size, box)) continue;
      grid[br][bc] = v;
      if (walk()) return true;
      grid[br][bc] = 0;
    }
    return false;
  };
  walk();
  return count;
}
function generate(size, holes, seed) {
  const rand = seededRand(seed);
  const box = size === 4 ? 2 : 3;
  const base = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => ((r * box + Math.floor(r / box) + c) % size) + 1));
  const digits = Array.from({ length: size }, (_, i) => i + 1);
  shuffleInPlace(digits, rand);
  const solution = base.map((row) => row.map((v) => digits[v - 1]));
  const bands = Array.from({ length: box }, (_, i) => i); shuffleInPlace(bands, rand);
  const rowOrder = [];
  for (const band of bands) { const rows = Array.from({ length: box }, (_, i) => band * box + i); shuffleInPlace(rows, rand); rowOrder.push(...rows); }
  const stacks = Array.from({ length: box }, (_, i) => i); shuffleInPlace(stacks, rand);
  const colOrder = [];
  for (const stack of stacks) { const cols = Array.from({ length: box }, (_, i) => stack * box + i); shuffleInPlace(cols, rand); colOrder.push(...cols); }
  const shuffled = rowOrder.map((r) => colOrder.map((c) => solution[r][c]));
  const puzzle = cloneGrid(shuffled);
  const coords = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) coords.push([r, c]);
  shuffleInPlace(coords, rand);
  let removed = 0;
  for (const [r, c] of coords) {
    if (removed >= holes) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;
    if (countSolutions(puzzle, size, box, 2) !== 1) { puzzle[r][c] = backup; continue; }
    removed++;
  }
  return { puzzle, solutions: countSolutions(puzzle, size, box, 3), removed };
}

const a = generate(9, 40, 205);
const b = generate(9, 40, 206);
if (a.solutions !== 1 || b.solutions !== 1) throw new Error('sudoku uniqueness failed');
if (JSON.stringify(a.puzzle) === JSON.stringify(b.puzzle)) throw new Error('sudoku levels too similar');
console.log('sudoku tests passed', { removedA: a.removed, removedB: b.removed });
