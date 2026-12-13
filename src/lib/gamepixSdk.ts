// Safe wrapper around the official GamePix JavaScript SDK v3 (window.GamePix).
// Docs: https://partners.gamepix.com/sdk/doc/javascript
//
// - Every call is a no-op unless this is the GamePix build (VITE_TARGET=gamepix) AND the SDK
//   script actually loaded, so local/dev runs and the normal Vercel build are unaffected.
// - Ads resolve { success: boolean; message?: string }. Rewards are granted ONLY on success: true.
// - Pause/resume: the SDK calls our 'pause'/'resume' handlers around every ad (and when the
//   GamePix Player needs it). We suspend every Web Audio context + HTML media element the game
//   created and broadcast window events so gameplay pauses; on resume we only restart audio that
//   *we* suspended, so the player's own music/SFX mute settings are respected.
import { IS_GAMEPIX } from '../gamepix/target';

export type GamePixAdResult = { success: boolean; message?: string };

type GamePixSdk = {
  lifecycle?: {
    loading?: (percentage: number) => unknown;
    loaded?: () => Promise<unknown>;
    gameStart?: () => unknown;
  };
  events?: { on?: (name: string, cb: () => void) => unknown };
  ads?: {
    interstitial?: () => Promise<GamePixAdResult>;
    reward?: () => Promise<GamePixAdResult>;
  };
  // legacy aliases (still supported by the SDK)
  loading?: (percentage: number) => unknown;
  loaded?: () => Promise<unknown>;
  interstitialAd?: () => Promise<GamePixAdResult>;
  rewardAd?: () => Promise<GamePixAdResult>;
  addEventListener?: (name: string, cb: () => void) => unknown;
  happyMoment?: (type?: string) => unknown;
  sadMoment?: (type?: string) => unknown;
  updateScore?: (score: number) => unknown;
  updateLevel?: (level: number) => unknown;
  lang?: () => string;
};

declare global {
  interface Window {
    GamePix?: GamePixSdk;
    GamePixConfig?: { lifecycle?: 'manual' | 'auto' };
  }
}

/** Window events the game listens to (gameplay pause/resume during ads / player overlays). */
export const GAMEPIX_PAUSE_EVENT = 'gamepix:pause';
export const GAMEPIX_RESUME_EVENT = 'gamepix:resume';

/** Minimum gap between two interstitials, and before the first one after gameplay starts. */
export const INTERSTITIAL_COOLDOWN_MS = 90_000;
export const FIRST_INTERSTITIAL_DELAY_MS = 60_000;

function sdk(): GamePixSdk | null {
  if (!IS_GAMEPIX || typeof window === 'undefined') return null;
  return window.GamePix ?? null;
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

// ── Audio tracking ──────────────────────────────────────────────────────────────────────
const audioContexts = new Set<AudioContext>();
const suspendedByUs = new Set<AudioContext>();
const mediaElements = new Set<HTMLMediaElement>();
const mediaPausedByUs = new Set<HTMLMediaElement>();
let audioPatched = false;

function patchAudio(): void {
  if (audioPatched || typeof window === 'undefined') return;
  audioPatched = true;
  const w = window as unknown as Record<string, unknown>;
  for (const key of ['AudioContext', 'webkitAudioContext']) {
    const Orig = w[key] as (new (...args: unknown[]) => AudioContext) | undefined;
    if (typeof Orig !== 'function') continue;
    const Tracked = class extends (Orig as new (...args: unknown[]) => AudioContext) {
      constructor(...args: unknown[]) {
        super(...args);
        audioContexts.add(this);
        // Created while an ad / pause is active → keep it silent until resume.
        if (pausedNow && this.state === 'running') {
          suspendedByUs.add(this);
          this.suspend().catch(() => undefined);
        }
      }
    };
    try {
      w[key] = Tracked;
    } catch {
      // read-only in some environments; ignore
    }
  }
  if (typeof HTMLMediaElement !== 'undefined') {
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      mediaElements.add(this);
      if (pausedNow) {
        mediaPausedByUs.add(this);
        return Promise.resolve();
      }
      return origPlay.call(this);
    };
  }
}

