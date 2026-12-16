const DB_NAME = 'kurodeck_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'local_loops';

interface StoredLoopRecord {
  id: string;
  title: string;
  format: string;
  blob: Blob;
  createdAt: number;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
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
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function saveLocalVideoLoop(
  id: string,
  title: string,
  format: string,
  blob: Blob
): Promise<void> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: StoredLoopRecord = {
      id,
      title,
      format,
      blob,
      createdAt: Date.now(),
    };
    store.put(record);
    let settled = false;
    const fail = () => {
      if (settled) return;
      settled = true;
      db.close();
      reject(tx.error || new Error('Failed to store video loop'));
    };
    tx.oncomplete = () => {
      if (settled) return;
      settled = true;
      db.close();
      resolve();
    };
    // IndexedDB may emit `abort` without a preceding `error` when the final
    // commit fails; without this the promise would hang and the connection
    // would stay open.
    tx.onerror = fail;
    tx.onabort = fail;
  });
}

export async function loadAllLocalVideoLoops(): Promise<
  Array<{ id: string; title: string; format: string; url: string }>
> {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result || []) as StoredLoopRecord[];
        db.close();
        resolve(
          records.map((rec) => ({
            id: rec.id,
            title: rec.title,
            format: rec.format,
            url: URL.createObjectURL(rec.blob),
          }))
        );
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    });
  } catch {
    return [];
  }
}

export async function deleteLocalVideoLoop(id: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        db.close();
        resolve();
      };
      tx.oncomplete = done;
      // Deletion is best-effort cleanup, so an abort settles like an error.
      tx.onerror = done;
      tx.onabort = done;
    });
  } catch {
    // Ignore storage errors on cleanup
  }
}

export function deleteLocalVideoDatabase(): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error || new Error('Failed to delete local video storage.'));
    request.onblocked = () => reject(new Error('Close other Nook tabs before deleting local video storage.'));
  });
}
