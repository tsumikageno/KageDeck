import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LegalPage } from './components/LegalPage';
import type { User } from 'firebase/auth';
import { GitHubModal, type SourceModalTab } from './components/GitHubModal';
import { LibraryPanel } from './components/LibraryPanel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StagePanel } from './components/StagePanel';
import { TopBar } from './components/TopBar';
import { TransportBar } from './components/TransportBar';
import { VisualLoopsPanel } from './components/VisualLoopsPanel';
import type {
  AudioTrack,
  LocalMediaPlaceholder,
  LoopMode,
  SavedGitHubRepo,
  StageColorFilter,
  VideoLoopItem,
  VisualizerStyle,
} from './types/media';
import { audioEngine, type AudioLoadingStatus } from './utils/audioEngine';
import { validateHttpUrl } from './utils/securityValidation';
import {
  fetchGitHubRepoMedia,
  formatTrackTitle,
  getExtension,
  isAudioExtension,
  isGifExtension,
  isVideoExtension,
  parseGitHubInput,
} from './utils/githubLoader';
import {
  DriveApiError,
  initDriveAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
} from './utils/googleDrive';
import {
  loadCloudStorageUrl,
  normalizeCloudMediaUrl,
  pickLocalFolderMedia,
  resolveRadioStreamUrl,
  scanDirectoryFileList,
  PRESET_RADIO_STATIONS,
  type PresetRadioStation,
} from './utils/mediaSources';
import {
  deleteLocalVideoLoop,
  loadAllLocalVideoLoops,
  saveLocalVideoLoop,
} from './utils/videoDb';
import {
  getDirectoryAudioTracks,
  getDirectoryVideoLoops,
} from './utils/localFolderMedia';

const STORAGE_KEYS = {
  REPOS: 'kurodeck_saved_repos_v1',
  TOKEN: 'kurodeck_github_token_v1',
  FAVORITES: 'kurodeck_favorites_v1',
  FAVORITE_TRACKS: 'kurodeck_favorite_tracks_v1',
  PINNED_VIDEOS: 'kurodeck_pinned_videos_v1',
  CUSTOM_VIDEOS: 'kurodeck_custom_videos_v1',
  DIRECT_TRACKS: 'kurodeck_direct_tracks_v1',
  RADIO_TRACKS: 'kurodeck_radio_tracks_v1',
  CLOUD_TRACKS: 'kurodeck_cloud_tracks_v1',
  CLOUD_VIDEOS: 'kurodeck_cloud_videos_v1',
  DRIVE_TRACKS: 'kurodeck_drive_tracks_v1',
  DRIVE_VIDEOS: 'kurodeck_drive_videos_v1',
  LOCAL_PLACEHOLDERS: 'kurodeck_local_placeholders_v1',
  PREFS: 'kurodeck_prefs_v1',
};

function getScrollBehavior(): ScrollBehavior {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'auto';
  }
  return 'smooth';
}

interface StoredPrefs {
  activeVisualId?: string;
  visualizerStyle?: VisualizerStyle;
  colorFilter?: StageColorFilter;
  filterIntensity?: number;
  filterPulse?: boolean;
  visualizerOpacity?: number;
  lowPowerFps?: boolean;
  videoSpeed?: number;
  videoVolume?: number;
  theaterMode?: boolean;
  volume?: number;
  shuffle?: boolean;
  loopMode?: LoopMode;
  bassBoost?: boolean;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Stable, cross-batch identity for a device-local file: the folder-relative path
 * when the picker provides one, otherwise name + modification time (the only
 * attributes a dropped file exposes). It is what re-link matching compares, so it
 * must never depend on the order files were selected.
 */
function stableLocalPath(file: File): string {
  return file.webkitRelativePath || `${file.name}::${file.lastModified}`;
}

/**
 * Primary key for a device-local file. Two files can share a stable path (e.g.
 * timestamp-preserved copies dropped together), so append a per-batch occurrence
 * suffix when that happens to keep their keys — and their IndexedDB records —
 * from colliding. The suffix guarantees uniqueness only; because it follows
 * selection order it is never used for re-link matching, so such files stay
 * unresolved until a stable discriminator exists.
 */
function uniqueLocalKey(stablePath: string, seen: Map<string, number>): string {
  const count = (seen.get(stablePath) ?? 0) + 1;
  seen.set(stablePath, count);
  return count === 1 ? stablePath : `${stablePath}::#${count}`;
}

/** True when a dropped/picked file should be handled as a visual (video/GIF). */
function isVideoFile(file: File): boolean {
  const ext = getExtension(file.name);
  return (
    isVideoExtension(ext) ||
    isGifExtension(ext) ||
    file.type.startsWith('video/') ||
    file.type === 'image/gif'
  );
}

const FALLBACK_DEFAULT_VISUAL: VideoLoopItem = {
  id: 'dir-vid:/media/video/default_visualizer.mp4',
  title: 'Default Visualizer',
  kind: 'video',
  url: '/media/video/default_visualizer.mp4',
  source: 'local',
  format: 'MP4',
};

function PlayerApp() {
  const initialPrefs = useMemo(() => readJson<StoredPrefs>(STORAGE_KEYS.PREFS, {}), []);

  const [savedRepos, setSavedRepos] = useState<SavedGitHubRepo[]>(() =>
    readJson<SavedGitHubRepo[]>(STORAGE_KEYS.REPOS, [])
  );
  const [githubToken, setGithubToken] = useState<string>(() => {
    try {
      // Clear credentials left by older versions; tokens now last for this tab only.
      localStorage.removeItem(STORAGE_KEYS.TOKEN);
      return sessionStorage.getItem(STORAGE_KEYS.TOKEN) || '';
    } catch {
      return '';
    }
  });

  const [githubTracks, setGithubTracks] = useState<AudioTrack[]>([]);
  const [githubVideos, setGithubVideos] = useState<VideoLoopItem[]>([]);
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveTracks, setDriveTracks] = useState<AudioTrack[]>(() =>
    readJson<AudioTrack[]>(STORAGE_KEYS.DRIVE_TRACKS, [])
  );
  const [driveVideos, setDriveVideos] = useState<VideoLoopItem[]>(() =>
    readJson<VideoLoopItem[]>(STORAGE_KEYS.DRIVE_VIDEOS, [])
  );
  const [folderTracks, setFolderTracks] = useState<AudioTrack[]>([]);
  const [folderVideos, setFolderVideos] = useState<VideoLoopItem[]>([]);
  const [radioTracks, setRadioTracks] = useState<AudioTrack[]>(() =>
    readJson<AudioTrack[]>(STORAGE_KEYS.RADIO_TRACKS, [])
  );
  const [cloudTracks, setCloudTracks] = useState<AudioTrack[]>(() =>
    readJson<AudioTrack[]>(STORAGE_KEYS.CLOUD_TRACKS, [])
  );
  const [cloudVideos, setCloudVideos] = useState<VideoLoopItem[]>(() =>
    readJson<VideoLoopItem[]>(STORAGE_KEYS.CLOUD_VIDEOS, [])
  );
  const [directTracks, setDirectTracks] = useState<AudioTrack[]>(() =>
    readJson<AudioTrack[]>(STORAGE_KEYS.DIRECT_TRACKS, [])
  );
  const [localSessionTracks, setLocalSessionTracks] = useState<AudioTrack[]>([]);

  const [customUrlVideos, setCustomUrlVideos] = useState<VideoLoopItem[]>(() =>
    readJson<VideoLoopItem[]>(STORAGE_KEYS.CUSTOM_VIDEOS, [])
  );
  const [localDbVideos, setLocalDbVideos] = useState<VideoLoopItem[]>([]);

  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(
    () =>
      new Set([
        ...readJson<string[]>(STORAGE_KEYS.FAVORITES, []),
        ...readJson<string[]>('kagedeck.radioFavorites', []),
      ])
  );
  const [importedFavoriteTracks, setImportedFavoriteTracks] = useState<AudioTrack[]>(() =>
    readJson<AudioTrack[]>(STORAGE_KEYS.FAVORITE_TRACKS, [])
  );
  const [pinnedVideos, setPinnedVideos] = useState<VideoLoopItem[]>(() => readJson<VideoLoopItem[]>(STORAGE_KEYS.PINNED_VIDEOS, []));
  const [localPlaceholders, setLocalPlaceholders] = useState<LocalMediaPlaceholder[]>(() =>
    readJson<LocalMediaPlaceholder[]>(STORAGE_KEYS.LOCAL_PLACEHOLDERS, [])
  );

  const directoryTracks = useMemo(() => getDirectoryAudioTracks(), []);
  const directoryVideos = useMemo(() => getDirectoryVideoLoops(), []);

