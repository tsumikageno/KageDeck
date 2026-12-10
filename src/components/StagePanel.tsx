import { useEffect, useRef, useState } from 'react';
import {
  Film,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AudioTrack,
  StageColorFilter,
  VideoLoopItem,
  VisualizerStyle,
} from '../types/media';
import { fetchPrivateMediaBlobUrl, parseGitHubInput } from '../utils/githubLoader';
import { fetchDriveMediaBlobUrl } from '../utils/googleDrive';
import { GifLoopPlayer } from './GifLoopPlayer';
import { getSourceLabel, SourceIcon } from './SourceIcon';
import { VisualizerCanvas } from './VisualizerCanvas';

interface StagePanelProps {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  visualLoops: VideoLoopItem[];
  activeVisual: VideoLoopItem;
  onSelectVisual: (item: VideoLoopItem) => void;
  onAddVideoUrl: (url: string, title?: string) => void;
  onUploadLocalVideo: (file: File) => void;
  onDeleteCustomVisual: (id: string) => void;
  visualizerStyle: VisualizerStyle;
  onChangeVisualizerStyle: (style: VisualizerStyle) => void;
  colorFilter: StageColorFilter;
  onChangeColorFilter: (filter: StageColorFilter) => void;
  visualizerOpacity: number;
  onChangeVisualizerOpacity: (opacity: number) => void;
  lowPowerFps: boolean;
  onToggleLowPowerFps: () => void;
  videoSpeed: number;
  onChangeVideoSpeed: (rate: number) => void;
  githubToken: string;
  driveToken?: string | null;
  loopsSectionRef: React.RefObject<HTMLDivElement | null>;
  hideLoopsOnMobile?: boolean;
}

const VISUALIZER_OPTIONS: Array<{ id: VisualizerStyle; label: string }> = [
  { id: 'horizon', label: 'Horizon' },
  { id: 'orbital', label: 'Orbital' },
  { id: 'grid', label: 'Grid' },
  { id: 'starfield', label: 'Particles' },
  { id: 'off', label: 'Clean' },
];

const FILTER_OPTIONS: Array<{ id: StageColorFilter; label: string; title: string }> = [
  { id: 'kage', label: 'Brand', title: 'KageDeck dark rose color grade (default)' },
  { id: 'noir', label: 'Mono', title: 'Shadow monochrome filter' },
  { id: 'raw', label: 'Raw', title: 'Original unfiltered media colors' },
];

type StageViewMode = 'auto' | 'mobile' | 'web';

const STAGE_VIEW_STORAGE_KEY = 'kurodeck_stage_view_mode_v1';

