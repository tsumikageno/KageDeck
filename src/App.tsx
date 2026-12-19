import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { LegalPage } from './components/LegalPage';
import type { User } from 'firebase/auth';
import type { SourceModalTab } from './components/GitHubModal';
import { StageBrowseHome } from './components/StageBrowseHome';
import { StageMiniPlayer } from './components/StageMiniPlayer';
import { StagePanel, STAGE_VIEW_STORAGE_KEY } from './components/StagePanel';
import { PageLoadingShell } from './components/PageLoadingShell';
import { TopBar, type NavTarget } from './components/TopBar';
import { TransportBar } from './components/TransportBar';
import { VisualLoopsPanel } from './components/VisualLoopsPanel';
import type {
  AudioTrack,
  LocalMediaPlaceholder,
  LoopMode,
  QuickPreviewMedia,
  SavedGitHubRepo,
  StageColorFilter,
  VideoLoopItem,
  VisualizerStyle,
} from './types/media';
import { audioEngine } from './utils/audioEngine';
import { OFFLINE_MEDIA_CACHE, OFFLINE_MEDIA_META_CACHE } from './utils/offlineMedia';
import { useOfflineMedia } from './utils/useOfflineMedia';
import {
  markMediaUnavailable,
  MEDIA_ACTIVITY_STORAGE_KEY,
  rankRecommendations,
  recordMediaActivity,
  readMediaActivity,
  type MediaActivity,
} from './utils/mediaRecommendations';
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
  deleteLocalVideoDatabase,
  deleteLocalVideoLoop,
  loadAllLocalVideoLoops,
  saveLocalVideoLoop,
} from './utils/videoDb';
import {
  buildPinnedLocalBackupPin,
  buildVideoBatchDescriptors,
  computeLocalAudioFavoriteRemaps,
  isVideoFile,
  legacyLocalAudioId,
  legacyLocalVideoId,
  localAudioId,
  localVideoId,
  resolveVideoPinRemapId,
  shouldMigrateLegacyVideoId,
  stableLocalPath,
  type VideoBatchDescriptor,
} from './utils/localMedia';
import {
  getDirectoryAudioTracks,
  getDirectoryVideoLoops,
} from './utils/localFolderMedia';
import {
  AMBIENT_SCENES,
  ambientSceneToLoopItem,
  isConfiguredAmbientSceneId,
} from './data/ambientScenes';
import { CURATED_TV_CHANNELS_STORAGE_KEY, IPTV_CHANNELS_STORAGE_KEY } from './utils/tvAndMovies';
import { useTvCatalog } from './utils/useTvCatalog';

const GitHubModal = lazy(() =>
  import('./components/GitHubModal').then((module) => ({ default: module.GitHubModal }))
);
const LibraryPanel = lazy(() =>
  import('./components/LibraryPanel').then((module) => ({ default: module.LibraryPanel }))
);
const QuickPreviewDock = lazy(() =>
  import('./components/QuickPreviewDock').then((module) => ({ default: module.QuickPreviewDock }))
);
const SettingsPage = lazy(() =>
  import('./components/SettingsPage').then((module) => ({ default: module.SettingsPage }))
);
const ShortcutsModal = lazy(() =>
  import('./components/ShortcutsModal').then((module) => ({ default: module.ShortcutsModal }))
);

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
  STAGE_VIEW: STAGE_VIEW_STORAGE_KEY,
  IPTV_CHANNELS: IPTV_CHANNELS_STORAGE_KEY,
  CURATED_TV_CHANNELS: CURATED_TV_CHANNELS_STORAGE_KEY,
  MEDIA_ACTIVITY: MEDIA_ACTIVITY_STORAGE_KEY,
};
const PREFS_WRITE_DEBOUNCE_MS = 250;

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
 * Normalize a saved repo's folder (and the id derived from it) so records written
 * before folder normalization was enforced still key media the same way
 * `syncSingleRepo` does. Returns the same reference when nothing needs changing.
 */
function normalizeSavedRepo(repo: SavedGitHubRepo): SavedGitHubRepo {
  const folder = repo.folder ?? '';
  const cleanFolder = folder.replace(/^\/+|\/+$/g, '');
  if (cleanFolder === folder) return repo;
  const suffix = `:${folder}`;
  const id = repo.id.endsWith(suffix)
    ? `${repo.id.slice(0, repo.id.length - suffix.length)}:${cleanFolder}`
    : repo.id;
  return { ...repo, folder: cleanFolder, id };
}

