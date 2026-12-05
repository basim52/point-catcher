# itch.io build

`bun run build:itch` → `dist-itch/` + `point-catcher-itch.zip` (index.html at zip root, relative paths, 15 files).

`VITE_TARGET=itch` only. Normal builds (Vercel) are unchanged: base `/`, mandatory Google sign-in gate, stats on.

What the itch build changes (all behind `IS_ITCH` from `src/itch.ts`):
- No sign-in gate (Firebase Google popup cannot work inside itch's cross-origin iframe).
- Analytics: no config, `canSendAnalytics()` false → zero Firebase/Firestore network traffic; admin stats entry disabled.
- Mario Party: no Firebase connection test / auth listener; online sign-in button hidden. The Nintendo-themed
  «Mario Party» card is hidden by default (trademark risk for a listing); build with `VITE_ITCH_KEEP_MARIO=1` to keep the solo-vs-bot mode.
- Hub counters say 15 instead of 16 games when the Mario card is hidden.
