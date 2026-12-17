import './gamepix/boot';
import { lazy, Suspense } from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AuthGate } from './authGate/AuthGate';
import { IS_GAMEPIX } from './gamepix/target';
import { markLoaded, reportLoading } from './lib/gamepixSdk';
import { installViewportFit } from './viewportFit';

// Short iframes (GamePix previews, landscape phones): scale the design
// stage to fill the frame so no screen is clipped. No-op when tall enough.
installViewportFit();

// Private dashboard lives at /stats and is not linked from the game.
// It is lazy-loaded so the game bundle never includes Firebase.
const StatsPage = lazy(() => import('./stats/StatsPage'));
const isStatsRoute = !IS_GAMEPIX && /^\/stats\/?$/.test(window.location.pathname);

createRoot(document.getElementById('root')!).render(
  isStatsRoute ? (
    <Suspense fallback={null}>
      <StatsPage />
    </Suspense>
  ) : (
    // Mandatory Google sign-in comes first; the game only renders after login.
    <AuthGate>
      <App />
    </AuthGate>
  )
);

// GamePix build: the app shell is mounted → tell the GamePix Player the game can be shown.
if (IS_GAMEPIX) {
  reportLoading(80);
  requestAnimationFrame(() => {
    void markLoaded();
  });
}
