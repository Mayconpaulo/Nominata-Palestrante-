import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  hidden?: boolean;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({hidden = false}) => {
  const isOnline = useOnlineStatus();

  if (isOnline || hidden) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-lg border border-[#c69f5d]/30 bg-[#1c090a]/95 px-3 py-2 text-xs font-medium text-[#f4ede4] shadow-lg backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#dfb978]" aria-hidden="true" />
      <span>Modo offline ativo</span>
    </div>
  );
};
