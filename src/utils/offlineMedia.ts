export const OFFLINE_MEDIA_CACHE = 'nook-media-v1';
export const OFFLINE_MEDIA_META_CACHE = 'nook-offline-meta-v1';
export const MAX_OFFLINE_MEDIA_BYTES = 250 * 1024 * 1024;

export interface OfflineMediaDescriptor {
  id: string;
  title: string;
  url: string;
  kind: 'audio' | 'video' | 'scene';
}

export interface OfflineMediaEntry extends OfflineMediaDescriptor {
  sizeBytes: number;
  downloadedAt: string;
}

type ProgressCallback = (progress: number | null) => void;

function mediaRequest(url: string): Request {
  return new Request(new URL(url, window.location.href).href, {
    method: 'GET',
    credentials: 'same-origin',
  });
}

function metadataRequest(url: string): Request {
  const key = new URL('/__nook_offline_meta__', window.location.origin);
  key.searchParams.set('url', url);
  return new Request(key.href);
}

function assertSupportedUrl(url: string): void {
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('Offline downloads are not supported in this browser.');
  }
  const parsed = new URL(url, window.location.href);
  if (
    parsed.origin !== window.location.origin ||
    parsed.protocol !== window.location.protocol ||
    !/^\/(?:assets|media)\//.test(parsed.pathname) ||
    !/\.(mp3|wav|ogg|flac|m4a|aac|opus|mp4|webm|mov|m4v|gif)$/i.test(parsed.pathname)
  ) {
    throw new Error('Only Nook built-in media can be saved for offline use.');
  }
}

async function readMetadata(url: string): Promise<OfflineMediaEntry | null> {
  const cache = await caches.open(OFFLINE_MEDIA_META_CACHE);
  const response = await cache.match(metadataRequest(url));
  if (!response) return null;
  try {
    return (await response.json()) as OfflineMediaEntry;
  } catch {
    await cache.delete(metadataRequest(url));
    return null;
  }
}

async function writeMetadata(entry: OfflineMediaEntry): Promise<void> {
  const cache = await caches.open(OFFLINE_MEDIA_META_CACHE);
  await cache.put(
    metadataRequest(entry.url),
    new Response(JSON.stringify(entry), {
      headers: { 'Content-Type': 'application/json' },
    })
  );
}

async function responseSize(response: Response): Promise<number> {
  const headerSize = Number(response.headers.get('content-length'));
  if (Number.isFinite(headerSize) && headerSize > 0) return headerSize;
  return (await response.clone().blob()).size;
}

async function ensureCacheCapacity(requiredBytes: number, currentUrl: string): Promise<void> {
  if (requiredBytes > MAX_OFFLINE_MEDIA_BYTES) {
    throw new Error('This file is larger than Nook’s 250 MB offline media limit.');
  }

  const mediaCache = await caches.open(OFFLINE_MEDIA_CACHE);
  const metadataCache = await caches.open(OFFLINE_MEDIA_META_CACHE);
  const metadataKeys = await metadataCache.keys();
  const pinnedUrls = new Set<string>();
  for (const key of metadataKeys) {
    const response = await metadataCache.match(key);
    try {
      const entry = (await response?.json()) as OfflineMediaEntry | undefined;
      if (entry?.url) pinnedUrls.add(new URL(entry.url, window.location.href).href);
    } catch {
      // Ignore malformed metadata; the normal refresh path removes stale entries.
    }
  }

  const keys = await mediaCache.keys();
  const entries = await Promise.all(
    keys.map(async (key) => {
      const response = await mediaCache.match(key);
      return { key, bytes: response ? await responseSize(response) : 0 };
    })
  );
  let totalBytes = entries.reduce((total, entry) => total + entry.bytes, 0);

  // Cache.keys() is insertion ordered. Remove older opportunistic playback entries
  // first, but never evict a file the user explicitly downloaded.
  for (const entry of entries) {
    if (totalBytes + requiredBytes <= MAX_OFFLINE_MEDIA_BYTES) break;
    if (entry.key.url === currentUrl || pinnedUrls.has(entry.key.url)) continue;
    if (await mediaCache.delete(entry.key)) totalBytes -= entry.bytes;
  }

  if (totalBytes + requiredBytes > MAX_OFFLINE_MEDIA_BYTES) {
    throw new Error('Nook’s offline media storage is full. Remove a download to make room.');
  }

  if (navigator.storage?.estimate) {
    const estimate = await navigator.storage.estimate();
    if (
      typeof estimate.quota === 'number' &&
      typeof estimate.usage === 'number' &&
      estimate.quota - estimate.usage < requiredBytes
    ) {
      throw new Error('Your browser is low on storage. Remove a download or free device space.');
    }
  }
}

