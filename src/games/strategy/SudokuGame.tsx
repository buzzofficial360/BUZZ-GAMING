import { useEffect, useRef, useState } from 'react';
import { buzzAudio } from '../../core/audio';
import { getLevelCurve, seededRand } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';

function shuffleInPlace<T>(arr: T[], rand: () => number) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function cloneGrid(grid: number[][]) {
  return grid.map((row) => [...row]);
}

function canPlace(grid: number[][], r: number, c: number, v: number, size: number, box: number) {
  for (let i = 0; i < size; i++) {
    if (grid[r][i] === v || grid[i][c] === v) return false;
  }
  const r0 = Math.floor(r / box) * box;
  const c0 = Math.floor(c / box) * box;
  for (let rr = r0; rr < r0 + box; rr++) {
    for (let cc = c0; cc < c0 + box; cc++) {
      if (grid[rr][cc] === v) return false;
    }
  }
  return true;
}

function countSolutions(puzzle: number[][], size: number, box: number, limit = 2): number {
  const grid = cloneGrid(puzzle);
  let count = 0;
  const walk = (): boolean => {
    let br = -1;
    let bc = -1;
    for (let r = 0; r < size && br < 0; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 0) {
          br = r;
          bc = c;
          break;
        }
      }
    }
    if (br < 0) {
      count++;
      return count >= limit;
    }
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

function generateValidSudoku(size: 4 | 9, holes: number, seed: number) {
  const rand = seededRand(seed);
  const box = size === 4 ? 2 : 3;
  const base: number[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ((r * box + Math.floor(r / box) + c) % size) + 1),
  );
  const digits = Array.from({ length: size }, (_, i) => i + 1);
  shuffleInPlace(digits, rand);
  const solution = base.map((row) => row.map((v) => digits[v - 1]));
  const bands = Array.from({ length: box }, (_, i) => i);
  shuffleInPlace(bands, rand);
  const rowOrder: number[] = [];
  for (const band of bands) {
    const rows = Array.from({ length: box }, (_, i) => band * box + i);
    shuffleInPlace(rows, rand);
    rowOrder.push(...rows);
  }
  const stacks = Array.from({ length: box }, (_, i) => i);
  shuffleInPlace(stacks, rand);
  const colOrder: number[] = [];
  for (const stack of stacks) {
    const cols = Array.from({ length: box }, (_, i) => stack * box + i);
    shuffleInPlace(cols, rand);
    colOrder.push(...cols);
  }
  const shuffled = rowOrder.map((r) => colOrder.map((c) => solution[r][c]));
  const puzzle = cloneGrid(shuffled);
  const given = shuffled.map((row) => row.map(() => true));

  const coords: Array<[number, number]> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) coords.push([r, c]);
  }
  shuffleInPlace(coords, rand);
  let removed = 0;
  for (const [r, c] of coords) {
    if (removed >= holes) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;
    if (countSolutions(puzzle, size, box, 2) !== 1) {
      puzzle[r][c] = backup;
      continue;
    }
    given[r][c] = false;
    removed++;
  }
  return { solution: shuffled, puzzle, given };
}

