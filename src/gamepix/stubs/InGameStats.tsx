// GamePix build only (aliased in vite.config.ts): no admin stats entry (it needs Google/Firebase).
import type React from 'react';
import type { ReactNode } from 'react';

export const StatsAdminButton: React.FC<{ className?: string }> = () => null;
export const AdminLongPressTitle: React.FC<{ className?: string; children: ReactNode }> = ({
  className = '',
  children,
}) => <span className={`inline-block select-none ${className}`}>{children}</span>;
export const StatsOverlayHost: React.FC = () => null;
