import { useState, useEffect, useCallback } from 'react';
import { syncMetaOps } from '../db/indexedDB';

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineDuration, setOfflineDuration] = useState(0);

  const updateOnlineStatus = useCallback(async () => {
    const online = navigator.onLine;
    setIsOnline(online);

    if (online) {
      // Clear offline timestamp when back online
      await syncMetaOps.clearOfflineSince();
      setOfflineDuration(0);
    } else {
      // Record when we went offline
      const existingOfflineSince = await syncMetaOps.getOfflineSince();
      if (!existingOfflineSince) {
        await syncMetaOps.setOfflineSince(new Date().toISOString());
      }
    }
  }, []);

  useEffect(() => {
    // Initial check
    updateOnlineStatus();

    // Listen for online/offline events
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    // Check offline duration periodically
    const interval = setInterval(async () => {
      if (!navigator.onLine) {
        const offlineSince = await syncMetaOps.getOfflineSince();
        if (offlineSince) {
          const duration = (Date.now() - new Date(offlineSince).getTime()) / 1000 / 60;
          setOfflineDuration(Math.round(duration));
        }
      }
    }, 30000); // Check every 30 seconds

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
      clearInterval(interval);
    };
  }, [updateOnlineStatus]);

  return { isOnline, offlineDuration };
}

export default useNetworkStatus;