const FALLBACK_DEFAULT_VISUAL: VideoLoopItem = {
  id: 'dir-vid:/media/video/default_visualizer.mp4',
  title: 'Default Visualizer',
  kind: 'video',
  url: '/media/video/default_visualizer.mp4',
  source: 'local',
  format: 'MP4',
};

function getNavigationTarget(pathname: string): NavTarget {
  const path = pathname.replace(/\/+$/, '') || '/';
  switch (path) {
    case '/library':
      return 'library';
    case '/radio':
      return 'radio';
    case '/tv':
      return 'tv';
    case '/archive':
      return 'archive';
    case '/integrations':
      return 'integrations';
    case '/settings':
      return 'settings';
    default:
      return 'stage';
  }
}

function getPageDestination(
  target: NavTarget
): 'radio' | 'tv' | 'archive' | 'integrations' | null {
  switch (target) {
    case 'radio':
    case 'tv':
    case 'archive':
    case 'integrations':
      return target;
    default:
      return null;
  }
}

function getNavigationPath(target: NavTarget): string {
  return target === 'stage' ? '/' : `/${target}`;
}

function PlayerApp() {
  const offlineMedia = useOfflineMedia();
  const initialPrefs = useMemo(() => readJson<StoredPrefs>(STORAGE_KEYS.PREFS, {}), []);

  const [savedRepos, setSavedRepos] = useState<SavedGitHubRepo[]>(() => {
    // Normalizing can collapse a slash-folder record onto an already-clean one, so
    // dedupe by the canonical id to avoid duplicate rows (and duplicate React keys).
    const seenIds = new Set<string>();
    return readJson<SavedGitHubRepo[]>(STORAGE_KEYS.REPOS, [])
      .map(normalizeSavedRepo)
      .filter((repo) => {
        if (seenIds.has(repo.id)) return false;
        seenIds.add(repo.id);
        return true;
      });
  });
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
  const [mediaActivity, setMediaActivity] = useState<MediaActivity[]>(readMediaActivity);
  const { channels: englishIptvChannels, error: iptvCatalogError } = useTvCatalog();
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
  const [quickPreview, setQuickPreview] = useState<QuickPreviewMedia | null>(null);
  const quickPreviewRef = useRef<QuickPreviewMedia | null>(null);
  const quickPreviewAudioSnapshotRef = useRef<QuickPreviewAudioSnapshot | null>(null);
  // Playback progress stays outside PlayerApp state so media time updates do not
  // rerender the entire application. TransportBar subscribes directly to the engine.
  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);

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
        isConfiguredAmbientSceneId(savedId) ||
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
  const pendingDriveTrackRef = useRef<AudioTrack | null>(null);
  const playbackRequestRef = useRef(0);
  const isDeletingLocalDataRef = useRef(false);
  // Per-connection sync generation. Bumped when a saved repo is removed so an
  // in-flight refresh can't write its media back into state after removal.
  const repoSyncGenerationRef = useRef<Map<string, number>>(new Map());

  const [isConnectOpen, setIsConnectOpen] = useState(false);
  const [hasLoadedGitHubModal, setHasLoadedGitHubModal] = useState(false);
  const [activeDestination, setActiveDestination] = useState<
    'radio' | 'tv' | 'archive' | 'integrations' | null
  >(() => getPageDestination(getNavigationTarget(window.location.pathname)));
  const [connectInitialTab, setConnectInitialTab] = useState<SourceModalTab>('github');
  const [isDriveReconnecting, setIsDriveReconnecting] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeTarget, setActiveTarget] = useState<NavTarget>(() =>
    getNavigationTarget(window.location.pathname)
  );
  const [stageView, setStageView] = useState<'browse' | 'player'>('browse');
  const [stageSearchQuery, setStageSearchQuery] = useState('');
  const [hasStagePlayback, setHasStagePlayback] = useState(false);
  const [stagePlaybackKind, setStagePlaybackKind] = useState<'audio' | 'visual'>('visual');
  const [hasLoadedLibraryPanel, setHasLoadedLibraryPanel] = useState(
    () => getNavigationTarget(window.location.pathname) === 'library'
  );

  useEffect(() => {
    if (isConnectOpen || activeDestination) setHasLoadedGitHubModal(true);
  }, [isConnectOpen, activeDestination]);

  const libraryRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      const target = getNavigationTarget(window.location.pathname);
      setActiveTarget(target);
      if (target === 'library') setHasLoadedLibraryPanel(true);
      setActiveDestination(getPageDestination(target));
      setIsConnectOpen(false);
      setSyncError(null);
      window.scrollTo({ top: 0, behavior: getScrollBehavior() });
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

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

  // Ambient Scenes are a separate, decorative collection. Keeping them out of
  // `allVisualLoops` avoids polluting pin/delete/search logic for user assets.
  const ambientVisualLoops = useMemo(
    () => AMBIENT_SCENES.map(ambientSceneToLoopItem),
    []
  );

  const activeVisual = useMemo(
    () =>
      allVisualLoops.find((v) => v.id === activeVisualId) ||
      ambientVisualLoops.find((v) => v.id === activeVisualId) ||
      defaultVisual,
    [allVisualLoops, ambientVisualLoops, activeVisualId, defaultVisual]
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

  const recordPlayback = useCallback(
    (activity: Pick<MediaActivity, 'id' | 'kind' | 'category'>) => {
      setMediaActivity((previous) => recordMediaActivity(previous, activity));
    },
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(MEDIA_ACTIVITY_STORAGE_KEY, JSON.stringify(mediaActivity));
    } catch {
      // Ignore storage quota issues.
    }
  }, [mediaActivity]);

  // Persist user preferences
  useEffect(() => {
    let pendingWrite = true;
    const writePrefs = () => {
      if (!pendingWrite || isDeletingLocalDataRef.current) return;
      pendingWrite = false;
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
    };
    const timeoutId = window.setTimeout(writePrefs, PREFS_WRITE_DEBOUNCE_MS);
    const flushOnPageHide = () => {
      window.clearTimeout(timeoutId);
      writePrefs();
    };
    window.addEventListener('pagehide', flushOnPageHide);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('pagehide', flushOnPageHide);
    };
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
    let cancelled = false;
    loadAllLocalVideoLoops().then((items) => {
      if (cancelled) {
        for (const item of items) {
          if (item.url.startsWith('blob:')) URL.revokeObjectURL(item.url);
        }
        return;
      }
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
    return () => {
      cancelled = true;
    };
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
      // `fetchGitHubRepoMedia` strips leading/trailing slashes before building each
      // item's `repoId`, so normalize here too — otherwise the replace/removal
      // filters never match and refreshed media duplicates.
      const cleanFolder = folder.replace(/^\/+|\/+$/g, '');
      const requestKey = `${owner}/${repo}@${branch}:${cleanFolder}`;
      const generation = repoSyncGenerationRef.current.get(requestKey) ?? 0;
      const result = await fetchGitHubRepoMedia({
        owner,
        repo,
        branch,
        folder: cleanFolder,
        token,
      });
      const repoId = `${owner}/${repo}@${result.resolvedBranch}:${cleanFolder}`;

      // The repo was removed while this sync was in flight, so don't resurrect its
      // media into state.
      if ((repoSyncGenerationRef.current.get(requestKey) ?? 0) !== generation) {
        return { result, repoId };
      }

      setGithubTracks((prev) => [
        ...prev.filter((t) => t.repoId !== repoId),
        ...result.tracks,
      ]);

      setGithubVideos((prev) => [
        ...prev.filter((v) => v.repoId !== repoId),
        ...result.videos,
      ]);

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
      setStageView('player');
      setHasStagePlayback(true);
      setStagePlaybackKind('audio');
      recordPlayback({
        id: track.id,
        kind: track.source === 'radio' ? 'radio' : 'music',
        category: track.source === 'radio' ? 'radio' : track.artist,
      });
      quickPreviewRef.current = null;
      quickPreviewAudioSnapshotRef.current = null;
      setQuickPreview(null);
      const requestId = ++playbackRequestRef.current;
      setIsPlaying(false);
      setAudioError(null);
      setAudioErrorNeedsDriveReconnect(false);
      setVideoMuted(true);
      pendingDriveTrackRef.current = null;
      setCurrentTrackId(track.id);
      currentTimeRef.current = 0;
      durationRef.current = track.durationSec || 0;
      audioEngine.resetProgress(durationRef.current);
      try {
        await audioEngine.playTrack(
          track,
          githubToken,
          overrideDriveToken !== undefined ? overrideDriveToken : driveToken
        );
        return true;
      } catch (err) {
        if (requestId !== playbackRequestRef.current) return false;
        setIsPlaying(false);
        setMediaActivity((previous) => markMediaUnavailable(previous, track.id));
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
        return false;
      }
    },
    [driveToken, githubToken, recordPlayback]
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
    if (currentTimeRef.current > 4) {
      audioEngine.seek(0);
      return;
    }
    const currentIndex = allTracks.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = currentIndex <= 0 ? allTracks.length - 1 : currentIndex - 1;
    void playSpecificTrack(allTracks[prevIdx]);
  }, [allTracks, currentTrack, playSpecificTrack]);

  const closeQuickPreview = useCallback((resumeAudio = true) => {
    if (!quickPreviewRef.current) return;

    quickPreviewRef.current = null;
    setQuickPreview(null);
    const snapshot = quickPreviewAudioSnapshotRef.current;
    quickPreviewAudioSnapshotRef.current = null;
    if (!snapshot) return;

    if (activeVisualId === snapshot.activeVisualId) {
      setVideoMuted(snapshot.videoMuted);
    }

    if (
      resumeAudio &&
      snapshot.wasPlaying &&
      snapshot.trackId === currentTrack?.id &&
      snapshot.playbackRequestId === playbackRequestRef.current
    ) {
      void audioEngine.togglePlayPause().catch((err: unknown) => {
        setAudioError(err instanceof Error ? err.message : 'Unable to resume audio after preview.');
      });
    }
  }, [activeVisualId, currentTrack?.id]);

  const handleQuickPreview = useCallback((media: QuickPreviewMedia) => {
    const currentPreview = quickPreviewRef.current;
    const isSamePreview = currentPreview?.kind === media.kind &&
      (media.kind === 'audio'
        ? currentPreview.kind === 'audio' && currentPreview.track.id === media.track.id
        : currentPreview.kind === 'visual' && currentPreview.item.id === media.item.id);

    if (isSamePreview) {
      closeQuickPreview();
      return;
    }

    if (currentPreview?.kind === 'audio' && media.kind === 'visual') {
      closeQuickPreview();
    }

    if (media.kind === 'audio' && !quickPreviewAudioSnapshotRef.current) {
      quickPreviewAudioSnapshotRef.current = {
        trackId: currentTrack?.id || null,
        playbackRequestId: playbackRequestRef.current,
        wasPlaying: isPlaying,
        activeVisualId,
        videoMuted,
      };
      if (isPlaying) audioEngine.pause();
      setVideoMuted(true);
    }

    quickPreviewRef.current = media;
    setQuickPreview(media);
  }, [activeVisualId, closeQuickPreview, currentTrack?.id, isPlaying, videoMuted]);

  const handleTogglePlay = useCallback(async () => {
    setAudioError(null);
    const previewWasHoldingPlayback = quickPreviewAudioSnapshotRef.current?.wasPlaying ?? false;
    if (quickPreviewRef.current) closeQuickPreview();
    if (previewWasHoldingPlayback) return;
    if (!currentTrack) return;

    // If audio engine hasn't loaded the active track yet, start playing it
    if (currentTimeRef.current === 0 && !isPlaying && durationRef.current === 0) {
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
  }, [closeQuickPreview, currentTrack, isPlaying, playSpecificTrack]);

  // Wire audio engine listeners
  useEffect(() => {
    audioEngine.setListeners({
      onTimeUpdate: (t, d) => {
        currentTimeRef.current = t;
        durationRef.current = d;
      },
      onPlayStateChange: (playing) => {
        setIsPlaying(playing);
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
          album: currentTrack.album || 'Nook',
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
    // Scope by the branch+folder key, not the bare repo slug, so removing one
    // folder of a repo leaves its other folders' videos intact.
    setGithubVideos((prev) => prev.filter((v) => v.repoId !== repoId));
    if (target) {
      // Invalidate any in-flight sync for this connection so it can't re-add the
      // media we're removing now. Mirror `syncSingleRepo` key normalization.
      const cleanFolder = target.folder.replace(/^\/+|\/+$/g, '');
      const key = `${target.owner}/${target.repo}@${target.branch}:${cleanFolder}`;
      repoSyncGenerationRef.current.set(
        key,
        (repoSyncGenerationRef.current.get(key) ?? 0) + 1
      );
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
    const batchVideoFiles = buildVideoBatchDescriptors(fileList);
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
        const objectUrl = URL.createObjectURL(file);
        const id = localAudioId(file, seenPaths);
        addedTrackLegacyIds.push({ id, legacyId: legacyLocalAudioId(file) });
        addedTracks.push({
          id,
          title: formatTrackTitle(file.name),
          artist: 'Local File',
          album: 'Dropped Audio',
          path: stableLocalPath(file),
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
      // match), and legacy `local:<name>:<size>` favorites migrate too. Ambiguous
      // matches stay unresolved so we neither favorite the wrong file nor delete a
      // placeholder that still needs re-linking.
      const { resolvedPlaceholderIds, favoriteRemaps } = computeLocalAudioFavoriteRemaps({
        placeholders: localPlaceholders,
        addedTracks,
        addedTrackLegacyIds,
        favoriteIds,
      });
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
            merged.set(p.id, buildPinnedLocalBackupPin(live, p));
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
    setStageView('player');
    setHasStagePlayback(true);
    setStagePlaybackKind('visual');
    recordPlayback({
      id: item.id,
      kind: item.videoCategory === 'movie' ? 'movie' : 'tv',
      category: item.videoCategory || 'tv',
    });
    closeQuickPreview();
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
        logo: item.logo,
        videoCategory: item.videoCategory,
        youtubeChannelId: item.youtubeChannelId,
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
    logo?: string;
    videoCategory: 'tv' | 'movie';
    youtubeChannelId?: string;
  }) => {
    setStageView('player');
    setHasStagePlayback(true);
    setStagePlaybackKind('visual');
    recordPlayback({
      id: params.id || `${params.videoCategory}:${params.url}`,
      kind: params.videoCategory,
      category: params.videoCategory,
    });
    closeQuickPreview();
    const item: VideoLoopItem = {
      id: params.id || `${params.videoCategory}:${params.url}`,
      title: params.title,
      kind: 'video',
      url: params.url,
      source: 'url',
      format: params.format,
      isLiveStream: params.isLiveStream,
      posterUrl: params.posterUrl,
      logo: params.logo,
      videoCategory: params.videoCategory,
      youtubeChannelId: params.youtubeChannelId,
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

  const handlePlayPreviewInStage = (media: QuickPreviewMedia) => {
    closeQuickPreview(media.kind === 'visual');
    if (media.kind === 'audio') {
      void playSpecificTrack(media.track);
      handleNavigate('stage');
      return;
    }
    handleWatchPinnedVideo(media.item);
    handleNavigate('stage');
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
    batch?: VideoBatchDescriptor[],
    seenPaths?: Map<string, number>
  ) => {
    const stable = stableLocalPath(file);
    const id = localVideoId(file, seenPaths);
    // Videos uploaded before the stable-identity change were keyed by
    // `local-vid:<name>:<size>`. Remember that legacy key so a re-upload can retire
    // the stale IndexedDB record and move its pin onto the new id, but only when this
    // upload is the sole claimant of it and a pre-fix record or pin actually exists.
    const legacyId = legacyLocalVideoId(file);
    const migrateLegacyId = shouldMigrateLegacyVideoId({
      legacyId,
      currentId: id,
      batch,
      hasLegacyRecord: localDbVideos.some((v) => v.id === legacyId),
      hasLegacyPin: pinnedVideos.some((e) => e.id === legacyId),
    });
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
    // Session playback starts immediately; the durable re-link below waits for the
    // IndexedDB write so a failed save can't leave a pin pointing at a missing id.
    setActiveVisualId(id);

    try {
      await saveLocalVideoLoop(id, title, formatLabel, file);
      // A re-linked backup pin resolves to a fresh `local-vid:` id, so move the
      // Watch Later pin onto the newly linked visual so it stays in the list. The
      // resolver only returns a match that is unambiguous among both the stored
      // placeholders and the uploaded batch, so two same-named uploads can't claim
      // each other's pin; ambiguous cases keep every placeholder so their re-link
      // slots survive. This runs only once the new record is safely stored.
      const remapFrom = resolveVideoPinRemapId({
        placeholders: localPlaceholders,
        batch,
        currentId: id,
        title,
        path: stable,
        sizeBytes: file.size,
      });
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
      currentTimeRef.current = 0;
      durationRef.current = 0;
      audioEngine.resetProgress(0);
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

  const handleResetPreferences = () => {
    setActiveVisualId(defaultVisual.id);
    setVisualizerStyle('horizon');
    setColorFilter('raw');
    setFilterIntensity(0.85);
    setFilterPulse(true);
    setVisualizerOpacity(0.85);
    setLowPowerFps(false);
    setVideoSpeed(1);
    setVideoVolume(0.85);
    setIsTheaterMode(false);
    setVolume(0.78);
    setShuffle(false);
    setLoopMode('all');
    setBassBoost(false);
    window.dispatchEvent(new Event('nook:reset-preferences'));
  };

  const handleDeleteLocalData = async () => {
    isDeletingLocalDataRef.current = true;
    try {
      await signOutGoogleDrive();
      setDriveUser(null);
      setDriveToken(null);

      await Promise.all([
        deleteLocalVideoDatabase(),
        ...('caches' in window
          ? [OFFLINE_MEDIA_CACHE, OFFLINE_MEDIA_META_CACHE].map((cacheName) =>
              window.caches.delete(cacheName)
            )
          : []),
      ]);

      for (const key of Object.values(STORAGE_KEYS)) {
        localStorage.removeItem(key);
      }
      localStorage.removeItem('kagedeck.radioFavorites');
      sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
      window.location.reload();
    } catch (error) {
      isDeletingLocalDataRef.current = false;
      throw error;
    }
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
      currentTimeRef.current = 0;
      durationRef.current = 0;
      audioEngine.resetProgress(0);
    }

    // Ambient Scenes are app-provided, not user-added streams, so clearing
    // saved streams must never discard a selected scene.
    if (
      !activeVisual.isAmbient &&
      (activeVisual.source === 'url' || activeVisual.source === 'cloud')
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

  const handlePlayPresetRadio = async (station: PresetRadioStation) => {
    const orderedStations = [
      station,
      ...rankRecommendations(
        PRESET_RADIO_STATIONS.filter((candidate) => candidate.id !== station.id),
        mediaActivity,
        (candidate) => ({ id: candidate.id, kind: 'radio', category: candidate.region }),
        5
      ),
    ];
    for (const candidate of orderedStations) {
      const savedTrack = radioTracks.find((track) => track.id === candidate.id);
      const track: AudioTrack = savedTrack || {
        id: candidate.id,
        title: candidate.title,
        artist: candidate.genre,
        album: 'Live Radio',
        url: candidate.url,
        source: 'radio',
        format: candidate.format,
        isLiveStream: true,
      };
      if (await playSpecificTrack(track)) return;
    }
  };

  const handleToggleFavorite = (trackId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      return next;
    });
  };

  const handleNavigate = (target: NavTarget) => {
    const path = getNavigationPath(target);
    if (window.location.pathname !== path) {
      window.history.pushState({ target }, '', path);
    }

    setActiveDestination(getPageDestination(target));
    setActiveTarget(target);
    if (target === 'library') setHasLoadedLibraryPanel(true);
    setIsConnectOpen(false);
    setSyncError(null);
    window.scrollTo({ top: 0, behavior: getScrollBehavior() });
  };

  return (
    <div
      className={`min-h-screen bg-[var(--bg)] text-[var(--text)] ${
        sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
      }`}
    >
      <TopBar
        onNavigate={handleNavigate}
        activeTarget={activeTarget}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)}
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

      <main className="w-full flex-1 pb-[var(--mobile-player-stack-height)] lg:pb-24">
        <div
          className={
            activeTarget === 'stage'
              ? isTheaterMode
                ? 'mx-auto grid w-full max-w-[1440px] grid-cols-1 items-start gap-4 px-3 pt-0 sm:gap-6 sm:px-6 sm:pt-5 lg:grid-cols-1 lg:pt-6'
                : 'mx-auto grid w-full max-w-[1440px] grid-cols-1 items-start gap-4 px-3 pt-0 sm:gap-6 sm:px-6 sm:pt-5 lg:grid-cols-12 lg:pt-6'
              : 'mx-auto w-full max-w-[1440px] px-3 pt-6 sm:px-6 sm:pt-8'
          }
        >
          <div className={activeTarget === 'stage' ? 'w-full lg:col-span-12' : 'hidden'}>
            {stageView === 'browse' && <StageBrowseHome
              tvChannels={englishIptvChannels}
              continueVideos={pinnedVideos.filter(
                (item) => item.videoCategory === 'tv' || item.videoCategory === 'movie'
              )}
              archiveVideos={pinnedVideos.filter((item) => item.videoCategory === 'movie')}
              tracks={allTracks}
              activity={mediaActivity}
              radioStations={PRESET_RADIO_STATIONS.filter((station) =>
                ['radio:ph-monsterrx', 'radio:en-nightride', 'radio:sleep-nature-rain'].includes(station.id)
              )}
              searchQuery={stageSearchQuery}
              onPlayTv={(channel) => {
                handleWatchTvOrMovie({
                  id: channel.id,
                  url: channel.url,
                  title: channel.title,
                  format: channel.format,
                  isLiveStream: true,
                  logo: channel.logo,
                  videoCategory: 'tv',
                  youtubeChannelId: channel.youtubeChannelId,
                });
              }}
              onPlayVideo={handleWatchPinnedVideo}
              onPlayTrack={(track) => void playSpecificTrack(track)}
              onPlayRadio={handlePlayPresetRadio}
              onOpenTv={() => handleNavigate('tv')}
              onOpenArchive={() => handleNavigate('archive')}
              onOpenMusic={() => handleNavigate('library')}
              onOpenRadio={() => handleNavigate('radio')}
            />}
            {stageView === 'player' && (
              <div className="mb-3 grid gap-2 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                <button
                  type="button"
                  onClick={() => setStageView('browse')}
                  className="nook-control-btn px-3 text-[var(--muted)]"
                >
                  <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                  Back to Browse
                </button>
                <div className="flex w-full min-w-0 gap-2 sm:col-start-2 sm:justify-self-center sm:max-w-xl">
                  <label className="relative min-w-0 flex-1">
                    <span className="sr-only">Search TV, archive, or music</span>
                    <input
                      type="search"
                      value={stageSearchQuery}
                      onChange={(event) => setStageSearchQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') setStageView('browse');
                      }}
                      placeholder="Search TV, archive, or music…"
                      className="nook-field w-full py-2 pr-3 pl-3"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setStageView('browse')}
                    className="nook-control-solid shrink-0"
                  >
                    Search browse
                  </button>
                </div>
              </div>
            )}
            <div className={stageView === 'player' ? '' : 'hidden'}>
              <StagePanel
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              onTogglePlay={() => void handleTogglePlay()}
              activeVisual={activeVisual}
              tvChannels={englishIptvChannels}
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
            </div>
          </div>

          {hasLoadedLibraryPanel && (
            <div className={activeTarget === 'library' ? 'w-full' : 'hidden'}>
              <Suspense
                fallback={
                  activeTarget === 'library' ? (
                    <PageLoadingShell
                      label="Loading library"
                      description="Preparing your tracks, favorites, and saved media."
                    />
                  ) : null
                }
              >
                <LibraryPanel
                  tracks={allTracks}
                  currentTrackId={currentTrack?.id || null}
                  isPlaying={isPlaying}
                  quickPreview={quickPreview}
                  onQuickPreview={handleQuickPreview}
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
                  onWatchPinnedVideo={(item) => {
                    handleWatchPinnedVideo(item);
                    handleNavigate('stage');
                  }}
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
                  offlineEntries={offlineMedia.entries}
                  offlineBusyIds={offlineMedia.busyIds}
                  offlineProgressById={offlineMedia.progressById}
                  offlineStorageBytes={offlineMedia.storageBytes}
                  offlineError={offlineMedia.error}
                  onDownloadOffline={(item) => void offlineMedia.download(item)}
                  onRemoveOffline={(item) => void offlineMedia.remove(item)}
                />
              </Suspense>
            </div>
          )}

          <div className={activeTarget === 'stage' ? 'w-full lg:col-span-12' : 'hidden'}>
            <VisualLoopsPanel
              visualLoops={allVisualLoops}
              ambientScenes={ambientVisualLoops}
              activeVisual={activeVisual}
              quickPreview={quickPreview}
              onQuickPreview={handleQuickPreview}
              onSelectVisual={(item) => {
                closeQuickPreview();
                setActiveVisualId(item.id);
                if (item.videoCategory === 'tv' || item.videoCategory === 'movie') {
                  audioEngine.pause();
                  setVideoMuted(false);
                } else {
                  setVideoMuted(true);
                }
              }}
              onSelectDefaultVisual={() => {
                closeQuickPreview();
                setActiveVisualId(defaultVisual.id);
                setVideoMuted(true);
              }}
              onAddVideoUrl={handleAddVideoUrl}
              onUploadLocalVideo={(file) => void handleUploadLocalVideo(file)}
              onDeleteCustomVisual={handleDeleteCustomVisual}
              pinnedVideoIds={pinnedVideoIds}
              onTogglePinnedVideo={handleTogglePinnedVideo}
              offlineEntries={offlineMedia.entries}
              offlineBusyIds={offlineMedia.busyIds}
              offlineProgressById={offlineMedia.progressById}
              onDownloadOffline={(item) => void offlineMedia.download(item)}
              onRemoveOffline={(item) => void offlineMedia.remove(item)}
            />
          </div>
        </div>
        {activeTarget === 'settings' && (
          <Suspense
            fallback={
              <PageLoadingShell
                label="Loading settings"
                description="Preparing your preferences and library controls."
              />
            }
          >
            <SettingsPage
              onOpenShortcuts={() => setIsShortcutsOpen(true)}
              tracks={allTracks}
              favoriteIds={favoriteIds}
              pinnedVideos={pinnedVideos}
              localPlaceholders={localPlaceholders}
              onImportLibraryBackup={handleImportLibraryBackup}
              onResetPreferences={handleResetPreferences}
              onDeleteLocalData={handleDeleteLocalData}
            />
          </Suspense>
        )}
      {(hasLoadedGitHubModal || isConnectOpen || activeDestination) && (
        <div className={activeDestination || isConnectOpen ? 'w-full' : 'hidden'}>
          <Suspense
            fallback={
              activeDestination ? (
                <PageLoadingShell
                  label="Loading media sources"
                  description="Preparing the connections and discovery tools."
                />
              ) : (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center nook-modal-backdrop p-3 sm:p-4"
                  onClick={() => setIsConnectOpen(false)}
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Media sources"
                    className="w-full max-w-md"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <PageLoadingShell
                      variant="modal"
                      label="Loading media sources"
                      description="Preparing the connection options."
                    />
                    <button
                      type="button"
                      onClick={() => setIsConnectOpen(false)}
                      className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs text-[var(--muted)] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )
            }
          >
            <GitHubModal
              isOpen={isConnectOpen || Boolean(activeDestination)}
              presentation={activeDestination}
              initialTab={
                activeDestination
                  ? activeDestination === 'radio'
                    ? 'radio'
                    : activeDestination === 'integrations'
                      ? 'github'
                      : 'tv'
                  : connectInitialTab
              }
              onClose={() => {
                if (activeDestination) {
                  handleNavigate('stage');
                } else {
                  setIsConnectOpen(false);
                }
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
              quickPreview={quickPreview}
              onQuickPreview={handleQuickPreview}
              favoriteRadioIds={favoriteIds}
              onToggleRadioFavorite={handleToggleRadioFavorite}
              onWatchTvOrMovie={handleWatchTvOrMovie}
              pinnedVideoIds={pinnedVideoIds}
              pinnedVideos={pinnedVideos}
              englishIptvChannels={englishIptvChannels}
              iptvCatalogError={iptvCatalogError}
              onTogglePinnedVideo={handleTogglePinnedVideo}
              onAddCloudStorageUrl={handleAddCloudStorageUrl}
              onImportArchiveMusicTracks={handleImportArchiveMusicTracks}
            />
          </Suspense>
        </div>
      )}
      </main>

      {quickPreview && (
        <Suspense fallback={null}>
          <QuickPreviewDock
            key={quickPreview.kind === 'audio' ? `audio:${quickPreview.track.id}` : `visual:${quickPreview.item.id}`}
            media={quickPreview}
            volume={volume}
            muted={muted}
            onDismiss={() => closeQuickPreview()}
            onPlayInStage={handlePlayPreviewInStage}
          />
        </Suspense>
      )}

      {activeTarget === 'stage' && stageView === 'browse' && hasStagePlayback && (
        <StageMiniPlayer
          activeVisual={activeVisual}
          currentTrack={currentTrack}
          mediaKind={stagePlaybackKind}
          isPlaying={isPlaying}
          onTogglePlay={() => void handleTogglePlay()}
          onExpand={() => setStageView('player')}
        />
      )}

      <TransportBar
        sidebarCollapsed={sidebarCollapsed}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        loopMode={loopMode}
        bassBoost={bassBoost}
        sleepMinutesLeft={sleepMinutesLeft}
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



      {isShortcutsOpen && (
        <Suspense fallback={null}>
          <ShortcutsModal isOpen onClose={() => setIsShortcutsOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

interface QuickPreviewAudioSnapshot {
  trackId: string | null;
  playbackRequestId: number;
  wasPlaying: boolean;
  activeVisualId: string;
  videoMuted: boolean;
}

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/privacy') return <LegalPage kind="privacy" />;
  if (path === '/terms') return <LegalPage kind="terms" />;
  return <PlayerApp />;
}
