import { useState, useEffect, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, sosAlertOps, messageOps, syncMetaOps } from '../db/indexedDB';
import { useNetworkStatus } from './useNetworkStatus';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export function useOfflineQueue() {
  const { isOnline } = useNetworkStatus();
  const [syncing, setSyncing] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState(null);

  // Live queries for pending items
  const pendingSOS = useLiveQuery(() => sosAlertOps.getPending(), []);
  const pendingMessages = useLiveQuery(() => messageOps.getPending(), []);

  const pendingCount = (pendingSOS?.length || 0) + (pendingMessages?.length || 0);

  // Add SOS alert to offline queue
  const queueSOSAlert = useCallback(async (alert) => {
    const record = await sosAlertOps.create(alert);

    // Try to sync immediately if online
    if (isOnline) {
      await syncNow();
    }

    return record;
  }, [isOnline]);

  // Add message to offline queue
  const queueMessage = useCallback(async (message) => {
    const record = await messageOps.create(message);

    // Try to sync immediately if online
    if (isOnline) {
      await syncNow();
    }

    return record;
  }, [isOnline]);

  // Sync all pending data with server
  const syncNow = useCallback(async () => {
    if (syncing || !isOnline) return { success: false, reason: 'offline' };

    setSyncing(true);

    try {
      const pendingSosAlerts = await sosAlertOps.getPending();
      const pendingMsgs = await messageOps.getPending();
      const lastSync = await syncMetaOps.getLastSync();

      if (pendingSosAlerts.length === 0 && pendingMsgs.length === 0) {
        setSyncing(false);
        return { success: true, synced: 0 };
      }

      const response = await fetch(`${API_URL}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sos_alerts: pendingSosAlerts.map(a => ({
            latitude: a.latitude,
            longitude: a.longitude,
            message: a.message,
            severity: a.severity || 'medium',
            offline_id: a.offlineId
          })),
          messages: pendingMsgs.map(m => ({
            recipient_id: m.recipientId,
            content: m.content,
            message_type: m.messageType || 'text',
            offline_id: m.offlineId
          })),
          last_sync: lastSync
        })
      });

      if (!response.ok) {
        throw new Error('Sync failed');
      }

      const result = await response.json();

      // Mark items as synced
      for (const synced of result.synced_sos_alerts || []) {
        if (synced.offline_id) {
          await sosAlertOps.markSynced(synced.offline_id, synced.id);
        }
      }

      for (const synced of result.synced_messages || []) {
        if (synced.offline_id) {
          await messageOps.markSynced(synced.offline_id, synced.id);
        }
      }

      // Update last sync timestamp
      await syncMetaOps.setLastSync(result.sync_timestamp);

      const syncResult = {
        success: true,
        synced: (result.synced_sos_alerts?.length || 0) + (result.synced_messages?.length || 0),
        received: (result.new_sos_alerts?.length || 0) + (result.new_messages?.length || 0)
      };

      setLastSyncResult(syncResult);
      setSyncing(false);

      return syncResult;
    } catch (error) {
      console.error('Sync error:', error);
      setSyncing(false);
      setLastSyncResult({ success: false, error: error.message });
      return { success: false, error: error.message };
    }
  }, [isOnline, syncing]);

  // Auto-sync when coming back online
  useEffect(() => {
    if (isOnline && pendingCount > 0) {
      syncNow();
    }
  }, [isOnline]);

  // Register for Background Sync if supported
  useEffect(() => {
    if ('serviceWorker' in navigator && 'sync' in window.SyncManager) {
      navigator.serviceWorker.ready.then((registration) => {
        // Register background sync
        registration.sync.register('disaster-comm-sync').catch((err) => {
          console.log('Background sync registration failed:', err);
        });
      });
    }
  }, []);

  return {
    queueSOSAlert,
    queueMessage,
    syncNow,
    syncing,
    pendingCount,
    pendingSOS: pendingSOS || [],
    pendingMessages: pendingMessages || [],
    lastSyncResult
  };
}

export default useOfflineQueue;
