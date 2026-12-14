import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { db } from '../db/dexie.js';
import { syncNow } from '../db/syncEngine.js';
import { formatNum, useI18n } from '../i18n/index.jsx';

export default function SyncStatusBar() {
  const { t, lang } = useI18n();
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [syncing, setSyncing] = useState(false);

  const pendingCount = useLiveQuery(() => db.sync_queue.where('status').equals('pending').count(), [], 0);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      handleSync();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleSync = async () => {
    if (!navigator.onLine || syncing) return;
    setSyncing(true);
    try {
      await syncNow();
    } catch {
      // Pending count remains visible
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      className={`flex items-center justify-between px-4 py-2 text-xs font-semibold transition-colors duration-200 ${
        !isOnline
          ? 'bg-[#FEF3C7] text-[#92400E] border-b border-amber-300'
          : pendingCount > 0
          ? 'bg-[#CCFBF1] text-[#115E59] border-b border-teal-300'
          : 'bg-[#115E59] text-white'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {!isOnline ? (
          <CloudOff className="w-4 h-4 shrink-0 text-[#F59E0B]" />
        ) : (
          <Cloud className="w-4 h-4 shrink-0 text-[#CCFBF1]" />
        )}
        <span className="truncate">
          {!isOnline
            ? t('sync.offline')
            : pendingCount > 0
            ? t('sync.pending', { count: formatNum(pendingCount, lang) })
            : t('sync.online')}
        </span>
      </div>

      {isOnline && (
        <button
          type="button"
          onClick={handleSync}
          disabled={syncing}
          className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/25 px-3 py-1 text-[11px] font-bold transition-all active:scale-95 shrink-0"
        >
          <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? t('sync.syncing') : t('sync.syncNow')}
        </button>
      )}
    </div>
  );
}
