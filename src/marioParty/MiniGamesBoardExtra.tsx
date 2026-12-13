import React, { useEffect, useMemo, useRef, useState } from 'react';
import { partyAudio } from './audio';
import { HeroAvatarSvg } from './CharacterArt';
import {
  BobOmbSvg,
  GoldCoinSvg,
  GoombaSvg,
  KoopaSvg,
  QuestionBlockSvg,
  SuperStarSvg,
  ToadSvg,
} from './MiniGameArt';
import type { MiniGamePlayProps } from './MiniGamesArcadeCanvas';
import { MARIO_MINI_GAME_MAP, MARIO_MINI_GAMES, mulberry32, type MarioMiniGameId } from './types';

export const EXTRA_BOARD_GAME_IDS = [
  'mystery_chest_pick',
  'math_block_blitz',
  'simon_star_echo',
  'odd_goomba_out',
  'pipe_plumbing_tap',
  'vault_lock_spin',
] as const;

export type ExtraBoardGameId = (typeof EXTRA_BOARD_GAME_IDS)[number];

export function isExtraBoardGame(id: MarioMiniGameId): id is ExtraBoardGameId {
  return (EXTRA_BOARD_GAME_IDS as readonly string[]).includes(id);
}

const SIMON_PADS = [
  { id: 0, key: '1', ar: 'أحمر', en: 'Red', bg: '#ef4444', glow: '#fca5a5' },
  { id: 1, key: '2', ar: 'أخضر', en: 'Green', bg: '#22c55e', glow: '#86efac' },
  { id: 2, key: '3', ar: 'أزرق', en: 'Blue', bg: '#3b82f6', glow: '#93c5fd' },
  { id: 3, key: '4', ar: 'ذهبي', en: 'Gold', bg: '#eab308', glow: '#fef08a' },
] as const;

// Pipe bitmask: 1=Up, 2=Right, 4=Down, 8=Left
type PipeShape = 'straight' | 'corner' | 'tee';
interface PipeCell {
  shape: PipeShape;
  rot: number; // 0..3 clockwise 90-deg turns
}

function getPipeMask(shape: PipeShape, rot: number): number {
  const base = shape === 'straight' ? 5 : shape === 'corner' ? 3 : 7; // straight=U+D(5), corner=U+R(3), tee=U+R+D(7)
  let m = base;
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) {
    let next = 0;
    if (m & 1) next |= 2;
    if (m & 2) next |= 4;
    if (m & 4) next |= 8;
    if (m & 8) next |= 1;
    m = next;
  }
  return m;
}

function solvePipeFlow(cells: PipeCell[]): Set<number> {
  // 3x3 grid: water enters cell 0 from Left (8) and exits cell 8 to Right (2)
  const lit = new Set<number>();
  if ((getPipeMask(cells[0].shape, cells[0].rot) & 8) === 0) return lit;
  const queue = [0];
  lit.add(0);
  while (queue.length > 0) {
    const idx = queue.shift()!;
    const r = Math.floor(idx / 3);
    const c = idx % 3;
    const mask = getPipeMask(cells[idx].shape, cells[idx].rot);
    const neighbors: Array<{ nr: number; nc: number; outBit: number; inBit: number }> = [
      { nr: r - 1, nc: c, outBit: 1, inBit: 4 },
      { nr: r, nc: c + 1, outBit: 2, inBit: 8 },
      { nr: r + 1, nc: c, outBit: 4, inBit: 1 },
      { nr: r, nc: c - 1, outBit: 8, inBit: 2 },
    ];
    for (const nb of neighbors) {
      if (nb.nr < 0 || nb.nr >= 3 || nb.nc < 0 || nb.nc >= 3) continue;
      if ((mask & nb.outBit) === 0) continue;
      const nIdx = nb.nr * 3 + nb.nc;
      if (lit.has(nIdx)) continue;
      const nMask = getPipeMask(cells[nIdx].shape, cells[nIdx].rot);
      if ((nMask & nb.inBit) !== 0) {
        lit.add(nIdx);
        queue.push(nIdx);
      }
    }
  }
  return lit;
}

