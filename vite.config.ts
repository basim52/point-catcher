import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

// GamePix build: VITE_TARGET=gamepix (npm run build:gamepix).
// - relative asset paths (base './') so the zip works inside the GamePix player iframe;
// - Firebase-backed modules are swapped for local stubs so NO Firebase / Google SDK code ships;
// - the official GamePix SDK <script> is injected into index.html (only in this mode).
// Normal builds keep base '/', the sign-in gate and stats, so Vercel is unchanged.
const isGamePix = process.env.VITE_TARGET === 'gamepix';
const GAMEPIX_SDK_URL = 'https://integration.gamepix.com/sdk/v3/gamepix.sdk.js';
const GAMEPIX_STUBS: Record<string, string> = {
  'src/marioParty/MarioPartyGame': 'src/gamepix/stubs/MarioPartyGame.tsx',
  'src/authGate/AuthGate': 'src/gamepix/stubs/AuthGate.tsx',
  'src/stats/StatsPage': 'src/gamepix/stubs/StatsPage.tsx',
  'src/stats/InGameStats': 'src/gamepix/stubs/InGameStats.tsx',
  'src/stats/PublicStatsModal': 'src/gamepix/stubs/PublicStatsModal.tsx',
};

function gamePixPlugin(): Plugin {
  return {
    name: 'gamepix-target',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer || !source.startsWith('.')) return null;
      const abs = path.resolve(path.dirname(importer), source).replace(/\.(tsx?|jsx?)$/, '');
      const rel = path.relative(__dirname, abs).split(path.sep).join('/');
      const stub = GAMEPIX_STUBS[rel];
      return stub ? path.resolve(__dirname, stub) : null;
    },
    transformIndexHtml() {
      return [
        {tag: 'script', children: "window.GamePixConfig = { lifecycle: 'manual' };", injectTo: 'head-prepend'},
        // inline empty favicon: no stray /favicon.ico request (404) inside the GamePix player
        {tag: 'link', attrs: {rel: 'icon', href: 'data:,'}, injectTo: 'head'},
        {tag: 'script', attrs: {src: GAMEPIX_SDK_URL}, injectTo: 'head'},
      ];
    },
  };
}

export default defineConfig(() => {
  return {
    base: isGamePix ? './' : '/',
    plugins: [
      ...(isGamePix ? [gamePixPlugin()] : []),
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          // GamePix build has no root-relative /src/assets URLs and writes to dist-gamepix/.
          if (error || isGamePix) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
