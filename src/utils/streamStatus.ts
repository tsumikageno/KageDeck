import Hls from 'hls.js';

export type StreamProbeKind = 'audio' | 'video';
export type StreamProbeStatus = 'unknown' | 'checking' | 'online' | 'unavailable';

/**
 * Starts a short, browser-native playback attempt. This avoids unreliable HEAD
 * requests, which many radio/TV hosts reject or hide behind CORS.
 * Unavailable means offline OR blocked by the host/browser, not a definitive
 * server-side health check.
 */
export function probeStreamAvailability(
  url: string,
  kind: StreamProbeKind,
  timeoutMs = 9000,
  signal?: AbortSignal
): Promise<Exclude<StreamProbeStatus, 'unknown' | 'checking'>> {
  if (signal?.aborted) {
    return Promise.resolve('unavailable');
  }

  return new Promise((resolve) => {
    const media = document.createElement(kind);
    media.preload = 'none';
    media.muted = true;
    if (kind === 'video') (media as HTMLVideoElement).playsInline = true;
    let settled = false;
    let timeoutId = 0;
    let hls: Hls | null = null;

    const finish = (status: 'online' | 'unavailable') => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
      media.pause();
      media.removeAttribute('src');
      media.load();
      hls?.destroy();
      resolve(status);
    };

    const onAbort = () => finish('unavailable');

    media.addEventListener('playing', () => finish('online'), { once: true });
    media.addEventListener('error', () => finish('unavailable'), { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });
    timeoutId = window.setTimeout(() => finish('unavailable'), timeoutMs);

    if (url.toLowerCase().includes('.m3u8') && Hls.isSupported()) {
      hls = new Hls({ enableWorker: false, maxBufferLength: 4 });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) finish('unavailable');
      });
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        void media.play().catch(() => finish('unavailable'));
      });
      hls.loadSource(url);
      hls.attachMedia(media);
      return;
    }

    media.src = url;
    void media.play().catch(() => finish('unavailable'));
  });
}