function buildPipeBoard(rng: () => number): PipeCell[] {
  // Build a guaranteed-solvable path from (0,0) to (2,2)
  const pathVariants: number[][] = [
    [0, 1, 2, 5, 8],
    [0, 3, 6, 7, 8],
    [0, 1, 4, 7, 8],
    [0, 3, 4, 5, 8],
    [0, 1, 4, 5, 8],
  ];
  const path = pathVariants[Math.floor(rng() * pathVariants.length)];
  const cells: PipeCell[] = Array.from({ length: 9 }, () => ({
    shape: rng() < 0.45 ? 'straight' : rng() < 0.8 ? 'corner' : 'tee',
    rot: Math.floor(rng() * 4),
  }));

  for (let i = 0; i < path.length; i++) {
    const idx = path[i];
    let needed = 0;
    if (i === 0) needed |= 8; // Left inlet
    if (i === path.length - 1) needed |= 2; // Right outlet
    const prev = i > 0 ? path[i - 1] : -1;
    const next = i < path.length - 1 ? path[i + 1] : -1;
    for (const other of [prev, next]) {
      if (other === -1) continue;
      const dr = Math.floor(other / 3) - Math.floor(idx / 3);
      const dc = (other % 3) - (idx % 3);
      if (dr === -1) needed |= 1;
      if (dc === 1) needed |= 2;
      if (dr === 1) needed |= 4;
      if (dc === -1) needed |= 8;
    }
    const isStraight = needed === 5 || needed === 10;
    const shape: PipeShape = isStraight ? 'straight' : 'corner';
    // Scramble rotation so board is not already solved
    cells[idx] = { shape, rot: Math.floor(rng() * 4) };
  }

  // Ensure not already solved on spawn
  const lit = solvePipeFlow(cells);
  if (lit.has(8) && (getPipeMask(cells[8].shape, cells[8].rot) & 2) !== 0) {
    cells[path[1]].rot = (cells[path[1]].rot + 1) % 4;
  }
  return cells;
}

const PipeTileSvg: React.FC<{ cell: PipeCell; lit: boolean }> = ({ cell, lit }) => {
  const mask = getPipeMask(cell.shape, cell.rot);
  const stroke = lit ? '#38bdf8' : '#22c55e';
  const rim = lit ? '#bae6fd' : '#86efac';
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full">
      <rect x="2" y="2" width="60" height="60" rx="10" fill="#0f172a" stroke="#334155" strokeWidth="2" />
      <g stroke={stroke} strokeWidth="14" strokeLinecap="butt">
        {(mask & 1) !== 0 && <line x1="32" y1="32" x2="32" y2="2" />}
        {(mask & 2) !== 0 && <line x1="32" y1="32" x2="62" y2="32" />}
        {(mask & 4) !== 0 && <line x1="32" y1="32" x2="32" y2="62" />}
        {(mask & 8) !== 0 && <line x1="32" y1="32" x2="2" y2="32" />}
      </g>
      <circle cx="32" cy="32" r="8" fill={stroke} />
      <g stroke={rim} strokeWidth="3.5" strokeLinecap="round" opacity="0.85">
        {(mask & 1) !== 0 && <line x1="32" y1="32" x2="32" y2="4" />}
        {(mask & 2) !== 0 && <line x1="32" y1="32" x2="60" y2="32" />}
        {(mask & 4) !== 0 && <line x1="32" y1="32" x2="32" y2="60" />}
        {(mask & 8) !== 0 && <line x1="32" y1="32" x2="4" y2="32" />}
      </g>
    </svg>
  );
};