  const defaultVisual = useMemo(
    () =>
      directoryVideos.find((v) => v.id.endsWith('/default_visualizer.mp4')) ||
      directoryVideos[0] ||
      FALLBACK_DEFAULT_VISUAL,
    [directoryVideos]
  );

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(
    () => getDirectoryAudioTracks()[0]?.id || null
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const lastAudioSecondRef = useRef(-1);

  const [activeVisualId, setActiveVisualId] = useState<string>(() => {
    const dirVideos = getDirectoryVideoLoops();
    const preferred =
      dirVideos.find((v) => v.id.endsWith('/default_visualizer.mp4')) ||
      dirVideos[0] ||
      FALLBACK_DEFAULT_VISUAL;
    const savedId = initialPrefs.activeVisualId;
    if (
      savedId &&
      !savedId.startsWith('preset:') &&
      !savedId.endsWith('/zero_two.gif')
    ) {
      const stillExists =
        savedId.startsWith('local-vid:') ||
        dirVideos.some((v) => v.id === savedId) ||
        customUrlVideos.some((v) => v.id === savedId) ||
        cloudVideos.some((v) => v.id === savedId) ||
        driveVideos.some((v) => v.id === savedId);
      if (stillExists) return savedId;
    }
    return preferred.id;
  });
  const [visualizerStyle, setVisualizerStyle] = useState<VisualizerStyle>(
    initialPrefs.visualizerStyle || 'horizon'
  );
  const [colorFilter, setColorFilter] = useState<StageColorFilter>(
    initialPrefs.colorFilter || 'raw'
  );
  const [filterIntensity, setFilterIntensity] = useState<number>(
    initialPrefs.filterIntensity ?? 0.85
  );
  const [filterPulse, setFilterPulse] = useState<boolean>(
    initialPrefs.filterPulse ?? true
  );
  const [visualizerOpacity, setVisualizerOpacity] = useState<number>(
    initialPrefs.visualizerOpacity ?? 0.85
  );
  const [lowPowerFps, setLowPowerFps] = useState<boolean>(
    initialPrefs.lowPowerFps ?? false
  );
  const [videoSpeed, setVideoSpeed] = useState<number>(initialPrefs.videoSpeed ?? 1);
  const [isTheaterMode, setIsTheaterMode] = useState<boolean>(
    initialPrefs.theaterMode ?? false
  );

  const [volume, setVolume] = useState<number>(initialPrefs.volume ?? 0.78);
  const [muted, setMuted] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);
  const [videoVolume, setVideoVolume] = useState<number>(initialPrefs.videoVolume ?? 0.85);
  const [shuffle, setShuffle] = useState<boolean>(initialPrefs.shuffle ?? false);
  const [loopMode, setLoopMode] = useState<LoopMode>(initialPrefs.loopMode ?? 'all');
  const [bassBoost, setBassBoost] = useState<boolean>(initialPrefs.bassBoost ?? false);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioErrorNeedsDriveReconnect, setAudioErrorNeedsDriveReconnect] = useState(false);
  const [audioLoading, setAudioLoading] = useState<AudioLoadingStatus | null>(null);
  const pendingDriveTrackRef = useRef<AudioTrack | null>(null);
  const playbackRequestRef = useRef(0);

  const [isConnectOpen, setIsConnectOpen] = useState(false);
  const [activeDestination, setActiveDestination] = useState<'radio' | 'tv' | 'archive' | 'integrations' | null>(null);
  const [connectInitialTab, setConnectInitialTab] = useState<SourceModalTab>('github');
  const [isDriveReconnecting, setIsDriveReconnecting] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'queue' | 'loops'>('queue');

  const loopsSectionRef = useRef<HTMLDivElement | null>(null);
  const libraryRef = useRef<HTMLDivElement | null>(null);
  const destinationRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activeDestination) return;

    // Wait for the destination layout to settle before calculating its page position.
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const destination = destinationRef.current;
        if (!destination) return;

        const top = destination.getBoundingClientRect().top + window.scrollY - 88;
        window.scrollTo({ top: Math.max(0, top), behavior: getScrollBehavior() });
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame) window.cancelAnimationFrame(secondFrame);
    };
  }, [activeDestination]);

  const allTracks = useMemo(() => {
    const merged = [
      ...githubTracks,
      ...driveTracks,
      ...folderTracks,
      ...cloudTracks,
      ...radioTracks,
      ...directoryTracks,
      ...directTracks,
      ...localSessionTracks,
      ...importedFavoriteTracks,
    ];
    return Array.from(new Map(merged.map((track) => [track.id, track])).values());
  }, [
    githubTracks,
    driveTracks,
    folderTracks,
    cloudTracks,
    radioTracks,
    directoryTracks,
    directTracks,
    localSessionTracks,
    importedFavoriteTracks,
  ]);

  const allVisualLoops = useMemo(
    () => [
      ...githubVideos,
      ...driveVideos,
      ...folderVideos,
      ...cloudVideos,
      ...directoryVideos,
      ...localDbVideos,
      ...customUrlVideos,
    ],
    [
      githubVideos,
      driveVideos,
      folderVideos,
      cloudVideos,
      directoryVideos,
      localDbVideos,
      customUrlVideos,
    ]
  );

  const activeVisual = useMemo(
    () => allVisualLoops.find((v) => v.id === activeVisualId) || defaultVisual,
    [allVisualLoops, activeVisualId, defaultVisual]
  );

  const pinnedVideoIds = useMemo(
    () => new Set(pinnedVideos.flatMap((item) => (item.url ? [item.id, item.url] : [item.id]))),
    [pinnedVideos]
  );

  const liveVisualIds = useMemo(
    () => new Set(allVisualLoops.map((item) => item.id)),
    [allVisualLoops]
  );

  const currentTrack = useMemo(
    () => allTracks.find((t) => t.id === currentTrackId) || allTracks[0] || null,
    [allTracks, currentTrackId]
  );

  // Persist user preferences
  useEffect(() => {
    try {
      const prefs: StoredPrefs = {
        activeVisualId,
        visualizerStyle,
        colorFilter,
        filterIntensity,
        filterPulse,
        visualizerOpacity,
        lowPowerFps,
        videoSpeed,
        videoVolume,
        theaterMode: isTheaterMode,
        volume,
        shuffle,
        loopMode,
        bassBoost,
      };
      localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota issues
    }
  }, [
    activeVisualId,
    visualizerStyle,
    colorFilter,
    filterIntensity,
    filterPulse,
    visualizerOpacity,
    lowPowerFps,
    videoSpeed,
    videoVolume,
    isTheaterMode,
    volume,
    shuffle,
    loopMode,
    bassBoost,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.REPOS, JSON.stringify(savedRepos));
    } catch {
      // Ignore
    }
  }, [savedRepos]);

  useEffect(() => {
    try { localStorage.removeItem('kagedeck.radioFavorites'); } catch { /* Ignore unavailable storage. */ }
  }, []);

  useEffect(() => {
    const favoriteStations = PRESET_RADIO_STATIONS.filter((station) => favoriteIds.has(station.id));
    if (favoriteStations.length === 0) return;
    setRadioTracks((prev) => {
      const existingIds = new Set(prev.map((track) => track.id));
      const missing = favoriteStations
        .filter((station) => !existingIds.has(station.id))
        .map((station): AudioTrack => ({
          id: station.id,
          title: station.title,
          artist: station.genre,
          album: 'Live Radio',
          url: station.url,
          source: 'radio',
          format: station.format,
          isLiveStream: true,
        }));
      return missing.length > 0 ? [...missing, ...prev] : prev;
    });
  }, [favoriteIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(Array.from(favoriteIds)));
    } catch {
      // Ignore
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FAVORITE_TRACKS, JSON.stringify(importedFavoriteTracks));
    } catch {
      // Ignore storage quota issues
    }
  }, [importedFavoriteTracks]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.PINNED_VIDEOS, JSON.stringify(pinnedVideos)); } catch { /* Ignore storage quota errors. */ }
  }, [pinnedVideos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOCAL_PLACEHOLDERS, JSON.stringify(localPlaceholders));
    } catch {
      // Ignore storage quota errors.
    }
  }, [localPlaceholders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOM_VIDEOS, JSON.stringify(customUrlVideos));
    } catch {
      // Ignore
    }
  }, [customUrlVideos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DIRECT_TRACKS, JSON.stringify(directTracks));
    } catch {
      // Ignore
    }
  }, [directTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RADIO_TRACKS, JSON.stringify(radioTracks));
    } catch {
      // Ignore
    }
  }, [radioTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CLOUD_TRACKS, JSON.stringify(cloudTracks));
    } catch {
      // Ignore
    }
  }, [cloudTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CLOUD_VIDEOS, JSON.stringify(cloudVideos));
    } catch {
      // Ignore
    }
  }, [cloudVideos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DRIVE_TRACKS, JSON.stringify(driveTracks));
    } catch {
      // Ignore
    }
  }, [driveTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DRIVE_VIDEOS, JSON.stringify(driveVideos));
    } catch {
      // Ignore
    }
  }, [driveVideos]);

  // Listen to Firebase Google Drive auth state (access token cached in memory only)
  useEffect(() => {
    return initDriveAuth(
      (user, token) => {
        setDriveUser(user);
        setDriveToken(token);
      },
      (user) => {
        setDriveUser(user);
        setDriveToken(null);
      }
    );
  }, []);

  // Track blob URLs owned by App session/folder/IndexedDB state for unmount cleanup
  const sessionBlobRegistryRef = useRef<{
    localSessionTracks: AudioTrack[];
    folderTracks: AudioTrack[];
    folderVideos: VideoLoopItem[];
    localDbVideos: VideoLoopItem[];
  }>({
    localSessionTracks: [],
    folderTracks: [],
    folderVideos: [],
    localDbVideos: [],
  });
  sessionBlobRegistryRef.current = {
    localSessionTracks,
    folderTracks,
    folderVideos,
    localDbVideos,
  };

  useEffect(() => {
    return () => {
      const reg = sessionBlobRegistryRef.current;
      for (const item of [
        ...reg.localSessionTracks,
        ...reg.folderTracks,
        ...reg.folderVideos,
        ...reg.localDbVideos,
      ]) {
        if (item.url.startsWith('blob:')) {
          URL.revokeObjectURL(item.url);
        }
      }
    };
  }, []);

  // Load persisted local video loops from IndexedDB on mount
  useEffect(() => {
    loadAllLocalVideoLoops().then((items) => {
      const loaded = items.map((item) => ({
        id: item.id,
        title: item.title,
        kind: (item.format.toUpperCase() === 'GIF' ? 'gif' : 'video') as VideoLoopItem['kind'],
        url: item.url,
        source: 'local' as const,
        format: item.format,
        localDbKey: item.id,
      }));
      setLocalDbVideos(loaded);
      setActiveVisualId((prev) =>
        prev.startsWith('local-vid:') && !loaded.some((v) => v.id === prev)
          ? defaultVisual.id
          : prev
      );
      if (loaded.length > 0) {
        const loadedIds = new Set(loaded.map((v) => v.id));
        setLocalPlaceholders((prev) => prev.filter((p) => !loadedIds.has(p.id)));
      }
    });
  }, [defaultVisual.id]);

  // Sync saved GitHub repositories on mount
  const syncSingleRepo = useCallback(
    async (
      owner: string,
      repo: string,
      branch: string,
      folder: string,
      token: string
    ) => {
      const result = await fetchGitHubRepoMedia({ owner, repo, branch, folder, token });
      const repoId = `${owner}/${repo}@${result.resolvedBranch}:${folder}`;

      setGithubTracks((prev) => [
        ...prev.filter((t) => t.repoId !== repoId),
        ...result.tracks,
      ]);

      setGithubVideos((prev) => {
        const slug = `${owner}/${repo}`;
        return [
          ...prev.filter((v) => v.repoSlug !== slug),
          ...result.videos,
        ];
      });

      return { result, repoId };
    },
    []
  );

  useEffect(() => {
    if (savedRepos.length === 0) return;
    let active = true;
    setIsSyncing(true);

    Promise.allSettled(
      savedRepos.map((repo) =>
        syncSingleRepo(repo.owner, repo.repo, repo.branch, repo.folder, githubToken)
      )
    )
      .then((outcomes) => {
        if (!active) return;
        const firstSuccess = outcomes.find(
          (o): o is PromiseFulfilledResult<Awaited<ReturnType<typeof syncSingleRepo>>> =>
            o.status === 'fulfilled'
        );
        if (firstSuccess && firstSuccess.value.result.tracks.length > 0) {
          setCurrentTrackId((prev) => prev || firstSuccess.value.result.tracks[0].id);
        }
      })
      .finally(() => {
        if (active) setIsSyncing(false);
      });

    return () => {
      active = false;
    };
    // Run only once on initial mount for saved repos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Audio playback actions
  const playSpecificTrack = useCallback(
    async (track: AudioTrack, overrideDriveToken?: string | null) => {
      const requestId = ++playbackRequestRef.current;
      setIsPlaying(false);
      setAudioError(null);
      setAudioErrorNeedsDriveReconnect(false);
      setVideoMuted(true);
      pendingDriveTrackRef.current = null;
      setCurrentTrackId(track.id);
      setCurrentTime(0);
      setDuration(track.durationSec || 0);
      try {
        await audioEngine.playTrack(
          track,
          githubToken,
          overrideDriveToken !== undefined ? overrideDriveToken : driveToken
        );
      } catch (err) {
        if (requestId !== playbackRequestRef.current) return;
        setIsPlaying(false);
        const msg =
          err instanceof Error ? err.message : 'Unable to play this track.';
        const needsDriveReconnect =
          track.source === 'gdrive' &&
          (err instanceof DriveApiError
            ? err.reason === 'unauthorized' || err.reason === 'insufficientPermissions'
            : !driveToken);
        if (needsDriveReconnect) {
          pendingDriveTrackRef.current = track;
          setAudioErrorNeedsDriveReconnect(true);
        }
        setAudioError(msg);
      }
    },
    [githubToken, driveToken]
  );

  const handleNext = useCallback(() => {
    if (allTracks.length === 0) return;
    const currentIndex = allTracks.findIndex((t) => t.id === currentTrack?.id);

    if (shuffle && allTracks.length > 1) {
      const offset = 1 + Math.floor(Math.random() * (allTracks.length - 1));
      const nextIdx = (Math.max(currentIndex, 0) + offset) % allTracks.length;
      void playSpecificTrack(allTracks[nextIdx]);
      return;
    }

    const nextIdx = currentIndex + 1;
    if (nextIdx < allTracks.length) {
      void playSpecificTrack(allTracks[nextIdx]);
    } else if (loopMode === 'all') {
      void playSpecificTrack(allTracks[0]);
    }
  }, [allTracks, currentTrack, shuffle, loopMode, playSpecificTrack]);

  const handlePrev = useCallback(() => {
    if (allTracks.length === 0) return;
    if (currentTime > 4) {
      audioEngine.seek(0);
      return;
    }
    const currentIndex = allTracks.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = currentIndex <= 0 ? allTracks.length - 1 : currentIndex - 1;
    void playSpecificTrack(allTracks[prevIdx]);
  }, [allTracks, currentTrack, currentTime, playSpecificTrack]);

  const handleTogglePlay = useCallback(async () => {
    setAudioError(null);
    if (!currentTrack) return;

    // If audio engine hasn't loaded the active track yet, start playing it
    if (currentTime === 0 && !isPlaying && duration === 0) {
      await playSpecificTrack(currentTrack);
      return;
    }

    if (!isPlaying) {
      setVideoMuted(true);
    }

    try {
      const started = await audioEngine.togglePlayPause();
      // The UI can retain a selected track after the underlying media element
      // has no source (for example, after a failed or interrupted load).
      if (!isPlaying && !started) {
        await playSpecificTrack(currentTrack);
      }
    } catch {
      await playSpecificTrack(currentTrack);
    }
  }, [currentTrack, currentTime, duration, isPlaying, playSpecificTrack]);

  // Wire audio engine listeners
  useEffect(() => {
    audioEngine.setListeners({
      onTimeUpdate: (t, d) => {
        const wholeSecond = Math.floor(t);
        if (wholeSecond !== lastAudioSecondRef.current || t === 0) {
          lastAudioSecondRef.current = wholeSecond;
          setCurrentTime(t);
        }
        setDuration(d);
      },
      onPlayStateChange: (playing) => {
        setIsPlaying(playing);
      },
      onLoadingChange: (status) => {
        setAudioLoading(status);
      },
      onError: (msg) => {
        setAudioErrorNeedsDriveReconnect(false);
        setAudioError(msg);
      },
      onEnded: () => {
        if (loopMode === 'one' && currentTrack) {
          void playSpecificTrack(currentTrack);
        } else if (loopMode === 'all' || shuffle) {
          handleNext();
        } else {
          const idx = allTracks.findIndex((t) => t.id === currentTrack?.id);
          if (idx >= 0 && idx + 1 < allTracks.length) {
            void playSpecificTrack(allTracks[idx + 1]);
          }
        }
      },
    });
  }, [allTracks, currentTrack, handleNext, loopMode, playSpecificTrack, shuffle]);

  // System Media Session integration (media keys, lock screen, gaming overlay)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata = currentTrack
      ? new MediaMetadata({
          title: currentTrack.title,
          artist: currentTrack.artist,
          album: currentTrack.album || 'KageDeck',
        })
      : null;
    ms.playbackState = isPlaying ? 'playing' : 'paused';
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Unsupported MediaSession action in this browser
      }
    };

    safeSetHandler('play', () => void handleTogglePlay());
    safeSetHandler('pause', () => audioEngine.pause());
    safeSetHandler('previoustrack', () => handlePrev());
    safeSetHandler('nexttrack', () => handleNext());
    safeSetHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        audioEngine.seek(details.seekTime);
      }
    });

    return () => {
      safeSetHandler('play', null);
      safeSetHandler('pause', null);
      safeSetHandler('previoustrack', null);
      safeSetHandler('nexttrack', null);
      safeSetHandler('seekto', null);
    };
  }, [handleNext, handlePrev, handleTogglePlay]);

  // Sync audio volume, mute, bass boost
  useEffect(() => {
    audioEngine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    audioEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    audioEngine.setBassBoost(bassBoost);
  }, [bassBoost]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepMinutesLeft === null) return;
    const id = window.setInterval(() => {
      setSleepMinutesLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          audioEngine.pause();
          return null;
        }
        return prev - 1;
      });
    }, 60_000);
    return () => window.clearInterval(id);
  }, [sleepMinutesLeft]);

  // Global keyboard shortcuts for gaming sessions
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        isConnectOpen ||
        isShortcutsOpen ||
        document.querySelector('[role="dialog"][aria-modal="true"]')
      ) {
        return;
      }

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

      if (e.code === 'Space') {
        if (
          target &&
          (target.tagName === 'BUTTON' ||
            target.tagName === 'A' ||
            target.tagName === 'SUMMARY' ||
            Boolean(target.closest('[role="button"]')))
        ) {
          return;
        }
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.key === 'n' || e.key === 'N' || e.code === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'p' || e.key === 'P' || e.code === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'm' || e.key === 'M') {
        setMuted((m) => !m);
      } else if (e.key === 's' || e.key === 'S') {
        setShuffle((s) => !s);
      } else if (e.key === 'l' || e.key === 'L') {
        setLoopMode((m) => (m === 'all' ? 'one' : m === 'one' ? 'off' : 'all'));
      } else if (e.key === 'b' || e.key === 'B') {
        setBassBoost((b) => !b);
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
          setIsTheaterMode(true);
        } else {
          setIsTheaterMode((v) => !v);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, handleTogglePlay, isConnectOpen, isShortcutsOpen]);

  // Connect GitHub repository handler
  const handleConnectRepo = async ({
    repoInput,
    branch,
    folder,
    token,
  }: {
    repoInput: string;
    branch: string;
    folder: string;
    token: string;
  }) => {
    setSyncError(null);
    const parsed = parseGitHubInput(repoInput);
    if (!parsed) {
      setSyncError('Enter a valid GitHub repo (e.g. username/my-music) or GitHub URL.');
      return;
    }

    if (token !== githubToken) {
      setGithubToken(token);
      try {
        if (token) sessionStorage.setItem(STORAGE_KEYS.TOKEN, token);
        else sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
      } catch {
        // ignore
      }
    }

    // Direct raw single file pasted into repo box
    if (parsed.kind === 'raw-file' && parsed.rawUrl && parsed.filePath) {
      const ext = getExtension(parsed.filePath);
      const filename = parsed.filePath.split('/').pop() || parsed.filePath;
      if (isVideoExtension(ext) || isGifExtension(ext)) {
        const vid: VideoLoopItem = {
          id: `url-vid:${Date.now()}`,
          title: formatTrackTitle(filename),
          kind: isGifExtension(ext) ? 'gif' : 'video',
          url: parsed.rawUrl,
          source: 'url',
          format: ext.toUpperCase(),
        };
        setCustomUrlVideos((prev) => [vid, ...prev]);
        setActiveVisualId(vid.id);
        setIsConnectOpen(false);
        return;
      }

      const singleTrack: AudioTrack = {
        id: `url:${parsed.rawUrl}`,
        title: formatTrackTitle(filename),
        artist: parsed.owner,
        album: parsed.repo,
        path: parsed.filePath,
        url: parsed.rawUrl,
        source: 'github',
        format: ext.toUpperCase() || 'AUDIO',
        repoSlug: `${parsed.owner}/${parsed.repo}`,
        branch: parsed.branch,
      };
      setDirectTracks((prev) => [
        singleTrack,
        ...prev.filter((t) => t.id !== singleTrack.id),
      ]);
      void playSpecificTrack(singleTrack);
      setIsConnectOpen(false);
      return;
    }

    setIsSyncing(true);
    try {
      const effectiveBranch = branch || parsed.branch || '';
      const effectiveFolder = folder || parsed.folder || '';
      const { result, repoId } = await syncSingleRepo(
        parsed.owner,
        parsed.repo,
        effectiveBranch,
        effectiveFolder,
        token
      );

      if (result.tracks.length === 0 && result.videos.length === 0) {
        setSyncError(
          `Connected to ${parsed.owner}/${parsed.repo} (${result.resolvedBranch}), but no audio (.mp3, .flac, .ogg, .wav) or video (.mp4, .webm) files were found${
            effectiveFolder ? ` inside "${effectiveFolder}"` : ''
          }.`
        );
        return;
      }

      const savedRecord: SavedGitHubRepo = {
        id: repoId,
        owner: parsed.owner,
        repo: parsed.repo,
        branch: result.resolvedBranch,
        folder: effectiveFolder,
        label: `${parsed.owner}/${parsed.repo}`,
        isPrivate: result.isPrivate,
        lastSyncedAt: new Date().toISOString(),
        trackCount: result.tracks.length,
        videoCount: result.videos.length,
      };

      setSavedRepos((prev) => [
        savedRecord,
        ...prev.filter((r) => r.id !== repoId),
      ]);

      if (result.videos.length > 0 && activeVisual.id === defaultVisual.id) {
        setActiveVisualId(result.videos[0].id);
      }

      if (result.tracks.length > 0) {
        void playSpecificTrack(result.tracks[0]);
      }

      setIsConnectOpen(false);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to load GitHub repository.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRefreshRepo = async (repo: SavedGitHubRepo) => {
    setSyncError(null);
    setIsSyncing(true);
    try {
      const { result } = await syncSingleRepo(
        repo.owner,
        repo.repo,
        repo.branch,
        repo.folder,
        githubToken
      );
      setSavedRepos((prev) =>
        prev.map((r) =>
          r.id === repo.id
            ? {
                ...r,
                trackCount: result.tracks.length,
                videoCount: result.videos.length,
                lastSyncedAt: new Date().toISOString(),
              }
            : r
        )
      );
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to refresh repository.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRefreshAllRepos = async () => {
    for (const repo of savedRepos) {
      await handleRefreshRepo(repo);
    }
  };

  const handleRemoveRepo = (repoId: string) => {
    const target = savedRepos.find((r) => r.id === repoId);
    setSavedRepos((prev) => prev.filter((r) => r.id !== repoId));
    setGithubTracks((prev) => prev.filter((t) => t.repoId !== repoId));
    if (target) {
      const slug = `${target.owner}/${target.repo}`;
      setGithubVideos((prev) => prev.filter((v) => v.repoSlug !== slug));
    }
  };

  const handleAddDirectAudioUrl = (rawInput: string, title?: string) => {
    const parsed = parseGitHubInput(rawInput);
    let resolvedUrl: string;
    try {
      if (parsed && parsed.kind !== 'raw-file') {
        throw new Error('Paste a direct GitHub file URL or a secure HTTPS media URL.');
      }
      resolvedUrl = parsed?.rawUrl || validateHttpUrl(rawInput).toString();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Enter a valid secure media URL.');
      return;
    }
    const filename = resolvedUrl.split('/').pop()?.split('?')[0] || 'Custom Track';
    const ext = getExtension(filename);

    const newTrack: AudioTrack = {
      id: `direct:${resolvedUrl}`,
      title: title || formatTrackTitle(filename),
      artist: parsed ? parsed.owner : 'Direct Stream',
      album: parsed ? parsed.repo : 'Custom URL',
      url: resolvedUrl,
      source: parsed ? 'github' : 'url',
      format: ext ? ext.toUpperCase() : 'STREAM',
    };

    setDirectTracks((prev) => [newTrack, ...prev.filter((t) => t.id !== newTrack.id)]);
    void playSpecificTrack(newTrack);
  };

  const handleImportArchiveMusicTracks = (tracks: AudioTrack[]) => {
    if (tracks.length === 0) return;
    setDirectTracks((prev) => {
      const ids = new Set(tracks.map((t) => t.id));
      return [...tracks, ...prev.filter((t) => !ids.has(t.id))];
    });
    void playSpecificTrack(tracks[0]);
  };

  const handleUploadLocalFiles = async (files: FileList) => {
    const fileList = Array.from(files);
    // Video pins re-link one file at a time, so share the batch's video
    // descriptors to stop the title/size fallback guessing between two
    // same-named uploads. `seenPaths` disambiguates files that also share a
    // size and modification time.
    const batchVideoFiles = fileList
      .filter(isVideoFile)
      .map((file) => ({
        title: formatTrackTitle(file.name),
        sizeBytes: file.size,
        path: stableLocalPath(file),
        legacyId: `local-vid:${file.name}:${file.size}`,
      }));
    const seenPaths = new Map<string, number>();
    const addedTracks: AudioTrack[] = [];
    // Device-local audio favorites used to be keyed by `local:<name>:<size>`; the
    // stable identity now folds in the path/mtime, so an already-favorited file
    // re-uploaded after the upgrade would otherwise lose its favorite. Remember each
    // file's legacy id so we can migrate that tag onto the new key.
    const addedTrackLegacyIds: Array<{ id: string; legacyId: string }> = [];
    for (const file of fileList) {
      const ext = getExtension(file.name);
      if (isVideoFile(file)) {
        await handleUploadLocalVideo(file, batchVideoFiles, seenPaths);
      } else if (isAudioExtension(ext) || file.type.startsWith('audio/')) {
        const stable = stableLocalPath(file);
        const objectUrl = URL.createObjectURL(file);
        const id = `local:${uniqueLocalKey(stable, seenPaths)}:${file.size}`;
        addedTrackLegacyIds.push({ id, legacyId: `local:${file.name}:${file.size}` });
        addedTracks.push({
          id,
          title: formatTrackTitle(file.name),
          artist: 'Local File',
          album: 'Dropped Audio',
          path: stable,
          url: objectUrl,
          source: 'local',
          format: ext ? ext.toUpperCase() : 'AUDIO',
          sizeBytes: file.size,
        });
      }
    }
    if (addedTracks.length > 0) {
      const addedIds = new Set(addedTracks.map((t) => t.id));
      // A re-linked folder/backup track resolves to a fresh `local:` id, so move any
      // favorite tag from the old placeholder id onto the newly linked track. Only
      // audio placeholders participate (a same-name/size video pin must not block the
      // match). The title/size fallback is trusted only when it maps exactly one
      // placeholder to one track; ambiguous matches stay unresolved so we neither
      // favorite the wrong file nor delete a placeholder that still needs re-linking.
      const audioTitleSizeMatches = (p: LocalMediaPlaceholder, t: AudioTrack) =>
        p.mediaType === 'audio' &&
        p.title === t.title &&
        (!p.sizeBytes || p.sizeBytes === t.sizeBytes);
      const resolveAddedTrack = (p: LocalMediaPlaceholder): AudioTrack | null => {
        if (p.mediaType !== 'audio') return null;
        // Match on the stable path first; fall back to title/size only when it maps
        // exactly one placeholder to one freshly added track. Order-derived keys are
        // never compared, so ambiguous uploads stay unresolved.
        const pathMatches = addedTracks.filter(
          (t) => p.path !== undefined && t.path === p.path && (!p.sizeBytes || p.sizeBytes === t.sizeBytes)
        );
        if (pathMatches.length === 1) {
          // The path must single out one placeholder as well as one track: two
          // favorites can share a stable path (same-name, same-mtime drops), and
          // collapsing both onto one freshly linked file would lose a favorite.
          const track = pathMatches[0];
          const pathClaimants = localPlaceholders.filter(
            (q) =>
              q.mediaType === 'audio' &&
              q.path === track.path &&
              (!q.sizeBytes || q.sizeBytes === track.sizeBytes)
          );
          return pathClaimants.length === 1 ? track : null;
        }
        const candidates = addedTracks.filter((t) => audioTitleSizeMatches(p, t));
        if (candidates.length !== 1) return null;
        const match = candidates[0];
        if (localPlaceholders.filter((q) => audioTitleSizeMatches(q, match)).length !== 1) return null;
        return match;
      };
      const resolvedPlaceholderIds = new Set<string>();
      const favoriteRemaps: Array<{ from: string; to: string }> = [];
      for (const p of localPlaceholders) {
        const match = resolveAddedTrack(p);
        if (!match) continue;
        resolvedPlaceholderIds.add(p.id);
        if (match.id !== p.id) favoriteRemaps.push({ from: p.id, to: match.id });
      }
      // Migrate favorites persisted under the legacy `local:<name>:<size>` id. Trust a
      // legacy id only when exactly one freshly added file claims it, so a name/size
      // collision can never move a favorite onto the wrong track.
      for (const { id, legacyId } of addedTrackLegacyIds) {
        if (id === legacyId || !favoriteIds.has(legacyId)) continue;
        if (addedTrackLegacyIds.filter((r) => r.legacyId === legacyId).length !== 1) continue;
        favoriteRemaps.push({ from: legacyId, to: id });
      }
      setLocalSessionTracks((prev) => {
        for (const existing of prev) {
          if (addedIds.has(existing.id) && existing.url.startsWith('blob:')) {
            URL.revokeObjectURL(existing.url);
          }
        }
        return [...addedTracks, ...prev.filter((t) => !addedIds.has(t.id))];
      });
      setLocalPlaceholders((prev) => prev.filter((p) => !resolvedPlaceholderIds.has(p.id)));
      if (favoriteRemaps.length > 0) {
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          for (const { from, to } of favoriteRemaps) {
            if (next.has(from)) {
              next.delete(from);
              next.add(to);
            }
          }
          return next;
        });
      }
      void playSpecificTrack(addedTracks[0]);
    }
  };

  const handleAddVideoUrl = (urlInput: string, title?: string) => {
    const parsed = parseGitHubInput(urlInput);
    let resolvedUrl: string;
    let provider: VideoLoopItem['cloudProvider'] | 'cloud' = 'cloud';
    if (parsed?.rawUrl) {
      resolvedUrl = validateHttpUrl(parsed.rawUrl).toString();
    } else {
      const normalized = normalizeCloudMediaUrl(urlInput);
      resolvedUrl = validateHttpUrl(normalized.url).toString();
      provider = normalized.provider;
    }
    const isCloudHost = !parsed && provider !== 'cloud';
    const filename = resolvedUrl.split('/').pop()?.split('?')[0] || 'Looping Visual';
    const ext = getExtension(filename);
    const isGif = isGifExtension(ext);

    const item: VideoLoopItem = {
      id: `url-vid:${resolvedUrl}`,
      title: title || formatTrackTitle(filename),
      kind: isGif ? 'gif' : 'video',
      url: resolvedUrl,
      source: isCloudHost ? 'cloud' : 'url',
      cloudProvider: isCloudHost ? provider : undefined,
      format: ext ? ext.toUpperCase() : 'VIDEO',
    };

    if (isCloudHost) {
      setCloudVideos((prev) => [item, ...prev.filter((v) => v.url !== item.url)]);
    } else {
      setCustomUrlVideos((prev) => [
        item,
        ...prev.filter((v) => v.id !== item.id && v.url !== item.url),
      ]);
    }
    setActiveVisualId(item.id);
  };

  // Google Drive handlers
  const handleDriveSignIn = async (options?: {
    forceConsent?: boolean;
  }): Promise<string | null> => {
    const res = await signInWithGoogleDrive(options);
    setDriveUser(res.user);
    setDriveToken(res.accessToken);
    return res.accessToken;
  };

  const handleQuickReconnectDrive = async () => {
    setIsDriveReconnecting(true);
    try {
      const token = await handleDriveSignIn();
      setAudioError(null);
      setAudioErrorNeedsDriveReconnect(false);
      const pendingTrack = pendingDriveTrackRef.current;
      if (pendingTrack && token) {
        pendingDriveTrackRef.current = null;
        void playSpecificTrack(pendingTrack, token);
      }
    } catch {
      setConnectInitialTab('gdrive');
      setSyncError(null);
      setIsConnectOpen(true);
    } finally {
      setIsDriveReconnecting(false);
    }
  };

  const handleDriveSignOut = async () => {
    await signOutGoogleDrive();
    setDriveUser(null);
    setDriveToken(null);
  };

  const handleImportDriveMedia = (tracks: AudioTrack[], videos: VideoLoopItem[]) => {
    if (tracks.length > 0) {
      setDriveTracks((prev) => {
        const existing = new Set(tracks.map((t) => t.id));
        return [...tracks, ...prev.filter((t) => !existing.has(t.id))];
      });
      if (videos.length === 0 || tracks.length === 1) {
        void playSpecificTrack(tracks[0]);
      }
    }
    if (videos.length > 0) {
      setDriveVideos((prev) => {
        const existing = new Set(videos.map((v) => v.id));
        return [...videos, ...prev.filter((v) => !existing.has(v.id))];
      });
      setActiveVisualId(videos[0].id);
    }
  };

  // Local Folder Sync handlers
  const handlePickDirectory = async () => {
    const res = await pickLocalFolderMedia();
    const matchedIds = new Set([
      ...res.tracks.map((t) => t.id),
      ...res.videos.map((v) => v.id),
    ]);
    if (matchedIds.size > 0) {
      setLocalPlaceholders((prev) => prev.filter((p) => !matchedIds.has(p.id)));
    }
    if (res.tracks.length > 0) {
      const ids = new Set(res.tracks.map((t) => t.id));
      setFolderTracks((prev) => {
        for (const existing of prev) {
          if (ids.has(existing.id) && existing.url.startsWith('blob:')) {
            URL.revokeObjectURL(existing.url);
          }
        }
        return [...res.tracks, ...prev.filter((t) => !ids.has(t.id))];
      });
      void playSpecificTrack(res.tracks[0]);
    }
    if (res.videos.length > 0) {
      const ids = new Set(res.videos.map((v) => v.id));
      setFolderVideos((prev) => {
        for (const existing of prev) {
          if (ids.has(existing.id) && existing.url.startsWith('blob:')) {
            URL.revokeObjectURL(existing.url);
          }
        }
        return [...res.videos, ...prev.filter((v) => !ids.has(v.id))];
      });
      setActiveVisualId(res.videos[0].id);
    }
    return {
      folderName: res.folderName,
      trackCount: res.tracks.length,
      videoCount: res.videos.length,
    };
  };

  const handlePickDirectoryFallback = (files: FileList) => {
    const res = scanDirectoryFileList(files);
    const matchedIds = new Set([
      ...res.tracks.map((t) => t.id),
      ...res.videos.map((v) => v.id),
    ]);
    if (matchedIds.size > 0) {
      setLocalPlaceholders((prev) => prev.filter((p) => !matchedIds.has(p.id)));
    }
    if (res.tracks.length > 0) {
      const ids = new Set(res.tracks.map((t) => t.id));
      setFolderTracks((prev) => {
        for (const existing of prev) {
          if (ids.has(existing.id) && existing.url.startsWith('blob:')) {
            URL.revokeObjectURL(existing.url);
          }
        }
        return [...res.tracks, ...prev.filter((t) => !ids.has(t.id))];
      });
      void playSpecificTrack(res.tracks[0]);
    }
    if (res.videos.length > 0) {
      const ids = new Set(res.videos.map((v) => v.id));
      setFolderVideos((prev) => {
        for (const existing of prev) {
          if (ids.has(existing.id) && existing.url.startsWith('blob:')) {
            URL.revokeObjectURL(existing.url);
          }
        }
        return [...res.videos, ...prev.filter((v) => !ids.has(v.id))];
      });
      setActiveVisualId(res.videos[0].id);
    }
    return {
      folderName: res.folderName,
      trackCount: res.tracks.length,
      videoCount: res.videos.length,
    };
  };

  // Internet Radio stream handler
  const handleAddRadioStream = async (rawUrl: string, title?: string) => {
    const { streamUrl, format } = await resolveRadioStreamUrl(rawUrl);
    let hostLabel = 'Internet Radio';
    try {
      hostLabel = new URL(streamUrl).hostname.replace(/^www\./, '');
    } catch {
      // ignore
    }

    const track: AudioTrack = {
      id: `radio:${streamUrl}`,
      title: title || hostLabel,
      artist: 'Live Radio Stream',
      album: hostLabel,
      url: streamUrl,
      source: 'radio',
      format,
      isLiveStream: true,
    };

    setRadioTracks((prev) => [track, ...prev.filter((t) => t.id !== track.id)]);
    void playSpecificTrack(track);
  };

  const handleImportLibraryBackup = (
    items: VideoLoopItem[],
    favoriteTracks: AudioTrack[],
    importedFavoriteIds: string[],
    importedPlaceholders: LocalMediaPlaceholder[] = []
  ) => {
    setPinnedVideos((prev) => {
      const merged = new Map(prev.map((item) => [item.id, item]));
      for (const item of items) merged.set(item.id, item);
      return Array.from(merged.values());
    });
    setFavoriteIds((prev) => new Set([...prev, ...importedFavoriteIds]));
    setImportedFavoriteTracks((prev) => {
      const merged = new Map(prev.map((track) => [track.id, track]));
      for (const track of favoriteTracks) merged.set(track.id, track);
      return Array.from(merged.values());
    });
    if (importedPlaceholders.length > 0) {
      const liveIds = new Set([
        ...allTracks.map((t) => t.id),
        ...allVisualLoops.map((v) => v.id),
      ]);
      const unresolved = importedPlaceholders.filter((p) => !liveIds.has(p.id));
      if (unresolved.length > 0) {
        setLocalPlaceholders((prev) => {
          const merged = new Map(prev.map((entry) => [entry.id, entry]));
          for (const entry of unresolved) merged.set(entry.id, entry);
          return Array.from(merged.values());
        });
      }
      // Rebuild Watch Later pins for device-local videos. Every device-local video
      // placeholder in a backup represents a Watch Later pin (the export only emits
      // video placeholders for pinned videos), so this also restores legacy v2
      // backups written before pins were tracked explicitly. Use the live visual
      // when the media is already present on this device, and consider every
      // placeholder, not just the unresolved ones, so a pin is never dropped.
      const pinnedPlaceholders = importedPlaceholders.filter((p) => p.mediaType === 'video');
      if (pinnedPlaceholders.length > 0) {
        setPinnedVideos((prev) => {
          const merged = new Map(prev.map((item) => [item.id, item]));
          for (const p of pinnedPlaceholders) {
            const live = allVisualLoops.find((v) => v.id === p.id);
            // A live IndexedDB item carries no stable path/size, so fold the
            // placeholder's identity in; otherwise the next export drops it and a
            // later re-link could match a wrong same-title file.
            const pin: VideoLoopItem = live
              ? {
                  ...live,
                  url: live.url.startsWith('blob:') ? '' : live.url,
                  path: p.path ?? live.path,
                  sizeBytes: p.sizeBytes ?? live.sizeBytes,
                }
              : {
                  id: p.id,
                  title: p.title,
                  kind: p.kind ?? 'video',
                  url: '',
                  source: p.source,
                  format: p.format,
                  path: p.path,
                  sizeBytes: p.sizeBytes,
                };
            merged.set(p.id, pin);
          }
          return Array.from(merged.values());
        });
      }
    }
  };

  const handleTogglePinnedVideo = (item: VideoLoopItem) => {
    setPinnedVideos((prev) => {
      const isAlreadyPinned = prev.some(
        (saved) => saved.id === item.id || (Boolean(item.url) && saved.url === item.url)
      );
      if (isAlreadyPinned) {
        return prev.filter(
          (saved) => saved.id !== item.id && (!item.url || saved.url !== item.url)
        );
      }
      const sanitized: VideoLoopItem =
        item.url.startsWith('blob:') ? { ...item, url: '' } : item;
      return [sanitized, ...prev];
    });
  };

  // Live TV & Public-Domain Movie watch handler
  const handleWatchPinnedVideo = (item: VideoLoopItem) => {
    const liveMatch = allVisualLoops.find(
      (visual) => visual.id === item.id || (Boolean(item.url) && visual.url === item.url)
    );
    if (liveMatch) {
      setActiveVisualId(liveMatch.id);
      if (liveMatch.videoCategory === 'tv' || liveMatch.videoCategory === 'movie') {
        audioEngine.pause();
        setVideoMuted(false);
      } else {
        setVideoMuted(true);
      }
      window.scrollTo({ top: 0, behavior: getScrollBehavior() });
      return;
    }

    if (item.videoCategory === 'tv' || item.videoCategory === 'movie') {
      handleWatchTvOrMovie({
        id: item.id,
        url: item.url,
        title: item.title,
        format: item.format,
        isLiveStream: Boolean(item.isLiveStream),
        posterUrl: item.posterUrl,
        videoCategory: item.videoCategory,
      });
      return;
    }

    if (
      (item.source === 'local' || item.source === 'folder') &&
      (!item.url || item.url.startsWith('blob:'))
    ) {
      setAudioError(
        `"${item.title}" is device-local media that is not loaded on this device yet. Re-upload the video or sync its local folder to play it.`
      );
      setAudioErrorNeedsDriveReconnect(false);
      return;
    }

    setCustomUrlVideos((prev) => [item, ...prev.filter((saved) => saved.id !== item.id)]);
    setActiveVisualId(item.id);
    setVideoMuted(true);
    window.scrollTo({ top: 0, behavior: getScrollBehavior() });
  };

  const handleWatchTvOrMovie = (params: {
    id?: string;
    url: string;
    title: string;
    format: string;
    isLiveStream: boolean;
    posterUrl?: string;
    videoCategory: 'tv' | 'movie';
  }) => {
    const item: VideoLoopItem = {
      id: params.id || `${params.videoCategory}:${params.url}`,
      title: params.title,
      kind: 'video',
      url: params.url,
      source: 'url',
      format: params.format,
      isLiveStream: params.isLiveStream,
      posterUrl: params.posterUrl,
      videoCategory: params.videoCategory,
    };

    setCustomUrlVideos((prev) => [
      item,
      ...prev.filter((v) => v.id !== item.id && v.url !== item.url),
    ]);
    setActiveVisualId(item.id);
    audioEngine.pause();
    setVideoMuted(false);
    window.scrollTo({ top: 0, behavior: getScrollBehavior() });
  };

  const handleToggleVideoMute = () => {
    setVideoMuted((prev) => {
      const nextMuted = !prev;
      if (!nextMuted) {
        audioEngine.pause();
      }
      return nextMuted;
    });
  };

  // Dropbox / R2 / S3 Cloud Storage handler
  const handleAddCloudStorageUrl = async (rawUrl: string, title?: string) => {
    const res = await loadCloudStorageUrl(rawUrl, title);
    if (res.tracks.length > 0) {
      setCloudTracks((prev) => {
        const ids = new Set(res.tracks.map((t) => t.id));
        return [...res.tracks, ...prev.filter((t) => !ids.has(t.id))];
      });
      void playSpecificTrack(res.tracks[0]);
    }
    if (res.videos.length > 0) {
      setCloudVideos((prev) => {
        const ids = new Set(res.videos.map((v) => v.id));
        return [...res.videos, ...prev.filter((v) => !ids.has(v.id))];
      });
      setActiveVisualId(res.videos[0].id);
    }
    return { tracks: res.tracks.length, videos: res.videos.length };
  };

  const handleUploadLocalVideo = async (
    file: File,
    batch?: Array<{ title: string; sizeBytes: number; path: string; legacyId: string }>,
    seenPaths?: Map<string, number>
  ) => {
    const stable = stableLocalPath(file);
    const id = `local-vid:${seenPaths ? uniqueLocalKey(stable, seenPaths) : stable}:${file.size}`;
    // Videos uploaded before the stable-identity change were keyed by
    // `local-vid:<name>:<size>`. Remember that legacy key so a re-upload can retire
    // the stale IndexedDB record and move its pin onto the new id. Skip it when the
    // batch holds another file that legacy id could equally describe.
    const legacyId = `local-vid:${file.name}:${file.size}`;
    // Migrate only when this upload is the sole claimant of the legacy key and a
    // pre-fix record or pin actually exists under it.
    const legacyIdIsSoleClaim =
      legacyId !== id && (batch ? batch.filter((b) => b.legacyId === legacyId).length === 1 : true);
    const migrateLegacyId =
      legacyIdIsSoleClaim &&
      (localDbVideos.some((v) => v.id === legacyId) || pinnedVideos.some((e) => e.id === legacyId));
    const ext = getExtension(file.name);
    const isGif = isGifExtension(ext) || file.type === 'image/gif';
    const formatLabel = isGif ? 'GIF' : ext ? ext.toUpperCase() : 'MP4';
    const title = formatTrackTitle(file.name);
    const blobUrl = URL.createObjectURL(file);

    const item: VideoLoopItem = {
      id,
      title,
      kind: isGif ? 'gif' : 'video',
      url: blobUrl,
      source: 'local',
      format: formatLabel,
      localDbKey: id,
      sizeBytes: file.size,
      path: stable,
    };

    setLocalDbVideos((prev) => {
      for (const existing of prev) {
        if (existing.id === id && existing.url.startsWith('blob:')) {
          URL.revokeObjectURL(existing.url);
        }
      }
      return [item, ...prev.filter((v) => v.id !== id)];
    });
    // A re-linked backup pin resolves to a fresh `local-vid:` id, so move the
    // Watch Later pin onto the newly linked visual so it stays in the list. Prefer
    // an exact stored-path match; otherwise fall back to title/size only when both
    // the placeholder and the uploaded batch identify a single candidate, so two
    // same-named uploads can't claim each other's pin. Ambiguous cases keep every
    // placeholder so their re-link slots survive.
    const pathMatches = localPlaceholders.filter(
      (p) =>
        p.mediaType === 'video' &&
        p.id !== id &&
        p.path === stable &&
        (!p.sizeBytes || p.sizeBytes === file.size)
    );
    const titleSizeMatches = localPlaceholders.filter(
      (p) =>
        p.mediaType === 'video' &&
        p.id !== id &&
        p.title === title &&
        (!p.sizeBytes || p.sizeBytes === file.size)
    );
    const batchMatches = (batch ?? []).filter(
      (b) => b.title === title && (!b.sizeBytes || !file.size || b.sizeBytes === file.size)
    );
    // Two files can share a stable path (identical name, size, and mtime — e.g.
    // timestamp-preserved copies). The path then no longer identifies *this* file, so
    // refuse to re-link on it: otherwise which copy claims the pin would hinge on
    // selection order. A lone upload (no batch) is always unambiguous.
    const pathIsUniqueInBatch = batch ? batch.filter((b) => b.path === stable).length === 1 : true;
    const remapFrom =
      pathMatches.length === 1 && pathIsUniqueInBatch
        ? pathMatches[0].id
        : titleSizeMatches.length === 1 && batchMatches.length <= 1
          ? titleSizeMatches[0].id
          : null;
    const pinRemaps: Array<{ from: string; to: string }> = [];
    if (remapFrom) pinRemaps.push({ from: remapFrom, to: id });
    // Also retarget a pin still on the pre-fix `local-vid:<name>:<size>` id so it
    // follows the record we are about to migrate instead of the orphaned old one.
    if (migrateLegacyId) {
      pinRemaps.push({ from: legacyId, to: id });
    }
    const resolvedPlaceholderIds = new Set<string>(pinRemaps.map((r) => r.from));
    if (localPlaceholders.some((p) => p.id === id)) resolvedPlaceholderIds.add(id);
    setLocalPlaceholders((prev) => prev.filter((p) => !resolvedPlaceholderIds.has(p.id)));
    if (pinRemaps.length > 0) {
      setPinnedVideos((prev) => {
        const remapped = prev.map((entry) => {
          const remap = pinRemaps.find((r) => r.from === entry.id);
          // Refresh the stable path too: the pin now points at this device's file,
          // so a later export must not carry the source device's stale path (which
          // an exact path match would otherwise trust over the fallback).
          return remap
            ? { ...entry, id: remap.to, localDbKey: remap.to, path: stable, sizeBytes: file.size }
            : entry;
        });
        // A placeholder-led pin can collide with a pin the video already had under
        // its live id; collapse them by id so Watch Later (and later exports) don't
        // show the same video twice.
        const seenPinIds = new Set<string>();
        return remapped.filter((entry) => {
          if (seenPinIds.has(entry.id)) return false;
          seenPinIds.add(entry.id);
          return true;
        });
      });
    }
    setActiveVisualId(id);

    try {
      await saveLocalVideoLoop(id, title, formatLabel, file);
      // Retire the pre-fix IndexedDB record only once the replacement is safely
      // stored, so a failed save (e.g. quota full) can't drop the only copy.
      if (migrateLegacyId) {
        void deleteLocalVideoLoop(legacyId);
        // Deleting the record isn't enough: the old entry is already loaded into
        // state, so drop it there too or both copies stay selectable until reload.
        setLocalDbVideos((prev) => {
          const legacy = prev.find((v) => v.id === legacyId);
          if (legacy?.url.startsWith('blob:')) URL.revokeObjectURL(legacy.url);
          return prev.filter((v) => v.id !== legacyId);
        });
      }
    } catch {
      // Keep in-memory session playback even if IndexedDB quota is full
    }
  };

  const handleDeleteCustomVisual = (id: string) => {
    for (const v of [...folderVideos, ...localDbVideos]) {
      if (v.id === id && v.url.startsWith('blob:')) {
        URL.revokeObjectURL(v.url);
      }
    }
    setCustomUrlVideos((prev) => prev.filter((v) => v.id !== id));
    setCloudVideos((prev) => prev.filter((v) => v.id !== id));
    setDriveVideos((prev) => prev.filter((v) => v.id !== id));
    setFolderVideos((prev) => prev.filter((v) => v.id !== id));
    setLocalDbVideos((prev) => prev.filter((v) => v.id !== id));
    void deleteLocalVideoLoop(id);
    if (activeVisualId === id) {
      setActiveVisualId(defaultVisual.id);
    }
  };

  const handleRemoveTrack = (trackId: string) => {
    for (const t of [...localSessionTracks, ...folderTracks]) {
      if (t.id === trackId && t.url.startsWith('blob:')) {
        URL.revokeObjectURL(t.url);
      }
    }
    audioEngine.revokeTrackBlobUrl(trackId);
    setDriveTracks((prev) => prev.filter((t) => t.id !== trackId));
    setFolderTracks((prev) => prev.filter((t) => t.id !== trackId));
    setCloudTracks((prev) => prev.filter((t) => t.id !== trackId));
    setRadioTracks((prev) => prev.filter((t) => t.id !== trackId));
    setDirectTracks((prev) => prev.filter((t) => t.id !== trackId));
    setLocalSessionTracks((prev) => prev.filter((t) => t.id !== trackId));
    setImportedFavoriteTracks((prev) => prev.filter((t) => t.id !== trackId));
    setFavoriteIds((prev) => {
      if (!prev.has(trackId)) return prev;
      const next = new Set(prev);
      next.delete(trackId);
      return next;
    });
    if (currentTrack?.id === trackId) {
      audioEngine.pause();
      const remaining = allTracks.filter((t) => t.id !== trackId);
      setCurrentTrackId(remaining[0]?.id || null);
      setCurrentTime(0);
      setDuration(0);
    }
  };

  const savedStreamsCount =
    radioTracks.length +
    cloudTracks.length +
    cloudVideos.length +
    directTracks.length +
    customUrlVideos.length;

  const handleResetVisualDefaults = () => {
    setVisualizerStyle('horizon');
    setColorFilter('raw');
    setFilterIntensity(0.85);
    setFilterPulse(true);
    setVisualizerOpacity(0.85);
    setLowPowerFps(false);
    setVideoSpeed(1);
  };

  const handleClearSavedStreams = () => {
    const streamSources = new Set(['radio', 'cloud', 'url']);
    const presetRadioIds = new Set(PRESET_RADIO_STATIONS.map((s) => s.id));
    const clearedTrackIds = new Set(
      allTracks.filter((t) => streamSources.has(t.source)).map((t) => t.id)
    );

    setRadioTracks([]);
    setCloudTracks([]);
    setCloudVideos([]);
    setDirectTracks([]);
    setCustomUrlVideos([]);
    setImportedFavoriteTracks((prev) =>
      prev.filter((t) => !streamSources.has(t.source) && !presetRadioIds.has(t.id))
    );
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      for (const id of clearedTrackIds) next.delete(id);
      for (const id of presetRadioIds) next.delete(id);
      return next;
    });

    if (currentTrack && streamSources.has(currentTrack.source)) {
      audioEngine.pause();
      const remaining = allTracks.filter((t) => !streamSources.has(t.source));
      setCurrentTrackId(remaining[0]?.id || null);
      setCurrentTime(0);
      setDuration(0);
    }

    if (
      activeVisual.source === 'url' ||
      activeVisual.source === 'cloud'
    ) {
      setActiveVisualId(defaultVisual.id);
      setVideoMuted(true);
    }
  };

  const handleToggleRadioFavorite = (station: PresetRadioStation) => {
    setRadioTracks((prev) => {
      if (prev.some((track) => track.id === station.id)) return prev;
      const track: AudioTrack = {
        id: station.id,
        title: station.title,
        artist: station.genre,
        album: 'Live Radio',
        url: station.url,
        source: 'radio',
        format: station.format,
        isLiveStream: true,
      };
      return [track, ...prev];
    });
    handleToggleFavorite(station.id);
  };

  const handleToggleFavorite = (trackId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      return next;
    });
  };

  const handleNavigate = (
    target: 'stage' | 'library' | 'loops' | 'shortcuts' | 'radio' | 'tv' | 'archive' | 'integrations'
  ) => {
    if (target === 'radio' || target === 'tv' || target === 'archive' || target === 'integrations') {
      setActiveDestination(target);
      setIsConnectOpen(false);
      setSyncError(null);
      return;
    }
    setActiveDestination(null);
    if (target === 'shortcuts') {
      setIsShortcutsOpen(true);
      return;
    }
    const scrollBehavior = getScrollBehavior();
    if (target === 'stage') {
      window.scrollTo({ top: 0, behavior: scrollBehavior });
      return;
    }
    if (target === 'loops') {
      setMobilePanel('loops');
      window.requestAnimationFrame(() => {
        loopsSectionRef.current?.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
      });
      return;
    }
    if (target === 'library') {
      setMobilePanel('queue');
      window.requestAnimationFrame(() => {
        libraryRef.current?.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
      });
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
      <TopBar
        onNavigate={handleNavigate}
        driveReconnectNeeded={Boolean(driveUser && !driveToken)}
        driveReconnecting={isDriveReconnecting}
        onReconnectDrive={() => void handleQuickReconnectDrive()}
      />

      {audioError && (
        <div className="mx-auto mt-3 w-full max-w-[1440px] px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            <span>{audioError}</span>
            <div className="flex items-center gap-3">
              {audioErrorNeedsDriveReconnect && (
                <button
                  type="button"
                  onClick={() => void handleQuickReconnectDrive()}
                  disabled={isDriveReconnecting}
                  className="rounded-md bg-[var(--pink)] px-3 py-1 font-semibold text-black transition-colors hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                >
                  {isDriveReconnecting ? 'Reconnecting...' : 'Reconnect Drive'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAudioError(null);
                  setAudioErrorNeedsDriveReconnect(false);
                }}
                className="font-medium text-red-300 hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="w-full flex-1 pb-24 md:pb-5">
        <div
          className={
            isTheaterMode
              ? 'grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[1fr_minmax(0,min(62vw,920px))_minmax(0,min(31vw,460px))_1fr]'
              : 'mx-auto grid w-full max-w-[1440px] grid-cols-1 items-start gap-4 px-3 pt-0 sm:gap-6 sm:px-6 sm:pt-5 lg:grid-cols-12 lg:pt-6'
          }
        >
          <div className={activeDestination ? 'lg:col-span-full' : isTheaterMode ? 'lg:col-span-4' : 'lg:col-span-8'}>
            <StagePanel
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              onTogglePlay={() => void handleTogglePlay()}
              activeVisual={activeVisual}
              visualizerStyle={visualizerStyle}
              onChangeVisualizerStyle={setVisualizerStyle}
              colorFilter={colorFilter}
              onChangeColorFilter={setColorFilter}
              filterIntensity={filterIntensity}
              onChangeFilterIntensity={setFilterIntensity}
              filterPulse={filterPulse}
              onToggleFilterPulse={() => setFilterPulse((v) => !v)}
              visualizerOpacity={visualizerOpacity}
              onChangeVisualizerOpacity={setVisualizerOpacity}
              lowPowerFps={lowPowerFps}
              onToggleLowPowerFps={() => setLowPowerFps((v) => !v)}
              videoSpeed={videoSpeed}
              onChangeVideoSpeed={setVideoSpeed}
              isTheaterMode={isTheaterMode}
              onToggleTheaterMode={() => setIsTheaterMode((v) => !v)}
              onSetTheaterMode={setIsTheaterMode}
              githubToken={githubToken}
              driveToken={driveToken}
              videoMuted={videoMuted}
              onToggleVideoMute={handleToggleVideoMute}
              videoVolume={videoVolume}
              onChangeVideoVolume={setVideoVolume}
              savedStreamsCount={savedStreamsCount}
              onResetVisualDefaults={handleResetVisualDefaults}
              onClearSavedStreams={handleClearSavedStreams}
            />

            {/* Mobile Panel Switcher beneath the Video Stage */}
            {!activeDestination && <div className={isTheaterMode ? 'px-3 sm:px-6 lg:hidden' : 'lg:hidden'}>
              <div className="mt-3 flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] p-1">
                <button
                  type="button"
                  onClick={() => setMobilePanel('queue')}
                  className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    mobilePanel === 'queue'
                      ? 'bg-[var(--bg)] text-[var(--pink)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Queue &amp; GitHub ({allTracks.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePanel('loops')}
                  className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    mobilePanel === 'loops'
                      ? 'bg-[var(--bg)] text-[var(--pink)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Visual Loops ({allVisualLoops.length})
                </button>
              </div>
            </div>}
          </div>

          <div
            className={`${activeDestination ? 'hidden' : mobilePanel !== 'queue' ? 'hidden lg:block' : 'block'} ${
              isTheaterMode
                ? 'px-3 sm:px-6 lg:px-0 lg:col-start-3 lg:col-span-1 lg:row-start-2'
                : 'lg:col-start-9 lg:col-span-4 lg:row-start-1 lg:row-span-2'
            }`}
          >
            <LibraryPanel
              tracks={allTracks}
              currentTrackId={currentTrack?.id || null}
              isPlaying={isPlaying}
              favoriteIds={favoriteIds}
              pinnedVideos={pinnedVideos}
              liveVisualIds={liveVisualIds}
              localPlaceholders={localPlaceholders}
              onDismissLocalPlaceholder={(id) =>
                setLocalPlaceholders((prev) => prev.filter((item) => item.id !== id))
              }
              onRelinkLocalFiles={(files) => void handleUploadLocalFiles(files)}
              onOpenLocalFolderTab={() => {
                setConnectInitialTab('folder');
                setSyncError(null);
                setIsConnectOpen(true);
              }}
              onTogglePinnedVideo={handleTogglePinnedVideo}
              onWatchPinnedVideo={handleWatchPinnedVideo}
              onImportLibraryBackup={handleImportLibraryBackup}
              onSelectTrack={(track) => {
                if (track.id === currentTrack?.id) {
                  void handleTogglePlay();
                } else {
                  void playSpecificTrack(track);
                }
              }}
              onToggleFavorite={handleToggleFavorite}
              onRemoveTrack={handleRemoveTrack}
              savedRepos={savedRepos}
              onQuickConnectRepo={(input) =>
                handleConnectRepo({
                  repoInput: input,
                  branch: '',
                  folder: '',
                  token: githubToken,
                })
              }
              onRefreshAllRepos={handleRefreshAllRepos}
              onOpenConnectModal={() => {
                setConnectInitialTab('github');
                setSyncError(null);
                setIsConnectOpen(true);
              }}
              onDropFiles={(files) => void handleUploadLocalFiles(files)}
              isSyncing={isSyncing}
              syncError={syncError}
              libraryRef={libraryRef}
            />
          </div>

          <div
            className={`${activeDestination ? 'hidden' : mobilePanel !== 'loops' ? 'hidden lg:block' : 'block'} ${
              isTheaterMode
                ? 'px-3 sm:px-6 lg:px-0 lg:col-start-2 lg:col-span-1 lg:row-start-2'
                : 'lg:col-start-1 lg:col-span-8 lg:row-start-2'
            }`}
          >
            <VisualLoopsPanel
              visualLoops={allVisualLoops}
              activeVisual={activeVisual}
              onSelectVisual={(item) => {
                setActiveVisualId(item.id);
                if (item.videoCategory === 'tv' || item.videoCategory === 'movie') {
                  audioEngine.pause();
                  setVideoMuted(false);
                } else {
                  setVideoMuted(true);
                }
              }}
              onAddVideoUrl={handleAddVideoUrl}
              onUploadLocalVideo={(file) => void handleUploadLocalVideo(file)}
              onDeleteCustomVisual={handleDeleteCustomVisual}
              pinnedVideoIds={pinnedVideoIds}
              onTogglePinnedVideo={handleTogglePinnedVideo}
              loopsSectionRef={loopsSectionRef}
            />
          </div>
        </div>
      <div ref={destinationRef} className="scroll-mt-20">
      <GitHubModal
        isOpen={isConnectOpen || Boolean(activeDestination)}
        presentation={activeDestination}
        initialTab={activeDestination
          ? activeDestination === 'radio' ? 'radio' : activeDestination === 'integrations' ? 'github' : 'tv'
          : connectInitialTab}
        onClose={() => {
          if (activeDestination) setActiveDestination(null);
          else setIsConnectOpen(false);
        }}
        onConnectRepo={handleConnectRepo}
        onAddDirectAudioUrl={handleAddDirectAudioUrl}
        onUploadLocalAudioFiles={(files) => void handleUploadLocalFiles(files)}
        savedRepos={savedRepos}
        onRefreshRepo={handleRefreshRepo}
        onRemoveRepo={handleRemoveRepo}
        initialToken={githubToken}
        isSyncing={isSyncing}
        errorMessage={syncError}
        driveUser={driveUser}
        driveToken={driveToken}
        onDriveSignIn={handleDriveSignIn}
        onDriveSignOut={handleDriveSignOut}
        onImportDriveMedia={handleImportDriveMedia}
        onPickDirectory={handlePickDirectory}
        onPickDirectoryFallback={handlePickDirectoryFallback}
        onAddRadioStream={handleAddRadioStream}
        favoriteRadioIds={favoriteIds}
        onToggleRadioFavorite={handleToggleRadioFavorite}
        onWatchTvOrMovie={handleWatchTvOrMovie}
        pinnedVideoIds={pinnedVideoIds}
        onTogglePinnedVideo={handleTogglePinnedVideo}
        onAddCloudStorageUrl={handleAddCloudStorageUrl}
        onImportArchiveMusicTracks={handleImportArchiveMusicTracks}
      />
      </div>
      </main>

      <TransportBar
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        loopMode={loopMode}
        bassBoost={bassBoost}
        sleepMinutesLeft={sleepMinutesLeft}
        loadingStatus={audioLoading}
        onTogglePlay={() => void handleTogglePlay()}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={(sec) => audioEngine.seek(sec)}
        onChangeVolume={(val) => {
          setMuted(false);
          setVolume(val);
        }}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleLoopMode={() =>
          setLoopMode((m) => (m === 'all' ? 'one' : m === 'one' ? 'off' : 'all'))
        }
        onToggleBassBoost={() => setBassBoost((b) => !b)}
        onCycleSleepTimer={() =>
          setSleepMinutesLeft((m) =>
            m === null ? 30 : m === 30 ? 60 : m === 60 ? 90 : null
          )
        }
      />



      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
      <footer className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-5 text-[10px] tracking-[0.14em] text-[var(--faint)] sm:px-6">
        <span>KAGEDECK · NO CAP. JUST CARRY.</span>
        <nav aria-label="Legal" className="flex items-center gap-5">
          <a href="/privacy" className="transition hover:text-[var(--pink)]">PRIVACY</a>
          <a href="/terms" className="transition hover:text-[var(--pink)]">TERMS</a>
          <a href="mailto:tsumikageno@gmail.com" className="transition hover:text-[var(--pink)]">CONTACT</a>
        </nav>
      </footer>
    </div>
  );
}


export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/privacy') return <LegalPage kind="privacy" />;
  if (path === '/terms') return <LegalPage kind="terms" />;
  return <PlayerApp />;
}
