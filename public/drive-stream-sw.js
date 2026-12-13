const DRIVE_STREAM_PREFIX = '/__kagedeck_drive_stream/';
const SHELL_CACHE = 'nook-shell-v1';
const MEDIA_CACHE = 'nook-media-v1';
const OFFLINE_META_CACHE = 'nook-offline-meta-v1';
const MAX_MEDIA_CACHE_BYTES = 250 * 1024 * 1024;
const MEDIA_EXTENSION = /\.(mp3|wav|ogg|flac|m4a|aac|opus|mp4|webm|mov|m4v|gif)(?:$|\?)/i;
let driveAccessToken = null;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const shellUrls = ['/', '/index.html', '/manifest.webmanifest', '/nook-icon.svg', '/nook-icon-192.png', '/nook-icon-512.png'];
    await Promise.allSettled(shellUrls.map((url) => cache.add(url)));
    try {
      const response = await fetch('/precache-manifest.json', { cache: 'no-store' });
      if (response.ok) {
        const assets = await response.json();
        if (Array.isArray(assets)) {
          await Promise.allSettled(
            assets.filter((url) => typeof url === 'string' && url.startsWith('/')).map((url) =>
              cache.add(url)
            )
          );
        }
      }
    } catch {
      // The shell remains installable even if an optional build manifest is unavailable.
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith('nook-') && key !== SHELL_CACHE && key !== MEDIA_CACHE && key !== OFFLINE_META_CACHE)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SET_DRIVE_TOKEN') {
    driveAccessToken =
      typeof data.token === 'string' && data.token.length > 0 ? data.token : null;
    event.ports?.[0]?.postMessage({ ok: true });
  } else if (data.type === 'CLEAR_DRIVE_TOKEN') {
    driveAccessToken = null;
    event.ports?.[0]?.postMessage({ ok: true });
  }
});

async function requestTokenFromClients() {
  const clients = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  });

  for (const client of clients) {
    const token = await new Promise((resolve) => {
      const channel = new MessageChannel();
      const timer = setTimeout(() => resolve(null), 1200);
      channel.port1.onmessage = (msgEvent) => {
        clearTimeout(timer);
        const value = msgEvent.data?.token;
        resolve(typeof value === 'string' && value.length > 0 ? value : null);
      };
      try {
        client.postMessage({ type: 'REQUEST_DRIVE_TOKEN' }, [channel.port2]);
      } catch {
        clearTimeout(timer);
        resolve(null);
      }
    });

    if (token) {
      driveAccessToken = token;
      return token;
    }
  }

  return null;
}

