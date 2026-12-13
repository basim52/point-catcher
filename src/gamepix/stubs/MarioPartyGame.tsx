// GamePix build only (aliased in vite.config.ts): Mario Party is not shipped to GamePix
// (Firebase online play + Nintendo-style names). Its hub card is hidden, so these never render.
import type React from 'react';

export const MarioPartyGame: React.FC<Record<string, unknown>> = () => null;
export const MarioPartyPreviewArt: React.FC = () => null;
