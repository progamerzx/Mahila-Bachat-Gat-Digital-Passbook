import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { db } from '../db/dexie.js';
import { syncNow } from '../db/syncEngine.js';
import { formatNum, useI18n } from '../i18n/index.jsx';

export default function CloudSyncButton() {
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

  const title = !isOnline
    ? t('sync.offline')
    : pendingCount > 0
    ? t('sync.pending', { count: formatNum(pendingCount, lang) })
    : t('sync.online');

  return (
    <button
      type="button"
      onClick={handleSync}
      disabled={!isOnline || syncing}
      title={title}
      aria-label={title}
      className={`relative rounded-xl backdrop-blur-xs border p-1.5 transition-all duration-200 active:scale-95 ${
        !isOnline
          ? 'bg-[#FEF3C7]/20 border-[#F59E0B]/60 text-[#FEF3C7]'
          : 'bg-white/15 hover:bg-white/25 active:bg-[#115E59] border-white/25 text-white'
      }`}
    >
      {syncing ? (
        <RefreshCw className="w-4 h-4 animate-spin" />
      ) : !isOnline ? (
        <CloudOff className="w-4 h-4 text-[#F59E0B]" />
      ) : (
        <Cloud className="w-4 h-4" />
      )}

      {pendingCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F59E0B] text-[#0F172A] text-[10px] font-extrabold flex items-center justify-center shadow-xs">
          {formatNum(pendingCount, lang)}
        </span>
      )}
    </button>
  );
}
