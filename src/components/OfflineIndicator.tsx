import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { LangCode, t } from '../utils/i18n';

interface OfflineIndicatorProps {
  lang?: LangCode;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ lang = 'uz' }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>{t('offlineBadge', lang)}</span>
    </div>
  );
};