export default function SudokuGame({
  level,
  paused,
  restartKey,
  onHudChange,
  onFinish,
}: GameComponentProps) {
  const curve = getLevelCurve(level, 205);
  const size: 4 | 9 = level <= 5 ? 4 : 9;
  const box = size === 4 ? 2 : 3;
  const holes = size === 4 ? 6 + level : Math.min(54, 24 + Math.floor(curve.t * 30));

  const [data, setData] = useState(() => generateValidSudoku(size, holes, curve.seed));
  const [notes, setNotes] = useState<Record<string, number[]>>({});
  const [noteMode, setNoteMode] = useState(false);
  const [hintsLeft, setHintsLeft] = useState(3);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const onHudRef = useRef(onHudChange);
  onHudRef.current = onHudChange;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    setData(generateValidSudoku(size, holes, curve.seed));
    setNotes({});
    setNoteMode(false);
    setHintsLeft(3);
    setElapsedSec(0);
    setSelected(null);
    setMistakes(0);
    setScore(0);
    setDone(false);
  }, [level, restartKey, size, holes, curve.seed]);

  useEffect(() => {
    if (paused || done) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused, done]);

  const clearPeerNotes = (prevNotes: Record<string, number[]>, r: number, c: number, num: number) => {
    const next = { ...prevNotes };
    delete next[`${r},${c}`];
    for (let i = 0; i < size; i++) {
      for (const [nr, nc] of [
        [r, i],
        [i, c],
      ]) {
        const k = `${nr},${nc}`;
        if (next[k]) next[k] = next[k].filter((x) => x !== num);
      }
    }
    const br = Math.floor(r / box) * box;
    const bc = Math.floor(c / box) * box;
    for (let dr = 0; dr < box; dr++) {
      for (let dc = 0; dc < box; dc++) {
        const k = `${br + dr},${bc + dc}`;
        if (next[k]) next[k] = next[k].filter((x) => x !== num);
      }
    }
    return next;
  };

  const placeNumber = (num: number, forceValue = false) => {
    if (paused || done || !selected) return;
    const [r, c] = selected;
    if (data.given[r][c]) return;

    if (noteMode && !forceValue && num !== 0) {
      const k = `${r},${c}`;
      setNotes((prev) => {
        const cur = prev[k] ?? [];
        const has = cur.includes(num);
        return { ...prev, [k]: has ? cur.filter((x) => x !== num) : [...cur, num].sort((a, b) => a - b) };
      });
      buzzAudio.click();
      return;
    }

    const nextPuzzle = data.puzzle.map((row) => [...row]);
    nextPuzzle[r][c] = num;
    if (num !== 0 && num !== data.solution[r][c]) {
      setMistakes((m) => {
        const nm = m + 1;
        buzzAudio.lose();
        if (nm >= 5) {
          setDone(true);
          onFinishRef.current({ won: false, score, statsLabel: 'Trop d’erreurs (5/5)' });
        }
        return nm;
      });
    } else if (num === data.solution[r][c]) {
      setScore((s) => s + 60);
      setNotes((prev) => clearPeerNotes(prev, r, c, num));
      buzzAudio.pop(1);
    } else if (num === 0) {
      setNotes((prev) => {
        const next = { ...prev };
        delete next[`${r},${c}`];
        return next;
      });
    }
    setData({ ...data, puzzle: nextPuzzle });

    // Check solved
    const solved = nextPuzzle.every((row, ri) => row.every((v, ci) => v === data.solution[ri][ci]));
    if (solved && !done) {
      setDone(true);
      buzzAudio.win();
      onFinishRef.current({ won: true, score: score + 400 + (5 - mistakes) * 80, statsLabel: `Grille ${size}×${size} complétée !` });
    }
  };

  const useHint = () => {
    if (paused || done || hintsLeft <= 0) return;
    let target = selected;
    if (!target || data.puzzle[target[0]][target[1]] === data.solution[target[0]][target[1]]) {
      outer: for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (data.puzzle[r][c] !== data.solution[r][c]) {
            target = [r, c];
            break outer;
          }
        }
      }
    }
    if (!target) return;
    setSelected(target);
    setHintsLeft((h) => h - 1);
    const val = data.solution[target[0]][target[1]];
    const nextPuzzle = data.puzzle.map((row) => [...row]);
    nextPuzzle[target[0]][target[1]] = val;
    setNotes((prev) => clearPeerNotes(prev, target![0], target![1], val));
    setData({ ...data, puzzle: nextPuzzle });
    buzzAudio.coin();
    const solved = nextPuzzle.every((row, ri) => row.every((v, ci) => v === data.solution[ri][ci]));
    if (solved && !done) {
      setDone(true);
      buzzAudio.win();
      onFinishRef.current({ won: true, score: score + 350, statsLabel: `Grille ${size}×${size} complétée !` });
    }
  };

  const formatTime = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  useEffect(() => {
    onHudRef.current({
      score,
      secondaryLabel: 'Erreurs',
      secondaryValue: `${mistakes}/5`,
      objectiveText: `Grille ${size}×${size} · ${formatTime(elapsedSec)}`,
    });
  }, [score, mistakes, size, elapsedSec]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= String(size)) {
        placeNumber(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        placeNumber(0, true);
      } else if (e.key.toLowerCase() === 'n') {
        setNoteMode((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0e1f26] via-[#122e36] to-[#0a1620] px-4 py-16">
      <div
        className="rounded-2xl bg-[#0d3b38] p-3 sm:p-4 shadow-2xl border border-emerald-200/20"
        style={{
          transform: 'perspective(900px) rotateX(10deg)',
          display: 'grid',
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gap: '3px',
          width: size === 4 ? 'min(82vw, 340px)' : 'min(92vw, 460px)',
        }}
      >
        {data.puzzle.map((row, r) =>
          row.map((val, c) => {
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const selVal = selected ? data.puzzle[selected[0]][selected[1]] : 0;
            const isPeer =
              selected !== null &&
              !isSel &&
              (selected[0] === r ||
                selected[1] === c ||
                (Math.floor(selected[0] / box) === Math.floor(r / box) &&
                  Math.floor(selected[1] / box) === Math.floor(c / box)));
            const isSameVal = !isSel && selVal !== 0 && val === selVal;
            const isGiven = data.given[r][c];
            const isWrong = val !== 0 && val !== data.solution[r][c];
            const thickR = (c + 1) % box === 0 && c !== size - 1;
            const thickB = (r + 1) % box === 0 && r !== size - 1;
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => {
                  buzzAudio.click();
                  setSelected([r, c]);
                }}
                className={`aspect-square rounded-md font-display font-bold tabular-nums flex items-center justify-center transition-all cursor-pointer ${
                  size === 4 ? 'text-2xl' : 'text-lg sm:text-xl'
                } ${
                  isSel
                    ? 'bg-[#0077ff] text-white scale-105 shadow-lg z-10'
                    : isWrong
                      ? 'bg-rose-200 text-rose-800'
                      : isSameVal
                        ? 'bg-sky-200 text-sky-950 ring-1 ring-sky-400/60'
                        : isGiven
                          ? (isPeer ? 'bg-[#d4ebe4] text-[#0e2a28]' : 'bg-[#e6f2ef] text-[#0e2a28]')
                          : (isPeer ? 'bg-sky-50 text-[#0055bb]' : 'bg-[#f8fafc] text-[#0066dd] hover:bg-sky-50')
                }`}
                style={{
                  marginRight: thickR ? '4px' : '0',
                  marginBottom: thickB ? '4px' : '0',
                }}
              >
                {val !== 0 ? (
                  val
                ) : (notes[`${r},${c}`]?.length ?? 0) > 0 ? (
                  <div
                    className="grid w-full h-full p-0.5 text-[8px] sm:text-[9px] leading-none font-semibold text-sky-700/90"
                    style={{ gridTemplateColumns: `repeat(${box}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: size }, (_, idx) => idx + 1).map((n) => (
                      <span key={n} className="flex items-center justify-center">
                        {notes[`${r},${c}`].includes(n) ? n : ''}
                      </span>
                    ))}
                  </div>
                ) : (
                  ''
                )}
              </button>
            );
          }),
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2 max-w-md">
        {Array.from({ length: size }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => placeNumber(n)}
            className="w-11 h-11 rounded-xl bg-white/12 hover:bg-[#0077ff] border border-white/20 text-white font-display font-bold text-lg transition-colors cursor-pointer"
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setNoteMode((v) => !v)}
          className={`h-11 px-3.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
            noteMode
              ? 'bg-[#0077ff] border-sky-300 text-white'
              : 'bg-white/10 hover:bg-white/20 border-white/20 text-slate-100'
          }`}
        >
          Notes {noteMode ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={useHint}
          disabled={hintsLeft <= 0}
          className="h-11 px-3.5 rounded-xl bg-amber-500/85 hover:bg-amber-400 disabled:opacity-35 text-xs font-bold text-slate-950 cursor-pointer"
        >
          Indice ({hintsLeft})
        </button>
        <button
          type="button"
          onClick={() => placeNumber(0, true)}
          className="h-11 px-3.5 rounded-xl bg-white/8 hover:bg-white/20 border border-white/20 text-xs font-semibold text-slate-200 cursor-pointer"
        >
          Effacer
        </button>
      </div>
    </div>
  );
}
