import Dexie from 'dexie';

// Create IndexedDB database for offline storage
export const db = new Dexie('DisasterCommDB');

db.version(1).stores({
  // SOS alerts pending sync
  sosAlerts: '++id, offlineId, status, syncStatus, createdAt',
  // Messages pending sync
  messages: '++id, offlineId, recipientId, syncStatus, createdAt',
  // Cached server data
  cachedAlerts: 'id, status, severity, createdAt',
  cachedMessages: 'id, senderId, recipientId, createdAt',
  // Sync metadata
  syncMeta: 'key'
});

// SOS Alert operations
export const sosAlertOps = {
  async create(alert) {
    const offlineId = crypto.randomUUID();
    const record = {
      ...alert,
      offlineId,
      syncStatus: 'pending',
      createdAt: new Date().toISOString()
    };
    await db.sosAlerts.add(record);
    return { ...record, offlineId };
  },

  async getPending() {
    return db.sosAlerts.where('syncStatus').equals('pending').toArray();
  },

  async markSynced(offlineId, serverId) {
    await db.sosAlerts.where('offlineId').equals(offlineId).modify({
      syncStatus: 'synced',
      serverId,
      syncedAt: new Date().toISOString()
    });
  },

  async getAll() {
    return db.sosAlerts.orderBy('createdAt').reverse().toArray();
  }
};

// Message operations
export const messageOps = {
  async create(message) {
    const offlineId = crypto.randomUUID();
    const record = {
      ...message,
      offlineId,
      syncStatus: 'pending',
      createdAt: new Date().toISOString()
    };
    await db.messages.add(record);
    return { ...record, offlineId };
  },

  async getPending() {
    return db.messages.where('syncStatus').equals('pending').toArray();
  },

  async markSynced(offlineId, serverId) {
    await db.messages.where('offlineId').equals(offlineId).modify({
      syncStatus: 'synced',
      serverId,
      syncedAt: new Date().toISOString()
    });
  },

  async getAll() {
    return db.messages.orderBy('createdAt').reverse().toArray();
  }
};

// Sync metadata operations
export const syncMetaOps = {
  async getLastSync() {
    const record = await db.syncMeta.get('lastSync');
    return record?.value || null;
  },

  async setLastSync(timestamp) {
    await db.syncMeta.put({ key: 'lastSync', value: timestamp });
  },

  async getOfflineSince() {
    const record = await db.syncMeta.get('offlineSince');
    return record?.value || null;
  },

  async setOfflineSince(timestamp) {
    await db.syncMeta.put({ key: 'offlineSince', value: timestamp });
  },

  async clearOfflineSince() {
    await db.syncMeta.delete('offlineSince');
  }
};

// Cache operations for server data
export const cacheOps = {
  async cacheAlerts(alerts) {
    await db.cachedAlerts.bulkPut(alerts);
  },

  async getCachedAlerts() {
    return db.cachedAlerts.orderBy('createdAt').reverse().toArray();
  },

  async cacheMessages(messages) {
    await db.cachedMessages.bulkPut(messages);
  },

  async getCachedMessages() {
    return db.cachedMessages.orderBy('createdAt').reverse().toArray();
  }
};

export default db;
