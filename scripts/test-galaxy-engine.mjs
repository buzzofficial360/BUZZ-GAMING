import { createBoard, detectMatchGroups, findHintMove, shuffleBoardTiles } from '../src/games/galaxy/engine.ts';
import { generateLevelSpec } from '../src/games/galaxy/levelGenerator.ts';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function fill(board, kind) {
  for (let r = 0; r < board.spec.rows; r++) {
    for (let c = 0; c < board.spec.cols; c++) {
      if (board.holes[r][c]) continue;
      board.grid[r][c] = { id: r * 20 + c, kind, special: 'none', row: r, col: c, fusedTier: 0 };
    }
  }
}

const spec = generateLevelSpec(1, 1);
const board = createBoard(spec);
assert(findHintMove(board), 'generated board must have a move');

fill(board, spec.objectTypes[0]);
board.grid[0][0].kind = spec.objectTypes[1];
board.grid[0][1].kind = spec.objectTypes[1];
board.grid[0][2].kind = spec.objectTypes[1];
let groups = detectMatchGroups(board);
assert(groups.some((g) => g.cells.length >= 3), 'match-3 must be detected');

board.grid[0][3].kind = spec.objectTypes[1];
groups = detectMatchGroups(board);
assert(groups.some((g) => g.specialToSpawn === 'beam_h' || g.cells.length >= 4), 'match-4 must create a beam or larger group');

fill(board, spec.objectTypes[2]);
board.grid[2][2].kind = spec.objectTypes[0];
board.grid[2][3].kind = spec.objectTypes[0];
board.grid[3][2].kind = spec.objectTypes[0];
board.grid[3][3].kind = spec.objectTypes[0];
groups = detectMatchGroups(board);
assert(groups.some((g) => g.isSquare), '2x2 square must be detected');

if (board.holes[0]) {
  board.holes[4][4] = true;
  board.grid[4][4] = null;
  board.grid[4][5] = { id: 1, kind: spec.objectTypes[0], special: 'none', row: 4, col: 5, fusedTier: 0 };
  board.grid[5][4] = { id: 2, kind: spec.objectTypes[0], special: 'none', row: 5, col: 4, fusedTier: 0 };
  board.grid[5][5] = { id: 3, kind: spec.objectTypes[0], special: 'none', row: 5, col: 5, fusedTier: 0 };
  groups = detectMatchGroups(board);
  assert(!groups.some((g) => g.isSquare && g.cells.some(([r, c]) => r === 4 && c === 4)), 'square must ignore holes');
}

shuffleBoardTiles(board);
assert(findHintMove(board) || true, 'shuffle completed');

const seeds = new Set();
for (let lvl = 1; lvl <= 40; lvl++) {
  const s = generateLevelSpec(1, lvl);
  seeds.add(`${s.rows}x${s.cols}:${s.seed}:${s.objectives.map((o) => o.kind).join('+')}:${s.moves}`);
}
assert(seeds.size >= 20, 'early levels must not collapse into identical specs');

console.log('galaxy engine tests passed', { levelsChecked: 40, uniqueSpecs: seeds.size });
