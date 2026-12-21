/**
 * Lightweight IndexedDB offline scan queue for PWA resilience.
 * Stores product photo blobs + cost prices when `navigator.onLine` is false
 * and syncs them automatically when the device reconnects.
 */

const DB_NAME = 'bazaarscan-offline';
const STORE_NAME = 'pending-scans';
const DB_VERSION = 1;

export interface OfflineScanItem {
  id: string;
  phone: string;
  costPrice: number;
  blob: Blob;
  filename: string;
  mimeType: string;
  createdAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineScan(item: Omit<OfflineScanItem, 'id' | 'createdAt'>): Promise<OfflineScanItem> {
  const db = await openDb();
  const record: OfflineScanItem = {
    ...item,
    id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return record;
}

export async function listOfflineScans(): Promise<OfflineScanItem[]> {
  try {
    const db = await openDb();
    const items = await new Promise<OfflineScanItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(req.result as OfflineScanItem[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch {
    return [];
  }
}

export async function removeOfflineScan(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
