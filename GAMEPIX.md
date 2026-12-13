# GamePix build (monetized)

`npm run build:gamepix` → `dist-gamepix/` + `point-catcher-gamepix.zip` (index.html at the zip root, relative paths).
Set `GAMEPIX_ZIP_OUT=/path/file.zip` to also copy the zip. `VITE_TARGET=gamepix` only — the normal (Vercel) build is unchanged.

SDK: official GamePix JS SDK v3 (`https://integration.gamepix.com/sdk/v3/gamepix.sdk.js`) with `GamePixConfig = { lifecycle: 'manual' }`,
wrapped in `src/lib/gamepixSdk.ts` (no-op outside the GamePix build / without the SDK).

- Lifecycle: `lifecycle.loading()` → `loaded()` after mount; `gameStart()` on the first stage / mini-game.
- Pause/resume handlers (`events.on('pause'|'resume')`): suspend every Web Audio context + media element, pause running gameplay; resume only what we paused. Tab hide also mutes audio.
- Interstitial (`ads.interstitial()`): only at natural breaks (Game Over, stage Victory, back to the mini-games hub), ≥60 s after gameplay start and ≥90 s between ads. Never on a timer.
- Rewarded (`ads.reward()`): optional button on Game Over (+1 life of the current world) and on Victory (×2 coins earned). Reward granted only on `{ success: true }`.
- Signals: `updateScore`, `updateLevel`, `happyMoment('level_complete'|'high_score'|'reward_*')`, `sadMoment('game_over')`.

Compliance (checked by `scripts/gamepix-package.mjs`, which fails the build otherwise): no Google sign-in gate, no Firebase/Firestore code or URLs,
no public/admin stats, no external links/analytics/ads, no root-relative paths. Mario Party (Firebase online + Nintendo names) is not shipped (hub shows 15 games).
Default language is English until the player picks Arabic.
