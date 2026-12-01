/** IndexedDB-backed vault store. Browser-only. */
import type { VaultData, VaultStore } from '@dictationledger/core';

const DB_NAME = 'dictationledger';
const STORE = 'vault';
const KEY = 'data';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class IndexedDBVaultStore implements VaultStore {
  async load(): Promise<VaultData> {
    const db = await openDb();
    try {
      return await new Promise<VaultData>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(KEY);
        req.onsuccess = () => resolve(req.result ?? { transcripts: [], tasks: [] });
        req.onerror = () => reject(req.error);
      });
    } finally { db.close(); }
  }

  async save(data: VaultData): Promise<void> {
    const db = await openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(data, KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally { db.close(); }
  }
}
