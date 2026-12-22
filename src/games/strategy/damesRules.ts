export const DAMES_SIZE = 10;

// 0 = empty, 1 = white pawn, 2 = white king (dame), -1 = black pawn, -2 = black king (dame)
export type DamesCell = -2 | -1 | 0 | 1 | 2;
export type DamesSide = 1 | -1; // 1 = White (player, bottom), -1 = Black (AI, top)

export interface DamesMove {
  from: [number, number];
  to: [number, number];
  path: Array<[number, number]>;
  captures: Array<[number, number]>;
  promotes: boolean;
}

const DIRS: Array<[number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < DAMES_SIZE && c >= 0 && c < DAMES_SIZE;
}

export function isDarkSquare(r: number, c: number): boolean {
  return (r + c) % 2 === 1;
}

/** Creates the official 10x10 International Draughts starting board (20 white vs 20 black). */
export function createInitialDamesBoard(): DamesCell[][] {
  const b: DamesCell[][] = Array.from({ length: DAMES_SIZE }, () =>
    Array<DamesCell>(DAMES_SIZE).fill(0)
  );
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < DAMES_SIZE; c++) {
      if (isDarkSquare(r, c)) b[r][c] = -1;
    }
  }
  for (let r = 6; r < DAMES_SIZE; r++) {
    for (let c = 0; c < DAMES_SIZE; c++) {
      if (isDarkSquare(r, c)) b[r][c] = 1;
    }
  }
  return b;
}

export function cloneBoard(board: DamesCell[][]): DamesCell[][] {
  return board.map((row) => [...row]);
}

function captureKey(r: number, c: number): string {
  return `${r},${c}`;
}

/**
 * Generates all capture sequences starting from (r, c) following official International Draughts rules:
 * - Pawns capture both forward AND backward over an adjacent enemy into an empty square.
 * - Flying kings (dames) slide any distance along a diagonal, jump over 1 enemy, and may land on any empty square behind it.
 * - Captured pieces remain as obstacles until the end of the turn (cannot be jumped twice).
 * - Promotion happens only if the piece FINISHES its move on the opponent's back rank.
 */
function findCaptureSequences(
  board: DamesCell[][],
  origin: [number, number],
  r: number,
  c: number,
  piece: DamesCell,
  capturedSet: Set<string>,
  capturedList: Array<[number, number]>,
  path: Array<[number, number]>,
  results: DamesMove[]
): void {
  const side: DamesSide = piece > 0 ? 1 : -1;
  const isKing = Math.abs(piece) === 2;
  let extended = false;

  if (!isKing) {
    for (const [dr, dc] of DIRS) {
      const mr = r + dr;
      const mc = c + dc;
      const lr = r + dr * 2;
      const lc = c + dc * 2;
      if (!inBounds(lr, lc)) continue;
      const mid = board[mr][mc];
      if (mid !== 0 && Math.sign(mid) === -side && !capturedSet.has(captureKey(mr, mc))) {
        const land = board[lr][lc];
        if (land === 0 || (lr === origin[0] && lc === origin[1])) {
          extended = true;
          const k = captureKey(mr, mc);
          capturedSet.add(k);
          capturedList.push([mr, mc]);
          path.push([lr, lc]);
          findCaptureSequences(board, origin, lr, lc, piece, capturedSet, capturedList, path, results);
          path.pop();
          capturedList.pop();
          capturedSet.delete(k);
        }
      }
    }
  } else {
    // Flying king capture along all 4 diagonals
    for (const [dr, dc] of DIRS) {
      let sr = r + dr;
      let sc = c + dc;
      while (inBounds(sr, sc)) {
        const sq = board[sr][sc];
        if (sq === 0 || (sr === origin[0] && sc === origin[1])) {
          sr += dr;
          sc += dc;
          continue;
        }
        // Hit own piece or already-captured piece (blocks further jump)
        if (Math.sign(sq) === side || capturedSet.has(captureKey(sr, sc))) break;
        // Found a live enemy piece at (sr, sc): try every empty landing square beyond it
        const er = sr;
        const ec = sc;
        let lr = er + dr;
        let lc = ec + dc;
        while (inBounds(lr, lc)) {
          const land = board[lr][lc];
          if (land !== 0 && !(lr === origin[0] && lc === origin[1])) break;
          extended = true;
          const k = captureKey(er, ec);
          capturedSet.add(k);
          capturedList.push([er, ec]);
          path.push([lr, lc]);
          findCaptureSequences(board, origin, lr, lc, piece, capturedSet, capturedList, path, results);
          path.pop();
          capturedList.pop();
          capturedSet.delete(k);
          lr += dr;
          lc += dc;
        }
        break;
      }
    }
  }

  if (!extended && capturedList.length > 0) {
    const dest = path[path.length - 1];
    const promotes = !isKing && ((side === 1 && dest[0] === 0) || (side === -1 && dest[0] === DAMES_SIZE - 1));
    results.push({
      from: origin,
      to: dest,
      path: [...path],
      captures: [...capturedList],
      promotes,
    });
  }
}

/**
 * Returns ALL legal moves for `side`, strictly enforcing Mandatory Maximum Capture (prise majoritaire).
 */
