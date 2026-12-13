// GamePix build mode (VITE_TARGET=gamepix → `npm run build:gamepix`).
// GamePix hosts HTML5 games inside its own player iframe and forbids external links,
// external analytics, external ads and any third-party SDK except GamePix / Xsolla.
// In this mode: no Google sign-in gate, no Firebase (stats/analytics/online), no public/admin
// stats screens, and the Nintendo-themed «Mario Party» card is hidden. Monetization goes
// through the GamePix SDK only (see src/lib/gamepixSdk.ts).
// Normal (Vercel) builds never set VITE_TARGET=gamepix, so this is always `false` there and
// every gamepix-only branch is dropped from the normal bundle.
export const IS_GAMEPIX: boolean = import.meta.env.VITE_TARGET === 'gamepix';

/** Mario Party (Firebase online + Nintendo names) is never shipped to GamePix. */
export const GAMEPIX_HIDE_MARIO: boolean = IS_GAMEPIX;

/** Number of mini-games listed in the arcade hub (16 normally, 15 without the Mario card). */
export const HUB_GAME_COUNT: number = GAMEPIX_HIDE_MARIO ? 15 : 16;
