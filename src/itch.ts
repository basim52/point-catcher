// itch.io build mode (VITE_TARGET=itch).
// itch.io serves HTML5 games from an iframe on a different origin, where Firebase
// Google popup sign-in cannot work. In this mode the mandatory sign-in gate is skipped,
// online-only features are hidden, and every Firebase stats write is a no-op.
// Normal (Vercel) builds never set VITE_TARGET, so this is always `false` there.
export const IS_ITCH: boolean = import.meta.env.VITE_TARGET === 'itch';

// Nintendo-themed «Mario Party» mini-game (names like Mario/Bowser/Koopa/Toad) is hidden in the
// itch.io build by default, to avoid a trademark takedown of a commercial listing.
// Set VITE_ITCH_KEEP_MARIO=1 at build time to keep it (solo-vs-bot only; online is off on itch).
export const ITCH_HIDE_MARIO: boolean = IS_ITCH && import.meta.env.VITE_ITCH_KEEP_MARIO !== '1';
/** Number of mini-games listed in the arcade hub (16 normally, 15 without the Mario card). */
export const HUB_GAME_COUNT: number = ITCH_HIDE_MARIO ? 15 : 16;