export async function getOfflineMediaEntries(): Promise<OfflineMediaEntry[]> {
  if (typeof window === 'undefined' || !('caches' in window)) return [];
  const metadataCache = await caches.open(OFFLINE_MEDIA_META_CACHE);
  const mediaCache = await caches.open(OFFLINE_MEDIA_CACHE);
  const keys = await metadataCache.keys();
  const entries: OfflineMediaEntry[] = [];

  for (const key of keys) {
    const response = await metadataCache.match(key);
    if (!response) continue;
    try {
      const entry = (await response.json()) as OfflineMediaEntry;
      const cached = await mediaCache.match(mediaRequest(entry.url));
      if (!cached) {
        await metadataCache.delete(key);
        continue;
      }
      const sizeBytes = await responseSize(cached);
      entries.push({ ...entry, sizeBytes });
    } catch {
      await metadataCache.delete(key);
    }
  }

  return entries.sort((a, b) => b.downloadedAt.localeCompare(a.downloadedAt));
}

export async function downloadOfflineMedia(
  item: OfflineMediaDescriptor,
  onProgress?: ProgressCallback
): Promise<OfflineMediaEntry> {
  assertSupportedUrl(item.url);
  const request = mediaRequest(item.url);
  const cache = await caches.open(OFFLINE_MEDIA_CACHE);
  const existing = await cache.match(request);
  if (existing) {
    const entry: OfflineMediaEntry = {
      ...item,
      sizeBytes: await responseSize(existing),
      downloadedAt: new Date().toISOString(),
    };
    await writeMetadata(entry);
    onProgress?.(100);
    return entry;
  }

  onProgress?.(0);
  const response = await fetch(request, { cache: 'reload' });
  if (!response.ok || response.status !== 200) {
    throw new Error(`Download failed (HTTP ${response.status}). Check your connection and try again.`);
  }

  const headerSize = Number(response.headers.get('content-length'));
  if (Number.isFinite(headerSize) && headerSize > 0) {
    await ensureCacheCapacity(headerSize, request.url);
    if (!response.body) {
      const blob = await response.blob();
      await cache.put(request, new Response(blob, { headers: response.headers }));
      const entry = { ...item, sizeBytes: blob.size, downloadedAt: new Date().toISOString() };
      await writeMetadata(entry);
      onProgress?.(100);
      return entry;
    }

    const [cacheStream, progressStream] = response.body.tee();
    const putPromise = cache.put(
      request,
      new Response(cacheStream, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      })
    );
    let downloadedBytes = 0;
    const reader = progressStream.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        downloadedBytes += value.byteLength;
        onProgress?.(Math.min(99, Math.round((downloadedBytes / headerSize) * 100)));
      }
      await putPromise;
    } catch (error) {
      await reader.cancel().catch(() => {});
      await cache.delete(request);
      throw error;
    }
    const entry = {
      ...item,
      sizeBytes: downloadedBytes || headerSize,
      downloadedAt: new Date().toISOString(),
    };
    await writeMetadata(entry);
    onProgress?.(100);
    return entry;
  }

  const blob = await response.blob();
  await ensureCacheCapacity(blob.size, request.url);
  await cache.put(request, new Response(blob, { headers: response.headers }));
  const entry = { ...item, sizeBytes: blob.size, downloadedAt: new Date().toISOString() };
  await writeMetadata(entry);
  onProgress?.(100);
  return entry;
}

export async function removeOfflineMedia(url: string): Promise<void> {
  assertSupportedUrl(url);
  const cache = await caches.open(OFFLINE_MEDIA_CACHE);
  const metadata = await caches.open(OFFLINE_MEDIA_META_CACHE);
  await Promise.all([
    cache.delete(mediaRequest(url)),
    metadata.delete(metadataRequest(url)),
  ]);
}

export function isOfflineMediaUrlSupported(url: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    assertSupportedUrl(url);
    return true;
  } catch {
    return false;
  }
}
