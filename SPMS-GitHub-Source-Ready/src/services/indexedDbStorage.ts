/**
 * IndexedDB storage utility for large media, uncompressed photographs, and state backups.
 * Prevents localStorage QuotaExceededError while retaining pristine photo quality.
 */

const DB_NAME = 'spms_media_db';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photos';
const STORE_BACKUPS = 'backups';

// In-memory cache for fast synchronous access
const memoryCache = new Map<string, string>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function getDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }

  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
            db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_BACKUPS)) {
            db.createObjectStore(STORE_BACKUPS, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = (e) => {
          console.warn('SPMS IndexedDB open error:', e);
          resolve(null);
        };
      } catch (err) {
        console.warn('SPMS IndexedDB init failed:', err);
        resolve(null);
      }
    });
  }

  return dbPromise;
}

/**
 * Save photo data URL to IndexedDB and in-memory cache
 */
export async function savePhotoToIndexedDb(photoId: string, url: string): Promise<void> {
  if (!photoId || !url) return;
  memoryCache.set(photoId, url);

  const db = await getDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const store = tx.objectStore(STORE_PHOTOS);
    store.put({ id: photoId, url, updatedAt: new Date().toISOString() });
  } catch (err) {
    console.warn('SPMS IndexedDB put photo error:', err);
  }
}

/**
 * Get photo data URL by photoId from memory cache or IndexedDB
 */
export async function getPhotoFromIndexedDb(photoId: string): Promise<string | null> {
  if (!photoId) return null;
  if (memoryCache.has(photoId)) {
    return memoryCache.get(photoId)!;
  }

  const db = await getDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const store = tx.objectStore(STORE_PHOTOS);
      const req = store.get(photoId);
      req.onsuccess = () => {
        if (req.result && req.result.url) {
          memoryCache.set(photoId, req.result.url);
          resolve(req.result.url);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Get all cached photo data URLs mapped by photoId
 */
export async function getAllPhotosFromIndexedDb(): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  memoryCache.forEach((val, key) => {
    map[key] = val;
  });

  const db = await getDb();
  if (!db) return map;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const store = tx.objectStore(STORE_PHOTOS);
      const req = store.getAll();
      req.onsuccess = () => {
        if (Array.isArray(req.result)) {
          req.result.forEach((item: { id: string; url: string }) => {
            if (item && item.id && item.url) {
              map[item.id] = item.url;
              memoryCache.set(item.id, item.url);
            }
          });
        }
        resolve(map);
      };
      req.onerror = () => resolve(map);
    } catch {
      resolve(map);
    }
  });
}

/**
 * Save full state backup to IndexedDB
 */
export async function saveStateBackupToIndexedDb(state: unknown): Promise<void> {
  const db = await getDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_BACKUPS, 'readwrite');
    const store = tx.objectStore(STORE_BACKUPS);
    store.put({ key: 'spms_full_state', data: state, updatedAt: new Date().toISOString() });
  } catch (err) {
    console.warn('SPMS IndexedDB saveStateBackup error:', err);
  }
}

/**
 * Retrieve full state backup from IndexedDB if localStorage was cleared
 */
export async function getStateBackupFromIndexedDb(): Promise<unknown | null> {
  const db = await getDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BACKUPS, 'readonly');
      const store = tx.objectStore(STORE_BACKUPS);
      const req = store.get('spms_full_state');
      req.onsuccess = () => {
        if (req.result && req.result.data) {
          resolve(req.result.data);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
