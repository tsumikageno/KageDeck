import { Maximize2, Pause, Play, Radio, Tv } from 'lucide-react';
import type { AudioTrack, VideoLoopItem } from '../types/media';

interface StageMiniPlayerProps {
  activeVisual: VideoLoopItem;
  currentTrack: AudioTrack | null;
  mediaKind: 'audio' | 'visual';
  isPlaying: boolean;
  onTogglePlay: () => void;
  onExpand: () => void;
}

export function StageMiniPlayer({
  activeVisual,
  currentTrack,
  mediaKind,
  isPlaying,
  onTogglePlay,
  onExpand,
}: StageMiniPlayerProps) {
  const isAudioActive = mediaKind === 'audio' && currentTrack !== null;
  const imageUrl = activeVisual.logo || activeVisual.posterUrl;
  const title = isAudioActive ? currentTrack.title : activeVisual.title;
  const subtitle = isAudioActive
    ? currentTrack.artist || currentTrack.album || 'Music'
    : activeVisual.isLiveStream
      ? 'Live TV'
      : activeVisual.videoCategory === 'movie'
        ? 'Archive movie'
        : 'Stage visual';

  return (
    <aside
      aria-label="Mini player"
      className="fixed right-3 bottom-20 z-40 flex w-[calc(100%-1.5rem)] max-w-sm items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-2.5 shadow-2xl backdrop-blur-md sm:right-5 sm:bottom-24 sm:w-80"
    >
      <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--bg)]">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain p-1.5"
          />
        ) : activeVisual.isLiveStream ? (
          <Radio aria-hidden="true" className="h-5 w-5 text-[var(--pink)]" />
        ) : (
          <Tv aria-hidden="true" className="h-5 w-5 text-[var(--pink)]" />
        )}
      </div>

      <button
        type="button"
        onClick={onExpand}
        className="min-w-0 flex-1 rounded-md px-1 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pink)]"
        aria-label={`Open ${title} in the Stage player`}
      >
        <span className="block truncate text-sm font-medium text-[var(--text)]">{title}</span>
        <span className="mt-0.5 block truncate nook-type-label text-[var(--muted)]">{subtitle}</span>
      </button>

      {isAudioActive && (
        <button
          type="button"
          onClick={onTogglePlay}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--pink)] text-black transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pink)]"
          aria-label={isPlaying ? 'Pause current track' : 'Play current track'}
        >
          {isPlaying ? (
            <Pause aria-hidden="true" className="h-4 w-4 fill-current" />
          ) : (
            <Play aria-hidden="true" className="ml-0.5 h-4 w-4 fill-current" />
          )}
        </button>
      )}

      <button
        type="button"
        onClick={onExpand}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--muted)] transition-colors hover:bg-[var(--card)] hover:text-[var(--pink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pink)]"
        aria-label="Expand Stage player"
        title="Expand Stage player"
      >
        <Maximize2 aria-hidden="true" className="h-4 w-4" />
      </button>
    </aside>
  );
}
