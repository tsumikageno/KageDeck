import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Activity,
  Eye,
  Film,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  Orbit,
  Grid3X3,
  CircleOff,
  Pause,
  Play,
  RectangleHorizontal,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Subtitles,
  Trash2,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { loadSubtitleFileAsVttUrl } from '../utils/subtitles';
import type {
  AudioTrack,
  StageColorFilter,
  VideoLoopItem,
  VisualizerStyle,
} from '../types/media';
import { audioEngine } from '../utils/audioEngine';
import { fetchPrivateMediaBlobUrl, parseGitHubInput } from '../utils/githubLoader';
import {
  fetchDriveMediaBlobUrl,
  isDriveStreamUrl,
  resolveDrivePlayableUrl,
} from '../utils/googleDrive';
import { GifLoopPlayer } from './GifLoopPlayer';
import { SourceIcon } from './SourceIcon';
import { VisualizerCanvas } from './VisualizerCanvas';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';
import { HlsRetryController } from '../utils/hlsRetry';
import { getYouTubeVideoId, isValidYouTubeChannelId } from '../utils/youtube';
import { loadYouTubeIframeApi } from '../utils/youtubeIframeApi';
import type { YouTubePlayer } from '../utils/youtubeIframeApi';

interface StagePanelProps {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  activeVisual: VideoLoopItem;
  visualizerStyle: VisualizerStyle;
  onChangeVisualizerStyle: (style: VisualizerStyle) => void;
  colorFilter: StageColorFilter;
  onChangeColorFilter: (filter: StageColorFilter) => void;
  filterIntensity: number;
  onChangeFilterIntensity: (intensity: number) => void;
  filterPulse: boolean;
  onToggleFilterPulse: () => void;
  visualizerOpacity: number;
  onChangeVisualizerOpacity: (opacity: number) => void;
  lowPowerFps: boolean;
  onToggleLowPowerFps: () => void;
  videoSpeed: number;
  onChangeVideoSpeed: (rate: number) => void;
  isTheaterMode: boolean;
  onToggleTheaterMode: () => void;
  onSetTheaterMode: (enabled: boolean) => void;
  githubToken: string;
  driveToken?: string | null;
  videoMuted: boolean;
  onToggleVideoMute: () => void;
  videoVolume: number;
  onChangeVideoVolume: (volume: number) => void;
  savedStreamsCount: number;
  onResetVisualDefaults: () => void;
  onClearSavedStreams: () => void;
}

const VISUALIZER_OPTIONS: Array<{ id: VisualizerStyle; label: string; icon: typeof Activity }> = [
  { id: 'horizon', label: 'Horizon', icon: Activity },
  { id: 'orbital', label: 'Orbital', icon: Orbit },
  { id: 'grid', label: 'Grid', icon: Grid3X3 },
  { id: 'starfield', label: 'Particles', icon: Sparkles },
  { id: 'off', label: 'Clean', icon: CircleOff },
];

const FILTER_OPTIONS: Array<{
  id: StageColorFilter;
  label: string;
  shortLabel: string;
  title: string;
}> = [
  {
    id: 'kage',
    label: 'Kage Rose',
    shortLabel: 'Kage Rose',
    title: 'Deep shadow contrast with Nook rose highlights',
  },
  {
    id: 'sakura',
    label: 'Sakura Soft',
    shortLabel: 'Sakura',
    title: 'Keeps bright scenes vibrant with a soft pastel pink wash',
  },
  {
    id: 'noir',
    label: 'Midnight Noir',
    shortLabel: 'Noir',
    title: 'High-contrast monochrome with subtle rose edge rim',
  },
  {
    id: 'matte',
    label: 'Cinema Matte',
    shortLabel: 'Matte',
    title: 'Lifted shadows and gentle warm tone for darker videos',
  },
  {
    id: 'raw',
    label: 'Raw',
    shortLabel: 'Raw',
    title: 'Original unfiltered media colors',
  },
];

function computeStageFilterCss(
  preset: StageColorFilter,
  intensity: number
): string | undefined {
  const s = Math.max(0, Math.min(1, intensity));
  if (preset === 'raw' || s <= 0.01) return undefined;

  if (preset === 'kage') {
    const contrast = (1 + 0.14 * s).toFixed(3);
    const saturate = (1 - 0.56 * s).toFixed(3);
    const brightness = (1 - 0.15 * s).toFixed(3);
    return `contrast(${contrast}) saturate(${saturate}) brightness(${brightness})`;
  }
  if (preset === 'sakura') {
    const contrast = (1 + 0.04 * s).toFixed(3);
    const saturate = (1 + 0.08 * s).toFixed(3);
    const brightness = (1 + 0.04 * s).toFixed(3);
    return `contrast(${contrast}) saturate(${saturate}) brightness(${brightness})`;
  }
  if (preset === 'noir') {
    const grayscale = s.toFixed(3);
    const contrast = (1 + 0.22 * s).toFixed(3);
    const brightness = (1 - 0.16 * s).toFixed(3);
    return `grayscale(${grayscale}) contrast(${contrast}) brightness(${brightness})`;
  }
  // matte
  const contrast = (1 - 0.08 * s).toFixed(3);
  const saturate = (1 - 0.34 * s).toFixed(3);
  const brightness = (1 + 0.08 * s).toFixed(3);
  return `contrast(${contrast}) saturate(${saturate}) brightness(${brightness})`;
}

type StageViewMode = 'auto' | 'mobile' | 'web';

export const STAGE_VIEW_STORAGE_KEY = 'kurodeck_stage_view_mode_v1';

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

function formatVideoTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function StagePanel({
  currentTrack,
  isPlaying,
  onTogglePlay,
  activeVisual,
  visualizerStyle,
  onChangeVisualizerStyle,
  colorFilter,
  onChangeColorFilter,
  filterIntensity,
  onChangeFilterIntensity,
  filterPulse,
  onToggleFilterPulse,
  visualizerOpacity,
  onChangeVisualizerOpacity,
  lowPowerFps,
  onToggleLowPowerFps,
  videoSpeed,
  onChangeVideoSpeed,
  isTheaterMode,
  onToggleTheaterMode,
  onSetTheaterMode,
  githubToken,
  driveToken,
  videoMuted,
  onToggleVideoMute,
  videoVolume,
  onChangeVideoVolume,
  savedStreamsCount,
  onResetVisualDefaults,
  onClearSavedStreams,
}: StagePanelProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const youtubeMountRef = useRef<HTMLDivElement | null>(null);
  const youtubePlayerRef = useRef<YouTubePlayer | null>(null);
  const backdropVideoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const subtitleInputRef = useRef<HTMLInputElement | null>(null);
  const pulseGlowRef = useRef<HTMLDivElement | null>(null);
  const videoSoundPopoverRef = useRef<HTMLDivElement | null>(null);
  const videoSoundTriggerRef = useRef<HTMLButtonElement | null>(null);
  const settingsDrawerRef = useRef<HTMLDivElement | null>(null);
  const privateBlobUrlRef = useRef<string | null>(null);
  const lastTimeSecondRef = useRef<number>(-1);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCssFullscreenFallback, setIsCssFullscreenFallback] = useState(false);
  const [stageViewMode, setStageViewMode] = useState<StageViewMode>(readSavedViewMode);
  const [videoDims, setVideoDims] = useState<{ width: number; height: number } | null>(null);
  const [idleHidden, setIdleHidden] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const resetViewMode = () => {
      setStageViewMode('auto');
      try {
        window.localStorage.setItem(STAGE_VIEW_STORAGE_KEY, 'auto');
      } catch {
        // Ignore storage access errors
      }
    };
    window.addEventListener('nook:reset-preferences', resetViewMode);
    return () => window.removeEventListener('nook:reset-preferences', resetViewMode);
  }, []);
  const [videoSoundOpen, setVideoSoundOpen] = useState(false);
  const hudTimerRef = useRef<number | null>(null);
  const [confirmClearStreams, setConfirmClearStreams] = useState(false);
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string>(activeVisual.url);
  const [resolvedVideoId, setResolvedVideoId] = useState<string>(activeVisual.id);
  const activeVisualIdRef = useRef(activeVisual.id);
  activeVisualIdRef.current = activeVisual.id;
  const [videoError, setVideoError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [videoPaused, setVideoPaused] = useState(false);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoBuffering, setVideoBuffering] = useState(false);
  const videoPausedRef = useRef(videoPaused);
  const videoMutedRef = useRef(videoMuted);
  const videoVolumeRef = useRef(videoVolume);
  const videoSpeedRef = useRef(videoSpeed);
  videoPausedRef.current = videoPaused;
  videoMutedRef.current = videoMuted;
  videoVolumeRef.current = videoVolume;
  videoSpeedRef.current = videoSpeed;
  const [assetLoading, setAssetLoading] = useState(activeVisual.kind !== 'video');
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [hasBuiltInCaptions, setHasBuiltInCaptions] = useState(false);
  const [customSubtitle, setCustomSubtitle] = useState<{ vttUrl: string; label: string } | null>(
    null
  );
  const captionsEnabledRef = useRef(captionsEnabled);
  captionsEnabledRef.current = captionsEnabled;
  const customSubtitleRef = useRef(customSubtitle);
  customSubtitleRef.current = customSubtitle;
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  // Ambient Scenes are decorative: always muted and never treated as watch mode,
  // so they cannot take over audio playback.
  const ambientMuted = activeVisual.isAmbient === true;
  const isCinemaSource =
    activeVisual.videoCategory === 'tv' || activeVisual.videoCategory === 'movie';
  const youtubeChannelId =
    activeVisual.youtubeChannelId && isValidYouTubeChannelId(activeVisual.youtubeChannelId)
      ? activeVisual.youtubeChannelId
      : null;
  const youtubeVideoId = getYouTubeVideoId(activeVisual.url);
  const isYouTubePlayer =
    activeVisual.kind === 'video' && Boolean(youtubeChannelId || youtubeVideoId);
  // Keep muted visual loops decorative; Watch Mode exposes media and caption tracks.
  const isWatchMode =
    isCinemaSource || (!videoMuted && !ambientMuted && activeVisual.kind === 'video');
  const isHlsStream =
    activeVisual.kind === 'video' &&
    !isYouTubePlayer &&
    (activeVisual.format?.toUpperCase().includes('HLS') ||
      resolvedVideoUrl.toLowerCase().includes('.m3u8'));
  const isVisualUrlPending = resolvedVideoId !== activeVisual.id;
  const showVisualLoading =
    !videoError &&
    !imgFailed &&
    (activeVisual.kind === 'video' ? videoBuffering || isVisualUrlPending : assetLoading);

  const inFullscreen = isFullscreen || isCssFullscreenFallback;
  const hudPaused = settingsOpen || videoSoundOpen || Boolean(videoError) || imgFailed;
  const hudPausedRef = useRef(hudPaused);
  hudPausedRef.current = hudPaused;

  const clearHudTimer = useCallback(() => {
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = null;
    }
  }, []);

  const scheduleHudHide = useCallback(
    (delayMs = 2800) => {
      clearHudTimer();
      if (hudPausedRef.current) return;
      hudTimerRef.current = window.setTimeout(() => {
        hudTimerRef.current = null;
        if (!hudPausedRef.current) {
          setIdleHidden(true);
        }
      }, delayMs);
    },
    [clearHudTimer]
  );

  const wakeHud = useCallback(() => {
    setIdleHidden(false);
    scheduleHudHide();
  }, [scheduleHudHide]);

  const hideHudNow = useCallback(() => {
    clearHudTimer();
    if (!hudPausedRef.current) {
      setIdleHidden(true);
    }
  }, [clearHudTimer]);
  const isPortraitSource = videoDims ? videoDims.height > videoDims.width : false;
  const effectivePortrait =
    stageViewMode === 'mobile' || (stageViewMode === 'auto' && isPortraitSource);
  const portraitAspectClass =
    stageViewMode === 'mobile' ? 'aspect-[9/16]' : getPortraitAspectClass(videoDims);
  const clampedIntensity = Math.max(0, Math.min(1, filterIntensity));
  const mediaFilterCss = useMemo(
    () => computeStageFilterCss(colorFilter, clampedIntensity),
    [colorFilter, clampedIntensity]
  );
  // Resolve private GitHub or Google Drive video URLs if needed
  useEffect(() => {
    let cancelled = false;
    setVideoError(null);
    setImgFailed(false);
    setVideoDims(null);

    const revokePrivateBlob = () => {
      if (privateBlobUrlRef.current) {
        URL.revokeObjectURL(privateBlobUrlRef.current);
        privateBlobUrlRef.current = null;
      }
    };

    if (
      activeVisual.kind !== 'backdrop' &&
      activeVisual.source === 'gdrive' &&
      activeVisual.driveFileId
    ) {
      revokePrivateBlob();
      const loader =
        activeVisual.kind === 'video'
          ? resolveDrivePlayableUrl(activeVisual.driveFileId, driveToken).then((r) => r.url)
          : fetchDriveMediaBlobUrl(activeVisual.driveFileId, driveToken);

      loader
        .then((playableUrl) => {
          if (cancelled) return;
          setResolvedVideoUrl(playableUrl);
          setResolvedVideoId(activeVisual.id);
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
              if (cancelled) {
                if (blobUrl.startsWith('blob:')) URL.revokeObjectURL(blobUrl);
                return;
              }
              revokePrivateBlob();
              if (blobUrl.startsWith('blob:')) {
                privateBlobUrlRef.current = blobUrl;
              }
              setResolvedVideoUrl(blobUrl);
              setResolvedVideoId(activeVisual.id);
            })
            .catch(() => {
              if (!cancelled) setVideoError('Unable to stream private repository video.');
            });
          return () => {
            cancelled = true;
            revokePrivateBlob();
          };
        }
      }
    }

    revokePrivateBlob();
    setResolvedVideoUrl(activeVisual.url);
    setResolvedVideoId(activeVisual.id);
    return () => {
      cancelled = true;
      revokePrivateBlob();
    };
  }, [activeVisual, githubToken, driveToken]);

  // Reset watch & subtitle state when visual source changes
  useEffect(() => {
    setVideoPaused(false);
    setVideoCurrentTime(0);
    lastTimeSecondRef.current = -1;
    setVideoDuration(0);
    setVideoSoundOpen(false);
    setVideoBuffering(activeVisual.kind === 'video');
    setAssetLoading(activeVisual.kind !== 'video');
    setHasBuiltInCaptions(false);
    setCustomSubtitle((prev) => {
      if (prev) URL.revokeObjectURL(prev.vttUrl);
      return null;
    });
  }, [activeVisual.id, activeVisual.kind]);

  // Revoke any uploaded custom subtitle object URL on unmount
  useEffect(() => {
    return () => {
      if (customSubtitleRef.current) {
        URL.revokeObjectURL(customSubtitleRef.current.vttUrl);
      }
    };
  }, []);

  // Attach HLS.js for .m3u8 live TV streams (with WebVTT & CEA-608/708 subtitle support)
  useEffect(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const videoEl = videoRef.current;
    if (activeVisual.kind !== 'video' || !isHlsStream || !videoEl || !resolvedVideoUrl) {
      return;
    }

    let cancelled = false;
    setVideoBuffering(true);

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        enableWebVTT: true,
        enableCEA708Captions: true,
        renderTextTracksNatively: true,
      });
      const retryController = new HlsRetryController();
      let retryTimer: ReturnType<typeof setTimeout> | null = null;
      hlsRef.current = hls;

      const syncHlsSubtitles = () => {
        if (cancelled) return;
        const tracks = hls.subtitleTracks || [];
        if (tracks.length > 0) {
          setHasBuiltInCaptions(true);
          if (hls.subtitleTrack === -1) {
            const enIdx = tracks.findIndex((t) =>
              /^(en|eng)/i.test(t.lang || t.name || '')
            );
            hls.subtitleTrack = enIdx >= 0 ? enIdx : 0;
          }
        }
        hls.subtitleDisplay = captionsEnabledRef.current && !customSubtitleRef.current;
      };

      hls.loadSource(resolvedVideoUrl);
      hls.attachMedia(videoEl);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (cancelled) return;
        retryController.reset();
        setVideoBuffering(false);
        syncHlsSubtitles();
        videoEl.play().catch(() => {
          // Autoplay policy handled gracefully
        });
      });
      hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, syncHlsSubtitles);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (cancelled || !data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          const delay = retryController.nextDelay('network');
          if (delay !== null) {
            setVideoBuffering(true);
            if (retryTimer !== null) clearTimeout(retryTimer);
            retryTimer = setTimeout(() => {
              if (!cancelled) hls.startLoad();
            }, delay);
            return;
          }
          hls.destroy();
          hlsRef.current = null;
          setVideoBuffering(false);
          setVideoError('Live stream is unreachable after several retries. Check the connection or try another stream.');
          return;
        }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          const delay = retryController.nextDelay('media');
          if (delay !== null) {
            setVideoBuffering(true);
            if (retryTimer !== null) clearTimeout(retryTimer);
            retryTimer = setTimeout(() => {
              if (!cancelled) hls.recoverMediaError();
            }, delay);
            return;
          }
          hls.destroy();
          hlsRef.current = null;
          setVideoBuffering(false);
          setVideoError('Live stream encountered repeated media errors. Try another stream or reload Nook.');
          return;
        }
        hls.destroy();
        hlsRef.current = null;
        setVideoBuffering(false);
        setVideoError('Live TV stream could not be loaded or is temporarily offline.');
      });

      return () => {
        cancelled = true;
        if (retryTimer !== null) clearTimeout(retryTimer);
        hls.destroy();
        if (hlsRef.current === hls) hlsRef.current = null;
      };
    }

    if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.src = resolvedVideoUrl;
      videoEl.play().catch(() => {});
      return () => {
        cancelled = true;
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      };
    }

    setVideoError('HLS video streaming is not supported in this browser.');
    return () => {
      cancelled = true;
    };
  }, [activeVisual.kind, isHlsStream, resolvedVideoUrl]);

  useEffect(() => {
    const mount = youtubeMountRef.current;
    if (!isYouTubePlayer || isVisualUrlPending || !mount) return;

    let cancelled = false;
    let player: YouTubePlayer | null = null;
    let playheadTimer: number | null = null;
    setVideoBuffering(true);

    void loadYouTubeIframeApi()
      .then((api) => {
        if (cancelled) return;

        const playerVars = {
          autoplay: 1,
          controls: 1,
          enablejsapi: 1,
          origin: window.location.origin,
          playsinline: 1,
          rel: 0,
        };
        const playerOptions = {
          height: '100%',
          width: '100%',
          playerVars,
          events: {
            onAutoplayBlocked: () => {
              if (cancelled) return;
              setVideoPaused(true);
              setVideoBuffering(false);
            },
            onReady: ({ target }: { target: YouTubePlayer }) => {
              if (cancelled) return;
              youtubePlayerRef.current = target;
              const iframe = target.getIframe();
              iframe.title = activeVisual.title;
              iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
              iframe.allowFullscreen = true;
              iframe.referrerPolicy = 'strict-origin-when-cross-origin';
              iframe.style.width = '100%';
              iframe.style.height = '100%';
              iframe.style.border = '0';
              target.setVolume(Math.round(videoVolumeRef.current * 100));
              if (videoMutedRef.current) target.mute();
              else target.unMute();
              target.setPlaybackRate(
                activeVisual.isLiveStream ? 1 : videoSpeedRef.current
              );
              if (videoPausedRef.current) target.pauseVideo();
              else target.playVideo();
              setVideoBuffering(false);

              playheadTimer = window.setInterval(() => {
                const currentPlayer = youtubePlayerRef.current;
                if (!currentPlayer) return;
                const currentTime = currentPlayer.getCurrentTime();
                if (Number.isFinite(currentTime)) {
                  const wholeSecond = Math.floor(currentTime);
                  if (wholeSecond !== lastTimeSecondRef.current) {
                    lastTimeSecondRef.current = wholeSecond;
                    setVideoCurrentTime(currentTime);
                  }
                }
                const duration = currentPlayer.getDuration();
                if (Number.isFinite(duration) && duration > 0) {
                  setVideoDuration(duration);
                }
              }, 500);
            },
            onStateChange: ({ data }: { data: number }) => {
              if (cancelled) return;
              if (data === api.PlayerState.PLAYING) {
                setVideoPaused(false);
                setVideoBuffering(false);
              } else if (data === api.PlayerState.PAUSED || data === api.PlayerState.ENDED) {
                setVideoPaused(true);
                setVideoBuffering(false);
              } else if (data === api.PlayerState.BUFFERING) {
                setVideoBuffering(true);
              }
            },
            onError: ({ data }: { data: number }) => {
              if (cancelled) return;
              setVideoBuffering(false);
              setVideoPaused(true);
              setVideoError(
                data === 101 || data === 150
                  ? 'This YouTube video does not allow embedded playback.'
                  : data === 100
                    ? 'This YouTube video is unavailable or private.'
                    : 'YouTube could not play this video. Check the link or try another stream.'
              );
            },
          },
        };

        if (youtubeChannelId) {
          const query = new URLSearchParams({
            autoplay: '1',
            channel: youtubeChannelId,
            controls: '1',
            enablejsapi: '1',
            origin: window.location.origin,
            playsinline: '1',
            rel: '0',
          });
          const iframe = document.createElement('iframe');
          iframe.src = `https://www.youtube.com/embed/live_stream?${query.toString()}`;
          iframe.title = activeVisual.title;
          iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
          iframe.allowFullscreen = true;
          iframe.referrerPolicy = 'strict-origin-when-cross-origin';
          iframe.style.width = '100%';
          iframe.style.height = '100%';
          iframe.style.border = '0';
          mount.replaceChildren(iframe);
          player = new api.Player(iframe, playerOptions);
        } else if (youtubeVideoId) {
          const playerMount = document.createElement('div');
          playerMount.style.width = '100%';
          playerMount.style.height = '100%';
          mount.replaceChildren(playerMount);
          player = new api.Player(playerMount, {
            ...playerOptions,
            videoId: youtubeVideoId,
          });
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setVideoBuffering(false);
        setVideoError(
          error instanceof Error
            ? error.message
            : 'Unable to load the YouTube IFrame Player API.'
        );
      });

    return () => {
      cancelled = true;
      if (playheadTimer !== null) window.clearInterval(playheadTimer);
      if (youtubePlayerRef.current === player) youtubePlayerRef.current = null;
      player?.destroy();
      mount.replaceChildren();
    };
  }, [
    activeVisual.id,
    activeVisual.isLiveStream,
    activeVisual.title,
    isYouTubePlayer,
    isVisualUrlPending,
    youtubeChannelId,
    youtubeVideoId,
  ]);

  // Keep native HTML5 TextTracks and HLS subtitle display synced with CC toggle
  useEffect(() => {
    const videoEl = videoRef.current;
    if (hlsRef.current) {
      hlsRef.current.subtitleDisplay = captionsEnabled && !customSubtitle;
    }
    if (!videoEl) return;

    const applyTrackModes = () => {
      const tracks = videoEl.textTracks;
      if (!tracks || tracks.length === 0) return;
      setHasBuiltInCaptions(true);

      let chosenIndex = -1;
      if (customSubtitle) {
        for (let i = 0; i < tracks.length; i++) {
          if (tracks[i].label === customSubtitle.label) {
            chosenIndex = i;
            break;
          }
        }
      }
      if (chosenIndex === -1) {
        for (let i = 0; i < tracks.length; i++) {
          if (tracks[i].kind === 'subtitles' || tracks[i].kind === 'captions') {
            if (chosenIndex === -1) chosenIndex = i;
            if (/^(en|eng)/i.test(tracks[i].language || tracks[i].label || '')) {
              chosenIndex = i;
              break;
            }
          }
        }
      }
      if (chosenIndex === -1) chosenIndex = 0;

      for (let i = 0; i < tracks.length; i++) {
        tracks[i].mode = captionsEnabled && i === chosenIndex ? 'showing' : 'disabled';
      }
    };

    applyTrackModes();
    const textTracks = videoEl.textTracks;
    textTracks?.addEventListener('addtrack', applyTrackModes);
    return () => {
      textTracks?.removeEventListener('addtrack', applyTrackModes);
    };
  }, [captionsEnabled, customSubtitle, resolvedVideoUrl]);

  // Apply playback speed, mute, and volume to primary and ambient looping video
  useEffect(() => {
    if (youtubePlayerRef.current) {
      youtubePlayerRef.current.setPlaybackRate(
        activeVisual.isLiveStream ? 1 : videoSpeed
      );
      youtubePlayerRef.current.setVolume(Math.round(videoVolume * 100));
      if (videoMuted || ambientMuted) youtubePlayerRef.current.mute();
      else youtubePlayerRef.current.unMute();
      if (videoPaused) youtubePlayerRef.current.pauseVideo();
      else youtubePlayerRef.current.playVideo();
    }

    if (videoRef.current) {
      videoRef.current.playbackRate = activeVisual.isLiveStream ? 1 : videoSpeed;
      videoRef.current.muted = ambientMuted || videoMuted;
      videoRef.current.volume = Math.max(0, Math.min(1, videoVolume));
      if (!videoPaused) {
        videoRef.current.play().catch(() => {
          // Autoplay policy handled gracefully
        });
      }
    }
    if (backdropVideoRef.current) {
      backdropVideoRef.current.playbackRate = activeVisual.isLiveStream ? 1 : videoSpeed;
      backdropVideoRef.current.muted = true;
      backdropVideoRef.current.play().catch(() => {
        // Autoplay policy handled gracefully
      });
    }
  }, [
    resolvedVideoUrl,
    videoSpeed,
    effectivePortrait,
    videoMuted,
    ambientMuted,
    videoVolume,
    videoPaused,
    activeVisual.isLiveStream,
  ]);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      const active = document.fullscreenElement === stageRef.current;
      setIsFullscreen(active);
      wakeHud();
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [wakeHud]);

  // Auto-hide controls after inactivity in Standard, Theater, and Fullscreen views
  // (kept visible whenever a Stage menu/popover is open or an error banner is shown)
  useEffect(() => {
    if (hudPaused) {
      clearHudTimer();
      setIdleHidden(false);
      return;
    }
    wakeHud();
    return () => {
      clearHudTimer();
    };
  }, [hudPaused, inFullscreen, isTheaterMode, activeVisual.id, wakeHud, clearHudTimer]);

  // Wake HUD on global mouse/keyboard activity while in Fullscreen
  useEffect(() => {
    if (!inFullscreen || hudPaused) return;
    const onWindowWake = () => wakeHud();
    window.addEventListener('mousemove', onWindowWake);
    window.addEventListener('keydown', onWindowWake);
    return () => {
      window.removeEventListener('mousemove', onWindowWake);
      window.removeEventListener('keydown', onWindowWake);
    };
  }, [inFullscreen, hudPaused, wakeHud]);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const closeVideoSound = useCallback(() => setVideoSoundOpen(false), []);

  useModalFocusTrap(settingsOpen, settingsDrawerRef, closeSettings);
  useModalFocusTrap(videoSoundOpen, videoSoundPopoverRef, closeVideoSound, {
    enabled: activeVisual.kind === 'video',
  });

  // Reset two-step clear confirmation when Stage Settings drawer closes
  useEffect(() => {
    if (!settingsOpen) {
      setConfirmClearStreams(false);
    }
  }, [settingsOpen]);

  // Close Video Sound popover on outside pointerdown
  useEffect(() => {
    if (!videoSoundOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        videoSoundPopoverRef.current?.contains(target) ||
        videoSoundTriggerRef.current?.contains(target)
      ) {
        return;
      }
      setVideoSoundOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [videoSoundOpen]);

  // Listen to prefers-reduced-motion changes dynamically
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setPrefersReducedMotion(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Audio-reactive filter pulse (GPU compositor opacity + scale only, zero React re-renders)
  useEffect(() => {
    const glowEl = pulseGlowRef.current;
    if (!glowEl) return;

    if (!isPlaying || !filterPulse || colorFilter === 'raw' || clampedIntensity <= 0.01) {
      glowEl.style.opacity = '0';
      glowEl.style.transform = 'scale(1)';
      return;
    }

    if (prefersReducedMotion) {
      glowEl.style.opacity = String((0.18 * clampedIntensity).toFixed(3));
      glowEl.style.transform = 'scale(1)';
      return;
    }

    const freqBuffer = new Uint8Array(new ArrayBuffer(128));
    let rafId = 0;
    let lastTime = 0;
    let smoothedBass = 0;
    let isVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let isInViewport = true;
    const minFrameMs = lowPowerFps ? 33 : 16;

    const tick = (now: number) => {
      if (!isVisible || !isInViewport) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
      if (lastTime !== 0 && now - lastTime < minFrameMs) return;
      lastTime = now;

      audioEngine.getFrequencyData(freqBuffer);
      let bassSum = 0;
      for (let i = 0; i < 10; i++) bassSum += freqBuffer[i];
      const bassEnergy = bassSum / (10 * 255);

      smoothedBass += (bassEnergy - smoothedBass) * (bassEnergy > smoothedBass ? 0.36 : 0.14);
      const pulseStrength = Math.min(1, smoothedBass * 1.35) * clampedIntensity;

      glowEl.style.opacity = (0.04 + pulseStrength * 0.72).toFixed(3);
      glowEl.style.transform = `scale(${(1 + pulseStrength * 0.025).toFixed(4)})`;
    };

    const scheduleFrame = () => {
      if (rafId !== 0 || !isVisible || !isInViewport) return;
      lastTime = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const stopFrame = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      isVisible = !document.hidden;
      if (isVisible && isInViewport) scheduleFrame();
      else stopFrame();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && stageRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isInViewport = entry ? entry.isIntersecting : true;
          if (isVisible && isInViewport) scheduleFrame();
          else stopFrame();
        },
        { threshold: 0.01 }
      );
      observer.observe(stageRef.current);
    }

    scheduleFrame();
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      observer?.disconnect();
      stopFrame();
    };
  }, [isPlaying, filterPulse, colorFilter, clampedIntensity, lowPowerFps, prefersReducedMotion]);

  // Allow Escape to exit mobile/CSS fullscreen fallback
  useEffect(() => {
    if (!isCssFullscreenFallback) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCssFullscreenFallback(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCssFullscreenFallback]);

  const toggleFullscreen = async () => {
    if (isCssFullscreenFallback) {
      setIsCssFullscreenFallback(false);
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
        // Fall back to fixed viewport fullscreen (common on iOS Safari)
      }
    }
    setIsCssFullscreenFallback(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (isCssFullscreenFallback) {
          setIsCssFullscreenFallback(false);
        } else if (document.fullscreenElement === stageRef.current) {
          void document.exitFullscreen().catch(() => {});
        } else if (stageRef.current?.requestFullscreen) {
          void stageRef.current.requestFullscreen().catch(() => {
            setIsCssFullscreenFallback(true);
          });
        } else {
          setIsCssFullscreenFallback(true);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCssFullscreenFallback]);

  const handleTheaterButtonClick = async () => {
    if (inFullscreen) {
      if (document.fullscreenElement === stageRef.current) {
        await document.exitFullscreen().catch(() => {});
      }
      setIsCssFullscreenFallback(false);
      onSetTheaterMode(true);
      return;
    }
    onToggleTheaterMode();
  };

  const handleChangeViewMode = (mode: StageViewMode) => {
    setStageViewMode(mode);
    try {
      window.localStorage.setItem(STAGE_VIEW_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
  };

  const handleToggleVideoPlay = () => {
    if (isYouTubePlayer) {
      if (videoPaused) {
        setVideoPaused(false);
        youtubePlayerRef.current?.playVideo();
      } else {
        setVideoPaused(true);
        youtubePlayerRef.current?.pauseVideo();
      }
      return;
    }

    const el = videoRef.current;
    const backdropEl = backdropVideoRef.current;
    if (!el) return;
    if (el.paused) {
      setVideoPaused(false);
      void el.play().catch(() => {});
      void backdropEl?.play().catch(() => {});
    } else {
      setVideoPaused(true);
      el.pause();
      backdropEl?.pause();
    }
  };

  const handleSeekVideo = (sec: number) => {
    wakeHud();
    if (isYouTubePlayer) {
      youtubePlayerRef.current?.seekTo(sec, true);
      lastTimeSecondRef.current = Math.floor(sec);
      setVideoCurrentTime(sec);
      return;
    }

    const el = videoRef.current;
    const backdropEl = backdropVideoRef.current;
    if (!el || activeVisual.isLiveStream) return;
    el.currentTime = sec;
    if (backdropEl) {
      backdropEl.currentTime = sec;
    }
    lastTimeSecondRef.current = Math.floor(sec);
    setVideoCurrentTime(sec);
  };

  return (
    <section id="stage" className="flex flex-col gap-3 sm:gap-5">
      {/* Looping Visual & Visualizer Stage (Default, Theater Mode, or Fullscreen) */}
      <div
        ref={stageRef}
        onPointerEnter={(e) => {
          if (e.pointerType !== 'touch') {
            wakeHud();
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== 'touch') {
            wakeHud();
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') {
            hideHudNow();
          }
        }}
        onFocusCapture={() => wakeHud()}
        onClick={(e) => {
          // Resolve clicks/taps from nested canvas/video/image children to their Stage surface wrapper.
          const target = e.target;
          const isStageSurface =
            target === e.currentTarget ||
            (target instanceof Element && target.closest('[data-stage-surface="true"]'));
          if (isStageSurface) {
            if (idleHidden) {
              wakeHud();
            } else {
              hideHudNow();
            }
          }
        }}
        onDoubleClick={(e) => {
          const target = e.target;
          const isStageSurface =
            target === e.currentTarget ||
            (target instanceof Element && target.closest('[data-stage-surface="true"]'));
          if (isStageSurface) {
            void toggleFullscreen();
          }
        }}
        className={`group relative flex items-center justify-center overflow-hidden bg-[var(--bg)] ${
          idleHidden && !hudPaused ? 'cursor-none' : ''
        } ${
          inFullscreen
            ? 'fixed inset-0 z-50 h-[100dvh] w-[100dvw] rounded-none border-none'
            : isTheaterMode
            ? `w-full rounded-none border-y border-[var(--border)] bg-black ${
                effectivePortrait
                  ? 'h-[62dvh] min-h-[340px] sm:h-[74dvh] max-h-[820px]'
                  : 'h-[52dvh] min-h-[280px] sm:h-[72dvh] sm:min-h-[420px] max-h-[820px]'
              }`
            : `-mx-3 border-y border-[var(--border)] sm:mx-0 sm:aspect-video sm:w-full sm:rounded-xl sm:border ${
                effectivePortrait ? `${portraitAspectClass} max-h-[72dvh] sm:max-h-none` : 'aspect-video'
              }`
        }`}
      >
        {/* Ambient blurred flanks when rendering a portrait frame inside a widescreen stage */}
        {effectivePortrait && !videoError && !imgFailed && !isVisualUrlPending && (
          activeVisual.kind === 'video' && !isHlsStream && !isYouTubePlayer ? (
            <video
              ref={backdropVideoRef}
              key={`ambient-${resolvedVideoUrl}`}
              src={resolvedVideoUrl}
              loop={!activeVisual.isLiveStream}
              muted
              autoPlay
              playsInline
              aria-hidden="true"
              data-stage-surface="true"
              style={mediaFilterCss ? { filter: mediaFilterCss } : undefined}
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
            />
          ) : (
            <img
              src={
                activeVisual.kind === 'gif'
                  ? resolvedVideoUrl
                  : activeVisual.posterUrl || activeVisual.url
              }
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              data-stage-surface="true"
              style={mediaFilterCss ? { filter: mediaFilterCss } : undefined}
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
            />
          )
        )}

        {/* Fitted Visual + Audio-Reactive Canvas Frame */}
        <div
          data-stage-surface="true"
          className={`relative overflow-hidden bg-black ${
            effectivePortrait
              ? `h-full max-w-full ${portraitAspectClass} shadow-[0_0_40px_rgba(0,0,0,0.85)] sm:border-x sm:border-[var(--border)]/70`
              : isTheaterMode && !inFullscreen
              ? 'mx-auto h-full max-w-full aspect-video'
              : 'h-full w-full'
          }`}
        >
          {/* Background Layer: Looping Video, Live TV / Archive Movie, Animated GIF, OR Ambient Backdrop */}
          {activeVisual.kind === 'video' ? (
            videoError ? (
              <div
                data-stage-surface="true"
                role="alert"
                className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[var(--card)] via-[#0B0B0B] to-[var(--bg)] p-6 text-center"
              >
                {activeVisual.videoCategory === 'tv' ? (
                  <Tv className="mb-3 h-8 w-8 text-[var(--rose)]" />
                ) : (
                  <Film className="mb-3 h-8 w-8 text-[var(--rose)]" />
                )}
                <p className="text-sm font-medium text-[var(--text)]">{videoError}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Try another stream, MP4/WebM/GIF loop, or switch to another visual below.
                </p>
              </div>
            ) : isVisualUrlPending ? (
              <div
                data-stage-surface="true"
                className="h-full w-full bg-black"
              />
            ) : isYouTubePlayer ? (
              <div
                ref={youtubeMountRef}
                key={`youtube-${activeVisual.id}`}
                data-stage-surface="true"
                className="h-full w-full bg-black"
              />
            ) : (
              <video
                ref={videoRef}
                data-stage-surface="true"
                key={resolvedVideoUrl}
                src={isHlsStream ? undefined : resolvedVideoUrl}
                poster={activeVisual.posterUrl}
                loop={!activeVisual.isLiveStream && activeVisual.videoCategory !== 'movie'}
                muted={ambientMuted || videoMuted}
                aria-hidden={!isWatchMode}
                autoPlay
                playsInline
                onLoadedMetadata={(e) => {
                  const el = e.currentTarget;
                  if (el.videoWidth > 0 && el.videoHeight > 0) {
                    setVideoDims({ width: el.videoWidth, height: el.videoHeight });
                  }
                  if (Number.isFinite(el.duration) && el.duration > 0) {
                    setVideoDuration(el.duration);
                  }
                  setVideoBuffering(false);
                }}
                onTimeUpdate={(e) => {
                  const el = e.currentTarget;
                  const wholeSecond = Math.floor(el.currentTime);
                  if (wholeSecond !== lastTimeSecondRef.current) {
                    lastTimeSecondRef.current = wholeSecond;
                    setVideoCurrentTime(el.currentTime);
                  }
                  if (Number.isFinite(el.duration) && el.duration > 0) {
                    setVideoDuration(el.duration);
                  }
                }}
                onWaiting={() => setVideoBuffering(true)}
                onPlaying={() => {
                  setVideoBuffering(false);
                  setVideoPaused(false);
                  void backdropVideoRef.current?.play().catch(() => {});
                }}
                onPause={() => {
                  setVideoPaused(true);
                  backdropVideoRef.current?.pause();
                }}
                onError={() => {
                  if (isHlsStream) return;
                  if (
                    activeVisual.source === 'gdrive' &&
                    activeVisual.driveFileId &&
                    isDriveStreamUrl(resolvedVideoUrl)
                  ) {
                    const requestedVisualId = activeVisual.id;
                    void fetchDriveMediaBlobUrl(activeVisual.driveFileId, driveToken)
                      .then((blobUrl) => {
                        if (activeVisualIdRef.current !== requestedVisualId) return;
                        setResolvedVideoUrl(blobUrl);
                        setResolvedVideoId(requestedVisualId);
                      })
                      .catch((err) => {
                        if (activeVisualIdRef.current !== requestedVisualId) return;
                        setVideoDims(null);
                        setVideoError(
                          err instanceof Error
                            ? err.message
                            : 'Unable to stream Google Drive media.'
                        );
                      });
                    return;
                  }
                  setVideoDims(null);
                  setVideoBuffering(false);
                  setVideoError(
                    'Video stream could not be decoded. Make sure the file is a direct MP4, WebM, HLS .m3u8, or GIF link.'
                  );
                }}
                style={mediaFilterCss ? { filter: mediaFilterCss } : undefined}
                className={`stage-media-enter h-full w-full transition-[filter] duration-200 ${
                  isCinemaSource ? 'object-contain bg-black' : 'object-cover'
                }`}
              >
                {customSubtitle && (
                  <track
                    key={customSubtitle.vttUrl}
                    kind="subtitles"
                    src={customSubtitle.vttUrl}
                    label={customSubtitle.label}
                    srcLang="en"
                    default={captionsEnabled}
                  />
                )}
              </video>
            )
          ) : videoError ? (
            <div
              data-stage-surface="true"
              role="alert"
              className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[var(--card)] via-[#0B0B0B] to-[var(--bg)] p-6 text-center"
            >
              <Film className="mb-3 h-8 w-8 text-[var(--rose)]" />
              <p className="text-sm font-medium text-[var(--text)]">{videoError}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Try another GIF/MP4 loop or switch to another visual below.
              </p>
            </div>
          ) : isVisualUrlPending ? (
            <div data-stage-surface="true" className="h-full w-full bg-black" />
          ) : !imgFailed ? (
            activeVisual.kind === 'gif' ? (
              <GifLoopPlayer
                key={`stage-gif-${resolvedVideoUrl}`}
                src={resolvedVideoUrl}
                alt={activeVisual.title}
                speed={videoSpeed}
                onDimensions={(dims) => {
                  setVideoDims(dims);
                  setAssetLoading(false);
                }}
                onError={() => {
                  setVideoDims(null);
                  setAssetLoading(false);
                  setImgFailed(true);
                }}
                style={mediaFilterCss ? { filter: mediaFilterCss } : undefined}
                className="stage-media-enter h-full w-full object-cover transition-[filter] duration-200"
              />
            ) : (
              <img
                key={activeVisual.id}
                data-stage-surface="true"
                src={activeVisual.url}
                alt={activeVisual.title}
                referrerPolicy="no-referrer"
                onLoad={(e) => {
                  const el = e.currentTarget;
                  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                    setVideoDims({ width: el.naturalWidth, height: el.naturalHeight });
                  }
                  setAssetLoading(false);
                }}
                onError={() => {
                  setVideoDims(null);
                  setAssetLoading(false);
                  setImgFailed(true);
                }}
                style={mediaFilterCss ? { filter: mediaFilterCss } : undefined}
                className="stage-media-drift h-full w-full object-cover transition-[filter] duration-200"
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

          {showVisualLoading && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/20 backdrop-blur-[2px]"
            >
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/65 px-3.5 py-2 nook-type-label font-medium tracking-wide text-white/85 shadow-lg backdrop-blur-md">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--pink)]" />
                <span>{activeVisual.isLiveStream ? 'Tuning in' : 'Loading visual'}</span>
              </div>
            </div>
          )}

          {videoPaused && isWatchMode && !showVisualLoading && !videoError && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3.5 py-2 nook-type-caption font-semibold tracking-[0.16em] text-white/80 shadow-lg backdrop-blur-md">
                <Pause className="h-3 w-3" />
                <span>PAUSED</span>
              </div>
            </div>
          )}

          {/* Brand Color Grade Overlay Layers scaled smoothly by filterIntensity */}
          {colorFilter === 'kage' && !videoError && !imgFailed && clampedIntensity > 0.01 && (
            <>
              <div
                aria-hidden="true"
                style={{ opacity: 0.82 * clampedIntensity }}
                className="pointer-events-none absolute inset-0 mix-blend-color bg-[linear-gradient(155deg,rgba(255,234,242,0.75)_0%,rgba(232,184,196,0.92)_52%,rgba(36,18,24,0.95)_100%)]"
              />
              <div
                aria-hidden="true"
                style={{ opacity: 0.62 * clampedIntensity }}
                className="pointer-events-none absolute inset-0 mix-blend-soft-light bg-[radial-gradient(circle_at_50%_42%,rgba(255,234,242,0.48),rgba(14,8,11,0.78)_78%)]"
              />
              <div
                aria-hidden="true"
                style={{ opacity: clampedIntensity }}
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(232,184,196,0.08)_28%,rgba(0,0,0,0.58)_100%)]"
              />
            </>
          )}
          {colorFilter === 'sakura' && !videoError && !imgFailed && clampedIntensity > 0.01 && (
            <>
              <div
                aria-hidden="true"
                style={{ opacity: 0.85 * clampedIntensity }}
                className="pointer-events-none absolute inset-0 mix-blend-screen bg-[linear-gradient(145deg,rgba(255,234,242,0.24)_0%,rgba(232,184,196,0.2)_52%,rgba(20,10,14,0.08)_100%)]"
              />
              <div
                aria-hidden="true"
                style={{ opacity: 0.68 * clampedIntensity }}
                className="pointer-events-none absolute inset-0 mix-blend-soft-light bg-[radial-gradient(circle_at_50%_40%,rgba(255,234,242,0.42),transparent_76%)]"
              />
            </>
          )}
          {colorFilter === 'noir' && !videoError && !imgFailed && clampedIntensity > 0.01 && (
            <div
              aria-hidden="true"
              style={{ opacity: clampedIntensity }}
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(245,242,240,0.04)_28%,rgba(232,184,196,0.12)_68%,rgba(0,0,0,0.68)_100%)]"
            />
          )}
          {colorFilter === 'matte' && !videoError && !imgFailed && clampedIntensity > 0.01 && (
            <>
              <div
                aria-hidden="true"
                style={{ opacity: 0.72 * clampedIntensity }}
                className="pointer-events-none absolute inset-0 mix-blend-lighten bg-[linear-gradient(180deg,rgba(232,184,196,0.12)_0%,rgba(36,24,29,0.28)_100%)]"
              />
              <div
                aria-hidden="true"
                style={{ opacity: clampedIntensity }}
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_45%,rgba(0,0,0,0.42)_100%)]"
              />
            </>
          )}

          {/* Audio-Reactive Beat Pulse Rim & Soft Bloom Layer */}
          <div
            ref={pulseGlowRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-0 mix-blend-screen transition-none bg-[radial-gradient(circle_at_50%_46%,rgba(255,234,242,0.14)_0%,rgba(232,184,196,0.06)_52%,rgba(232,184,196,0.34)_100%)]"
          />

          {/* Audio-Reactive Canvas Visualizer Overlay (auto-paused in Cinema Watch Mode) */}
          <VisualizerCanvas
            styleMode={isWatchMode ? 'off' : visualizerStyle}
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
          onPointerDown={(e) => {
            e.stopPropagation();
            wakeHud();
          }}
          onClick={(e) => {
            e.stopPropagation();
            wakeHud();
          }}
          onFocusCapture={() => wakeHud()}
          className={`stage-hud-transition absolute inset-x-0 top-0 flex items-center justify-between gap-2 ${
            inFullscreen ? 'stage-hud-safe-top' : 'p-3 sm:p-5'
          } sm:gap-4 ${idleHidden ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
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
              {activeVisual.isLiveStream
                ? 'LIVE TV'
                : activeVisual.videoCategory === 'movie'
                ? 'Archive Movie'
                : activeVisual.kind === 'video'
                ? `Loop ${videoSpeed}×`
                : activeVisual.kind === 'gif'
                ? `GIF ${videoSpeed}×`
                : 'Ambient Stage'}
            </span>
            {videoBuffering && activeVisual.kind === 'video' && !videoError && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--pink)] shrink-0" />
            )}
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
              {activeVisual.kind === 'video' && !ambientMuted && (
                <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    ref={videoSoundTriggerRef}
                    type="button"
                    onClick={() => setVideoSoundOpen((open) => !open)}
                    aria-label="Video sound settings"
                    aria-expanded={videoSoundOpen}
                    aria-controls="stage-video-sound-popover"
                    title="Video sound settings"
                    className={`flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border)] bg-black/65 backdrop-blur-sm transition-colors hover:border-[var(--rose)] hover:text-[var(--text)] ${
                      !videoMuted ? 'text-[var(--pink)]' : 'text-[var(--muted)]'
                    }`}
                  >
                    {videoMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  {videoSoundOpen && (
                    <div
                      ref={videoSoundPopoverRef}
                      id="stage-video-sound-popover"
                      role="dialog"
                      aria-modal="true"
                      aria-label="Video sound settings"
                      tabIndex={-1}
                      className="absolute right-0 top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--border)] bg-[var(--card)]/85 p-3 text-[var(--text)] shadow-2xl backdrop-blur-xl focus:outline-none"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-semibold tracking-wide">Video audio</span>
                        <button
                          type="button"
                          onClick={() => setVideoSoundOpen(false)}
                          aria-label="Close video sound settings"
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--muted)] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={onToggleVideoMute}
                        aria-pressed={!videoMuted}
                        className="flex w-full items-center justify-between rounded-lg border border-[var(--border)] bg-white/[0.04] px-2.5 py-2 text-xs transition-colors hover:bg-white/[0.08]"
                      >
                        <span className="flex items-center gap-2">
                          {videoMuted ? <VolumeX className="h-4 w-4 text-[var(--muted)]" /> : <Volume2 className="h-4 w-4 text-[var(--pink)]" />}
                          {videoMuted ? 'Enable video sound' : 'Mute video sound'}
                        </span>
                        <span className="nook-type-caption text-[var(--muted)]">{videoMuted ? 'OFF' : 'ON'}</span>
                      </button>
                      <div className="mt-3 flex items-center gap-2">
                        <VolumeX className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                        <input
                          id="stage-video-volume"
                          name="stage-video-volume"
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={videoVolume}
                          onChange={(e) => onChangeVideoVolume(parseFloat(e.target.value))}
                          aria-label="Video sound volume"
                          className="kuro-slider min-w-0 flex-1"
                        />
                        <Volume2 className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                      </div>
                      <p className="mt-2 nook-type-caption leading-relaxed text-[var(--muted)]">
                        Enabling video audio pauses background music.
                      </p>
                    </div>
                  )}
                </div>
              )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleTheaterButtonClick();
              }}
              aria-label={isTheaterMode && !inFullscreen ? 'Exit theater mode' : 'Theater'}
              aria-pressed={isTheaterMode && !inFullscreen}
              title={isTheaterMode && !inFullscreen ? 'Exit theater' : 'Theater'}
              className={`flex h-10 w-10 items-center justify-center rounded-md border transition-colors shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pink)] ${
                isTheaterMode && !inFullscreen
                  ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]'
                  : 'border-[var(--border)] bg-black/65 text-[var(--text)] hover:border-[var(--rose)] hover:text-[var(--pink)]'
              }`}
            >
              <RectangleHorizontal className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void toggleFullscreen();
              }}
              aria-label={inFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              title={inFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              className="flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border)] bg-black/65 text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pink)]"
            >
              {inFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open full Stage settings"
                title="More Stage settings"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-black/65 text-[var(--muted)] backdrop-blur-sm transition-colors hover:border-[var(--rose)]/70 hover:text-[var(--pink)] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pink)]"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
          </div>
        </div>

        {/* Bottom Stage Info, Watch Controls & Desktop Visualizer Switcher */}
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            wakeHud();
          }}
          onClick={(e) => {
            e.stopPropagation();
            wakeHud();
          }}
          onFocusCapture={() => wakeHud()}
          className={`stage-hud-transition absolute inset-x-0 bottom-0 flex flex-col gap-2.5 ${
            inFullscreen ? 'stage-hud-safe-bottom' : 'p-3 sm:p-5'
          } ${idleHidden ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
        >
          {/* VOD Movie / MP4 Timeline when in Watch Mode */}
          {isWatchMode &&
            activeVisual.kind === 'video' &&
            !activeVisual.isLiveStream &&
            videoDuration > 0 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-2.5 nook-type-label font-mono tabular-nums text-[var(--text)]/90"
              >
                <span className="w-11 text-right text-[var(--muted)]">
                  {formatVideoTime(videoCurrentTime)}
                </span>
                <input
                  id="stage-video-seek"
                  name="stage-video-seek"
                  type="range"
                  min={0}
                  max={videoDuration}
                  step={1}
                  value={Math.min(videoCurrentTime, videoDuration)}
                  onChange={(e) => handleSeekVideo(parseFloat(e.target.value))}
                  aria-label="Seek video timeline"
                  className="kuro-slider flex-1"
                />
                <span className="w-11 text-[var(--muted)]">
                  {formatVideoTime(videoDuration)}
                </span>
              </div>
            )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            {/* Primary Readout: Video Watch Controls OR Current Audio Track */}
            <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-start">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isWatchMode) {
                      handleToggleVideoPlay();
                    } else {
                      onTogglePlay();
                    }
                  }}
                  aria-label={
                    isWatchMode
                      ? videoPaused
                        ? 'Play video'
                        : 'Pause video'
                      : isPlaying
                      ? 'Pause audio'
                      : 'Play audio'
                  }
                  className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full bg-[var(--pink)] text-black transition-all duration-150 hover:bg-[var(--rose)] active:scale-95 cursor-pointer"
                >
                  {(isWatchMode ? !videoPaused : isPlaying) ? (
                    <Pause className="h-4 w-4 sm:h-5 sm:w-5 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 sm:h-5 sm:w-5 translate-x-0.5 fill-current" />
                  )}
                </button>

                <div className="min-w-0">
                  <h1 className="font-display truncate text-base font-semibold tracking-tight text-[var(--text)] sm:text-xl">
                    {isWatchMode
                      ? activeVisual.title
                      : currentTrack
                      ? currentTrack.title
                      : 'Select a Track to Begin'}
                  </h1>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text)]/80">
                    {isWatchMode ? (
                      <>
                        <SourceIcon
                          source={activeVisual.source}
                          cloudProvider={activeVisual.cloudProvider}
                          className="h-3.5 w-3.5"
                        />
                        <span className="truncate">
                          {activeVisual.videoCategory === 'tv'
                            ? 'Live Television'
                            : activeVisual.videoCategory === 'movie'
                            ? 'Public-Domain Cinema'
                            : 'Video Audio Active'}
                        </span>
                        <span aria-hidden="true" className="text-[var(--muted)]">
                          ·
                        </span>
                        {activeVisual.isLiveStream ? (
                          <span className="nook-status-badge nook-status-live font-mono">LIVE</span>
                        ) : (
                          <span className="font-mono nook-type-label text-[var(--rose)]">
                            {activeVisual.format}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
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
                            <span className="font-mono nook-type-label text-[var(--rose)]">
                              {currentTrack.format}
                            </span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>


            </div>

          {/* Quick visualizer presets keep the most-used Stage control one tap away. */}
          <div
            role="group"
            aria-label="Stage quick controls"
            onClick={(e) => e.stopPropagation()}
            className="flex min-w-0 flex-wrap items-center gap-1.5 pb-1 sm:justify-end"
          >
            {!isWatchMode && (
              <div className={`flex min-w-0 items-center gap-1.5 overflow-x-auto ${activeVisual.kind === "video" ? "basis-full sm:basis-auto sm:flex-1" : "flex-1"}`}>
                <span className="mr-1 shrink-0 nook-type-micro font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
                  Visualizer
                </span>
                <div className="ml-auto flex shrink-0 items-center gap-1.5">
                  {VISUALIZER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeVisualizerStyle(opt.id)}
                      aria-pressed={visualizerStyle === opt.id}
                      aria-label={`${opt.label} visualizer`}
                      title={`${opt.label} visualizer`}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pink)] ${
                        visualizerStyle === opt.id
                          ? 'border-[var(--pink)] bg-[var(--pink)] text-black'
                          : 'border-[var(--border)] bg-black/55 text-[var(--muted)] backdrop-blur-sm hover:border-[var(--rose)]/70 hover:text-[var(--text)]'
                      }`}
                    >
                      <opt.icon className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            )}
              {/* Compact video sound popover and subtitle controls */}
              {activeVisual.kind === 'video' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="ml-auto flex shrink-0 items-center gap-1.5 self-end"
                >
                  {(hasBuiltInCaptions || customSubtitle || (isWatchMode && !isYouTubePlayer)) && (
                    <div className="flex items-center rounded-lg border border-[var(--border)] bg-black/75 backdrop-blur-sm overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          if (hasBuiltInCaptions || customSubtitle) {
                            setCaptionsEnabled((prev) => !prev);
                          } else {
                            subtitleInputRef.current?.click();
                          }
                        }}
                        title={
                          hasBuiltInCaptions || customSubtitle
                            ? captionsEnabled
                              ? 'Hide subtitles / CC'
                              : 'Show subtitles / CC'
                            : 'Load local .SRT or .VTT subtitle file'
                        }
                        aria-label={
                          hasBuiltInCaptions || customSubtitle
                            ? captionsEnabled
                              ? 'Hide subtitles'
                              : 'Show subtitles'
                            : 'Load SRT or VTT subtitle file'
                        }
                        aria-pressed={Boolean((hasBuiltInCaptions || customSubtitle) && captionsEnabled)}
                        className={`flex min-h-9 items-center gap-1 px-2.5 py-1.5 font-mono nook-type-label font-semibold transition-colors cursor-pointer ${
                          (hasBuiltInCaptions || customSubtitle) && captionsEnabled
                            ? 'text-[var(--pink)]'
                            : 'text-[var(--muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        <Subtitles className="h-3.5 w-3.5" />
                        <span>CC</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => subtitleInputRef.current?.click()}
                        aria-label="Load SRT or VTT subtitle file"
                        title="Load .SRT or .VTT subtitle file"
                        className="min-h-9 border-l border-[var(--border)] px-2 py-1.5 font-mono nook-type-caption text-[var(--muted)] hover:text-[var(--pink)] cursor-pointer"
                      >
                        +.SRT
                      </button>
                      <input
                        id="stage-subtitle-file"
                        ref={subtitleInputRef}
                        type="file"
                        accept=".srt,.vtt,text/vtt,application/x-subrip"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void loadSubtitleFileAsVttUrl(file).then((loaded) => {
                              setCustomSubtitle((prev) => {
                                if (prev) URL.revokeObjectURL(prev.vttUrl);
                                return loaded;
                              });
                              setCaptionsEnabled(true);
                            });
                          }
                          e.target.value = '';
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

          </div>
          </div>
        </div>

        {/* Accessible recovery control when fullscreen HUD auto-hides. */}
        {inFullscreen && idleHidden && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              wakeHud();
            }}
            aria-label="Show Stage controls"
            title="Show Stage controls"
            className="stage-hud-reveal z-40 inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 bg-black/75 px-4 py-2 text-xs font-medium text-white/90 shadow-lg backdrop-blur-md transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pink)]"
          >
            <Eye className="h-4 w-4" />
            <span>Show controls</span>
          </button>
        )}

        {/* Unified Stage Settings Sheet / Drawer (works on Desktop, Mobile, Theater & Fullscreen) */}
        {settingsOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="stage-settings-title"
            onClick={(e) => {
              e.stopPropagation();
              setSettingsOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:justify-end sm:p-5"
          >
            <div
              ref={settingsDrawerRef}
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--card)]/85 shadow-2xl backdrop-blur-xl sm:max-h-[88dvh] sm:w-[380px] sm:rounded-xl focus:outline-none"
            >
              {/* Mobile drag affordance */}
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[var(--border)] sm:hidden" />

              <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3.5">
                <div>
                  <h3
                    id="stage-settings-title"
                    className="font-display text-sm font-semibold text-[var(--text)]"
                  >
                    Stage Settings
                  </h3>
                  <p className="mt-0.5 nook-type-label text-[var(--muted)]">
                    Visualizers, color grading, framing &amp; stream preferences
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  aria-label="Close stage settings"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-black/40 hover:text-[var(--text)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
                {/* 1. Visualizer */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text)]">Visualizer</span>
                    {isWatchMode ? (
                      <span className="nook-type-label text-[var(--muted)]">
                        Auto-paused in Watch Mode
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={onToggleLowPowerFps}
                        aria-pressed={lowPowerFps}
                        className={`rounded-md border px-2.5 py-1 font-mono nook-type-label transition-colors whitespace-nowrap cursor-pointer ${
                          lowPowerFps
                            ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {lowPowerFps ? '30 FPS Eco' : '60 FPS Smooth'}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {VISUALIZER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeVisualizerStyle(opt.id)}
                        aria-pressed={visualizerStyle === opt.id}
                        className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          visualizerStyle === opt.id
                            ? 'border-[var(--pink)] bg-[var(--pink)] text-black'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)]/85 hover:border-[var(--rose)]/50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {visualizerStyle !== 'off' && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between nook-type-label">
                        <span className="text-[var(--muted)]">Overlay Opacity</span>
                        <span className="font-mono tabular-nums text-[var(--pink)]">
                          {Math.round(visualizerOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        id="stage-visualizer-opacity"
                        name="stage-visualizer-opacity"
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={visualizerOpacity}
                        onChange={(e) => onChangeVisualizerOpacity(parseFloat(e.target.value))}
                        aria-label="Visualizer overlay opacity"
                        className="kuro-slider w-full"
                      />
                    </div>
                  )}
                </div>

                {/* 2. Stage Color Filter */}
                <div className="space-y-3 border-t border-[var(--border)] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text)]">
                      Stage Color Filter
                    </span>
                    <button
                      type="button"
                      onClick={onToggleFilterPulse}
                      disabled={colorFilter === 'raw'}
                      aria-pressed={filterPulse && colorFilter !== 'raw'}
                      className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 nook-type-label font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                        filterPulse && colorFilter !== 'raw'
                          ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      <Activity className="h-3 w-3" />
                      <span>Beat Pulse</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.title}
                        onClick={() => onChangeColorFilter(opt.id)}
                        aria-pressed={colorFilter === opt.id}
                        className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          opt.id === 'raw' ? 'col-span-2' : ''
                        } ${
                          colorFilter === opt.id
                            ? 'border-[var(--rose)] bg-[var(--rose)] text-black'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)]/85 hover:border-[var(--rose)]/50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between nook-type-label">
                      <span className="text-[var(--muted)]">Filter Strength</span>
                      <span className="font-mono tabular-nums text-[var(--pink)]">
                        {colorFilter === 'raw' ? 'Off' : `${Math.round(clampedIntensity * 100)}%`}
                      </span>
                    </div>
                    <input
                      id="stage-filter-strength"
                      name="stage-filter-strength"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      disabled={colorFilter === 'raw'}
                      value={clampedIntensity}
                      onChange={(e) => onChangeFilterIntensity(parseFloat(e.target.value))}
                      aria-label="Filter strength"
                      className="kuro-slider w-full disabled:opacity-40"
                    />
                  </div>
                </div>

                {/* 3. Framing & Playback Speed */}
                <div className="space-y-3 border-t border-[var(--border)] pt-4">
                  <span className="block text-xs font-semibold text-[var(--text)]">
                    Stage Framing
                  </span>
                  <div
                    role="group"
                    aria-label="Stage view mode"
                    className="grid grid-cols-3 gap-1.5"
                  >
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 'mobile', label: 'Mobile' },
                        { id: 'web', label: 'Web' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => handleChangeViewMode(mode.id)}
                        aria-pressed={stageViewMode === mode.id}
                        className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          stageViewMode === mode.id
                            ? 'border-[var(--pink)] bg-[var(--pink)] text-black'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)]/85 hover:border-[var(--rose)]/50'
                        }`}
                      >
                        {mode.id === 'mobile' && <Smartphone className="h-3.5 w-3.5" />}
                        {mode.id === 'web' && <Monitor className="h-3.5 w-3.5" />}
                        <span>{mode.label}</span>
                      </button>
                    ))}
                  </div>

                  {(activeVisual.kind === 'video' || activeVisual.kind === 'gif') &&
                    !activeVisual.isLiveStream && (
                      <div className="space-y-2 pt-1">
                        <span className="block nook-type-label text-[var(--muted)]">
                          Playback Speed
                        </span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[0.5, 0.75, 1, 1.25].map((rate) => (
                            <button
                              key={rate}
                              type="button"
                              onClick={() => onChangeVideoSpeed(rate)}
                              aria-pressed={videoSpeed === rate}
                              className={`min-h-[36px] rounded-lg border px-2 py-1 font-mono text-xs transition-colors whitespace-nowrap cursor-pointer ${
                                videoSpeed === rate
                                  ? 'border-[var(--rose)] bg-[var(--rose)]/20 text-[var(--pink)]'
                                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]'
                              }`}
                            >
                              {rate}×
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                {/* 4. Reset & Saved Streams */}
                <div className="space-y-2 border-t border-[var(--border)] pt-4">
                  <span className="block text-xs font-semibold text-[var(--text)]">
                    Preferences &amp; Cache
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleChangeViewMode('auto');
                        onResetVisualDefaults();
                      }}
                      className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)]/85 transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Visuals</span>
                    </button>

                    <button
                      type="button"
                      disabled={savedStreamsCount === 0}
                      onClick={() => {
                        if (!confirmClearStreams) {
                          setConfirmClearStreams(true);
                          return;
                        }
                        onClearSavedStreams();
                        setConfirmClearStreams(false);
                      }}
                      className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                        confirmClearStreams
                          ? 'border-red-500/70 bg-red-500/20 text-red-200'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:border-red-500/40 hover:text-red-300'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>
                        {confirmClearStreams
                          ? 'Confirm Clear'
                          : `Clear Streams (${savedStreamsCount})`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
