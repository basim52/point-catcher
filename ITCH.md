# itch.io build

`bun run build:itch` → `dist-itch/` + `point-catcher-itch.zip` (index.html at zip root, relative paths, 15 files).

`VITE_TARGET=itch` only. Normal builds (Vercel) are unchanged: base `/`, mandatory Google sign-in gate, stats on.

What the itch build changes (all behind `IS_ITCH` from `src/itch.ts`):
- No sign-in gate (Firebase Google popup cannot work inside itch's cross-origin iframe).
- Analytics: no config, `canSendAnalytics()` false → zero Firebase/Firestore network traffic; admin stats entry disabled.
- Mario Party: no Firebase connection test / auth listener; online sign-in button hidden. The Nintendo-themed
  «Mario Party» card is hidden by default (trademark risk for a listing); build with `VITE_ITCH_KEEP_MARIO=1` to keep the solo-vs-bot mode.
- Hub counters say 15 instead of 16 games when the Mario card is hidden.

## Phone landscape / tablets (scaled shell)
`scripts/itch-shell.mjs` (run by `build:itch`) renames the built page to `app.html` and writes a tiny `index.html` shell that
hosts it in a full-size iframe. When the viewport is shorter than 480 css px (phone landscape: 844x390, 915x412, 740x360)
the game is rendered at a 480 px design height and scaled uniformly (scale = height/480), so headers, HUD, dialogs
(including the «ابدأ اللعب» button that was cut off), and touch buttons all stay visible with no scrolling. Taller viewports are
unscaled (iframe 100%x100%). The shell follows `resize`/`orientationchange`, so rotating mid-session works.
Vercel/default builds do not use the shell.