let pausedNow = false;
let pauseCount = 0;
let resumeCount = 0;

function suspendAllAudio(): void {
  audioContexts.forEach((ctx) => {
    if (ctx.state === 'closed') {
      audioContexts.delete(ctx);
      return;
    }
    if (ctx.state === 'running') {
      suspendedByUs.add(ctx);
      ctx.suspend().catch(() => undefined);
    }
  });
  mediaElements.forEach((el) => {
    if (!el.paused) {
      mediaPausedByUs.add(el);
      safe(() => el.pause(), undefined);
    }
  });
}

function resumeOurAudio(): void {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  suspendedByUs.forEach((ctx) => {
    if (ctx.state === 'suspended') ctx.resume().catch(() => undefined);
  });
  suspendedByUs.clear();
  mediaPausedByUs.forEach((el) => {
    if (el.isConnected || el.currentSrc) void el.play().catch(() => undefined);
  });
  mediaPausedByUs.clear();
}

/** Idempotent pause: mutes all game audio and asks gameplay to pause. */
export function pauseGame(): void {
  if (pausedNow) return;
  pausedNow = true;
  pauseCount += 1;
  suspendAllAudio();
  window.dispatchEvent(new Event(GAMEPIX_PAUSE_EVENT));
}

/** Idempotent resume: restores only the audio we muted and lets gameplay continue. */
export function resumeGame(): void {
  if (!pausedNow) return;
  pausedNow = false;
  resumeCount += 1;
  resumeOurAudio();
  window.dispatchEvent(new Event(GAMEPIX_RESUME_EVENT));
}

export function isGamePixPaused(): boolean {
  return pausedNow;
}

// ── Lifecycle ────────────────────────────────────────────────────────────────────────────
let initialized = false;
let loadedPromise: Promise<void> | null = null;
let gameStartedAt = 0;
let lastAdAt = 0;
let adInFlight = false;

/** Call once, before the React app renders (main.tsx). */
export function initGamePix(): void {
  if (!IS_GAMEPIX || initialized || typeof window === 'undefined') return;
  initialized = true;
  patchAudio();
  const g = sdk();
  if (g) {
    const on = (name: string, cb: () => void) =>
      safe(() => {
        if (g.events?.on) g.events.on(name, cb);
        else g.addEventListener?.(name, cb);
      }, undefined);
    on('pause', pauseGame);
    on('resume', resumeGame);
  }
  // Browser / phone call / tab switch: always silence audio (submission rule "Automatic Pause").
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') suspendAllAudio();
    else if (!pausedNow) resumeOurAudio();
  });
  window.addEventListener('pagehide', suspendAllAudio);
  reportLoading(10);
}

export function reportLoading(percentage: number): void {
  const g = sdk();
  if (!g) return;
  const p = Math.max(0, Math.min(100, Math.round(percentage)));
  safe(() => (g.lifecycle?.loading ? g.lifecycle.loading(p) : g.loading?.(p)), undefined);
}

/** Tells the GamePix Player the game can be shown. Safe to call many times. */
export function markLoaded(): Promise<void> {
  if (loadedPromise) return loadedPromise;
  const g = sdk();
  if (!g) {
    loadedPromise = Promise.resolve();
    return loadedPromise;
  }
  reportLoading(100);
  loadedPromise = (async () => {
    try {
      if (g.lifecycle?.loaded) await g.lifecycle.loaded();
      else if (g.loaded) await g.loaded();
    } catch {
      // never block the game
    }
  })();
  return loadedPromise;
}

