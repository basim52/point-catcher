import React, { useEffect, useRef, useState } from 'react';
import { partyAudio } from './audio';
import { drawHeroSprite } from './CharacterArt';
import { ArrowGlyphSvg } from './MiniGameArt';
import type { MiniGamePlayProps } from './MiniGamesArcadeCanvas';
import {
  MARIO_MINI_GAME_MAP,
  MARIO_MINI_GAMES,
  mulberry32,
  PARTY_CHARACTER_MAP,
  type MarioMiniGameId,
} from './types';

export const EXTRA_ARCADE_GAME_IDS = [
  'trampoline_stars',
  'piranha_garden',
  'sub_treasure_dive',
  'meteor_shield',
  'mine_cart_jump',
  'chain_chomp_dodge',
  'ufo_coin_beam',
  'ice_hockey_shell',
  'vine_swing_jungle',
] as const;

export type ExtraArcadeGameId = (typeof EXTRA_ARCADE_GAME_IDS)[number];

export function isExtraArcadeGame(id: MarioMiniGameId): id is ExtraArcadeGameId {
  return (EXTRA_ARCADE_GAME_IDS as readonly string[]).includes(id);
}

const CANVAS_W = 720;
const CANVAS_H = 420;

interface FloatingPop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

function drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number) {
  const sx = Math.max(0.28, Math.abs(Math.cos(t * 4.5 + x * 0.04)));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, 1);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#facc15';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#92400e';
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-r * 0.22, -r * 0.5, r * 0.44, r);
  ctx.restore();
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#b45309';
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-r * 0.22, -r * 0.2, r * 0.14, r * 0.34);
  ctx.fillRect(r * 0.08, -r * 0.2, r * 0.14, r * 0.34);
  ctx.restore();
}

function drawBobOmb(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#475569';
  ctx.stroke();
  // Gloss
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.32, r * 0.26, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fill();
  // Eyes
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r * 0.34, -r * 0.18, r * 0.22, r * 0.36);
  ctx.fillRect(r * 0.12, -r * 0.18, r * 0.22, r * 0.36);
  // Fuse & spark
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.5, -r * 1.45, r * 0.65, -r * 1.15);
  ctx.stroke();
  const spark = 4 + Math.sin(t * 24) * 2;
  ctx.beginPath();
  ctx.arc(r * 0.65, -r * 1.15, spark, 0, Math.PI * 2);
  ctx.fillStyle = '#fb923c';
  ctx.fill();
  ctx.restore();
}

function drawSpiny(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.22) * r * 0.85, Math.sin(a - 0.22) * r * 0.85);
    ctx.lineTo(Math.cos(a) * (r + 7), Math.sin(a) * (r + 7));
    ctx.lineTo(Math.cos(a + 0.22) * r * 0.85, Math.sin(a + 0.22) * r * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-r * 0.35, -r * 0.15, r * 0.22, r * 0.28);
  ctx.fillRect(r * 0.13, -r * 0.15, r * 0.22, r * 0.28);
  ctx.restore();
}

