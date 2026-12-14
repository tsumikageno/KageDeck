import { useEffect, useRef, useState } from 'react';
import { Play, X } from 'lucide-react';
import Hls from 'hls.js';
import type { QuickPreviewMedia } from '../types/media';
import { HlsRetryController } from '../utils/hlsRetry';

interface QuickPreviewDockProps {
  media: QuickPreviewMedia;
  volume: number;
  muted: boolean;
  onDismiss: () => void;
  onPlayInStage: (media: QuickPreviewMedia) => void;
}

function mediaKey(media: QuickPreviewMedia): string {
  return media.kind === 'audio' ? `audio:${media.track.id}` : `visual:${media.item.id}`;
}

function mediaTitle(media: QuickPreviewMedia): string {
  return media.kind === 'audio' ? media.track.title : media.item.title;
}

function hlsMediaUrl(media: QuickPreviewMedia): string | null {
  const isHls = (format: string, url: string) =>
    format.toLowerCase().includes('hls') || /\.m3u8(?:$|[?#])/i.test(url);

  if (media.kind === 'audio') {
    return isHls(media.track.format, media.track.url) ? media.track.url : null;
  }
  return media.item.kind === 'video' && isHls(media.item.format, media.item.url)
    ? media.item.url
    : null;
}

export function QuickPreviewDock({
  media,
  volume,
  muted,
  onDismiss,
  onPlayInStage,
}: QuickPreviewDockProps) {
  const mediaRef = useRef<HTMLAudioElement | HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const key = mediaKey(media);
  const title = mediaTitle(media);
  const streamUrl = hlsMediaUrl(media);
  const setMediaRef = (element: HTMLAudioElement | HTMLVideoElement | null) => {
    mediaRef.current = element;
  };

  useEffect(() => {
    const element = mediaRef.current;
    setFailed(false);
    return () => element?.pause();
  }, [key]);

  useEffect(() => {
    const element = mediaRef.current;
    if (!element || !streamUrl) return;

    if (element.canPlayType('application/vnd.apple.mpegurl')) {
      element.src = streamUrl;
      element.play().catch(() => {});
      return () => {
        element.pause();
        element.removeAttribute('src');
        element.load();
      };
    }

    if (!Hls.isSupported()) {
      setFailed(true);
      return;
    }

    const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
    const retryController = new HlsRetryController();
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;
    let stopped = false;
    const stopWithError = () => {
      stopped = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      hls.destroy();
      setFailed(true);
    };

    hls.loadSource(streamUrl);
    hls.attachMedia(element);
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      if (cancelled || stopped) return;
      if (retryTimer !== null) clearTimeout(retryTimer);
      retryTimer = null;
      retryController.reset();
      element.play().catch(() => {});
    });
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (cancelled || stopped || !data.fatal) return;
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        const delay = retryController.nextDelay('network');
        if (delay !== null) {
          if (retryTimer !== null) clearTimeout(retryTimer);
          retryTimer = setTimeout(() => {
            if (!cancelled && !stopped) hls.startLoad();
          }, delay);
          return;
        }
        stopWithError();
        return;
      }
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        const delay = retryController.nextDelay('media');
        if (delay !== null) {
          if (retryTimer !== null) clearTimeout(retryTimer);
          retryTimer = setTimeout(() => {
            if (!cancelled && !stopped) hls.recoverMediaError();
          }, delay);
          return;
        }
        stopWithError();
        return;
      }
      stopWithError();
    });

    return () => {
      cancelled = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      hls.destroy();
      element.pause();
    };
  }, [key, streamUrl]);

  useEffect(() => {
    if (mediaRef.current) {
      mediaRef.current.volume = volume;
      mediaRef.current.muted = muted || media.kind === 'visual';
    }
  }, [key, media.kind, muted, volume]);

  const dismiss = () => {
    mediaRef.current?.pause();
    onDismiss();
  };

  const playInStage = () => {
    mediaRef.current?.pause();
    onPlayInStage(media);
  };

  return (
    <section
      aria-label="Quick preview"
      className="fixed inset-x-3 bottom-[var(--mobile-player-stack-height)] z-[60] mx-auto max-w-md overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)] shadow-2xl lg:right-6 lg:bottom-20 lg:left-auto"
    >
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="nook-type-caption font-semibold uppercase tracking-wider text-[var(--muted)]">
            Quick Preview · {media.kind === 'audio' ? 'Audio' : 'Visual'}
          </p>
          <p className="truncate text-sm font-medium text-[var(--text)]">{title}</p>
        </div>
        <button
          type="button"
          onClick={playInStage}
          className="nook-control nook-control-compact shrink-0 gap-1.5 bg-[var(--pink)] px-2.5 text-black hover:bg-[var(--rose)] cursor-pointer"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>Play in Stage</span>
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label={`Stop preview of ${title}`}
          title="Stop preview"
          className="nook-control-icon-compact shrink-0 text-[var(--muted)] hover:bg-black/40 hover:text-[var(--text)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {failed && (
        <p role="alert" className="px-3 py-2 nook-type-label text-red-300">
          This media could not be previewed. You can still try Play in Stage.
        </p>
      )}

      {media.kind === 'audio' ? (
        <audio
          ref={setMediaRef}
          src={streamUrl ? undefined : media.track.url}
          controls
          autoPlay
          preload="metadata"
          aria-label={`Audio preview of ${title}`}
          onEnded={dismiss}
          onError={() => setFailed(true)}
          className="block w-full"
        />
      ) : media.item.kind === 'video' ? (
        <video
          ref={setMediaRef}
          src={streamUrl ? undefined : media.item.url}
          poster={media.item.posterUrl}
          controls
          autoPlay
          muted
          playsInline
          preload="metadata"
          aria-label={`Video preview of ${title}`}
          onEnded={dismiss}
          onError={() => setFailed(true)}
          className="block max-h-32 w-full bg-black object-contain"
        />
      ) : (
        <img
          src={media.item.url}
          alt={title}
          onError={() => setFailed(true)}
          className="block max-h-32 w-full object-contain"
        />
      )}
    </section>
  );
}
