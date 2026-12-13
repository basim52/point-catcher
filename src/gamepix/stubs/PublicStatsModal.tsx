// GamePix build only (aliased in vite.config.ts): public stats read Firestore, which is an
// external service — not allowed on GamePix. Its buttons are hidden too.
import type React from 'react';

export interface PublicStatsModalProps {
  onClose: () => void;
}
export const PublicStatsModal: React.FC<PublicStatsModalProps> = () => null;
export default PublicStatsModal;