function readSavedViewMode(): StageViewMode {
  try {
    const saved = window.localStorage.getItem(STAGE_VIEW_STORAGE_KEY);
    if (saved === 'auto' || saved === 'mobile' || saved === 'web') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'auto';
}

function getPortraitAspectClass(dims: { width: number; height: number } | null): string {
  if (!dims || dims.height <= 0) return 'aspect-[9/16]';
  const ratio = dims.width / dims.height;
  if (ratio <= 0.65) return 'aspect-[9/16]';
  if (ratio <= 0.84) return 'aspect-[4/5]';
  return 'aspect-[3/4]';
}

export function StagePanel({
  currentTrack,
  isPlaying,
  onTogglePlay,
  visualLoops,
  activeVisual,
  onSelectVisual,
  onAddVideoUrl,
  onUploadLocalVideo,
  onDeleteCustomVisual,
  visualizerStyle,
  onChangeVisualizerStyle,
  colorFilter,
  onChangeColorFilter,
  visualizerOpacity,
  onChangeVisualizerOpacity,
  lowPowerFps,
  onToggleLowPowerFps,
  videoSpeed,
  onChangeVideoSpeed,
  githubToken,
  driveToken,
  loopsSectionRef,
  hideLoopsOnMobile = false,
}: StagePanelProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const backdropVideoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTheaterFallback, setIsTheaterFallback] = useState(false);
  const [stageViewMode, setStageViewMode] = useState<StageViewMode>(readSavedViewMode);
  const [videoDims, setVideoDims] = useState<{ width: number; height: number } | null>(null);
  const [idleHidden, setIdleHidden] = useState(false);
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string>(activeVisual.url);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const [showUrlForm, setShowUrlForm] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoTitleInput, setVideoTitleInput] = useState('');

  const inExpandedTheater = isFullscreen || isTheaterFallback;
  const isPortraitSource = videoDims ? videoDims.height > videoDims.width : false;
  const effectivePortrait =
    stageViewMode === 'mobile' || (stageViewMode === 'auto' && isPortraitSource);
  const portraitAspectClass =
    stageViewMode === 'mobile' ? 'aspect-[9/16]' : getPortraitAspectClass(videoDims);
  const mediaFilterClass =
    colorFilter === 'kage'
      ? '[filter:contrast(1.1)_saturate(0.45)_brightness(0.84)]'
      : colorFilter === 'noir'
      ? '[filter:grayscale(1)_contrast(1.16)_brightness(0.82)]'
      : '';

  // Resolve private GitHub or Google Drive video URLs if needed
  useEffect(() => {
    let cancelled = false;
    setVideoError(null);
    setImgFailed(false);
    setVideoDims(null);

    if (
      activeVisual.kind !== 'backdrop' &&
      activeVisual.source === 'gdrive' &&
      activeVisual.driveFileId
    ) {
      fetchDriveMediaBlobUrl(activeVisual.driveFileId, driveToken)
        .then((blobUrl) => {
          if (!cancelled) setResolvedVideoUrl(blobUrl);
        })
        .catch((err) => {
          if (!cancelled) {
            setVideoError(
              err instanceof Error ? err.message : 'Unable to stream Google Drive media.'
            );
          }
        });
      return () => {
        cancelled = true;
      };
    }

    if (
      activeVisual.kind !== 'backdrop' &&
      activeVisual.isPrivateRepo &&
      githubToken &&
      activeVisual.repoSlug
    ) {
      const parsed = parseGitHubInput(activeVisual.repoSlug);
      if (parsed) {
        const match = activeVisual.url.match(
          /raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[^/]+\/(.+)$/
        );
        const filePath = match ? decodeURIComponent(match[1]) : '';
        if (filePath) {
          fetchPrivateMediaBlobUrl(
            parsed.owner,
            parsed.repo,
            activeVisual.branch || 'main',
            filePath,
            githubToken
          )
            .then((blobUrl) => {
              if (!cancelled) setResolvedVideoUrl(blobUrl);
            })
            .catch(() => {
              if (!cancelled) setVideoError('Unable to stream private repository video.');
            });
          return () => {
            cancelled = true;
          };
        }
      }
    }

    setResolvedVideoUrl(activeVisual.url);
    return () => {
      cancelled = true;
    };
  }, [activeVisual, githubToken, driveToken]);

  // Apply playback speed to primary and ambient looping video
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = videoSpeed;
      videoRef.current.play().catch(() => {
        // Autoplay policy handled gracefully
      });
    }
    if (backdropVideoRef.current) {
      backdropVideoRef.current.playbackRate = videoSpeed;
      backdropVideoRef.current.play().catch(() => {
        // Autoplay policy handled gracefully
      });
    }
  }, [resolvedVideoUrl, videoSpeed, effectivePortrait]);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      const active = document.fullscreenElement === stageRef.current;
      setIsFullscreen(active);
      if (!active) setIdleHidden(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Auto-hide controls in fullscreen / theater mode after idle
  useEffect(() => {
    if (!inExpandedTheater) {
      setIdleHidden(false);
      return;
    }
    let timer = window.setTimeout(() => setIdleHidden(true), 2800);
    const wake = () => {
      setIdleHidden(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdleHidden(true), 2800);
    };
    window.addEventListener('mousemove', wake);
    window.addEventListener('touchstart', wake);
    window.addEventListener('keydown', wake);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('touchstart', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [inExpandedTheater]);

  // Allow Escape to exit mobile/CSS theater fallback
  useEffect(() => {
    if (!isTheaterFallback) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTheaterFallback(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isTheaterFallback]);

  const toggleFullscreen = async () => {
    if (isTheaterFallback) {
      setIsTheaterFallback(false);
      return;
    }
    if (document.fullscreenElement === stageRef.current) {
      await document.exitFullscreen();
      return;
    }
    if (stageRef.current?.requestFullscreen) {
      try {
        await stageRef.current.requestFullscreen();
        return;
      } catch {
        // Fall back to fixed viewport theater mode (common on iOS Safari)
      }
    }
    setIsTheaterFallback(true);
  };

  const handleChangeViewMode = (mode: StageViewMode) => {
    setStageViewMode(mode);
    try {
      window.localStorage.setItem(STAGE_VIEW_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = videoUrlInput.trim();
    if (!trimmed) return;
    onAddVideoUrl(trimmed, videoTitleInput.trim() || undefined);
    setVideoUrlInput('');
    setVideoTitleInput('');
    setShowUrlForm(false);
  };

  return (
    <section id="stage" className="flex flex-col gap-3 sm:gap-5">
      {/* Looping Visual & Visualizer Stage (adapts to Mobile 9:16 or Web 16:9) */}
      <div
        ref={stageRef}
        onClick={(e) => {
          // On mobile/touch or theater mode, tapping the backdrop toggles HUD visibility
          if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.stageSurface) {
            setIdleHidden((prev) => !prev);
          }
        }}
        className={`group relative flex items-center justify-center overflow-hidden bg-[var(--bg)] ${
          inExpandedTheater
            ? 'fixed inset-0 z-50 h-[100dvh] w-screen rounded-none border-none'
            : `-mx-3 border-y border-[var(--border)] sm:mx-0 sm:aspect-video sm:w-full sm:rounded-xl sm:border ${
                effectivePortrait ? `${portraitAspectClass} max-h-[72dvh] sm:max-h-none` : 'aspect-video'
              }`
        }`}
      >
        {/* Ambient blurred flanks when rendering a portrait frame inside a widescreen stage */}
        {effectivePortrait && !videoError && !imgFailed && (
          activeVisual.kind === 'video' ? (
            <video
              ref={backdropVideoRef}
              key={`ambient-${resolvedVideoUrl}`}
              src={resolvedVideoUrl}
              loop
              muted
              autoPlay
              playsInline
              aria-hidden="true"
              data-stage-surface="true"
              className={`pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl ${mediaFilterClass}`}
            />
          ) : activeVisual.kind === 'gif' ? (
            <GifLoopPlayer
              key={`ambient-gif-${resolvedVideoUrl}`}
              src={resolvedVideoUrl}
              alt=""
              ariaHidden
              speed={videoSpeed}
              className={`pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl ${mediaFilterClass}`}
            />
          ) : (
            <img
              src={activeVisual.url}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              data-stage-surface="true"
              className={`pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl ${mediaFilterClass}`}
            />
          )
        )}

        {/* Fitted Visual + Audio-Reactive Canvas Frame */}
        <div
          data-stage-surface="true"
          className={`relative overflow-hidden bg-black ${
            effectivePortrait
              ? `h-full max-w-full ${portraitAspectClass} shadow-[0_0_40px_rgba(0,0,0,0.85)] sm:border-x sm:border-[var(--border)]/70`
              : 'h-full w-full'
          }`}
        >
          {/* Background Layer: Looping Video, Animated GIF, OR Ambient Backdrop */}
          {activeVisual.kind === 'video' ? (
            videoError ? (
              <div
                data-stage-surface="true"
                className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[var(--card)] via-[#0B0B0B] to-[var(--bg)] p-6 text-center"
              >
                <Film className="mb-3 h-8 w-8 text-[var(--rose)]" />
                <p className="text-sm font-medium text-[var(--text)]">{videoError}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Try another MP4/WebM/GIF loop or switch to another visual below.
                </p>
              </div>
            ) : (
              <video
                ref={videoRef}
                data-stage-surface="true"
                key={resolvedVideoUrl}
                src={resolvedVideoUrl}
                loop
                muted
                autoPlay
                playsInline
                onLoadedMetadata={(e) => {
                  const el = e.currentTarget;
                  if (el.videoWidth > 0 && el.videoHeight > 0) {
                    setVideoDims({ width: el.videoWidth, height: el.videoHeight });
                  }
                }}
                onError={() => {
                  setVideoDims(null);
                  setVideoError(
                    'Video stream could not be decoded. Make sure the file is a direct MP4, WebM, or GIF link.'
                  );
                }}
                className={`h-full w-full object-cover transition-[filter] duration-300 ${mediaFilterClass}`}
              />
            )
          ) : videoError ? (
            <div
              data-stage-surface="true"
              className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[var(--card)] via-[#0B0B0B] to-[var(--bg)] p-6 text-center"
            >
              <Film className="mb-3 h-8 w-8 text-[var(--rose)]" />
              <p className="text-sm font-medium text-[var(--text)]">{videoError}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Try another GIF/MP4 loop or switch to another visual below.
              </p>
            </div>
          ) : !imgFailed ? (
            activeVisual.kind === 'gif' ? (
              <GifLoopPlayer
                key={`stage-gif-${resolvedVideoUrl}`}
                src={resolvedVideoUrl}
                alt={activeVisual.title}
                speed={videoSpeed}
                onDimensions={setVideoDims}
                onError={() => {
                  setVideoDims(null);
                  setImgFailed(true);
                }}
                className={`h-full w-full object-cover transition-[filter] duration-300 ${mediaFilterClass}`}
              />
            ) : (
              <img
                data-stage-surface="true"
                src={activeVisual.url}
                alt={activeVisual.title}
                referrerPolicy="no-referrer"
                onLoad={(e) => {
                  const el = e.currentTarget;
                  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                    setVideoDims({ width: el.naturalWidth, height: el.naturalHeight });
                  }
                }}
                onError={() => {
                  setVideoDims(null);
                  setImgFailed(true);
                }}
                className={`animate-backdrop-drift h-full w-full object-cover transition-[filter] duration-300 ${mediaFilterClass}`}
              />
            )
          ) : (
            <div
              data-stage-surface="true"
              className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--card)] via-[#0B0B0B] to-[var(--bg)]"
            >
              <Sparkles className="h-8 w-8 text-[var(--rose)]/60" />
            </div>
          )}

          {/* Brand Color Grade Filter Layers (obsidian shadow + sakura rose tint) */}
          {colorFilter === 'kage' && !videoError && !imgFailed && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-80 mix-blend-color bg-[linear-gradient(155deg,rgba(255,234,242,0.72)_0%,rgba(232,184,196,0.92)_52%,rgba(36,18,24,0.95)_100%)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-60 mix-blend-soft-light bg-[radial-gradient(circle_at_50%_42%,rgba(255,234,242,0.45),rgba(14,8,11,0.78)_78%)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(232,184,196,0.08)_28%,rgba(0,0,0,0.56)_100%)]"
              />
            </>
          )}
          {colorFilter === 'noir' && !videoError && !imgFailed && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(245,242,240,0.03)_30%,rgba(0,0,0,0.62)_100%)]"
            />
          )}

          {/* Audio-Reactive Canvas Visualizer Overlay (auto-adapts to frame dimensions) */}
          <VisualizerCanvas
            styleMode={visualizerStyle}
            isPlaying={isPlaying}
            opacity={visualizerOpacity}
            lowPowerFps={lowPowerFps}
          />
        </div>

        {/* Measured Contrast Scrim */}
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/35 transition-opacity duration-300 ${
            idleHidden ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {/* Top Stage Bar: Visual Source Label, Auto/Mobile/Web View Toggle, FPS & Fullscreen */}
        <div
          className={`absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3 transition-opacity duration-300 sm:gap-4 sm:p-5 ${
            idleHidden ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2 text-xs text-[var(--text)]/80">
            <SourceIcon
              source={activeVisual.source}
              cloudProvider={activeVisual.cloudProvider}
              className="h-3.5 w-3.5"
            />
            <span className="truncate font-medium text-[var(--text)]">{activeVisual.title}</span>
            <span aria-hidden="true" className="hidden text-[var(--muted)] sm:inline">
              ·
            </span>
            <span className="hidden font-mono text-[var(--muted)] sm:inline whitespace-nowrap">
              {activeVisual.kind === 'video'
                ? `Loop ${videoSpeed}×`
                : activeVisual.kind === 'gif'
                ? `GIF ${videoSpeed}×`
                : 'Ambient Stage'}
            </span>
            {videoDims && (
              <>
                <span aria-hidden="true" className="hidden text-[var(--muted)] md:inline">
                  ·
                </span>
                <span className="hidden font-mono text-[var(--rose)]/90 md:inline whitespace-nowrap">
                  {isPortraitSource ? '9:16 Portrait' : '16:9 Web'}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              role="group"
              aria-label="Stage view mode"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center rounded-md border border-[var(--border)] bg-black/70 p-0.5 backdrop-blur-sm shrink-0"
            >
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'mobile', label: 'Mobile' },
                  { id: 'web', label: 'Web' },
                ] as const
              ).map((mode) => {
                const isActive = stageViewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => handleChangeViewMode(mode.id)}
                    title={
                      mode.id === 'auto'
                        ? 'Auto-adapt frame and visualizer to loaded video size'
                        : mode.id === 'mobile'
                        ? 'Force vertical 9:16 mobile view'
                        : 'Force widescreen 16:9 web view'
                    }
                    className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[var(--pink)] text-black'
                        : 'text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {mode.id === 'mobile' && <Smartphone className="hidden h-3 w-3 sm:inline" />}
                    {mode.id === 'web' && <Monitor className="hidden h-3 w-3 sm:inline" />}
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLowPowerFps();
              }}
              title="Cap visualizer canvas at 30 FPS while gaming"
              className={`rounded-md border px-2.5 py-1.5 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lowPowerFps
                  ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]'
                  : 'border-[var(--border)] bg-black/65 text-[var(--muted)] hover:border-[var(--rose)]/70 hover:text-[var(--text)]'
              }`}
            >
              {lowPowerFps ? '30 FPS' : '60 FPS'}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void toggleFullscreen();
              }}
              aria-label={inExpandedTheater ? 'Exit fullscreen stage' : 'Enter fullscreen stage'}
              className="flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-black/65 px-2.5 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {inExpandedTheater ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>Exit</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Theater</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Bottom Stage Info & Desktop Visualizer Switcher */}
        <div
          className={`absolute inset-x-0 bottom-0 flex flex-col gap-3 p-3 transition-opacity duration-300 sm:flex-row sm:items-end sm:justify-between sm:p-5 ${
            idleHidden ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          {/* Current Track Readout */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePlay();
              }}
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
              className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full bg-[var(--pink)] text-black transition-all duration-150 hover:bg-[var(--rose)] active:scale-95 cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 sm:h-5 sm:w-5 fill-current" />
              ) : (
                <Play className="h-4 w-4 sm:h-5 sm:w-5 translate-x-0.5 fill-current" />
              )}
            </button>

            <div className="min-w-0">
              <h1 className="font-display truncate text-base font-semibold tracking-tight text-[var(--text)] sm:text-xl">
                {currentTrack ? currentTrack.title : 'Select a Track to Begin'}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text)]/80">
                {currentTrack && (
                  <SourceIcon
                    source={currentTrack.source}
                    cloudProvider={currentTrack.cloudProvider}
                    className="h-3.5 w-3.5"
                  />
                )}
                <span className="truncate">
                  {currentTrack ? currentTrack.artist : 'No track loaded'}
                </span>
                {currentTrack && (
                  <>
                    <span aria-hidden="true" className="text-[var(--muted)]">
                      ·
                    </span>
                    <span className="hidden truncate text-[var(--muted)] sm:inline">
                      {currentTrack.album}
                    </span>
                    <span aria-hidden="true" className="hidden text-[var(--muted)] sm:inline">
                      ·
                    </span>
                    <span className="font-mono text-[11px] text-[var(--rose)]">
                      {currentTrack.format}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Visualizer Engine Switcher, Color Filter & Opacity (Desktop/Tablet overlay; rendered below video on mobile) */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="hidden flex-wrap items-center gap-2 sm:flex sm:justify-end"
          >
            <div
              role="group"
              aria-label="Color filter"
              className="flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-black/70 p-1 backdrop-blur-sm"
            >
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.title}
                  onClick={() => onChangeColorFilter(opt.id)}
                  className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    colorFilter === opt.id
                      ? 'bg-[var(--rose)] text-black'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Visualizer style"
              className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-black/70 p-1 backdrop-blur-sm"
            >
              {VISUALIZER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeVisualizerStyle(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    visualizerStyle === opt.id
                      ? 'bg-[var(--pink)] text-black'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {visualizerStyle !== 'off' && (
              <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-black/70 px-2.5 py-1.5 text-[11px] text-[var(--text)]/85 backdrop-blur-sm">
                <span className="whitespace-nowrap">Overlay</span>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={visualizerOpacity}
                  onChange={(e) => onChangeVisualizerOpacity(parseFloat(e.target.value))}
                  aria-label="Visualizer overlay opacity"
                  className="kuro-slider w-16"
                />
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated Mobile Visualizer Controls Strip (keeps mobile video frame unobstructed) */}
      <div className="flex flex-col gap-2 sm:hidden">
        <div
          role="group"
          aria-label="Mobile visualizer style"
          className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--card)] p-1"
        >
          {VISUALIZER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeVisualizerStyle(opt.id)}
              className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                visualizerStyle === opt.id
                  ? 'bg-[var(--pink)] text-black'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--text)]">
          <div
            role="group"
            aria-label="Mobile stage color filter"
            className="flex items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5 shrink-0"
          >
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.title}
                onClick={() => onChangeColorFilter(opt.id)}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  colorFilter === opt.id
                    ? 'bg-[var(--rose)] text-black'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {visualizerStyle !== 'off' && (
            <div className="flex flex-1 items-center justify-end gap-2 min-w-[130px]">
              <span className="whitespace-nowrap text-[11px] text-[var(--muted)]">Overlay</span>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={visualizerOpacity}
                onChange={(e) => onChangeVisualizerOpacity(parseFloat(e.target.value))}
                aria-label="Visualizer overlay opacity"
                className="kuro-slider flex-1 max-w-[140px]"
              />
            </div>
          )}
        </div>

        {(activeVisual.kind === 'video' || activeVisual.kind === 'gif') && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs text-[var(--text)]">
            <span className="whitespace-nowrap text-[11px] text-[var(--muted)]">Loop Speed</span>
            <div
              role="group"
              aria-label="Mobile loop playback speed"
              className="flex items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5 shrink-0"
            >
              {[0.5, 0.75, 1, 1.25].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onChangeVideoSpeed(rate)}
                  className={`rounded px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    videoSpeed === rate
                      ? 'bg-[var(--card)] text-[var(--pink)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {rate}×
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Looping Video & Backdrop Selector Strip */}
      <div
        ref={loopsSectionRef}
        id="loops"
        className={`rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 ${
          hideLoopsOnMobile ? 'hidden lg:block' : 'block'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-[var(--text)]">
              Looping Visualizer Videos &amp; Scenes
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Plays continuously in loop behind the audio visualizer. Supports MP4, WebM, and animated GIFs
              from GitHub, Google Drive, Local Folders, Dropbox / R2 / S3 links, or uploads.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(activeVisual.kind === 'video' || activeVisual.kind === 'gif') && (
              <div
                role="group"
                aria-label="Loop playback speed"
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5"
              >
                {[0.5, 0.75, 1, 1.25].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => onChangeVideoSpeed(rate)}
                    className={`rounded-md px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      videoSpeed === rate
                        ? 'bg-[var(--card)] text-[var(--pink)]'
                        : 'text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {rate}×
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowUrlForm((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Video / GIF URL</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Video / GIF</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*,image/gif,.gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadLocalVideo(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Inline Add Video URL Form */}
        {showUrlForm && (
          <form
            onSubmit={handleUrlSubmit}
            className="mt-3 flex flex-col gap-2.5 border-t border-[var(--border)] pt-3 sm:flex-row sm:items-center"
          >
            <input
              type="url"
              required
              value={videoUrlInput}
              onChange={(e) => setVideoUrlInput(e.target.value)}
              placeholder="https://raw.githubusercontent.com/user/repo/main/loop.mp4"
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
            />
            <input
              type="text"
              value={videoTitleInput}
              onChange={(e) => setVideoTitleInput(e.target.value)}
              placeholder="Optional title"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none sm:w-44"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="rounded-lg bg-[var(--pink)] px-3.5 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] whitespace-nowrap cursor-pointer"
              >
                Save Loop
              </button>
              <button
                type="button"
                onClick={() => setShowUrlForm(false)}
                className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Loops Grid */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visualLoops.map((item) => {
            const isSelected = item.id === activeVisual.id;
            const canDelete =
              Boolean(item.localDbKey) || item.source === 'url' || item.source === 'cloud';
            const requiresAuthThumb = item.source === 'gdrive' || Boolean(item.isPrivateRepo);

            return (
              <div
                key={item.id}
                className={`group relative overflow-hidden rounded-lg border transition-colors ${
                  isSelected
                    ? 'border-[var(--rose)] bg-black'
                    : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--rose)]/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectVisual(item)}
                  className="block w-full text-left cursor-pointer"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-black">
                    {requiresAuthThumb ? (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[var(--card)] to-black">
                        <SourceIcon
                          source={item.source}
                          cloudProvider={item.cloudProvider}
                          className="h-6 w-6"
                        />
                        <span className="font-mono text-[10px] text-[var(--muted)]">
                          {item.format}
                        </span>
                      </div>
                    ) : item.kind === 'backdrop' || item.kind === 'gif' ? (
                      <img
                        src={item.url}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <video
                        src={item.url}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  </div>

                  <div className="px-2.5 py-2">
                    <p className={`truncate text-xs font-medium ${isSelected ? 'text-[var(--pink)]' : 'text-[var(--text)]'}`}>
                      {item.title}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[11px] text-[var(--muted)]">
                      <SourceIcon
                        source={item.source}
                        cloudProvider={item.cloudProvider}
                        className="h-3 w-3"
                      />
                      <span className="truncate">
                        {item.repoSlug || getSourceLabel(item.source, item.cloudProvider)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">{item.format}</span>
                    </p>
                  </div>
                </button>

                {canDelete && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCustomVisual(item.id);
                    }}
                    aria-label={`Remove ${item.title}`}
                    className="absolute top-1.5 right-1.5 rounded-md bg-black/75 p-1.5 text-[var(--text)] opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 hover:bg-red-600 hover:text-white cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