export const MiniGamesBoardExtra: React.FC<MiniGamePlayProps> = ({
  gameId,
  seed,
  durationSec,
  characterId,
  lang,
  onLiveUpdate,
}) => {
  const ar = lang === 'ar';
  const spec = MARIO_MINI_GAME_MAP[gameId] ?? MARIO_MINI_GAMES[0];

  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(durationSec);
  const [feedback, setFeedback] = useState('');
  const scoreRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const onLiveUpdateRef = useRef(onLiveUpdate);
  onLiveUpdateRef.current = onLiveUpdate;

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  };

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const addScore = (delta: number, msg?: string) => {
    scoreRef.current = Math.max(0, scoreRef.current + delta);
    setScore(scoreRef.current);
    if (msg) setFeedback(msg);
  };

  // Master timer & full state reset
  useEffect(() => {
    clearAllTimers();
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(durationSec);
    setFeedback('');
    setChestRound(0);
    setMathRound(0);
    setSimonRound(0);
    setOddRound(0);
    setPipeRound(0);
    setVaultTumbler(0);

    const startedAt = performance.now();
    const interval = window.setInterval(() => {
      const elapsedSec = (performance.now() - startedAt) / 1000;
      const rem = Math.max(0, durationSec - elapsedSec);
      const prog = Math.min(100, Math.round((elapsedSec / durationSec) * 100));
      setTimeLeft(Math.ceil(rem));
      if (rem <= 0) {
        onLiveUpdateRef.current(scoreRef.current, 100, true);
        window.clearInterval(interval);
      } else {
        onLiveUpdateRef.current(scoreRef.current, prog, false);
      }
    }, 360);

    return () => {
      window.clearInterval(interval);
      clearAllTimers();
    };
  }, [gameId, seed, durationSec]);

  // =================== 1. MYSTERY CHEST PICK ===================
  const [chestRound, setChestRound] = useState(0);
  const [chestPeek, setChestPeek] = useState(true);
  const [chestPicked, setChestPicked] = useState<number | null>(null);

  const chestContents = useMemo(() => {
    const rng = mulberry32(seed + 501 + chestRound * 37);
    const items: Array<'star' | 'coin' | 'coin' | 'bomb'> = ['star', 'coin', 'coin', 'bomb'];
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }, [seed, chestRound]);

  useEffect(() => {
    if (gameId !== 'mystery_chest_pick') return;
    setChestPicked(null);
    setChestPeek(true);
    const t = scheduleTimer(() => setChestPeek(false), Math.max(650, 1200 - chestRound * 55));
    return () => window.clearTimeout(t);
  }, [gameId, seed, chestRound]);

  const handleChestPick = (idx: number) => {
    if (chestPeek || chestPicked !== null) return;
    setChestPicked(idx);
    const kind = chestContents[idx];
    if (kind === 'star') {
      partyAudio.playStar();
      addScore(45, ar ? 'نجمة الكنز الذهبية! +45' : 'GOLDEN STAR CHEST! +45');
    } else if (kind === 'coin') {
      partyAudio.playCoin();
      addScore(18, ar ? 'عملات لامعة +18' : 'GOLD COINS +18');
    } else {
      partyAudio.playHit();
      addScore(-20, ar ? 'قنبلة داخل الصندوق! -20' : 'BOB-OMB TRAP! -20');
    }
    scheduleTimer(() => setChestRound((r) => r + 1), 620);
  };

  // =================== 2. MATH BLOCK BLITZ ===================
  const [mathRound, setMathRound] = useState(0);
  const mathPuzzle = useMemo(() => {
    const rng = mulberry32(seed + 601 + mathRound * 43);
    const mode = Math.floor(rng() * 3);
    let a = 3 + Math.floor(rng() * 14);
    let b = 2 + Math.floor(rng() * 12);
    let op = '+';
    let answer = a + b;
    if (mode === 1) {
      if (b > a) [a, b] = [b, a];
      op = '−';
      answer = a - b;
    } else if (mode === 2) {
      a = 2 + Math.floor(rng() * 8);
      b = 2 + Math.floor(rng() * 8);
      op = '×';
      answer = a * b;
    }
    const opts = new Set<number>([answer]);
    while (opts.size < 4) {
      const delta = (Math.floor(rng() * 7) - 3) || 4;
      opts.add(Math.max(0, answer + delta));
    }
    return {
      expr: `${a} ${op} ${b} = ?`,
      answer,
      options: Array.from(opts).sort((x, y) => x - y),
    };
  }, [seed, mathRound]);

  const handleMathPick = (val: number) => {
    if (val === mathPuzzle.answer) {
      partyAudio.playStar();
      addScore(32, ar ? 'إجابة صحيحة! +32' : 'CORRECT! +32');
    } else {
      partyAudio.playHit();
      addScore(-12, ar ? `الصحيح ${mathPuzzle.answer}` : `Answer: ${mathPuzzle.answer}`);
    }
    setMathRound((r) => r + 1);
  };

  // =================== 3. SIMON STAR ECHO ===================
  const [simonRound, setSimonRound] = useState(0);
  const [simonSeq, setSimonSeq] = useState<number[]>([]);
  const [simonLit, setSimonLit] = useState<number | null>(null);
  const [simonShowing, setSimonShowing] = useState(true);
  const [simonInputIdx, setSimonInputIdx] = useState(0);

  useEffect(() => {
    if (gameId !== 'simon_star_echo') return;
    const rng = mulberry32(seed + 701 + simonRound * 59);
    const len = Math.min(6, 3 + simonRound);
    const seq = Array.from({ length: len }, () => Math.floor(rng() * 4));
    setSimonSeq(seq);
    setSimonInputIdx(0);
    setSimonShowing(true);
    setSimonLit(null);

    const localIds: number[] = [];
    seq.forEach((pad, idx) => {
      localIds.push(
        scheduleTimer(() => {
          setSimonLit(pad);
          partyAudio.playSelect();
        }, 380 + idx * 520)
      );
      localIds.push(
        scheduleTimer(() => {
          setSimonLit(null);
        }, 380 + idx * 520 + 320)
      );
    });
    localIds.push(
      scheduleTimer(() => {
        setSimonLit(null);
        setSimonShowing(false);
      }, 380 + seq.length * 520 + 120)
    );

    return () => {
      localIds.forEach((id) => window.clearTimeout(id));
    };
  }, [gameId, seed, simonRound]);

  const handleSimonTap = (padId: number) => {
    if (simonShowing) return;
    setSimonLit(padId);
    scheduleTimer(() => setSimonLit((cur) => (cur === padId ? null : cur)), 180);

    if (simonSeq[simonInputIdx] === padId) {
      if (simonInputIdx + 1 >= simonSeq.length) {
        partyAudio.playStar();
        addScore(35 + simonSeq.length * 5, ar ? 'تسلسل مثالي!' : 'PERFECT ECHO!');
        setSimonShowing(true);
        scheduleTimer(() => setSimonRound((r) => r + 1), 420);
      } else {
        partyAudio.playCoin();
        addScore(8);
        setSimonInputIdx((i) => i + 1);
      }
    } else {
      partyAudio.playHit();
      addScore(-15, ar ? 'نغمة خاطئة! -15' : 'WRONG PAD! -15');
      setSimonInputIdx(0);
    }
  };

  // =================== 4. ODD GOOMBA OUT ===================
  const [oddRound, setOddRound] = useState(0);
  const oddGrid = useMemo(() => {
    const rng = mulberry32(seed + 801 + oddRound * 67);
    const kinds = ['goomba', 'koopa', 'toad', 'star'] as const;
    const baseIdx = Math.floor(rng() * 3);
    const oddCandidates = kinds.filter((_, i) => i !== baseIdx);
    const oddKind = oddCandidates[Math.floor(rng() * oddCandidates.length)];
    const baseKind = kinds[baseIdx];
    const size = oddRound >= 3 ? 12 : 9;
    const oddPos = Math.floor(rng() * size);
    const items = Array.from({ length: size }, (_, i) => (i === oddPos ? oddKind : baseKind));
    return { items, oddPos, size };
  }, [seed, oddRound]);

  const handleOddTap = (idx: number) => {
    if (idx === oddGrid.oddPos) {
      partyAudio.playStar();
      addScore(34, ar ? 'اكتشفت المختلف! +34' : 'FOUND IT! +34');
      setOddRound((r) => r + 1);
    } else {
      partyAudio.playHit();
      addScore(-14, ar ? 'ليس هذا! -14' : 'WRONG TILE! -14');
    }
  };

  // =================== 5. PIPE PLUMBING TAP ===================
  const [pipeRound, setPipeRound] = useState(0);
  const [pipeCells, setPipeCells] = useState<PipeCell[]>(() => buildPipeBoard(mulberry32(seed + 901)));

  useEffect(() => {
    if (gameId !== 'pipe_plumbing_tap') return;
    setPipeCells(buildPipeBoard(mulberry32(seed + 901 + pipeRound * 71)));
  }, [gameId, seed, pipeRound]);

  const litPipes = useMemo(() => solvePipeFlow(pipeCells), [pipeCells]);

  const handlePipeTap = (idx: number) => {
    const next = pipeCells.map((c, i) => (i === idx ? { ...c, rot: (c.rot + 1) % 4 } : c));
    setPipeCells(next);
    partyAudio.playSelect();

    const flow = solvePipeFlow(next);
    const exitConnected = flow.has(8) && (getPipeMask(next[8].shape, next[8].rot) & 2) !== 0;
    if (exitConnected) {
      partyAudio.playStar();
      addScore(55, ar ? 'تم توصيل الأنبوب! +55' : 'PIPE CONNECTED! +55');
      scheduleTimer(() => setPipeRound((r) => r + 1), 360);
    }
  };

  // =================== 6. VAULT LOCK SPIN ===================
  const [vaultAngle, setVaultAngle] = useState(0);
  const [vaultTarget, setVaultTarget] = useState(90);
  const [vaultTumbler, setVaultTumbler] = useState(0);
  const vaultRef = useRef({ angle: 0, dir: 1, speed: 155, target: 90 });

  useEffect(() => {
    if (gameId !== 'vault_lock_spin') return;
    const rng = mulberry32(seed + 1001);
    const firstTarget = 40 + Math.floor(rng() * 280);
    vaultRef.current = { angle: 0, dir: 1, speed: 155, target: firstTarget };
    setVaultTarget(firstTarget);
    setVaultTumbler(0);

    let last = performance.now();
    let raf = 0;
    const loop = (ts: number) => {
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      const st = vaultRef.current;
      st.angle = (st.angle + st.dir * st.speed * dt + 360) % 360;
      setVaultAngle(st.angle);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [gameId, seed]);

  const handleVaultStop = () => {
    const st = vaultRef.current;
    const rawDiff = Math.abs(st.angle - st.target);
    const diff = Math.min(rawDiff, 360 - rawDiff);
    if (diff <= 26) {
      const nextTumbler = vaultTumbler + 1;
      const rng = mulberry32(seed + 1050 + nextTumbler * 83 + Math.round(st.angle));
      const newTarget = (st.target + 95 + Math.floor(rng() * 170)) % 360;
      st.target = newTarget;
      st.dir *= -1;
      st.speed = Math.min(295, st.speed + 18);
      setVaultTarget(newTarget);
      if (nextTumbler >= 3) {
        setVaultTumbler(0);
        partyAudio.playStar();
        addScore(65, ar ? 'فُتحت الخزنة! +65' : 'VAULT CRACKED! +65');
      } else {
        setVaultTumbler(nextTumbler);
        partyAudio.playCoin();
        addScore(24, ar ? `قفل ${nextTumbler}/3 +24` : `PIN ${nextTumbler}/3 +24`);
      }
    } else {
      partyAudio.playHit();
      addScore(-12, ar ? 'أخطأت القفل! -12' : 'MISSED LOCK! -12');
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (gameId === 'vault_lock_spin' && e.code === 'Space') {
        e.preventDefault();
        handleVaultStop();
      } else if (gameId === 'mystery_chest_pick' && e.key >= '1' && e.key <= '4') {
        handleChestPick(Number(e.key) - 1);
      } else if (gameId === 'math_block_blitz' && e.key >= '1' && e.key <= '4') {
        const val = mathPuzzle.options[Number(e.key) - 1];
        if (val !== undefined) handleMathPick(val);
      } else if (gameId === 'simon_star_echo' && e.key >= '1' && e.key <= '4') {
        handleSimonTap(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const renderOddSprite = (kind: 'goomba' | 'koopa' | 'toad' | 'star') => {
    if (kind === 'goomba') return <GoombaSvg size={44} />;
    if (kind === 'koopa') return <KoopaSvg size={44} />;
    if (kind === 'toad') return <ToadSvg size={44} />;
    return <SuperStarSvg size={44} />;
  };

  return (
    <div className="w-full max-w-[740px] mx-auto flex flex-col gap-3">
      {/* Top Mini-Game HUD */}
      <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-900/95 border border-white/15">
        <div className="flex items-center gap-2.5">
          <HeroAvatarSvg characterId={characterId} size={34} />
          <div>
            <div className="font-bold text-amber-300 text-sm sm:text-base leading-tight">
              {ar ? spec.nameAr : spec.nameEn}
            </div>
            {feedback && <div className="text-xs font-bold text-emerald-300">{feedback}</div>}
          </div>
        </div>
        <div className="flex items-center gap-4 font-mono tabular-nums text-base sm:text-lg">
          <span className="text-amber-300 font-extrabold">{score} pts</span>
          <span className="text-cyan-300 font-bold">{timeLeft}s</span>
        </div>
      </div>

      {/* Interactive Stage */}
      <div className="rounded-2xl border-2 border-amber-400/40 bg-gradient-to-b from-slate-900 via-indigo-950/90 to-slate-950 p-5 min-h-[370px] flex flex-col items-center justify-center shadow-2xl">
        {/* 1. MYSTERY CHEST PICK */}
        {gameId === 'mystery_chest_pick' && (
          <div className="w-full max-w-lg flex flex-col items-center gap-5">
            <div className="text-sm sm:text-base font-black text-amber-200 text-center">
              {chestPeek
                ? ar
                  ? 'احفظ مكان النجمة الذهبية وتجنب القنبلة!'
                  : 'Memorize the Golden Star and avoid the Bob-omb!'
                : ar
                ? 'اختر الصندوق الآن! (أو مفاتيح 1-4)'
                : 'Pick a chest now! (or keys 1–4)'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 w-full">
              {chestContents.map((kind, idx) => {
                const open = chestPeek || chestPicked === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleChestPick(idx)}
                    disabled={chestPeek || chestPicked !== null}
                    className={`h-32 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 transition-transform cursor-pointer ${
                      open
                        ? kind === 'star'
                          ? 'bg-amber-500/25 border-amber-300 scale-105'
                          : kind === 'bomb'
                          ? 'bg-rose-500/25 border-rose-400'
                          : 'bg-sky-500/20 border-sky-300'
                        : 'bg-gradient-to-b from-amber-700 to-amber-900 border-amber-400/70 hover:scale-105 active:scale-95'
                    }`}
                  >
                    {open ? (
                      kind === 'star' ? (
                        <SuperStarSvg size={48} />
                      ) : kind === 'coin' ? (
                        <GoldCoinSvg size={44} />
                      ) : (
                        <BobOmbSvg size={46} />
                      )
                    ) : (
                      <>
                        <QuestionBlockSvg size={46} />
                        <span className="font-mono text-xs font-black text-amber-200">#{idx + 1}</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. MATH BLOCK BLITZ */}
        {gameId === 'math_block_blitz' && (
          <div className="w-full max-w-md flex flex-col items-center gap-5">
            <div className="px-8 py-5 rounded-2xl bg-slate-950 border-2 border-amber-400/70 shadow-lg text-center">
              <div className="text-xs font-bold text-amber-300/80 mb-1">
                {ar ? 'اضرب مكعب الإجابة الصحيحة' : 'Hit the Correct ? Block'}
              </div>
              <div dir="ltr" className="text-3xl sm:text-4xl font-black text-white font-mono tracking-wide">
                {mathPuzzle.expr}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3.5 w-full">
              {mathPuzzle.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleMathPick(opt)}
                  className="py-5 rounded-2xl bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 border-2 border-amber-200 text-slate-950 font-black text-2xl sm:text-3xl font-mono shadow-lg active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>{opt}</span>
                  <span className="text-xs bg-slate-950/20 px-1.5 py-0.5 rounded font-bold">{idx + 1}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3. SIMON STAR ECHO */}
        {gameId === 'simon_star_echo' && (
          <div className="w-full max-w-md flex flex-col items-center gap-4">
            <div className="text-sm sm:text-base font-black text-sky-200">
              {simonShowing
                ? ar
                  ? `شاهد النمط (${simonSeq.length} نجوم)...`
                  : `Watch the pattern (${simonSeq.length} stars)...`
                : ar
                ? `كرر النمط! (${simonInputIdx}/${simonSeq.length})`
                : `Repeat the pattern! (${simonInputIdx}/${simonSeq.length})`}
            </div>
            <div className="grid grid-cols-2 gap-3.5 w-full">
              {SIMON_PADS.map((pad) => {
                const isLit = simonLit === pad.id;
                return (
                  <button
                    key={pad.id}
                    type="button"
                    onClick={() => handleSimonTap(pad.id)}
                    style={{
                      backgroundColor: isLit ? pad.glow : pad.bg,
                      boxShadow: isLit ? `0 0 28px ${pad.glow}` : undefined,
                    }}
                    className={`h-28 rounded-2xl border-2 border-white/40 flex flex-col items-center justify-center gap-1.5 transition-transform cursor-pointer ${
                      isLit ? 'scale-105' : 'opacity-85 hover:opacity-100 active:scale-95'
                    }`}
                  >
                    <SuperStarSvg size={38} />
                    <span className="text-sm font-black text-slate-950 bg-white/80 px-2.5 py-0.5 rounded-md">
                      {ar ? pad.ar : pad.en} ({pad.key})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. ODD GOOMBA OUT */}
        {gameId === 'odd_goomba_out' && (
          <div className="w-full max-w-md flex flex-col items-center gap-4">
            <div className="text-sm sm:text-base font-black text-amber-200">
              {ar ? 'اعثر على الشكل المختلف واضغطه بسرعة!' : 'Spot & tap the odd one out!'}
            </div>
            <div className={`grid ${oddGrid.size === 12 ? 'grid-cols-4' : 'grid-cols-3'} gap-3 w-full`}>
              {oddGrid.items.map((kind, idx) => (
                <button
                  key={`${oddRound}-${idx}`}
                  type="button"
                  onClick={() => handleOddTap(idx)}
                  className="h-24 rounded-2xl bg-slate-800/90 hover:bg-slate-700 border-2 border-white/15 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                >
                  {renderOddSprite(kind)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 5. PIPE PLUMBING TAP */}
        {gameId === 'pipe_plumbing_tap' && (
          <div className="w-full max-w-md flex flex-col items-center gap-3.5">
            <div className="text-xs sm:text-sm font-black text-emerald-200 text-center">
              {ar
                ? 'اضغط الأنابيب لتدويرها ووصّل الماء من المدخل (يسار أعلى) إلى النجمة (يمين أسفل)!'
                : 'Tap pipes to rotate and connect flow from top-left inlet to bottom-right Star!'}
            </div>
            <div dir="ltr" className="relative flex items-center gap-2">
              <div className="flex flex-col justify-between h-[248px] text-[11px] font-black text-sky-300">
                <span className="px-2 py-1 rounded bg-sky-500/20 border border-sky-400/50">IN →</span>
                <span />
              </div>
              <div className="grid grid-cols-3 gap-2 w-[248px] h-[248px]">
                {pipeCells.map((cell, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handlePipeTap(idx)}
                    className="w-full h-full rounded-xl overflow-hidden hover:brightness-110 active:scale-95 transition-transform cursor-pointer"
                  >
                    <PipeTileSvg cell={cell} lit={litPipes.has(idx)} />
                  </button>
                ))}
              </div>
              <div className="flex flex-col justify-between h-[248px] text-[11px] font-black text-amber-300">
                <span />
                <span className="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/50">→ ★</span>
              </div>
            </div>
          </div>
        )}

        {/* 6. VAULT LOCK SPIN */}
        {gameId === 'vault_lock_spin' && (
          <div className="w-full max-w-md flex flex-col items-center gap-5">
            <div className="flex items-center gap-2">
              {[0, 1, 2].map((pin) => (
                <span
                  key={pin}
                  className={`px-3 py-1 rounded-lg text-xs font-black border ${
                    pin < vaultTumbler
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-slate-800 border-white/15 text-slate-400'
                  }`}
                >
                  {ar ? `قفل ${pin + 1}` : `Pin ${pin + 1}`} {pin < vaultTumbler ? '✓' : ''}
                </span>
              ))}
            </div>

            <div className="relative w-56 h-56 flex items-center justify-center">
              <svg viewBox="0 0 200 200" className="w-full h-full">
                <circle cx="100" cy="100" r="88" fill="#0f172a" stroke="#475569" strokeWidth="10" />
                {/* Target gold arc (52 degrees wide centered on vaultTarget) */}
                {(() => {
                  const startRad = ((vaultTarget - 26 - 90) * Math.PI) / 180;
                  const endRad = ((vaultTarget + 26 - 90) * Math.PI) / 180;
                  const x1 = 100 + Math.cos(startRad) * 80;
                  const y1 = 100 + Math.sin(startRad) * 80;
                  const x2 = 100 + Math.cos(endRad) * 80;
                  const y2 = 100 + Math.sin(endRad) * 80;
                  return (
                    <path
                      d={`M ${x1} ${y1} A 80 80 0 0 1 ${x2} ${y2}`}
                      fill="none"
                      stroke="#facc15"
                      strokeWidth="16"
                      strokeLinecap="round"
                    />
                  );
                })()}
                {/* Rotating pointer needle */}
                <g transform={`rotate(${vaultAngle} 100 100)`}>
                  <line x1="100" y1="100" x2="100" y2="20" stroke="#38bdf8" strokeWidth="7" strokeLinecap="round" />
                  <circle cx="100" cy="24" r="7" fill="#ffffff" />
                </g>
                <circle cx="100" cy="100" r="18" fill="#334155" stroke="#facc15" strokeWidth="3" />
              </svg>
            </div>

            <button
              type="button"
              onClick={handleVaultStop}
              className="px-10 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-lg shadow-xl cursor-pointer"
            >
              {ar ? 'افتح القفل! (Space)' : 'UNLOCK! (Space)'}
            </button>
          </div>
        )}
      </div>

      <div className="text-center text-xs text-slate-400">
        {ar ? spec.controlsAr : spec.controlsEn}
      </div>
    </div>
  );
};
