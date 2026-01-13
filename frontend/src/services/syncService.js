import { sosAlertOps, messageOps, syncMetaOps, cacheOps } from '../db/indexedDB';
import api from './api';

class SyncService {
  constructor() {
    this.syncing = false;
    this.listeners = new Set();
  }

  // Add listener for sync events
  addListener(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  // Notify all listeners
  notify(event) {
    this.listeners.forEach(cb => cb(event));
  }

  // Full sync with server
  async performSync() {
    if (this.syncing) {
      return { success: false, reason: 'sync_in_progress' };
    }

    if (!navigator.onLine) {
      return { success: false, reason: 'offline' };
    }

    this.syncing = true;
    this.notify({ type: 'sync_start' });

    try {
      // Get pending items
      const pendingSOS = await sosAlertOps.getPending();
      const pendingMessages = await messageOps.getPending();
      const lastSync = await syncMetaOps.getLastSync();

      // Send sync request
      const result = await api.sync({
        sos_alerts: pendingSOS.map(a => ({
          latitude: a.latitude,
          longitude: a.longitude,
          message: a.message,
          severity: a.severity || 'medium',
          offline_id: a.offlineId
        })),
        messages: pendingMessages.map(m => ({
          recipient_id: m.recipientId,
          content: m.content,
          message_type: m.messageType || 'text',
          offline_id: m.offlineId
        })),
        last_sync: lastSync
      });

      // Mark synced items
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

      // Cache new data from server
      if (result.new_sos_alerts?.length) {
        await cacheOps.cacheAlerts(result.new_sos_alerts);
      }

      if (result.new_messages?.length) {
        await cacheOps.cacheMessages(result.new_messages);
      }

      // Update sync timestamp
      await syncMetaOps.setLastSync(result.sync_timestamp);

      const syncResult = {
        success: true,
        uploaded: {
          sos: result.synced_sos_alerts?.length || 0,
          messages: result.synced_messages?.length || 0
        },
        downloaded: {
          sos: result.new_sos_alerts?.length || 0,
          messages: result.new_messages?.length || 0
        }
      };

      this.notify({ type: 'sync_complete', result: syncResult });
      this.syncing = false;

      return syncResult;
    } catch (error) {
      console.error('Sync error:', error);
      this.notify({ type: 'sync_error', error: error.message });
      this.syncing = false;
      return { success: false, error: error.message };
    }
  }

  // Lightweight heartbeat
  async sendHeartbeat(location) {
    if (!navigator.onLine) return;

    try {
      await api.heartbeat({
        latitude: location?.latitude,
        longitude: location?.longitude
      });
    } catch (error) {
      console.log('Heartbeat failed:', error.message);
    }
  }

  // Start periodic sync
  startPeriodicSync(intervalMs = 60000) {
    this.stopPeriodicSync();

    this.syncInterval = setInterval(() => {
      if (navigator.onLine) {
        this.performSync();
      }
    }, intervalMs);

    return () => this.stopPeriodicSync();
  }

  // Stop periodic sync
  stopPeriodicSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }
}

export const syncService = new SyncService();
export default syncService;