export const MiniGamesArcadeExtra: React.FC<MiniGamePlayProps> = ({
  gameId,
  seed,
  durationSec,
  characterId,
  rivalCharacterId,
  lang,
  onLiveUpdate,
}) => {
  const ar = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hudScore, setHudScore] = useState(0);
  const [hudTime, setHudTime] = useState(durationSec);
  const [hudHint, setHudHint] = useState('');

  const keysRef = useRef<Record<string, boolean>>({});
  const pointerRef = useRef<{ down: boolean; x: number; y: number; justPressed: boolean }>({
    down: false,
    x: CANVAS_W / 2,
    y: CANVAS_H / 2,
    justPressed: false,
  });

  const onLiveUpdateRef = useRef(onLiveUpdate);
  onLiveUpdateRef.current = onLiveUpdate;

  const spec = MARIO_MINI_GAME_MAP[gameId] ?? MARIO_MINI_GAMES[0];
  const heroColor = PARTY_CHARACTER_MAP[characterId]?.primary ?? '#ef4444';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key) ||
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)
      ) {
        e.preventDefault();
      }
      if (!keysRef.current[e.code]) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          pointerRef.current.justPressed = true;
        }
      }
      keysRef.current[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    const onBlur = () => {
      keysRef.current = {};
      pointerRef.current.down = false;
      pointerRef.current.justPressed = false;
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setHudScore(0);
    setHudTime(durationSec);
    setHudHint('');
    keysRef.current = {};
    pointerRef.current.down = false;
    pointerRef.current.justPressed = false;

    const rng = mulberry32(seed || 9091);
    let score = 0;
    const pops: FloatingPop[] = [];
    const addScore = (delta: number, x: number, y: number, label?: string, color = '#fde047') => {
      score = Math.max(0, score + delta);
      pops.push({
        x,
        y,
        text: label ?? (delta > 0 ? `+${delta}` : `${delta}`),
        color: delta < 0 ? '#fb7185' : color,
        life: 0.9,
      });
    };

    // ==================== GAME-SPECIFIC STATE ====================
    // 1. trampoline_stars
    const trampPlayer = { x: CANVAS_W / 2, y: 260, vx: 0, vy: -220, invuln: 0 };
    const trampSprings = [
      { x: 130, y: 372, bounceAnim: 0 },
      { x: 360, y: 372, bounceAnim: 0 },
      { x: 590, y: 372, bounceAnim: 0 },
    ];
    const trampItems: Array<{ x: number; y: number; vx: number; kind: 'coin' | 'star' | 'spiny'; r: number }> = [];
    for (let i = 0; i < 9; i++) {
      const rVal = rng();
      trampItems.push({
        x: 70 + rng() * (CANVAS_W - 140),
        y: 65 + rng() * 195,
        vx: (rng() < 0.5 ? -1 : 1) * (45 + rng() * 65),
        kind: rVal < 0.24 ? 'star' : rVal < 0.72 ? 'coin' : 'spiny',
        r: rVal < 0.24 ? 17 : 14,
      });
    }

    // 2. piranha_garden
    const gardenHero = { x: CANVAS_W / 2, y: CANVAS_H / 2, invuln: 0 };
    const gardenPipes = [
      { x: 145, y: 120, phase: rng() * 6.28, cycle: 2.3 },
      { x: 360, y: 120, phase: rng() * 6.28, cycle: 2.0 },
      { x: 575, y: 120, phase: rng() * 6.28, cycle: 2.5 },
      { x: 145, y: 315, phase: rng() * 6.28, cycle: 2.2 },
      { x: 360, y: 315, phase: rng() * 6.28, cycle: 2.6 },
      { x: 575, y: 315, phase: rng() * 6.28, cycle: 2.1 },
    ];
    const gardenPickups: Array<{ x: number; y: number; kind: 'coin' | 'star' }> = [];
    const spawnGardenPickup = () => {
      for (let tries = 0; tries < 10; tries++) {
        const px = 60 + rng() * (CANVAS_W - 120);
        const py = 55 + rng() * (CANVAS_H - 110);
        const nearPipe = gardenPipes.some((p) => Math.hypot(p.x - px, p.y - py) < 52);
        if (!nearPipe || tries === 9) {
          gardenPickups.push({ x: px, y: py, kind: rng() < 0.22 ? 'star' : 'coin' });
          break;
        }
      }
    };
    for (let i = 0; i < 8; i++) spawnGardenPickup();

    // 3. sub_treasure_dive
    const sub = { x: 140, y: CANVAS_H / 2, vy: 0, invuln: 0 };
    const subEntities: Array<{
      x: number;
      y: number;
      vx: number;
      amp: number;
      phase: number;
      kind: 'pearl' | 'chest' | 'mine' | 'blooper';
      r: number;
    }> = [];
    let subSpawnTimer = 0;

    // 4. meteor_shield
    const shieldCore = { cx: CANVAS_W / 2, cy: CANVAS_H / 2, angle: -Math.PI / 2, arcHalf: 0.62, radius: 66 };
    const meteors: Array<{ x: number; y: number; vx: number; vy: number; kind: 'meteor' | 'star'; r: number }> = [];
    let meteorSpawn = 0;
    let meteorStreak = 0;

    // 5. mine_cart_jump
    const cart = { x: 150, y: 318, vy: 0, grounded: true, jumps: 0, invuln: 0 };
    const railItems: Array<{ x: number; y: number; kind: 'coin' | 'star' | 'gap' | 'bomb'; w: number }> = [];
    let railTimer = 0;
    let railScroll = 0;

    // 6. chain_chomp_dodge
    const chompHero = { x: CANVAS_W / 2, y: CANVAS_H / 2, invuln: 0 };
    const chomps = [
      { ax: 200, ay: 210, x: 200, y: 210, vx: 0, vy: 0, lungeCd: 0.7, maxLen: 155 },
      { ax: 520, ay: 210, x: 520, y: 210, vx: 0, vy: 0, lungeCd: 1.4, maxLen: 155 },
    ];
    const chompLoot: Array<{ x: number; y: number; kind: 'coin' | 'star' }> = [];
    for (let i = 0; i < 7; i++) {
      chompLoot.push({
        x: 75 + rng() * (CANVAS_W - 150),
        y: 65 + rng() * (CANVAS_H - 130),
        kind: rng() < 0.25 ? 'star' : 'coin',
      });
    }

    // 7. ufo_coin_beam
    const ufo = { x: CANVAS_W / 2, y: 82, beamOn: false, stun: 0 };
    const ufoGround: Array<{ x: number; y: number; vx: number; kind: 'coin' | 'star' | 'bomb'; lifted: boolean }> = [];
    for (let i = 0; i < 10; i++) {
      const rVal = rng();
      ufoGround.push({
        x: 60 + rng() * (CANVAS_W - 120),
        y: 356,
        vx: (rng() < 0.5 ? -1 : 1) * (35 + rng() * 55),
        kind: rVal < 0.22 ? 'star' : rVal < 0.72 ? 'coin' : 'bomb',
        lifted: false,
      });
    }

    // 8. ice_hockey_shell
    const hockeyPaddle = { x: CANVAS_W / 2, y: 368, w: 112, h: 16 };
    const hockeyRival = { x: CANVAS_W / 2, y: 52, w: 108, h: 16 };
    const hockeyPuck = { x: CANVAS_W / 2, y: 210, vx: 210, vy: 225, r: 16, rot: 0 };
    const hockeyTargets: Array<{ x: number; y: number; r: number; active: boolean; respawn: number }> = [
      { x: 185, y: 210, r: 18, active: true, respawn: 0 },
      { x: 535, y: 210, r: 18, active: true, respawn: 0 },
      { x: 360, y: 155, r: 18, active: true, respawn: 0 },
    ];

    // 9. vine_swing_jungle
    let vineScroll = 0;
    const vines: Array<{ anchorX: number; length: number; phase: number; speed: number }> = [];
    for (let i = 0; i < 8; i++) {
      vines.push({
        anchorX: 160 + i * 165,
        length: 165 + (i % 3) * 18,
        phase: rng() * Math.PI * 2,
        speed: 2.0 + (i % 2) * 0.35,
      });
    }
    const vineCoins: Array<{ x: number; y: number; kind: 'coin' | 'star'; taken: boolean }> = [];
    for (let i = 0; i < 18; i++) {
      vineCoins.push({
        x: 220 + i * 95,
        y: 120 + Math.sin(i * 1.1) * 75 + 65,
        kind: i % 4 === 3 ? 'star' : 'coin',
        taken: false,
      });
    }
    const jungleHero = {
      attachedIdx: 0,
      x: 160,
      y: 210,
      vx: 0,
      vy: 0,
      detachGrace: 0,
    };

    const startTime = performance.now();
    let prevTs = startTime;
    let lastHudAt = 0;
    let lastSyncAt = 0;
    let done = false;
    let rafId = 0;

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
      prevTs = ts;
      const elapsed = (ts - startTime) / 1000;
      const timeLeft = Math.max(0, durationSec - elapsed);
      const timeProgress = Math.min(100, Math.round((elapsed / durationSec) * 100));

      const k = keysRef.current;
      const ptr = pointerRef.current;
      const justTap = ptr.justPressed;
      ptr.justPressed = false;

      const moveLeft = k['ArrowLeft'] || k['KeyA'];
      const moveRight = k['ArrowRight'] || k['KeyD'];
      const moveUp = k['ArrowUp'] || k['KeyW'];
      const moveDown = k['ArrowDown'] || k['KeyS'];
      const actionHeld = k['Space'] || ptr.down;

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // ================================================================
      // 1. TRAMPOLINE STARS
      // ================================================================
      if (gameId === 'trampoline_stars') {
        const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        sky.addColorStop(0, '#0c4a6e');
        sky.addColorStop(0.65, '#38bdf8');
        sky.addColorStop(1, '#bae6fd');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Soft drifting clouds
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let i = 0; i < 4; i++) {
          const cx = ((i * 210 + elapsed * 24) % (CANVAS_W + 120)) - 60;
          const cy = 65 + (i % 2) * 58;
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
          ctx.arc(cx + 22, cy - 8, 28, 0, Math.PI * 2);
          ctx.arc(cx + 46, cy, 22, 0, Math.PI * 2);
          ctx.fill();
        }

        // Ground meadow strip
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, 386, CANVAS_W, 34);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(0, 382, CANVAS_W, 8);

        // Hero steering
        let dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
        if (ptr.down) {
          const dx = ptr.x - trampPlayer.x;
          if (Math.abs(dx) > 10) dir = Math.max(-1, Math.min(1, dx / 70));
        }
        trampPlayer.vx = dir * 320;
        trampPlayer.vy += 680 * dt;
        trampPlayer.x = Math.max(28, Math.min(CANVAS_W - 28, trampPlayer.x + trampPlayer.vx * dt));
        trampPlayer.y += trampPlayer.vy * dt;
        if (trampPlayer.invuln > 0) trampPlayer.invuln -= dt;

        // Bounce off trampolines or ground
        if (trampPlayer.y >= 354 && trampPlayer.vy > 0) {
          let onSpring = false;
          for (const sp of trampSprings) {
            if (Math.abs(trampPlayer.x - sp.x) < 58) {
              onSpring = true;
              sp.bounceAnim = 1;
              trampPlayer.vy = justTap || actionHeld ? -635 : -575;
              partyAudio.playJump();
              break;
            }
          }
          if (!onSpring) {
            trampPlayer.y = 354;
            trampPlayer.vy = -340;
          }
        }
        if (trampPlayer.y < 32) {
          trampPlayer.y = 32;
          trampPlayer.vy = Math.abs(trampPlayer.vy) * 0.4;
        }

        // Draw springs
        for (const sp of trampSprings) {
          sp.bounceAnim = Math.max(0, sp.bounceAnim - dt * 4);
          const squash = sp.bounceAnim * 9;
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(sp.x - 16, sp.y - 4 + squash, 32, 16 - squash);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(sp.x - 46, sp.y - 12 + squash, 92, 12);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(sp.x - 42, sp.y - 10 + squash, 84, 4);
        }

        // Update & draw aerial items
        for (const it of trampItems) {
          it.x += it.vx * dt;
          if (it.x < 35 || it.x > CANVAS_W - 35) it.vx *= -1;
          if (it.kind === 'star') drawStar(ctx, it.x, it.y, it.r, elapsed * 2.5);
          else if (it.kind === 'coin') drawCoin(ctx, it.x, it.y, it.r, elapsed);
          else drawSpiny(ctx, it.x, it.y, it.r);

          if (Math.hypot(trampPlayer.x - it.x, trampPlayer.y - it.y) < it.r + 22) {
            if (it.kind === 'spiny') {
              if (trampPlayer.invuln <= 0) {
                trampPlayer.invuln = 0.85;
                trampPlayer.vy = 220;
                partyAudio.playHit();
                addScore(-15, it.x, it.y);
              }
            } else {
              const pts = it.kind === 'star' ? 30 : 12;
              if (it.kind === 'star') partyAudio.playStar();
              else partyAudio.playCoin();
              addScore(pts, it.x, it.y);
              it.x = 55 + rng() * (CANVAS_W - 110);
              it.y = 55 + rng() * 190;
              it.vx = (rng() < 0.5 ? -1 : 1) * (55 + rng() * 75);
            }
          }
        }

        if (trampPlayer.invuln <= 0 || Math.floor(elapsed * 18) % 2 === 0) {
          drawHeroSprite(ctx, characterId, trampPlayer.x, trampPlayer.y, 44, trampPlayer.vx < -5 ? -1 : 1);
        }
      }

      // ================================================================
      // 2. PIRANHA GARDEN
      // ================================================================
      else if (gameId === 'piranha_garden') {
        // Lush checkered garden lawn
        const tile = 48;
        for (let r = 0; r < Math.ceil(CANVAS_H / tile); r++) {
          for (let c = 0; c < Math.ceil(CANVAS_W / tile); c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#15803d' : '#166534';
            ctx.fillRect(c * tile, r * tile, tile, tile);
          }
        }
        // Garden stone border
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, CANVAS_W - 10, CANVAS_H - 10);

        let dx = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
        let dy = (moveDown ? 1 : 0) - (moveUp ? 1 : 0);
        if (ptr.down) {
          const vx = ptr.x - gardenHero.x;
          const vy = ptr.y - gardenHero.y;
          const d = Math.hypot(vx, vy);
          if (d > 8) {
            dx = vx / d;
            dy = vy / d;
          }
        } else if (dx !== 0 && dy !== 0) {
          dx *= 0.707;
          dy *= 0.707;
        }
        gardenHero.x = Math.max(30, Math.min(CANVAS_W - 30, gardenHero.x + dx * 265 * dt));
        gardenHero.y = Math.max(30, Math.min(CANVAS_H - 30, gardenHero.y + dy * 265 * dt));
        if (gardenHero.invuln > 0) gardenHero.invuln -= dt;

        // Draw pickups
        for (let i = gardenPickups.length - 1; i >= 0; i--) {
          const p = gardenPickups[i];
          if (p.kind === 'star') drawStar(ctx, p.x, p.y, 16, elapsed * 2.8);
          else drawCoin(ctx, p.x, p.y, 13, elapsed);
          if (Math.hypot(gardenHero.x - p.x, gardenHero.y - p.y) < 28) {
            if (p.kind === 'star') {
              partyAudio.playStar();
              addScore(32, p.x, p.y);
            } else {
              partyAudio.playCoin();
              addScore(14, p.x, p.y);
            }
            gardenPickups.splice(i, 1);
            spawnGardenPickup();
          }
        }

        // Draw warp pipes + snapping Piranha Plants
        for (const pipe of gardenPipes) {
          const wave = Math.sin(elapsed * pipe.cycle + pipe.phase);
          const snapping = wave > 0.25;
          const extend = snapping ? Math.min(1, (wave - 0.25) / 0.55) : 0;

          // Pipe rim & shadow
          ctx.beginPath();
          ctx.arc(pipe.x, pipe.y, 29, 0, Math.PI * 2);
          ctx.fillStyle = '#14532d';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(pipe.x, pipe.y, 24, 0, Math.PI * 2);
          ctx.fillStyle = '#22c55e';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(pipe.x, pipe.y, 17, 0, Math.PI * 2);
          ctx.fillStyle = '#052e16';
          ctx.fill();

          if (extend > 0.05) {
            const headR = 14 + extend * 11;
            const py = pipe.y - extend * 18;
            // Warning ring
            ctx.beginPath();
            ctx.arc(pipe.x, py, headR + 5, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(248,113,113,0.55)';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Red spotted Piranha head
            ctx.beginPath();
            ctx.arc(pipe.x, py, headR, 0, Math.PI * 2);
            ctx.fillStyle = '#dc2626';
            ctx.fill();
            // White spots
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(pipe.x - headR * 0.4, py - headR * 0.25, 3.5, 0, Math.PI * 2);
            ctx.arc(pipe.x + headR * 0.42, py + headR * 0.15, 3.2, 0, Math.PI * 2);
            ctx.fill();
            // Chomp mouth
            ctx.fillStyle = '#fef2f2';
            ctx.fillRect(pipe.x - headR * 0.6, py - 2, headR * 1.2, 5);

            if (extend > 0.5 && gardenHero.invuln <= 0 && Math.hypot(gardenHero.x - pipe.x, gardenHero.y - py) < headR + 16) {
              gardenHero.invuln = 0.9;
              partyAudio.playHit();
              addScore(-20, gardenHero.x, gardenHero.y);
            }
          }
        }

        if (gardenHero.invuln <= 0 || Math.floor(elapsed * 18) % 2 === 0) {
          drawHeroSprite(ctx, characterId, gardenHero.x, gardenHero.y, 42, dx < -0.1 ? -1 : 1);
        }
      }

      // ================================================================
      // 3. SUB TREASURE DIVE
      // ================================================================
      else if (gameId === 'sub_treasure_dive') {
        const sea = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        sea.addColorStop(0, '#0284c7');
        sea.addColorStop(0.55, '#0369a1');
        sea.addColorStop(1, '#0c4a6e');
        ctx.fillStyle = sea;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Light shafts & bubbles
        ctx.fillStyle = 'rgba(186,230,253,0.08)';
        for (let i = 0; i < 5; i++) {
          const rx = ((i * 180 - elapsed * 35) % (CANVAS_W + 180) + CANVAS_W + 180) % (CANVAS_W + 180) - 80;
          ctx.beginPath();
          ctx.moveTo(rx, 0);
          ctx.lineTo(rx + 45, 0);
          ctx.lineTo(rx - 30, CANVAS_H);
          ctx.lineTo(rx - 75, CANVAS_H);
          ctx.closePath();
          ctx.fill();
        }
        // Sandy seabed
        ctx.fillStyle = '#d97706';
        ctx.fillRect(0, 392, CANVAS_W, 28);

        let dx = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
        let dy = (moveDown ? 1 : 0) - (moveUp ? 1 : 0);
        if (ptr.down) {
          const vx = ptr.x - sub.x;
          const vy = ptr.y - sub.y;
          const d = Math.hypot(vx, vy);
          if (d > 8) {
            dx = vx / d;
            dy = vy / d;
          }
        }
        sub.x = Math.max(52, Math.min(CANVAS_W - 80, sub.x + dx * 240 * dt));
        sub.y = Math.max(40, Math.min(365, sub.y + dy * 240 * dt));
        if (sub.invuln > 0) sub.invuln -= dt;

        subSpawnTimer -= dt;
        if (subSpawnTimer <= 0) {
          subSpawnTimer = 0.44;
          const r = rng();
          const kind = r < 0.2 ? 'chest' : r < 0.58 ? 'pearl' : r < 0.8 ? 'mine' : 'blooper';
          subEntities.push({
            x: CANVAS_W + 30,
            y: 48 + rng() * 320,
            vx: -(140 + rng() * 115),
            amp: kind === 'blooper' ? 52 : 12,
            phase: rng() * 6.28,
            kind,
            r: kind === 'chest' ? 18 : 15,
          });
        }

        for (let i = subEntities.length - 1; i >= 0; i--) {
          const e = subEntities[i];
          e.x += e.vx * dt;
          const ey = e.y + Math.sin(elapsed * 3.5 + e.phase) * e.amp;
          if (e.x < -45) {
            subEntities.splice(i, 1);
            continue;
          }

          if (e.kind === 'pearl') {
            ctx.beginPath();
            ctx.arc(e.x, ey, 12, 0, Math.PI * 2);
            ctx.fillStyle = '#e0f2fe';
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          } else if (e.kind === 'chest') {
            ctx.fillStyle = '#b45309';
            ctx.fillRect(e.x - 16, ey - 12, 32, 24);
            ctx.fillStyle = '#facc15';
            ctx.fillRect(e.x - 16, ey - 2, 32, 5);
            ctx.fillRect(e.x - 4, ey - 5, 8, 10);
          } else if (e.kind === 'mine') {
            drawSpiny(ctx, e.x, ey, 14);
          } else {
            // Blooper squid
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.moveTo(e.x, ey - 16);
            ctx.lineTo(e.x + 14, ey + 6);
            ctx.lineTo(e.x - 14, ey + 6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(e.x - 8, ey - 4, 16, 6);
          }

          if (Math.hypot(sub.x - e.x, sub.y - ey) < e.r + 24) {
            if (e.kind === 'mine' || e.kind === 'blooper') {
              if (sub.invuln <= 0) {
                sub.invuln = 0.85;
                partyAudio.playHit();
                addScore(-18, e.x, ey);
              }
            } else if (e.kind === 'chest') {
              partyAudio.playStar();
              addScore(35, e.x, ey);
            } else {
              partyAudio.playCoin();
              addScore(14, e.x, ey);
            }
            subEntities.splice(i, 1);
          }
        }

        // Draw yellow submarine with hero inside porthole
        if (sub.invuln <= 0 || Math.floor(elapsed * 18) % 2 === 0) {
          ctx.save();
          ctx.translate(sub.x, sub.y);
          // Propeller
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(-36, -3, 10, 6);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(-39, -11 + Math.sin(elapsed * 30) * 3, 4, 22);
          // Hull
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.ellipse(0, 0, 32, 20, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          // Periscope
          ctx.fillStyle = '#eab308';
          ctx.fillRect(-6, -28, 12, 12);
          // Glass cockpit
          ctx.beginPath();
          ctx.arc(8, 0, 14, 0, Math.PI * 2);
          ctx.fillStyle = '#38bdf8';
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.stroke();
          drawHeroSprite(ctx, characterId, 8, 2, 22, 1);
          ctx.restore();
        }
      }

      // ================================================================
      // 4. METEOR SHIELD
      // ================================================================
      else if (gameId === 'meteor_shield') {
        const space = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 20, CANVAS_W / 2, CANVAS_H / 2, 420);
        space.addColorStop(0, '#1e1b4b');
        space.addColorStop(1, '#020617');
        ctx.fillStyle = space;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Starfield
        ctx.fillStyle = '#e0f2fe';
        for (let i = 0; i < 36; i++) {
          const sx = (i * 197 + 41) % CANVAS_W;
          const sy = (i * 113 + 29) % CANVAS_H;
          ctx.fillRect(sx, sy, 2, 2);
        }

        if (ptr.down) {
          shieldCore.angle = Math.atan2(ptr.y - shieldCore.cy, ptr.x - shieldCore.cx);
        } else {
          const turn = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
          shieldCore.angle += turn * 4.4 * dt;
        }

        meteorSpawn -= dt;
        if (meteorSpawn <= 0) {
          meteorSpawn = Math.max(0.36, 0.72 - elapsed * 0.012);
          const ang = rng() * Math.PI * 2;
          const dist = 390;
          const speed = 135 + rng() * 90 + elapsed * 2.2;
          const isStar = rng() < 0.28;
          meteors.push({
            x: shieldCore.cx + Math.cos(ang) * dist,
            y: shieldCore.cy + Math.sin(ang) * dist,
            vx: -Math.cos(ang) * speed,
            vy: -Math.sin(ang) * speed,
            kind: isStar ? 'star' : 'meteor',
            r: isStar ? 15 : 14,
          });
        }

        // Core aura & hero
        ctx.beginPath();
        ctx.arc(shieldCore.cx, shieldCore.cy, shieldCore.radius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56,189,248,0.22)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Active shield arc
        ctx.beginPath();
        ctx.arc(
          shieldCore.cx,
          shieldCore.cy,
          shieldCore.radius,
          shieldCore.angle - shieldCore.arcHalf,
          shieldCore.angle + shieldCore.arcHalf
        );
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.strokeStyle = '#f0f9ff';
        ctx.lineWidth = 4;
        ctx.stroke();

        drawHeroSprite(ctx, characterId, shieldCore.cx, shieldCore.cy, 48, Math.cos(shieldCore.angle) < 0 ? -1 : 1);

        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          const dist = Math.hypot(m.x - shieldCore.cx, m.y - shieldCore.cy);
          const ang = Math.atan2(m.y - shieldCore.cy, m.x - shieldCore.cx);
          const diff = Math.abs(Math.atan2(Math.sin(ang - shieldCore.angle), Math.cos(ang - shieldCore.angle)));

          if (m.kind === 'star') {
            drawStar(ctx, m.x, m.y, m.r, elapsed * 4);
          } else {
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
            ctx.fillStyle = '#f97316';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r * 0.55, 0, Math.PI * 2);
            ctx.fillStyle = '#fef08a';
            ctx.fill();
          }

          // Shield hit
          if (dist <= shieldCore.radius + m.r && dist >= shieldCore.radius - 16 && diff <= shieldCore.arcHalf + 0.14) {
            if (m.kind === 'meteor') {
              meteorStreak += 1;
              partyAudio.playCoin();
              addScore(18, m.x, m.y, meteorStreak >= 4 ? '+18!' : '+18', '#38bdf8');
            } else {
              partyAudio.playStar();
              addScore(30, m.x, m.y);
            }
            meteors.splice(i, 1);
            continue;
          }

          // Core hit
          if (dist < 30) {
            if (m.kind === 'star') {
              partyAudio.playStar();
              addScore(30, m.x, m.y);
            } else {
              meteorStreak = 0;
              partyAudio.playHit();
              addScore(-20, shieldCore.cx, shieldCore.cy - 26);
            }
            meteors.splice(i, 1);
          }
        }
      }

      // ================================================================
      // 5. MINE CART JUMP
      // ================================================================
      else if (gameId === 'mine_cart_jump') {
        // Cavern backdrop
        const cave = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        cave.addColorStop(0, '#1c1917');
        cave.addColorStop(0.7, '#292524');
        cave.addColorStop(1, '#0c0a09');
        ctx.fillStyle = cave;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Glowing cave crystals
        const speed = 290 + elapsed * 6;
        railScroll = (railScroll + speed * dt) % 120;
        for (let i = 0; i < 8; i++) {
          const cx = ((i * 110 - railScroll * 0.6) % (CANVAS_W + 100) + CANVAS_W + 100) % (CANVAS_W + 100) - 40;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(250,204,21,0.25)';
          ctx.beginPath();
          ctx.moveTo(cx, 85);
          ctx.lineTo(cx + 12, 48);
          ctx.lineTo(cx + 24, 85);
          ctx.closePath();
          ctx.fill();
        }

        // Jump input (double jump supported!)
        if (justTap && cart.jumps < 2) {
          cart.vy = cart.jumps === 0 ? -490 : -420;
          cart.grounded = false;
          cart.jumps += 1;
          partyAudio.playJump();
        }
        cart.vy += 1260 * dt;
        cart.y += cart.vy * dt;
        if (cart.y >= 318) {
          cart.y = 318;
          cart.vy = 0;
          cart.grounded = true;
          cart.jumps = 0;
        }
        if (cart.invuln > 0) cart.invuln -= dt;

        // Track beams
        ctx.fillStyle = '#78350f';
        for (let x = -railScroll; x < CANVAS_W + 60; x += 40) {
          ctx.fillRect(x, 344, 14, 76);
        }
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(0, 338, CANVAS_W, 9);

        railTimer -= dt;
        if (railTimer <= 0) {
          railTimer = 0.62 + rng() * 0.36;
          const r = rng();
          if (r < 0.34) {
            railItems.push({ x: CANVAS_W + 30, y: 318, kind: 'bomb', w: 28 });
          } else if (r < 0.56) {
            railItems.push({ x: CANVAS_W + 30, y: 338, kind: 'gap', w: 72 });
            railItems.push({ x: CANVAS_W + 66, y: 218, kind: 'star', w: 24 });
          } else {
            for (let c = 0; c < 3; c++) {
              railItems.push({
                x: CANVAS_W + 30 + c * 36,
                y: r < 0.78 ? 225 : 295,
                kind: 'coin',
                w: 22,
              });
            }
          }
        }

        for (let i = railItems.length - 1; i >= 0; i--) {
          const it = railItems[i];
          it.x -= speed * dt;
          if (it.x < -90) {
            railItems.splice(i, 1);
            continue;
          }
          if (it.kind === 'gap') {
            ctx.fillStyle = '#0c0a09';
            ctx.fillRect(it.x, 336, it.w, 84);
            ctx.fillStyle = '#f97316';
            ctx.fillRect(it.x, 398, it.w, 22);
            if (
              cart.invuln <= 0 &&
              cart.y >= 312 &&
              cart.x > it.x + 8 &&
              cart.x < it.x + it.w - 8
            ) {
              cart.invuln = 0.85;
              cart.vy = -340;
              partyAudio.playHit();
              addScore(-20, cart.x, cart.y - 20);
            }
          } else if (it.kind === 'bomb') {
            drawBobOmb(ctx, it.x, it.y, 16, elapsed);
            if (cart.invuln <= 0 && Math.hypot(cart.x - it.x, cart.y - it.y) < 34) {
              cart.invuln = 0.85;
              partyAudio.playHit();
              addScore(-20, it.x, it.y);
              railItems.splice(i, 1);
            }
          } else if (it.kind === 'star') {
            drawStar(ctx, it.x, it.y, 17, elapsed * 3.5);
            if (Math.hypot(cart.x - it.x, cart.y - 12 - it.y) < 36) {
              partyAudio.playStar();
              addScore(32, it.x, it.y);
              railItems.splice(i, 1);
            }
          } else {
            drawCoin(ctx, it.x, it.y, 13, elapsed);
            if (Math.hypot(cart.x - it.x, cart.y - 12 - it.y) < 34) {
              partyAudio.playCoin();
              addScore(12, it.x, it.y);
              railItems.splice(i, 1);
            }
          }
        }

        // Draw mine cart + hero
        if (cart.invuln <= 0 || Math.floor(elapsed * 18) % 2 === 0) {
          drawHeroSprite(ctx, characterId, cart.x, cart.y - 18, 38, 1);
          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.moveTo(cart.x - 28, cart.y - 4);
          ctx.lineTo(cart.x + 28, cart.y - 4);
          ctx.lineTo(cart.x + 21, cart.y + 18);
          ctx.lineTo(cart.x - 21, cart.y + 18);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          // Wheels
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.arc(cart.x - 14, cart.y + 20, 7, 0, Math.PI * 2);
          ctx.arc(cart.x + 14, cart.y + 20, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ================================================================
      // 6. CHAIN CHOMP DODGE
      // ================================================================
      else if (gameId === 'chain_chomp_dodge') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        // Stone courtyard floor
        ctx.fillStyle = '#334155';
        ctx.fillRect(28, 24, CANVAS_W - 56, CANVAS_H - 48);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 4;
        ctx.strokeRect(28, 24, CANVAS_W - 56, CANVAS_H - 48);

        let dx = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
        let dy = (moveDown ? 1 : 0) - (moveUp ? 1 : 0);
        if (ptr.down) {
          const vx = ptr.x - chompHero.x;
          const vy = ptr.y - chompHero.y;
          const d = Math.hypot(vx, vy);
          if (d > 8) {
            dx = vx / d;
            dy = vy / d;
          }
        } else if (dx !== 0 && dy !== 0) {
          dx *= 0.707;
          dy *= 0.707;
        }
        chompHero.x = Math.max(46, Math.min(CANVAS_W - 46, chompHero.x + dx * 265 * dt));
        chompHero.y = Math.max(42, Math.min(CANVAS_H - 42, chompHero.y + dy * 265 * dt));
        if (chompHero.invuln > 0) chompHero.invuln -= dt;

        // Loot
        for (const item of chompLoot) {
          if (item.kind === 'star') drawStar(ctx, item.x, item.y, 16, elapsed * 3);
          else drawCoin(ctx, item.x, item.y, 13, elapsed);
          if (Math.hypot(chompHero.x - item.x, chompHero.y - item.y) < 28) {
            if (item.kind === 'star') {
              partyAudio.playStar();
              addScore(32, item.x, item.y);
            } else {
              partyAudio.playCoin();
              addScore(14, item.x, item.y);
            }
            item.x = 65 + rng() * (CANVAS_W - 130);
            item.y = 55 + rng() * (CANVAS_H - 110);
            item.kind = rng() < 0.25 ? 'star' : 'coin';
          }
        }

        // Chain Chomps AI & drawing
        for (const ch of chomps) {
          ch.lungeCd -= dt;
          if (ch.lungeCd <= 0) {
            ch.lungeCd = 1.15 + rng() * 0.75;
            const ang = Math.atan2(chompHero.y - ch.y, chompHero.x - ch.x);
            ch.vx = Math.cos(ang) * 340;
            ch.vy = Math.sin(ang) * 340;
          }
          ch.x += ch.vx * dt;
          ch.y += ch.vy * dt;
          ch.vx *= Math.pow(0.25, dt);
          ch.vy *= Math.pow(0.25, dt);
          const distFromPost = Math.hypot(ch.x - ch.ax, ch.y - ch.ay);
          if (distFromPost > ch.maxLen) {
            const ang = Math.atan2(ch.y - ch.ay, ch.x - ch.ax);
            ch.x = ch.ax + Math.cos(ang) * ch.maxLen;
            ch.y = ch.ay + Math.sin(ang) * ch.maxLen;
            ch.vx *= -0.5;
            ch.vy *= -0.5;
          }

          // Post + chain links
          ctx.fillStyle = '#92400e';
          ctx.beginPath();
          ctx.arc(ch.ax, ch.ay, 10, 0, Math.PI * 2);
          ctx.fill();
          for (let l = 1; l <= 5; l++) {
            const lx = ch.ax + ((ch.x - ch.ax) * l) / 6;
            const ly = ch.ay + ((ch.y - ch.ay) * l) / 6;
            ctx.beginPath();
            ctx.arc(lx, ly, 6, 0, Math.PI * 2);
            ctx.fillStyle = '#94a3b8';
            ctx.fill();
          }

          // Chomp head
          ctx.beginPath();
          ctx.arc(ch.x, ch.y, 24, 0, Math.PI * 2);
          ctx.fillStyle = '#0f172a';
          ctx.fill();
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          // Teeth & eyes
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ch.x - 8, ch.y - 7, 5, 0, Math.PI * 2);
          ctx.arc(ch.x + 8, ch.y - 7, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(ch.x - 9, ch.y - 9, 3, 4);
          ctx.fillRect(ch.x + 7, ch.y - 9, 3, 4);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(ch.x - 13, ch.y + 4, 26, 8);
          ctx.fillStyle = '#ffffff';
          for (let t = -10; t <= 8; t += 6) {
            ctx.fillRect(ch.x + t, ch.y + 4, 4, 4);
          }

          if (chompHero.invuln <= 0 && Math.hypot(chompHero.x - ch.x, chompHero.y - ch.y) < 38) {
            chompHero.invuln = 0.9;
            partyAudio.playHit();
            addScore(-22, chompHero.x, chompHero.y);
          }
        }

        if (chompHero.invuln <= 0 || Math.floor(elapsed * 18) % 2 === 0) {
          drawHeroSprite(ctx, characterId, chompHero.x, chompHero.y, 40, dx < -0.1 ? -1 : 1);
        }
      }

      // ================================================================
      // 7. UFO COIN BEAM
      // ================================================================
      else if (gameId === 'ufo_coin_beam') {
        const night = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        night.addColorStop(0, '#020617');
        night.addColorStop(0.72, '#1e1b4b');
        night.addColorStop(1, '#14532d');
        ctx.fillStyle = night;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, 366, CANVAS_W, 54);

        if (ufo.stun > 0) ufo.stun -= dt;
        let dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
        if (ptr.down) {
          const dx = ptr.x - ufo.x;
          if (Math.abs(dx) > 8) dir = Math.max(-1, Math.min(1, dx / 75));
        }
        if (ufo.stun <= 0) {
          ufo.x = Math.max(58, Math.min(CANVAS_W - 58, ufo.x + dir * 340 * dt));
        }
        ufo.beamOn = ufo.stun <= 0 && actionHeld;

        // Tractor beam
        if (ufo.beamOn) {
          const grad = ctx.createLinearGradient(ufo.x, ufo.y + 18, ufo.x, 370);
          grad.addColorStop(0, 'rgba(56,189,248,0.65)');
          grad.addColorStop(1, 'rgba(56,189,248,0.12)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(ufo.x - 18, ufo.y + 18);
          ctx.lineTo(ufo.x + 18, ufo.y + 18);
          ctx.lineTo(ufo.x + 62, 370);
          ctx.lineTo(ufo.x - 62, 370);
          ctx.closePath();
          ctx.fill();
        }

        // Ground items
        for (const item of ufoGround) {
          const inBeam = ufo.beamOn && Math.abs(item.x - ufo.x) < 48;
          if (inBeam) {
            item.lifted = true;
            item.y -= 255 * dt;
            item.x += (ufo.x - item.x) * 4 * dt;
          } else {
            item.lifted = false;
            item.y = Math.min(356, item.y + 210 * dt);
            item.x += item.vx * dt;
            if (item.x < 35 || item.x > CANVAS_W - 35) item.vx *= -1;
          }

          if (item.kind === 'star') drawStar(ctx, item.x, item.y, 16, elapsed * 3);
          else if (item.kind === 'coin') drawCoin(ctx, item.x, item.y, 13, elapsed);
          else drawBobOmb(ctx, item.x, item.y, 14, elapsed);

          if (item.y <= ufo.y + 24) {
            if (item.kind === 'bomb') {
              ufo.stun = 0.75;
              partyAudio.playHit();
              addScore(-22, ufo.x, ufo.y + 26);
            } else if (item.kind === 'star') {
              partyAudio.playStar();
              addScore(34, ufo.x, ufo.y + 26);
            } else {
              partyAudio.playCoin();
              addScore(14, ufo.x, ufo.y + 26);
            }
            const r = rng();
            item.x = 55 + rng() * (CANVAS_W - 110);
            item.y = 356;
            item.kind = r < 0.22 ? 'star' : r < 0.72 ? 'coin' : 'bomb';
            item.vx = (rng() < 0.5 ? -1 : 1) * (45 + rng() * 75);
          }
        }

        // Draw UFO saucer with hero inside glass dome
        ctx.save();
        ctx.translate(ufo.x, ufo.y);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, -6, 26, Math.PI, 0);
        ctx.fill();
        drawHeroSprite(ctx, characterId, 0, -10, 26, dir < -0.1 ? -1 : 1);
        ctx.fillStyle = ufo.stun > 0 ? '#ef4444' : '#cbd5e1';
        ctx.beginPath();
        ctx.ellipse(0, 6, 48, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Lights
        for (let l = -2; l <= 2; l++) {
          ctx.beginPath();
          ctx.arc(l * 16, 6, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = Math.floor(elapsed * 8 + l) % 2 === 0 ? '#facc15' : '#38bdf8';
          ctx.fill();
        }
        ctx.restore();
      }

      // ================================================================
      // 8. ICE HOCKEY SHELL
      // ================================================================
      else if (gameId === 'ice_hockey_shell') {
        const ice = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        ice.addColorStop(0, '#bae6fd');
        ice.addColorStop(0.5, '#e0f2fe');
        ice.addColorStop(1, '#bae6fd');
        ctx.fillStyle = ice;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Rink lines & goals
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 4;
        ctx.strokeRect(18, 14, CANVAS_W - 36, CANVAS_H - 28);
        ctx.beginPath();
        ctx.moveTo(18, CANVAS_H / 2);
        ctx.lineTo(CANVAS_W - 18, CANVAS_H / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(CANVAS_W / 2, CANVAS_H / 2, 54, 0, Math.PI * 2);
        ctx.stroke();

        // Top goal mouth (score zone)
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(CANVAS_W / 2 - 95, 10, 190, 10);
        // Bottom goal mouth
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(CANVAS_W / 2 - 95, CANVAS_H - 20, 190, 10);

        // Player paddle
        let dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
        if (ptr.down) {
          const dx = ptr.x - hockeyPaddle.x;
          if (Math.abs(dx) > 6) dir = Math.max(-1, Math.min(1, dx / 48));
        }
        hockeyPaddle.x = Math.max(
          26 + hockeyPaddle.w / 2,
          Math.min(CANVAS_W - 26 - hockeyPaddle.w / 2, hockeyPaddle.x + dir * 430 * dt)
        );

        // Rival goalie AI
        const rivalDiff = hockeyPuck.x - hockeyRival.x;
        hockeyRival.x += Math.max(-210, Math.min(210, rivalDiff * 3.1)) * dt;
        hockeyRival.x = Math.max(
          26 + hockeyRival.w / 2,
          Math.min(CANVAS_W - 26 - hockeyRival.w / 2, hockeyRival.x)
        );

        // Puck physics
        hockeyPuck.x += hockeyPuck.vx * dt;
        hockeyPuck.y += hockeyPuck.vy * dt;
        hockeyPuck.rot += 10 * dt;

        if (hockeyPuck.x < 34) {
          hockeyPuck.x = 34;
          hockeyPuck.vx = Math.abs(hockeyPuck.vx);
          partyAudio.playSelect();
        } else if (hockeyPuck.x > CANVAS_W - 34) {
          hockeyPuck.x = CANVAS_W - 34;
          hockeyPuck.vx = -Math.abs(hockeyPuck.vx);
          partyAudio.playSelect();
        }

        // Player hit
        if (
          hockeyPuck.vy > 0 &&
          hockeyPuck.y + hockeyPuck.r >= hockeyPaddle.y - hockeyPaddle.h / 2 &&
          hockeyPuck.y - hockeyPuck.r <= hockeyPaddle.y + hockeyPaddle.h / 2 &&
          Math.abs(hockeyPuck.x - hockeyPaddle.x) <= hockeyPaddle.w / 2 + hockeyPuck.r
        ) {
          const offset = (hockeyPuck.x - hockeyPaddle.x) / (hockeyPaddle.w / 2);
          hockeyPuck.vy = -Math.min(430, Math.abs(hockeyPuck.vy) * 1.04 + 12);
          hockeyPuck.vx = offset * 330 + (actionHeld ? offset * 90 : 0);
          partyAudio.playCoin();
          addScore(8, hockeyPuck.x, hockeyPaddle.y - 20);
        }

        // Rival hit
        if (
          hockeyPuck.vy < 0 &&
          hockeyPuck.y - hockeyPuck.r <= hockeyRival.y + hockeyRival.h / 2 &&
          hockeyPuck.y + hockeyPuck.r >= hockeyRival.y - hockeyRival.h / 2 &&
          Math.abs(hockeyPuck.x - hockeyRival.x) <= hockeyRival.w / 2 + hockeyPuck.r
        ) {
          const offset = (hockeyPuck.x - hockeyRival.x) / (hockeyRival.w / 2);
          hockeyPuck.vy = Math.abs(hockeyPuck.vy);
          hockeyPuck.vx = offset * 280;
          partyAudio.playSelect();
        }

        // Top/bottom goal or wall bounce
        if (hockeyPuck.y < 26) {
          if (Math.abs(hockeyPuck.x - CANVAS_W / 2) < 95) {
            partyAudio.playStar();
            addScore(45, CANVAS_W / 2, 70, ar ? 'هدف! +45' : 'GOAL! +45', '#15803d');
            hockeyPuck.x = CANVAS_W / 2;
            hockeyPuck.y = CANVAS_H / 2;
            hockeyPuck.vx = (rng() < 0.5 ? -1 : 1) * 190;
            hockeyPuck.vy = 225;
          } else {
            hockeyPuck.y = 26;
            hockeyPuck.vy = Math.abs(hockeyPuck.vy);
          }
        } else if (hockeyPuck.y > CANVAS_H - 26) {
          if (Math.abs(hockeyPuck.x - CANVAS_W / 2) < 95) {
            partyAudio.playHit();
            addScore(-18, CANVAS_W / 2, CANVAS_H - 65);
            hockeyPuck.x = CANVAS_W / 2;
            hockeyPuck.y = CANVAS_H / 2;
            hockeyPuck.vx = (rng() < 0.5 ? -1 : 1) * 180;
            hockeyPuck.vy = -210;
          } else {
            hockeyPuck.y = CANVAS_H - 26;
            hockeyPuck.vy = -Math.abs(hockeyPuck.vy);
          }
        }

        // Mid-ice bonus star targets
        for (const tgt of hockeyTargets) {
          if (!tgt.active) {
            tgt.respawn -= dt;
            if (tgt.respawn <= 0) tgt.active = true;
            continue;
          }
          drawStar(ctx, tgt.x, tgt.y, tgt.r, elapsed * 3);
          if (Math.hypot(hockeyPuck.x - tgt.x, hockeyPuck.y - tgt.y) < tgt.r + hockeyPuck.r) {
            tgt.active = false;
            tgt.respawn = 4.2;
            partyAudio.playStar();
            addScore(22, tgt.x, tgt.y);
          }
        }

        // Draw rival & player paddles
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(hockeyRival.x - hockeyRival.w / 2, hockeyRival.y - hockeyRival.h / 2, hockeyRival.w, hockeyRival.h);
        if (rivalCharacterId) {
          drawHeroSprite(ctx, rivalCharacterId, hockeyRival.x, hockeyRival.y - 6, 26, 1);
        }

        ctx.fillStyle = heroColor;
        ctx.fillRect(hockeyPaddle.x - hockeyPaddle.w / 2, hockeyPaddle.y - hockeyPaddle.h / 2, hockeyPaddle.w, hockeyPaddle.h);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(hockeyPaddle.x - hockeyPaddle.w / 2, hockeyPaddle.y - hockeyPaddle.h / 2, hockeyPaddle.w, hockeyPaddle.h);
        drawHeroSprite(ctx, characterId, hockeyPaddle.x, hockeyPaddle.y + 8, 28, dir < -0.1 ? -1 : 1);

        // Draw green Koopa shell puck
        ctx.save();
        ctx.translate(hockeyPuck.x, hockeyPuck.y);
        ctx.rotate(hockeyPuck.rot);
        ctx.beginPath();
        ctx.arc(0, 0, hockeyPuck.r, 0, Math.PI * 2);
        ctx.fillStyle = '#16a34a';
        ctx.fill();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#bbf7d0';
        ctx.fillRect(-5, -5, 10, 10);
        ctx.restore();
      }

      // ================================================================
      // 9. VINE SWING JUNGLE
      // ================================================================
      else if (gameId === 'vine_swing_jungle') {
        const jungle = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        jungle.addColorStop(0, '#064e3b');
        jungle.addColorStop(0.65, '#15803d');
        jungle.addColorStop(1, '#0284c7');
        ctx.fillStyle = jungle;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Canopy leaves at top & river at bottom
        ctx.fillStyle = '#052e16';
        ctx.fillRect(0, 0, CANVAS_W, 34);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(0, 384, CANVAS_W, 36);

        if (jungleHero.detachGrace > 0) jungleHero.detachGrace -= dt;

        // Compute current vine tip positions in world coords
        const getVineTip = (v: (typeof vines)[number]) => {
          const ang = Math.sin(elapsed * v.speed + v.phase) * 0.72;
          return {
            x: v.anchorX + Math.sin(ang) * v.length,
            y: 26 + Math.cos(ang) * v.length,
            vx: Math.cos(ang) * Math.cos(elapsed * v.speed + v.phase) * 0.72 * v.speed * v.length,
          };
        };

        if (jungleHero.attachedIdx !== -1) {
          const v = vines[jungleHero.attachedIdx];
          const tip = getVineTip(v);
          jungleHero.x = tip.x;
          jungleHero.y = tip.y;
          if (justTap) {
            jungleHero.attachedIdx = -1;
            jungleHero.detachGrace = 0.22;
            jungleHero.vx = Math.max(210, tip.vx + 220);
            jungleHero.vy = -310;
            partyAudio.playJump();
          }
        } else {
          const airSteer = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
          jungleHero.vx += airSteer * 180 * dt;
          jungleHero.vy += 820 * dt;
          jungleHero.x += jungleHero.vx * dt;
          jungleHero.y += jungleHero.vy * dt;

          // Grab next vine if close
          if (jungleHero.detachGrace <= 0) {
            for (let i = 0; i < vines.length; i++) {
              const tip = getVineTip(vines[i]);
              if (Math.hypot(jungleHero.x - tip.x, jungleHero.y - tip.y) < 42) {
                jungleHero.attachedIdx = i;
                partyAudio.playSelect();
                addScore(10, tip.x - vineScroll, tip.y);
                break;
              }
            }
          }

          // Fell into river -> respawn on nearest ahead vine
          if (jungleHero.y > 395) {
            partyAudio.playHit();
            addScore(-15, Math.min(CANVAS_W - 60, Math.max(60, jungleHero.x - vineScroll)), 355);
            let bestIdx = 0;
            let bestDist = Infinity;
            for (let i = 0; i < vines.length; i++) {
              const d = Math.abs(vines[i].anchorX - jungleHero.x);
              if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
              }
            }
            jungleHero.attachedIdx = bestIdx;
            jungleHero.vx = 0;
            jungleHero.vy = 0;
          }
        }

        // Camera follows hero smoothly
        const targetScroll = Math.max(0, jungleHero.x - 210);
        vineScroll += (targetScroll - vineScroll) * Math.min(1, dt * 6);

        // Recycle vines & coins endlessly ahead
        const maxVineX = Math.max(...vines.map((v) => v.anchorX));
        for (const v of vines) {
          if (v.anchorX < vineScroll - 140) {
            v.anchorX = maxVineX + 165;
          }
        }
        const maxCoinX = Math.max(...vineCoins.map((c) => c.x));
        for (const c of vineCoins) {
          if (c.x < vineScroll - 80) {
            c.x = maxCoinX + 95;
            c.y = 110 + rng() * 170;
            c.taken = false;
          }
        }

        // Draw vines
        for (let i = 0; i < vines.length; i++) {
          const v = vines[i];
          const tip = getVineTip(v);
          const ax = v.anchorX - vineScroll;
          const tx = tip.x - vineScroll;
          ctx.strokeStyle = i === jungleHero.attachedIdx ? '#86efac' : '#4ade80';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(ax, 26);
          ctx.lineTo(tx, tip.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(tx, tip.y, 9, 0, Math.PI * 2);
          ctx.fillStyle = '#fde047';
          ctx.fill();
        }

        // Draw & collect coins
        for (const c of vineCoins) {
          if (c.taken) continue;
          const sx = c.x - vineScroll;
          if (sx < -30 || sx > CANVAS_W + 30) continue;
          if (c.kind === 'star') drawStar(ctx, sx, c.y, 16, elapsed * 3);
          else drawCoin(ctx, sx, c.y, 13, elapsed);
          if (Math.hypot(jungleHero.x - c.x, jungleHero.y - c.y) < 34) {
            c.taken = true;
            if (c.kind === 'star') {
              partyAudio.playStar();
              addScore(30, sx, c.y);
            } else {
              partyAudio.playCoin();
              addScore(14, sx, c.y);
            }
          }
        }

        drawHeroSprite(ctx, characterId, jungleHero.x - vineScroll, jungleHero.y, 42, 1);
      }

      // Floating score popups
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        p.y -= 42 * dt;
        p.life -= dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(p.text, p.x + 2, p.y + 2);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
        if (p.life <= 0) pops.splice(i, 1);
      }

      if (ts - lastHudAt > 90) {
        lastHudAt = ts;
        setHudScore(score);
        setHudTime(Math.ceil(timeLeft));
      }

      if (ts - lastSyncAt > 360 || timeLeft <= 0) {
        lastSyncAt = ts;
        const isFinished = timeLeft <= 0;
        onLiveUpdateRef.current(score, isFinished ? 100 : timeProgress, isFinished);
        if (isFinished) {
          done = true;
          return;
        }
      }

      if (!done) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [gameId, seed, durationSec, characterId, rivalCharacterId, heroColor, ar]);

  const mapPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const is4Way =
    gameId === 'piranha_garden' ||
    gameId === 'sub_treasure_dive' ||
    gameId === 'chain_chomp_dodge';

  const actionLabel =
    gameId === 'ufo_coin_beam'
      ? ar
        ? 'شعاع الجذب!'
        : 'BEAM!'
      : gameId === 'vine_swing_jungle'
      ? ar
        ? 'اقفز للحبل!'
        : 'LAUNCH!'
      : ar
      ? 'قفز / حركة!'
      : 'JUMP / ACTION!';

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="w-full max-w-[740px] flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/90 border border-white/15">
        <div className="flex items-center gap-3">
          <span className="font-bold text-amber-300 text-sm sm:text-base">
            {ar ? spec.nameAr : spec.nameEn}
          </span>
          {hudHint && (
            <span className="text-xs sm:text-sm font-bold text-white bg-slate-800 px-2.5 py-0.5 rounded-md">
              {hudHint}
            </span>
          )}
        </div>
        <div className="flex items-center gap-4 font-mono tabular-nums text-sm sm:text-base">
          <span className="text-amber-300 font-extrabold">{hudScore} pts</span>
          <span className="text-cyan-300 font-bold">{hudTime}s</span>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        onPointerDown={(e) => {
          const p = mapPointer(e);
          pointerRef.current = { down: true, x: p.x, y: p.y, justPressed: true };
        }}
        onPointerMove={(e) => {
          const p = mapPointer(e);
          pointerRef.current.x = p.x;
          pointerRef.current.y = p.y;
        }}
        onPointerUp={() => {
          pointerRef.current.down = false;
        }}
        onPointerLeave={() => {
          pointerRef.current.down = false;
        }}
        onPointerCancel={() => {
          pointerRef.current.down = false;
        }}
        className="w-full max-w-[740px] aspect-[720/420] rounded-2xl border-2 border-amber-400/50 shadow-2xl touch-none select-none cursor-crosshair bg-slate-950"
      />

      <div className="w-full max-w-[740px] rounded-xl bg-slate-900/90 border border-white/15 px-3 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
        <div dir="ltr" className="flex items-center gap-2">
          {is4Way ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                aria-label="Up"
                onPointerDown={(e) => {
                  e.preventDefault();
                  keysRef.current.ArrowUp = true;
                }}
                onPointerUp={() => {
                  keysRef.current.ArrowUp = false;
                }}
                onPointerLeave={() => {
                  keysRef.current.ArrowUp = false;
                }}
                onPointerCancel={() => {
                  keysRef.current.ArrowUp = false;
                }}
                className="w-11 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-amber-400 active:text-slate-950 text-white border border-white/15 flex items-center justify-center touch-none select-none cursor-pointer"
              >
                <ArrowGlyphSvg dir="up" size={18} />
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Left"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    keysRef.current.ArrowLeft = true;
                  }}
                  onPointerUp={() => {
                    keysRef.current.ArrowLeft = false;
                  }}
                  onPointerLeave={() => {
                    keysRef.current.ArrowLeft = false;
                  }}
                  onPointerCancel={() => {
                    keysRef.current.ArrowLeft = false;
                  }}
                  className="w-11 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-amber-400 active:text-slate-950 text-white border border-white/15 flex items-center justify-center touch-none select-none cursor-pointer"
                >
                  <ArrowGlyphSvg dir="left" size={18} />
                </button>
                <button
                  type="button"
                  aria-label="Down"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    keysRef.current.ArrowDown = true;
                  }}
                  onPointerUp={() => {
                    keysRef.current.ArrowDown = false;
                  }}
                  onPointerLeave={() => {
                    keysRef.current.ArrowDown = false;
                  }}
                  onPointerCancel={() => {
                    keysRef.current.ArrowDown = false;
                  }}
                  className="w-11 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-amber-400 active:text-slate-950 text-white border border-white/15 flex items-center justify-center touch-none select-none cursor-pointer"
                >
                  <ArrowGlyphSvg dir="down" size={18} />
                </button>
                <button
                  type="button"
                  aria-label="Right"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    keysRef.current.ArrowRight = true;
                  }}
                  onPointerUp={() => {
                    keysRef.current.ArrowRight = false;
                  }}
                  onPointerLeave={() => {
                    keysRef.current.ArrowRight = false;
                  }}
                  onPointerCancel={() => {
                    keysRef.current.ArrowRight = false;
                  }}
                  className="w-11 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-amber-400 active:text-slate-950 text-white border border-white/15 flex items-center justify-center touch-none select-none cursor-pointer"
                >
                  <ArrowGlyphSvg dir="right" size={18} />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  keysRef.current.ArrowLeft = true;
                }}
                onPointerUp={() => {
                  keysRef.current.ArrowLeft = false;
                }}
                onPointerLeave={() => {
                  keysRef.current.ArrowLeft = false;
                }}
                onPointerCancel={() => {
                  keysRef.current.ArrowLeft = false;
                }}
                className="w-12 h-11 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-amber-400 active:text-slate-950 text-white border border-white/15 flex items-center justify-center touch-none select-none cursor-pointer"
              >
                <ArrowGlyphSvg dir="left" size={20} />
              </button>
              <button
                type="button"
                aria-label="Right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  keysRef.current.ArrowRight = true;
                }}
                onPointerUp={() => {
                  keysRef.current.ArrowRight = false;
                }}
                onPointerLeave={() => {
                  keysRef.current.ArrowRight = false;
                }}
                onPointerCancel={() => {
                  keysRef.current.ArrowRight = false;
                }}
                className="w-12 h-11 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-amber-400 active:text-slate-950 text-white border border-white/15 flex items-center justify-center touch-none select-none cursor-pointer"
              >
                <ArrowGlyphSvg dir="right" size={20} />
              </button>
            </div>
          )}
        </div>

        <span className="hidden sm:inline text-slate-300 font-semibold">
          {ar ? spec.controlsAr : spec.controlsEn}
        </span>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            keysRef.current.Space = true;
            pointerRef.current.justPressed = true;
          }}
          onPointerUp={() => {
            keysRef.current.Space = false;
          }}
          onPointerLeave={() => {
            keysRef.current.Space = false;
          }}
          onPointerCancel={() => {
            keysRef.current.Space = false;
          }}
          className="h-11 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-xs sm:text-sm touch-none select-none cursor-pointer shadow-md"
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
};