/** Real gameplay began (first stage / mini-game started). Sent once by the SDK. */
export function gameStart(): void {
  if (!gameStartedAt) gameStartedAt = Date.now();
  const g = sdk();
  if (!g) return;
  void markLoaded().then(() => safe(() => g.lifecycle?.gameStart?.(), undefined));
}

// ── Gameplay signals ─────────────────────────────────────────────────────────────────────
function afterLoaded(fn: (g: GamePixSdk) => void): void {
  const g = sdk();
  if (!g) return;
  void markLoaded().then(() => safe(() => fn(g), undefined));
}

export function updateScore(score: number): void {
  if (!Number.isFinite(score)) return;
  afterLoaded((g) => g.updateScore?.(Math.max(0, Math.floor(score))));
}

export function updateLevel(level: number): void {
  if (!Number.isFinite(level)) return;
  afterLoaded((g) => g.updateLevel?.(Math.max(1, Math.floor(level))));
}

export function happyMoment(type: string): void {
  afterLoaded((g) => g.happyMoment?.(type));
}

export function sadMoment(type: string): void {
  afterLoaded((g) => g.sadMoment?.(type));
}

/** ISO 639-1 language from the GamePix Player ('en' default), or null outside GamePix. */
export function playerLang(): string | null {
  const g = sdk();
  if (!g?.lang) return null;
  return safe(() => g.lang!(), null);
}

// ── Ads ──────────────────────────────────────────────────────────────────────────────────
const NO_SDK: GamePixAdResult = { success: false, message: 'GamePix SDK not available' };

/** True when a natural-break interstitial is allowed right now (cooldown, not mid-ad). */
export function canShowInterstitial(now: number = Date.now()): boolean {
  if (!sdk() || adInFlight || !gameStartedAt) return false;
  if (now - gameStartedAt < FIRST_INTERSTITIAL_DELAY_MS) return false;
  if (lastAdAt && now - lastAdAt < INTERSTITIAL_COOLDOWN_MS) return false;
  return true;
}

/**
 * Interstitial at a natural break only (stage over, victory, back to the hub). Never on a timer.
 * Skipped silently during the cooldown. The SDK pauses/resumes the game around the ad.
 */
export async function maybeShowInterstitial(_reason: string): Promise<GamePixAdResult> {
  if (!canShowInterstitial()) return { success: false, message: 'cooldown' };
  const g = sdk();
  if (!g) return NO_SDK;
  adInFlight = true;
  lastAdAt = Date.now();
  try {
    await markLoaded();
    const call = g.ads?.interstitial ?? g.interstitialAd;
    if (!call) return NO_SDK;
    const res = await call.call(g.ads?.interstitial ? g.ads : g);
    return res && typeof res === 'object' ? res : { success: false };
  } catch {
    return { success: false, message: 'error' };
  } finally {
    adInFlight = false;
    resumeGame(); // in case the SDK resolved without a resume callback
  }
}

/** Whether a rewarded ad button should be offered at all (GamePix build with SDK present). */
export function rewardedAdsAvailable(): boolean {
  return sdk() !== null;
}

/**
 * Rewarded ad after an explicit player click. Resolves true ONLY when the SDK reports
 * { success: true } — the caller grants the reward only then.
 */
export async function showRewardedAd(): Promise<boolean> {
  const g = sdk();
  if (!g || adInFlight) return false;
  adInFlight = true;
  try {
    await markLoaded();
    const call = g.ads?.reward ?? g.rewardAd;
    if (!call) return false;
    const res = await call.call(g.ads?.reward ? g.ads : g);
    lastAdAt = Date.now();
    return Boolean(res && typeof res === 'object' && res.success === true);
  } catch {
    return false;
  } finally {
    adInFlight = false;
    resumeGame();
  }
}

/** Debug counters (used by the automated browser check). */
export function gamePixDebugState(): { paused: boolean; pauseCount: number; resumeCount: number; contexts: number } {
  return { paused: pausedNow, pauseCount, resumeCount, contexts: audioContexts.size };
}
