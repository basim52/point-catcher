// GamePix build only (aliased in vite.config.ts): no Google/Firebase sign-in inside the GamePix
// player iframe — the game opens directly.
import type React from 'react';

export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => <>{children}</>;