async function handleDriveStreamRequest(request, fileId) {
  let token = driveAccessToken;
  if (!token) {
    token = await requestTokenFromClients();
  }
  if (!token) {
    return new Response('Google Drive authorization required.', {
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const upstreamHeaders = new Headers();
  upstreamHeaders.set('Authorization', `Bearer ${token}`);
  const rangeHeader = request.headers.get('range');
  if (rangeHeader) {
    upstreamHeaders.set('Range', rangeHeader);
  }

  const upstreamUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const upstreamRes = await fetch(upstreamUrl, {
    method: 'GET',
    headers: upstreamHeaders,
    mode: 'cors',
    credentials: 'omit',
  });

  if (upstreamRes.status === 401) {
    driveAccessToken = null;
  }

  const responseHeaders = new Headers();
  for (const name of [
    'content-type',
    'content-length',
    'content-range',
    'accept-ranges',
  ]) {
    const value = upstreamRes.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  responseHeaders.set('Cache-Control', 'no-store');

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    statusText: upstreamRes.statusText,
    headers: responseHeaders,
  });
}

function mediaCacheRequest(url) {
  return new Request(url, { method: 'GET', credentials: 'same-origin' });
}

async function getPinnedOfflineMediaUrls() {
  const metadataCache = await caches.open(OFFLINE_META_CACHE);
  const keys = await metadataCache.keys();
  const urls = new Set();
  for (const key of keys) {
    const response = await metadataCache.match(key);
    try {
      const entry = await response?.json();
      if (typeof entry?.url === 'string') urls.add(new URL(entry.url, self.location.origin).href);
    } catch {
      // Ignore malformed metadata; the app removes stale entries during refresh.
    }
  }
  return urls;
}

async function cacheMediaResponse(url, response) {
  if (!response || response.status !== 200 || !response.ok) return;
  const size = Number(response.headers.get('content-length'));
  if (!Number.isFinite(size) || size <= 0 || size > MAX_MEDIA_CACHE_BYTES) return;

  const cache = await caches.open(MEDIA_CACHE);
  const keys = await cache.keys();
  const pinnedUrls = await getPinnedOfflineMediaUrls();
  let totalBytes = 0;
  const sizes = await Promise.all(keys.map(async (key) => {
    const cached = await cache.match(key);
    const bytes = Number(cached?.headers.get('content-length')) || 0;
    totalBytes += bytes;
    return { key, bytes };
  }));

  for (const entry of sizes) {
    if (totalBytes + size <= MAX_MEDIA_CACHE_BYTES) break;
    // Explicit user downloads are protected from opportunistic playback eviction.
    if (pinnedUrls.has(entry.key.url)) continue;
    await cache.delete(entry.key);
    totalBytes -= entry.bytes;
  }

  if (totalBytes + size <= MAX_MEDIA_CACHE_BYTES) {
    await cache.put(mediaCacheRequest(url), response.clone());
  }
}

async function responseFromCachedMedia(cached, rangeHeader) {
  if (!rangeHeader) return cached;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  // Multi-range requests need multipart/byteranges encoding. Returning the full
  // cached response is safer than rejecting a valid request and breaking playback.
  if (!match) return cached;

  const blob = await cached.blob();
  const size = blob.size;
  let start = match[1] ? Number(match[1]) : null;
  let end = match[2] ? Number(match[2]) : null;

  if (start === null) {
    const suffixLength = end || 0;
    if (suffixLength <= 0) return new Response(null, { status: 416 });
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    end = end === null ? size - 1 : Math.min(end, size - 1);
  }

  if (start < 0 || start >= size || end < start) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${size}` },
    });
  }

  const headers = new Headers(cached.headers);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(blob.slice(start, end + 1, cached.headers.get('content-type') || ''), {
    status: 206,
    headers,
  });
}

async function handleMediaRequest(request) {
  const url = request.url;
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(mediaCacheRequest(url));
  if (cached) {
    return responseFromCachedMedia(cached, request.headers.get('range'));
  }

  try {
    return await fetch(request);
  } catch {
    return new Response('This built-in media has not been cached for offline use yet.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
}

async function cacheMediaForOffline(request, response) {
  const url = request.url;
  const cache = await caches.open(MEDIA_CACHE);
  if (await cache.match(mediaCacheRequest(url))) return;

  if (request.headers.has('range') && response.status === 206) {
    // Keep initial playback progressive, then save a complete copy for future offline playback.
    const fullResponse = await fetch(mediaCacheRequest(url), { cache: 'no-store' });
    await cacheMediaResponse(url, fullResponse);
    return;
  }

  // Some static hosts ignore Range and return the complete 200 response.
  await cacheMediaResponse(url, response.clone());
}

async function handleStaticAsset(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok && response.status === 200) {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return new Response('This Nook resource is not available offline yet.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith(DRIVE_STREAM_PREFIX)) {
    const fileId = decodeURIComponent(url.pathname.slice(DRIVE_STREAM_PREFIX.length));
    if (!fileId) {
      event.respondWith(
        new Response('Missing Drive file id.', {
          status: 400,
          headers: { 'Cache-Control': 'no-store' },
        })
      );
      return;
    }
    event.respondWith(handleDriveStreamRequest(request, fileId));
    return;
  }

  if (MEDIA_EXTENSION.test(url.pathname)) {
    const mediaResponse = handleMediaRequest(request);
    event.respondWith(mediaResponse);
    // Register the background cache operation while the fetch event is still dispatching.
    event.waitUntil(
      mediaResponse
        .then((response) => cacheMediaForOffline(request, response))
        .catch(() => {})
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(SHELL_CACHE);
          cache.put('/index.html', response.clone()).catch(() => {});
        }
        return response;
      } catch {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match('/index.html')) || (await cache.match('/')) ||
          new Response('Nook is offline. Reconnect once to load the app.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
      }
    })());
    return;
  }

  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/src/assets/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/nook-icon.svg'
  ) {
    event.respondWith(handleStaticAsset(request));
  }
});