export function getLegalDamesMoves(board: DamesCell[][], side: DamesSide): DamesMove[] {
  const captures: DamesMove[] = [];
  let maxCap = 0;

  for (let r = 0; r < DAMES_SIZE; r++) {
    for (let c = 0; c < DAMES_SIZE; c++) {
      const p = board[r][c];
      if (p === 0 || Math.sign(p) !== side) continue;
      const seqs: DamesMove[] = [];
      findCaptureSequences(board, [r, c], r, c, p, new Set(), [], [[r, c]], seqs);
      for (const m of seqs) {
        if (m.captures.length > maxCap) {
          maxCap = m.captures.length;
          captures.length = 0;
          captures.push(m);
        } else if (m.captures.length === maxCap) {
          captures.push(m);
        }
      }
    }
  }

  if (maxCap > 0) {
    return captures;
  }

  // Non-capturing moves
  const moves: DamesMove[] = [];
  const forward = side === 1 ? -1 : 1;

  for (let r = 0; r < DAMES_SIZE; r++) {
    for (let c = 0; c < DAMES_SIZE; c++) {
      const p = board[r][c];
      if (p === 0 || Math.sign(p) !== side) continue;
      if (Math.abs(p) === 1) {
        for (const dc of [-1, 1]) {
          const nr = r + forward;
          const nc = c + dc;
          if (inBounds(nr, nc) && board[nr][nc] === 0) {
            const promotes = (side === 1 && nr === 0) || (side === -1 && nr === DAMES_SIZE - 1);
            moves.push({
              from: [r, c],
              to: [nr, nc],
              path: [[r, c], [nr, nc]],
              captures: [],
              promotes,
            });
          }
        }
      } else {
        // Flying king quiet moves
        for (const [dr, dc] of DIRS) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc) && board[nr][nc] === 0) {
            moves.push({
              from: [r, c],
              to: [nr, nc],
              path: [[r, c], [nr, nc]],
              captures: [],
              promotes: false,
            });
            nr += dr;
            nc += dc;
          }
        }
      }
    }
  }

  return moves;
}

export function applyDamesMove(board: DamesCell[][], move: DamesMove): DamesCell[][] {
  const nb = cloneBoard(board);
  const piece = nb[move.from[0]][move.from[1]];
  nb[move.from[0]][move.from[1]] = 0;
  for (const [cr, cc] of move.captures) {
    nb[cr][cc] = 0;
  }
  const side = Math.sign(piece);
  nb[move.to[0]][move.to[1]] = (move.promotes ? side * 2 : piece) as DamesCell;
  return nb;
}

export function countPieces(board: DamesCell[][]): { white: number; black: number; whiteKings: number; blackKings: number } {
  let white = 0;
  let black = 0;
  let whiteKings = 0;
  let blackKings = 0;
  for (let r = 0; r < DAMES_SIZE; r++) {
    for (let c = 0; c < DAMES_SIZE; c++) {
      const p = board[r][c];
      if (p === 1) white++;
      else if (p === 2) {
        white++;
        whiteKings++;
      } else if (p === -1) black++;
      else if (p === -2) {
        black++;
        blackKings++;
      }
    }
  }
  return { white, black, whiteKings, blackKings };
}

function evaluateBoard(board: DamesCell[][]): number {
  let score = 0;
  for (let r = 0; r < DAMES_SIZE; r++) {
    for (let c = 0; c < DAMES_SIZE; c++) {
      const p = board[r][c];
      if (p === 0) continue;
      const side = Math.sign(p);
      const isKing = Math.abs(p) === 2;
      if (isKing) {
        score += side * 340;
      } else {
        const adv = side === 1 ? (9 - r) : r;
        const center = 5 - Math.abs(4.5 - c);
        score += side * (100 + adv * 6 + center * 3);
      }
    }
  }
  return score;
}

function negamax(
  board: DamesCell[][],
  side: DamesSide,
  depth: number,
  alpha: number,
  beta: number
): number {
  const moves = getLegalDamesMoves(board, side);
  if (moves.length === 0) return -10000 - depth;
  if (depth <= 0) return side * evaluateBoard(board);

  let best = -Infinity;
  for (const m of moves) {
    const nb = applyDamesMove(board, m);
    const val = -negamax(nb, (-side) as DamesSide, depth - 1, -beta, -alpha);
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }
  return best;
}

export function chooseAiDamesMove(
  board: DamesCell[][],
  aiSkill: number
): DamesMove | null {
  const moves = getLegalDamesMoves(board, -1);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const depth = aiSkill >= 0.72 ? 4 : aiSkill >= 0.42 ? 3 : 2;
  let bestVal = -Infinity;
  let bestMoves: DamesMove[] = [];

  for (const m of moves) {
    const nb = applyDamesMove(board, m);
    const val = -negamax(nb, 1, depth - 1, -Infinity, Infinity) + (Math.random() - 0.5) * (1 - aiSkill) * 18;
    if (val > bestVal) {
      bestVal = val;
      bestMoves = [m];
    } else if (Math.abs(val - bestVal) < 0.01) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
