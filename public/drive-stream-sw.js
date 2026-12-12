const STREAM_PREFIX = '/__kagedeck_drive_stream/';
let driveAccessToken = null;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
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

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (
    url.origin !== self.location.origin ||
    !url.pathname.startsWith(STREAM_PREFIX)
  ) {
    return;
  }

  const fileId = decodeURIComponent(url.pathname.slice(STREAM_PREFIX.length));
  if (!fileId) {
    event.respondWith(
      new Response('Missing Drive file id.', {
        status: 400,
        headers: { 'Cache-Control': 'no-store' },
      })
    );
    return;
  }

  event.respondWith(handleDriveStreamRequest(event.request, fileId));
});
