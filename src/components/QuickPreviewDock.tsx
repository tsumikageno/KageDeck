import { useEffect, useRef, useState } from 'react';
import { Play, X } from 'lucide-react';
import type { QuickPreviewMedia } from '../types/media';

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
  const setMediaRef = (element: HTMLAudioElement | HTMLVideoElement | null) => {
    mediaRef.current = element;
  };

  useEffect(() => {
    const element = mediaRef.current;
    setFailed(false);
    return () => element?.pause();
  }, [key]);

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
          src={media.track.url}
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
          src={media.item.url}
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
