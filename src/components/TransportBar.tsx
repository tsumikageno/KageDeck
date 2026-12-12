import {
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioTrack, LoopMode } from '../types/media';
import type { AudioLoadingStatus } from '../utils/audioEngine';
import { SourceIcon } from './SourceIcon';

interface TransportBarProps {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  loopMode: LoopMode;
  bassBoost: boolean;
  sleepMinutesLeft: number | null;
  loadingStatus?: AudioLoadingStatus | null;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onChangeVolume: (val: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleLoopMode: () => void;
  onToggleBassBoost: () => void;
  onCycleSleepTimer: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TransportBar({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  loopMode,
  bassBoost,
  sleepMinutesLeft,
  loadingStatus = null,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onChangeVolume,
  onToggleMute,
  onToggleShuffle,
  onCycleLoopMode,
  onToggleBassBoost,
  onCycleSleepTimer,
}: TransportBarProps) {
  const safeDuration = duration > 0 ? duration : 0;

  const loadingText = (() => {
    if (!loadingStatus?.loading) return null;
    const progress = loadingStatus.progress;
    if (progress?.totalBytes && progress.totalBytes > 0) {
      const pct = Math.min(100, Math.round((progress.loadedBytes / progress.totalBytes) * 100));
      const loadedMb = (progress.loadedBytes / (1024 * 1024)).toFixed(1);
      const totalMb = (progress.totalBytes / (1024 * 1024)).toFixed(1);
      return `Buffering ${pct}% · ${loadedMb} / ${totalMb} MB`;
    }
    if (progress && progress.loadedBytes > 0) {
      const loadedMb = (progress.loadedBytes / (1024 * 1024)).toFixed(1);
      return `Downloading ${loadedMb} MB...`;
    }
    return 'Loading media...';
  })();

  return (
    <footer className="sticky bottom-16 z-30 border-t md:bottom-0 border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-1.5 px-3 py-2 sm:px-6 sm:py-2.5 lg:flex-row lg:items-center lg:gap-6">
        {/* Track Info (hidden on very small viewports to respect mobile sticky height cap) */}
        <div className="hidden min-w-0 lg:flex lg:w-64 lg:items-center lg:gap-2.5">
          {currentTrack && (
            <SourceIcon
              source={currentTrack.source}
              cloudProvider={currentTrack.cloudProvider}
              className="h-4 w-4"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[var(--text)]">
              {currentTrack ? currentTrack.title : 'Ready to Play'}
            </p>
            <p className={`truncate text-[11px] ${loadingText ? 'text-[var(--pink)] font-mono' : 'text-[var(--muted)]'}`}>
              {loadingText
                ? loadingText
                : currentTrack
                ? `${currentTrack.artist} · ${currentTrack.format}`
                : 'Add GitHub, Google Drive, Radio, or local files'}
            </p>
          </div>
        </div>

        {/* Center Controls + Seek Bar */}
        <div className="flex flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex items-center justify-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              title="Shuffle (S)"
              className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                shuffle ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <Shuffle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              title="Previous (P)"
              className="rounded-md p-1.5 text-[var(--text)]/80 transition-colors hover:text-[var(--text)] cursor-pointer"
            >
              <SkipBack className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={loadingStatus?.loading ? 'Loading track' : isPlaying ? 'Pause' : 'Play'}
              title="Play / Pause (Space)"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--pink)] text-black transition-all duration-150 hover:bg-[var(--rose)] active:scale-95 cursor-pointer"
            >
              {loadingStatus?.loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 translate-x-0.5 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              title="Next (N)"
              className="rounded-md p-1.5 text-[var(--text)]/80 transition-colors hover:text-[var(--text)] cursor-pointer"
            >
              <SkipForward className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onCycleLoopMode}
              aria-label={`Loop mode: ${loopMode}`}
              title={`Loop: ${loopMode} (L)`}
              className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                loopMode !== 'off' ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {loopMode === 'one' ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Seek Bar */}
          <div className="flex flex-1 items-center gap-2.5">
            <span className="w-10 text-right font-mono text-[11px] tabular-nums text-[var(--muted)]">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={currentTrack?.isLiveStream ? 100 : safeDuration || 100}
              step={0.5}
              value={currentTrack?.isLiveStream ? 100 : Math.min(currentTime, safeDuration || 100)}
              disabled={Boolean(currentTrack?.isLiveStream) || safeDuration <= 0}
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              aria-label="Seek audio position"
              className="kuro-slider flex-1 disabled:opacity-40"
            />
            <span className="w-10 font-mono text-[11px] tabular-nums text-[var(--muted)]">
              {currentTrack?.isLiveStream ? (
                <span className="font-semibold text-[var(--pink)]">LIVE</span>
              ) : (
                formatTime(safeDuration)
              )}
            </span>
          </div>

          {loadingText && (
            <p className="text-center font-mono text-[10px] text-[var(--pink)] lg:hidden">
              {loadingText}
            </p>
          )}
        </div>

        {/* Right Audio Utilities */}
        <div className="hidden items-center justify-end gap-3 sm:flex shrink-0">
          <button
            type="button"
            onClick={onToggleBassBoost}
            title="Toggle warm low-end boost (B)"
            className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
              bassBoost
                ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]'
                : 'border-[var(--border)] bg-[var(--card)] text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            Bass
          </button>

          <button
            type="button"
            onClick={onCycleSleepTimer}
            title="Cycle sleep fade-out timer"
            className={`flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px] tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
              sleepMinutesLeft !== null
                ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]'
                : 'border-[var(--border)] bg-[var(--card)] text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            <Timer className="h-3 w-3" />
            <span>{sleepMinutesLeft !== null ? `${sleepMinutesLeft}m` : 'Timer'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              title="Mute (M)"
              className="text-[var(--muted)] transition-colors hover:text-[var(--text)] cursor-pointer"
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-4 w-4 text-[var(--muted)]" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
              aria-label="Master volume"
              className="kuro-slider w-20"
            />
          </div>
        </div>
      </div>
    </footer>
  );
}
