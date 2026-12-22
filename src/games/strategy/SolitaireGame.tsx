import { useEffect, useRef, useState } from 'react';
import { buzzAudio } from '../../core/audio';
import { seededRand, getLevelCurve } from '../../core/levelConfig';
import { GameComponentProps } from '../../core/types';

interface Card {
  id: number;
  suit: number; // 0:♠, 1:♥, 2:♦, 3:♣
  rank: number; // 1..13
  faceUp: boolean;
}

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const isRed = (suit: number) => suit === 1 || suit === 2;

function dealKlondike(seed: number) {
  const rand = seededRand(seed);
  const deck: Card[] = [];
  let id = 1;
  for (let s = 0; s < 4; s++) {
    for (let r = 1; r <= 13; r++) {
      deck.push({ id: id++, suit: s, rank: r, faceUp: false });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const tableau: Card[][] = Array.from({ length: 7 }, () => []);
  let idx = 0;
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const card = deck[idx++];
      card.faceUp = row === col;
      tableau[col].push(card);
    }
  }
  const stock = deck.slice(idx);
  const waste: Card[] = [];
  const foundations: Card[][] = [[], [], [], []];
  return { tableau, stock, waste, foundations };
}

export default function SolitaireGame({
  level,
  paused,
  restartKey,
  onHudChange,
  onFinish,
}: GameComponentProps) {
  const curve = getLevelCurve(level, 208);
  const [state, setState] = useState(() => dealKlondike(curve.seed));
  const [history, setHistory] = useState<Array<{ state: ReturnType<typeof dealKlondike>; score: number; moves: number }>>([]);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [sel, setSel] = useState<{ zone: 'waste' | 'tab'; col?: number; idx?: number } | null>(null);
  const onHudRef = useRef(onHudChange);
  onHudRef.current = onHudChange;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const wonRef = useRef(false);

  const cloneState = (s: ReturnType<typeof dealKlondike>) => ({
    tableau: s.tableau.map((t) => t.map((c) => ({ ...c }))),
    stock: s.stock.map((c) => ({ ...c })),
    waste: s.waste.map((c) => ({ ...c })),
    foundations: s.foundations.map((f) => f.map((c) => ({ ...c }))),
  });

  const pushHistory = () => {
    setHistory((h) => [...h.slice(-24), { state: cloneState(state), score, moves }]);
  };

  const undo = () => {
    if (paused || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setState(prev.state);
    setScore(prev.score);
    setMoves(prev.moves);
    setSel(null);
    buzzAudio.click();
  };

  useEffect(() => {
    setState(dealKlondike(curve.seed));
    setHistory([]);
    setScore(0);
    setMoves(0);
    setSel(null);
    wonRef.current = false;
  }, [level, restartKey, curve.seed]);

  const foundCount = state.foundations.reduce((sum, f) => sum + f.length, 0);

  useEffect(() => {
    onHudRef.current({
      score,
      secondaryLabel: 'Fondations',
      secondaryValue: `${foundCount}/52`,
      objectiveText: `Coups : ${moves}`,
    });
    if (foundCount >= 52 && !wonRef.current) {
      wonRef.current = true;
      buzzAudio.win();
      onFinishRef.current({ won: true, score: score + 600, statsLabel: `Patience complétée en ${moves} coups` });
    }
  }, [score, moves, foundCount]);

  const canGoFoundation = (c: Card, f: Card[]) => {
    if (f.length === 0) return c.rank === 1;
    const top = f[f.length - 1];
    return top.suit === c.suit && top.rank + 1 === c.rank;
  };

  const canGoTableau = (c: Card, col: Card[]) => {
    if (col.length === 0) return c.rank === 13;
    const top = col[col.length - 1];
    return top.faceUp && isRed(top.suit) !== isRed(c.suit) && top.rank === c.rank + 1;
  };

  const drawStock = () => {
    if (paused) return;
    pushHistory();
    buzzAudio.flip();
    setSel(null);
    setMoves((m) => m + 1);
    setState((prev) => {
      if (prev.stock.length > 0) {
        const nextStock = [...prev.stock];
        const card = { ...nextStock.pop()!, faceUp: true };
        return { ...prev, stock: nextStock, waste: [...prev.waste, card] };
      }
      return { ...prev, stock: prev.waste.slice().reverse().map((c) => ({ ...c, faceUp: false })), waste: [] };
    });
  };

  const tryAutoFoundation = (zone: 'waste' | 'tab', col?: number): boolean => {
    const next = {
      tableau: state.tableau.map((t) => [...t]),
      stock: [...state.stock],
      waste: [...state.waste],
      foundations: state.foundations.map((f) => [...f]),
    };
    const card = zone === 'waste' ? next.waste[next.waste.length - 1] : next.tableau[col!][next.tableau[col!].length - 1];
    if (!card || !card.faceUp) return false;
    for (let fi = 0; fi < 4; fi++) {
      if (canGoFoundation(card, next.foundations[fi])) {
        if (zone === 'waste') next.waste.pop();
        else {
          next.tableau[col!].pop();
          const last = next.tableau[col!][next.tableau[col!].length - 1];
          if (last) last.faceUp = true;
        }
        pushHistory();
        next.foundations[fi].push(card);
        setState(next);
        setScore((s) => s + 120);
        setMoves((m) => m + 1);
        setSel(null);
        buzzAudio.coin();
        return true;
      }
    }
    return false;
  };

  const moveSelectionToTableau = (targetCol: number): boolean => {
    if (!sel) return false;
    const next = {
      tableau: state.tableau.map((t) => [...t]),
      stock: [...state.stock],
      waste: [...state.waste],
      foundations: state.foundations.map((f) => [...f]),
    };
    let moved = false;
    if (sel.zone === 'waste') {
      const card = next.waste[next.waste.length - 1];
      if (card && canGoTableau(card, next.tableau[targetCol])) {
        pushHistory();
        next.waste.pop();
        next.tableau[targetCol].push(card);
        setState(next);
        setScore((s) => s + 40);
        setMoves((m) => m + 1);
        buzzAudio.hit(0.6);
        moved = true;
      }
    } else if (sel.zone === 'tab' && sel.col !== undefined && sel.idx !== undefined && sel.col !== targetCol) {
      const moving = next.tableau[sel.col].slice(sel.idx);
      if (moving.length > 0 && canGoTableau(moving[0], next.tableau[targetCol])) {
        pushHistory();
        next.tableau[sel.col] = next.tableau[sel.col].slice(0, sel.idx);
        const last = next.tableau[sel.col][next.tableau[sel.col].length - 1];
        if (last) last.faceUp = true;
        next.tableau[targetCol].push(...moving);
        setState(next);
        setScore((s) => s + 50);
        setMoves((m) => m + 1);
        buzzAudio.hit(0.6);
        moved = true;
      }
    }
    setSel(null);
    return moved;
  };

  const autoStep = () => {
    if (paused) return;
    if (tryAutoFoundation('waste')) return;
    for (let c = 0; c < 7; c++) {
      if (state.tableau[c].length > 0 && tryAutoFoundation('tab', c)) return;
    }
  };

  const renderCard = (c: Card, isSelected = false) => (
    <div
      className={`w-12 sm:w-16 md:w-20 h-[70px] sm:h-[92px] md:h-[112px] rounded-lg border text-left p-1 sm:p-1.5 shadow-md select-none transition-transform ${
        c.faceUp
          ? `bg-[#fdfdf9] ${isSelected ? 'border-[#0077ff] ring-2 ring-[#00c2ff] -translate-y-1' : 'border-slate-300'} ${isRed(c.suit) ? 'text-rose-600' : 'text-slate-900'}`
          : 'bg-gradient-to-br from-[#0057c8] via-[#0077ff] to-[#003a91] border-sky-200/70'
      }`}
    >
      {c.faceUp ? (
        <div className="flex flex-col h-full justify-between leading-none">
          <span className="font-display font-bold text-xs sm:text-sm">{RANKS[c.rank]}{SUITS[c.suit]}</span>
          <span className="text-center text-lg sm:text-2xl">{SUITS[c.suit]}</span>
          <span className="font-display font-bold text-[10px] self-end rotate-180">{RANKS[c.rank]}</span>
        </div>
      ) : (
        <div className="w-full h-full rounded border border-white/25 flex items-center justify-center text-sky-200/60 text-sm font-bold">
          ⚡
        </div>
      )}
    </div>
  );

  return (
    <div className={`w-full h-full overflow-y-auto px-3 sm:px-6 pt-20 pb-16 ${curve.tier % 2 === 0 ? 'bg-gradient-to-b from-[#0b3556] to-[#08243c]' : 'bg-gradient-to-b from-[#0d573a] to-[#083825]'}`}>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-start justify-between gap-2">
          <div className="flex gap-2.5 items-start">
            <button type="button" onClick={drawStock} className="cursor-pointer">
              {state.stock.length > 0 ? (
                renderCard({ id: -1, suit: 0, rank: 1, faceUp: false })
              ) : (
                <div className="w-12 sm:w-16 md:w-20 h-[70px] sm:h-[92px] md:h-[112px] rounded-lg border-2 border-dashed border-white/35 flex items-center justify-center text-xs text-white/70">
                  Pioche
                </div>
              )}
            </button>
            {state.waste.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (tryAutoFoundation('waste')) return;
                  setSel(sel?.zone === 'waste' ? null : { zone: 'waste' });
                  buzzAudio.click();
                }}
                className="cursor-pointer"
              >
                {renderCard(state.waste[state.waste.length - 1], sel?.zone === 'waste')}
              </button>
            )}
            <div className="flex flex-col gap-1.5 ml-1">
              <button
                type="button"
                onClick={undo}
                disabled={history.length === 0}
                className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-35 text-[11px] font-bold text-white cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={autoStep}
                className="px-2.5 py-1.5 rounded-lg bg-[#0077ff]/85 hover:bg-[#0077ff] text-[11px] font-bold text-white cursor-pointer"
              >
                Auto
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            {state.foundations.map((f, fi) => (
              <div key={fi} className="w-12 sm:w-16 md:w-20 h-[70px] sm:h-[92px] md:h-[112px] rounded-lg border border-white/25 bg-black/15 flex items-center justify-center text-white/40 text-xl">
                {f.length > 0 ? renderCard(f[f.length - 1]) : SUITS[fi]}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-7 gap-1.5 sm:gap-3">
          {state.tableau.map((col, ci) => (
            <div key={ci} className="relative min-h-[260px]">
              {col.length === 0 ? (
                <button
                  type="button"
                  onClick={() => moveSelectionToTableau(ci)}
                  className="w-12 sm:w-16 md:w-20 h-[70px] sm:h-[92px] md:h-[112px] rounded-lg border border-dashed border-white/25 cursor-pointer"
                />
              ) : (
                col.map((c, idx) => {
                  const isSelected = sel?.zone === 'tab' && sel.col === ci && sel.idx !== undefined && idx >= sel.idx;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (!c.faceUp) return;
                        if (sel && !(sel.zone === 'tab' && sel.col === ci)) {
                          if (moveSelectionToTableau(ci)) return;
                        }
                        if (idx === col.length - 1 && tryAutoFoundation('tab', ci)) return;
                        setSel(isSelected ? null : { zone: 'tab', col: ci, idx });
                        buzzAudio.click();
                      }}
                      className="absolute left-0 cursor-pointer"
                      style={{ top: `${idx * 22}px` }}
                    >
                      {renderCard(c, isSelected)}
                    </button>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
