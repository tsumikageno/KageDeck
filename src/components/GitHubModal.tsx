import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { probeStreamAvailability, type StreamProbeKind, type StreamProbeStatus } from '../utils/streamStatus';
import type { User } from 'firebase/auth';
import {
  Film,
  Heart,
  FolderGit2,
  FolderSync,
  Loader2,
  LogOut,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Trash2,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import type {
  AudioTrack,
  QuickPreviewMedia,
  SavedGitHubRepo,
  VideoLoopItem,
} from '../types/media';
import type { PresetRadioStation } from '../utils/mediaSources';
import {
  DriveApiError,
  pickDriveMedia,
} from '../utils/googleDrive';
import {
  getDriveStreamSnapshot,
  subscribeDriveStream,
} from '../utils/driveStreamStatus';
import { getYouTubeVideoId } from '../utils/youtube';
import {
  PRESET_RADIO_STATIONS,
  resolveRadioStreamUrl,
  supportsDirectoryPicker,
} from '../utils/mediaSources';
import {
  type ArchiveCategory,
  type ArchiveMovieItem,
  type ArchiveMusicAlbum,
  type ArchiveMusicCategory,
  type PresetTvChannel,
  CURATED_TV_CHANNELS_STORAGE_KEY,
  IPTV_CHANNELS_STORAGE_KEY,
  parseNookIptvCatalog,
  parseIptvM3u,
  resolveArchiveMovieMp4,
  resolveArchiveMusicAlbum,
  searchArchiveMovies,
  searchArchiveMusic,
  type TvCategory,
  validateCustomVideoStreamUrl,
} from '../utils/tvAndMovies';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';
import { SourceIcon } from './SourceIcon';
import { PageHeader } from './PageHeader';

const ArchiveDiscoveryTabs = lazy(() => import('./ArchiveDiscoveryTabs'));

function makeRadioPreviewTrack(
  id: string,
  title: string,
  artist: string,
  url: string,
  format: string
): AudioTrack {
  return {
    id,
    title,
    artist,
    album: 'Live Radio',
    url,
    source: 'radio',
    format,
    isLiveStream: true,
  };
}

export type MediaDestination = 'radio' | 'tv' | 'archive' | 'integrations';

export type SourceModalTab =
  | 'overview'
  | 'github'
  | 'gdrive'
  | 'folder'
  | 'radio'
  | 'tv'
  | 'music'
  | 'cloud'
  | 'direct';

interface GitHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnectRepo: (params: {
    repoInput: string;
    branch: string;
    folder: string;
    token: string;
  }) => Promise<void>;
  onAddDirectAudioUrl: (url: string, title?: string) => void;
  onUploadLocalAudioFiles: (files: FileList) => void;
  savedRepos: SavedGitHubRepo[];
  onRefreshRepo: (repo: SavedGitHubRepo) => Promise<void>;
  onRemoveRepo: (repoId: string) => void;
  initialToken: string;
  isSyncing: boolean;
  errorMessage: string | null;
  initialTab?: SourceModalTab;
  presentation?: MediaDestination | null;
  // Google Drive props
  driveUser: User | null;
  driveToken: string | null;
  onDriveSignIn: (options?: { forceConsent?: boolean }) => Promise<string | null>;
  onDriveSignOut: () => Promise<void>;
  onImportDriveMedia: (tracks: AudioTrack[], videos: VideoLoopItem[]) => void;
  // Local Folder props
  onPickDirectory: () => Promise<{ folderName: string; trackCount: number; videoCount: number }>;
  onPickDirectoryFallback: (files: FileList) => { folderName: string; trackCount: number; videoCount: number };
  // Radio props
  onAddRadioStream: (url: string, title?: string) => Promise<void>;
  quickPreview: QuickPreviewMedia | null;
  onQuickPreview: (media: QuickPreviewMedia) => void;
  favoriteRadioIds: Set<string>;
  onToggleRadioFavorite: (station: PresetRadioStation) => void;
  // Live TV & Archive Movie props
  pinnedVideoIds: Set<string>;
  pinnedVideos: VideoLoopItem[];
  onTogglePinnedVideo: (item: VideoLoopItem) => void;
  onWatchTvOrMovie: (item: {
    id?: string;
    url: string;
    title: string;
    format: string;
    isLiveStream: boolean;
    posterUrl?: string;
    videoCategory: 'tv' | 'movie';
    youtubeChannelId?: string;
  }) => void;
  // Cloud storage (Dropbox / R2 / S3) props
  onAddCloudStorageUrl: (url: string, title?: string) => Promise<{ tracks: number; videos: number }>;
  // Archive.org bands & CC music props
  onImportArchiveMusicTracks: (tracks: AudioTrack[]) => void;
}

export function GitHubModal({
  isOpen,
  onClose,
  onConnectRepo,
  onAddDirectAudioUrl,
  onUploadLocalAudioFiles,
  savedRepos,
  onRefreshRepo,
  onRemoveRepo,
  initialToken,
  isSyncing,
  errorMessage,
  driveUser,
  driveToken,
  onDriveSignIn,
  onDriveSignOut,
  onImportDriveMedia,
  onPickDirectory,
  onPickDirectoryFallback,
  onAddRadioStream,
  quickPreview,
  onQuickPreview,
  favoriteRadioIds,
  onToggleRadioFavorite,
  onWatchTvOrMovie,
  pinnedVideoIds,
  pinnedVideos,
  onTogglePinnedVideo,
  onAddCloudStorageUrl,
  onImportArchiveMusicTracks,
  initialTab = 'github',
  presentation = null,
}: GitHubModalProps) {
  const modalDialogRef = useRef<HTMLDivElement | null>(null);
  const driveStreamSnapshot = useSyncExternalStore(
    subscribeDriveStream,
    getDriveStreamSnapshot,
    getDriveStreamSnapshot
  );
  const probeAbortRef = useRef<AbortController | null>(null);
  const [activeTab, setActiveTab] = useState<SourceModalTab>(initialTab);

  useModalFocusTrap(isOpen && !presentation, modalDialogRef, onClose);

  useEffect(() => {
    if (!isOpen) {
      probeAbortRef.current?.abort();
      probeAbortRef.current = null;
    }
    return () => {
      probeAbortRef.current?.abort();
      probeAbortRef.current = null;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen || !presentation) return;
    setActiveTab(presentation === 'radio' ? 'radio' : presentation === 'integrations' ? 'overview' : 'tv');
  }, [isOpen, presentation]);

  useEffect(() => {
    if (isOpen && presentation) {
      setTvSubTab(presentation === 'archive' ? 'movies' : 'livetv');
    }
  }, [isOpen, presentation]);

  // GitHub state
  const [repoInput, setRepoInput] = useState('');
  const [branch, setBranch] = useState('');
  const [folder, setFolder] = useState('');
  const [token, setToken] = useState(initialToken);

  // Direct URL state
  const [directUrl, setDirectUrl] = useState('');
  const [directTitle, setDirectTitle] = useState('');

  // Google Drive Picker state
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveActivationUrl, setDriveActivationUrl] = useState<string | null>(null);
  const [driveNeedsReauth, setDriveNeedsReauth] = useState(false);
  const [driveStatus, setDriveStatus] = useState<string | null>(null);

  // Local folder state
  const [folderStatus, setFolderStatus] = useState<string | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const dirFallbackRef = useRef<HTMLInputElement | null>(null);

  // Radio state
  const [radioUrl, setRadioUrl] = useState('');
  const [radioTitle, setRadioTitle] = useState('');
  const [radioRegionFilter, setRadioRegionFilter] = useState<'all' | 'ph' | 'en' | 'sleep' | 'favorites'>('all');
  const [radioStatusFilter, setRadioStatusFilter] = useState<'all' | 'online' | 'unavailable'>('all');
  const [radioSearch, setRadioSearch] = useState('');
  const [radioLoading, setRadioLoading] = useState(false);
  const [radioPreviewLoading, setRadioPreviewLoading] = useState(false);
  const [selectedRadioIds, setSelectedRadioIds] = useState<Set<string>>(new Set());
  const [radioCheckProgress, setRadioCheckProgress] = useState<number | null>(null);
  const [radioCheckTotal, setRadioCheckTotal] = useState(0);
  const [radioError, setRadioError] = useState<string | null>(null);
  const [streamStatuses, setStreamStatuses] = useState<Record<string, StreamProbeStatus>>({});

  const checkStreamStatus = async (id: string, url: string, kind: StreamProbeKind) => {
    if (!probeAbortRef.current || probeAbortRef.current.signal.aborted) {
      probeAbortRef.current = new AbortController();
    }
    const { signal } = probeAbortRef.current;
    setStreamStatuses((current) => ({ ...current, [id]: 'checking' }));
    const status = await probeStreamAvailability(url, kind, 9000, signal);
    if (signal.aborted) return status;
    setStreamStatuses((current) => ({ ...current, [id]: status }));
    return status;
  };

  const updateIptvVpnSuspicion = (id: string, suspected: boolean) => {
    if (!id.startsWith('iptv:')) return;
    setIptvChannels((current) => current.map((channel) =>
      channel.id === id ? { ...channel, vpnSuspected: suspected } : channel
    ));
  };

  const renderStreamStatus = (id: string) => {
    const status = streamStatuses[id] || 'unknown';
    const label = status === 'checking' ? 'Checking' : status === 'online' ? 'Online' : status === 'unavailable' ? 'Unavailable' : 'Not checked';
    const tone = status === 'online' ? 'nook-status-online' : status === 'unavailable' ? 'nook-status-unavailable' : status === 'checking' ? 'nook-status-warning' : 'nook-status-unknown';
    return <span title={status === 'unavailable' ? 'The stream did not start. It may be offline or block browser playback.' : status === 'online' ? 'The stream started successfully.' : 'Check this stream to test availability.'} className={`nook-status-badge ${tone} uppercase tracking-wide`}>{label}</span>;
  };

  // Cloud storage (Dropbox / R2 / S3) state
  const [cloudUrl, setCloudUrl] = useState('');
  const [cloudTitle, setCloudTitle] = useState('');
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);

  // Live TV & Archive Movies state
  const [tvSubTab, setTvSubTab] = useState<'livetv' | 'movies'>('livetv');
  const [tvCategoryFilter, setTvCategoryFilter] = useState<'all' | 'imported' | TvCategory>('all');
  const [iptvCountryFilter, setIptvCountryFilter] = useState('all');
  const [customTvUrl, setCustomTvUrl] = useState('');
  const [customTvTitle, setCustomTvTitle] = useState('');
  const [tvError, setTvError] = useState<string | null>(null);
  const [iptvChannels, setIptvChannels] = useState<PresetTvChannel[]>(() => {
    try {
      const saved = localStorage.getItem(IPTV_CHANNELS_STORAGE_KEY);
      return saved ? JSON.parse(saved) as PresetTvChannel[] : [];
    } catch {
      return [];
    }
  });
  const [englishIptvChannels, setEnglishIptvChannels] = useState<PresetTvChannel[]>([]);
  const [iptvCatalogError, setIptvCatalogError] = useState<string | null>(null);
  const [curatedTvChannels, setCuratedTvChannels] = useState<PresetTvChannel[]>(() => {
    try {
      const saved = localStorage.getItem(CURATED_TV_CHANNELS_STORAGE_KEY);
      return saved ? JSON.parse(saved) as PresetTvChannel[] : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/nook-english.json', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return parseNookIptvCatalog(await response.json());
      })
      .then(setEnglishIptvChannels)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setIptvCatalogError(
          `Could not load the English IPTV catalog: ${
            error instanceof Error ? error.message : 'Unexpected response.'
          }`
        );
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(IPTV_CHANNELS_STORAGE_KEY, JSON.stringify(iptvChannels));
    } catch {
      setTvError('Could not save your IPTV channels. Browser storage may be full.');
    }
  }, [iptvChannels]);

  useEffect(() => {
    try {
      localStorage.setItem(CURATED_TV_CHANNELS_STORAGE_KEY, JSON.stringify(curatedTvChannels));
    } catch {
      setTvError('Could not save your curated channels. Browser storage may be full.');
    }
  }, [curatedTvChannels]);

  const handleImportIptv = async (file: File) => {
    setTvError(null);
    try {
      const parsedChannels = parseIptvM3u(await file.text());
      if (parsedChannels.length === 0) {
        setTvError('No playable HTTP channels were found in that M3U playlist.');
        return;
      }
      setIptvChannels((current) => {
        const byUrl = new Map(current.map((channel) => [channel.url, channel]));
        for (const channel of parsedChannels) byUrl.set(channel.url, channel);
        return Array.from(byUrl.values());
      });
      setTvCategoryFilter('iptv');
    } catch {
      setTvError('Could not read that playlist file. Choose a valid M3U or M3U8 file.');
    }
  };

  const handleClearIptv = () => {
    setIptvChannels([]);
    setTvCategoryFilter('all');
    setTvError(null);
  };

  const handleToggleCuratedTvChannel = (channel: PresetTvChannel) => {
    setCuratedTvChannels((current) => {
      if (current.some((item) => item.url === channel.url)) {
        return current.filter((item) => item.url !== channel.url);
      }
      return [...current, { ...channel, category: 'curated' }];
    });
  };

  const [archiveQuery, setArchiveQuery] = useState('');
  const [archiveCategory, setArchiveCategory] = useState<ArchiveCategory>('all');
  const [archiveResults, setArchiveResults] = useState<ArchiveMovieItem[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [resolvingMovieId, setResolvingMovieId] = useState<string | null>(null);
  const [previewingMovieId, setPreviewingMovieId] = useState<string | null>(null);
  const archiveSearchIdRef = useRef(0);
  const archiveDiscoveryStartedRef = useRef(false);

  // Archive.org Bands & CC Music state
  const [musicQuery, setMusicQuery] = useState('');
  const [musicCategory, setMusicCategory] = useState<ArchiveMusicCategory>('all');
  const [musicResults, setMusicResults] = useState<ArchiveMusicAlbum[]>([]);
  const [musicLoading, setMusicLoading] = useState(false);
  const [musicError, setMusicError] = useState<string | null>(null);
  const [resolvingAlbumId, setResolvingAlbumId] = useState<string | null>(null);
  const [previewingAlbumId, setPreviewingAlbumId] = useState<string | null>(null);
  const musicSearchIdRef = useRef(0);
  const musicDiscoveryStartedRef = useRef(false);

  const runArchiveSearch = async (queryText: string, cat: ArchiveCategory) => {
    const requestId = ++archiveSearchIdRef.current;
    setArchiveLoading(true);
    setArchiveError(null);
    try {
      const items = await searchArchiveMovies(queryText, cat);
      if (archiveSearchIdRef.current !== requestId) return;
      setArchiveResults(items);
    } catch (err) {
      if (archiveSearchIdRef.current !== requestId) return;
      setArchiveError(
        err instanceof Error ? err.message : 'Could not load movie discoveries.'
      );
    } finally {
      if (archiveSearchIdRef.current === requestId) {
        setArchiveLoading(false);
      }
    }
  };

  const runMusicSearch = async (queryText: string, cat: ArchiveMusicCategory) => {
    const requestId = ++musicSearchIdRef.current;
    setMusicLoading(true);
    setMusicError(null);
    try {
      const items = await searchArchiveMusic(queryText, cat);
      if (musicSearchIdRef.current !== requestId) return;
      setMusicResults(items);
    } catch (err) {
      if (musicSearchIdRef.current !== requestId) return;
      setMusicError(
        err instanceof Error ? err.message : 'Could not load music discoveries.'
      );
    } finally {
      if (musicSearchIdRef.current === requestId) {
        setMusicLoading(false);
      }
    }
  };

  useEffect(() => {
    if (
      isOpen &&
      activeTab === 'tv' &&
      tvSubTab === 'movies' &&
      !archiveDiscoveryStartedRef.current
    ) {
      archiveDiscoveryStartedRef.current = true;
      void runArchiveSearch('', archiveCategory);
    }
  }, [isOpen, activeTab, tvSubTab, archiveCategory]);

  useEffect(() => {
    if (
      isOpen &&
      activeTab === 'music' &&
      !musicDiscoveryStartedRef.current
    ) {
      musicDiscoveryStartedRef.current = true;
      void runMusicSearch('', musicCategory);
    }
  }, [isOpen, activeTab, musicCategory]);


  if (!isOpen) return null;

  const handleSubmitRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoInput.trim()) return;
    await onConnectRepo({
      repoInput: repoInput.trim(),
      branch: branch.trim(),
      folder: folder.trim(),
      token: token.trim(),
    });
  };

  const handleDirectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directUrl.trim()) return;
    onAddDirectAudioUrl(directUrl.trim(), directTitle.trim() || undefined);
    setDirectUrl('');
    setDirectTitle('');
    onClose();
  };

  const handleGoogleLoginClick = async (options?: { forceConsent?: boolean }) => {
    setDriveError(null);
    setDriveActivationUrl(null);
    setDriveNeedsReauth(false);
    setDriveLoading(true);
    try {
      await onDriveSignIn(options);
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setDriveLoading(false);
    }
  };

  const handlePickDriveFiles = async () => {
    if (!driveToken) {
      setDriveError('Your Google Drive session is not ready. Please sign in again.');
      setDriveNeedsReauth(true);
      return;
    }

    setDriveLoading(true);
    setDriveError(null);
    setDriveActivationUrl(null);
    setDriveNeedsReauth(false);
    setDriveStatus(null);

    try {
      const result = await pickDriveMedia(driveToken);
      const total = result.tracks.length + result.videos.length;

      if (total === 0) {
        setDriveStatus('No media files selected.');
        return;
      }

      onImportDriveMedia(result.tracks, result.videos);
      setDriveStatus(`Added ${result.tracks.length} audio track(s) and ${result.videos.length} visual loop(s).`);
      onClose();
    } catch (err) {
      if (err instanceof DriveApiError) {
        setDriveError(err.message);
        setDriveActivationUrl(err.activationUrl || null);
        setDriveNeedsReauth(
          err.reason === 'insufficientPermissions' || err.reason === 'unauthorized'
        );
      } else {
        setDriveError(err instanceof Error ? err.message : 'Unable to choose Google Drive files.');
      }
    } finally {
      setDriveLoading(false);
    }
  };

  const handlePickLocalFolderClick = async () => {
    setFolderError(null);
    setFolderStatus(null);
    if (supportsDirectoryPicker()) {
      try {
        const res = await onPickDirectory();
        setFolderStatus(
          `Synced "${res.folderName}" — ${res.trackCount} audio tracks & ${res.videoCount} video loops.`
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFolderError(err instanceof Error ? err.message : 'Could not open folder.');
      }
    } else {
      dirFallbackRef.current?.click();
    }
  };

  const handleRadioSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!radioUrl.trim()) return;
    setRadioLoading(true);
    setRadioError(null);
    try {
      await onAddRadioStream(radioUrl.trim(), radioTitle.trim() || undefined);
      setRadioUrl('');
      setRadioTitle('');
      onClose();
    } catch (err) {
      setRadioError(err instanceof Error ? err.message : 'Failed to load radio stream.');
    } finally {
      setRadioLoading(false);
    }
  };

  const handlePreviewRadioStream = async () => {
    if (!radioUrl.trim()) return;
    setRadioPreviewLoading(true);
    setRadioError(null);
    try {
      const { streamUrl, format } = await resolveRadioStreamUrl(radioUrl.trim());
      let hostLabel = 'Internet Radio';
      try {
        hostLabel = new URL(streamUrl).hostname.replace(/^www\./, '');
      } catch {
        // The resolver validates URLs; retain a useful fallback label.
      }
      const title = radioTitle.trim() || hostLabel;
      onQuickPreview({
        kind: 'audio',
        track: makeRadioPreviewTrack(
          `radio-preview:${streamUrl}`,
          title,
          'Live Radio Stream',
          streamUrl,
          format
        ),
      });
    } catch (err) {
      setRadioError(err instanceof Error ? err.message : 'Failed to preview radio stream.');
    } finally {
      setRadioPreviewLoading(false);
    }
  };

  const handleCloudSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudUrl.trim()) return;
    setCloudLoading(true);
    setCloudError(null);
    setCloudStatus(null);
    try {
      const res = await onAddCloudStorageUrl(cloudUrl.trim(), cloudTitle.trim() || undefined);
      setCloudStatus(`Added ${res.tracks} track(s) and ${res.videos} video loop(s).`);
      setCloudUrl('');
      setCloudTitle('');
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Unable to load public media URL.');
    } finally {
      setCloudLoading(false);
    }
  };

  const handleCustomTvSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTvUrl.trim()) return;
    setTvError(null);
    try {
      const youtubeVideoId = getYouTubeVideoId(customTvUrl.trim());
      if (youtubeVideoId) {
        onWatchTvOrMovie({
          id: `youtube:${youtubeVideoId}`,
          url: customTvUrl.trim(),
          title: customTvTitle.trim() || 'YouTube Video',
          format: 'YOUTUBE',
          isLiveStream: false,
          videoCategory: 'movie',
        });
        setCustomTvUrl('');
        setCustomTvTitle('');
        onClose();
        return;
      }

      const validated = validateCustomVideoStreamUrl(customTvUrl.trim());
      let fallbackTitle = 'Custom TV Stream';
      try {
        fallbackTitle = new URL(validated.url).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }
      const videoCategory = validated.isLiveStream ? 'tv' : 'movie';
      onWatchTvOrMovie({
        id: `${videoCategory}:${validated.url}`,
        url: validated.url,
        title: customTvTitle.trim() || fallbackTitle,
        format: validated.format,
        isLiveStream: validated.isLiveStream,
        videoCategory,
      });
      setCustomTvUrl('');
      setCustomTvTitle('');
      onClose();
    } catch (err) {
      setTvError(err instanceof Error ? err.message : 'Invalid video stream URL.');
    }
  };

  const handleCustomTvPreview = () => {
    if (!customTvUrl.trim()) return;
    setTvError(null);
    try {
      if (getYouTubeVideoId(customTvUrl.trim())) {
        setTvError('Use Watch Stream to play YouTube videos on Stage.');
        return;
      }
      const validated = validateCustomVideoStreamUrl(customTvUrl.trim());
      let fallbackTitle = 'Custom TV Stream';
      try {
        fallbackTitle = new URL(validated.url).hostname.replace(/^www\./, '');
      } catch {
        // The validator checks the URL; retain a useful fallback label.
      }
      const videoCategory = validated.isLiveStream ? 'tv' : 'movie';
      onQuickPreview({
        kind: 'visual',
        item: {
          id: `${videoCategory}:${validated.url}`,
          title: customTvTitle.trim() || fallbackTitle,
          kind: 'video',
          url: validated.url,
          source: 'url',
          format: validated.format,
          isLiveStream: validated.isLiveStream,
          videoCategory,
        },
      });
    } catch (err) {
      setTvError(err instanceof Error ? err.message : 'Invalid video stream URL.');
    }
  };

  const handlePinArchiveMovie = async (movie: ArchiveMovieItem) => {
    const id = `archive:${movie.identifier}`;
    if (pinnedVideoIds.has(id)) { onTogglePinnedVideo({ id, title: movie.title, kind: 'video', url: '', source: 'url', format: 'MP4', videoCategory: 'movie' }); return; }
    setArchiveError(null); setResolvingMovieId(movie.identifier);
    try {
      const resolved = await resolveArchiveMovieMp4(movie.identifier);
      onTogglePinnedVideo({ id, title: movie.year ? `${movie.title} (${movie.year})` : movie.title, kind: 'video', url: resolved.url, source: 'url', format: resolved.format, posterUrl: resolved.posterUrl || movie.posterUrl, videoCategory: 'movie' });
    } catch (err) { setArchiveError(err instanceof Error ? err.message : 'Unable to pin this movie.'); }
    finally { setResolvingMovieId(null); }
  };

  const checkArchiveMovie = async (movie: ArchiveMovieItem) => {
    const id = `archive:${movie.identifier}`;
    setStreamStatuses((current) => ({ ...current, [id]: 'checking' }));
    try {
      const resolved = await resolveArchiveMovieMp4(movie.identifier);
      const status = await probeStreamAvailability(resolved.url, 'video', 9000);
      setStreamStatuses((current) => ({ ...current, [id]: status }));
      return status;
    } catch {
      setStreamStatuses((current) => ({ ...current, [id]: 'unavailable' }));
      return 'unavailable' as const;
    }
  };

  const handleWatchArchiveMovie = async (movie: ArchiveMovieItem) => {
    setArchiveError(null);
    setResolvingMovieId(movie.identifier);
    try {
      const resolved = await resolveArchiveMovieMp4(movie.identifier);
      onWatchTvOrMovie({
        id: `archive:${movie.identifier}`,
        url: resolved.url,
        title: movie.year ? `${movie.title} (${movie.year})` : movie.title,
        format: resolved.format,
        isLiveStream: false,
        posterUrl: resolved.posterUrl,
        videoCategory: 'movie',
      });
      onClose();
    } catch (err) {
      setArchiveError(
        err instanceof Error ? err.message : 'Unable to load this movie stream.'
      );
    } finally {
      setResolvingMovieId(null);
    }
  };

  const handlePreviewArchiveMovie = async (movie: ArchiveMovieItem) => {
    if (
      quickPreview?.kind === 'visual' &&
      quickPreview.item.id === `archive:${movie.identifier}`
    ) {
      onQuickPreview(quickPreview);
      return;
    }
    setArchiveError(null);
    setPreviewingMovieId(movie.identifier);
    try {
      const resolved = await resolveArchiveMovieMp4(movie.identifier);
      onQuickPreview({
        kind: 'visual',
        item: {
          id: `archive:${movie.identifier}`,
          title: movie.year ? `${movie.title} (${movie.year})` : movie.title,
          kind: 'video',
          url: resolved.url,
          source: 'url',
          format: resolved.format,
          posterUrl: resolved.posterUrl || movie.posterUrl,
          videoCategory: 'movie',
        },
      });
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Unable to preview this movie.');
    } finally {
      setPreviewingMovieId(null);
    }
  };

  const handleLoadMusicAlbum = async (album: ArchiveMusicAlbum) => {
    setMusicError(null);
    setResolvingAlbumId(album.identifier);
    try {
      const tracks = await resolveArchiveMusicAlbum(album.identifier, {
        title: album.year ? `${album.title} (${album.year})` : album.title,
        artist: album.artist,
      });
      onImportArchiveMusicTracks(tracks);
      onClose();
    } catch (err) {
      setMusicError(
        err instanceof Error ? err.message : 'Unable to load tracks for this release.'
      );
    } finally {
      setResolvingAlbumId(null);
    }
  };

  const handlePreviewMusicAlbum = async (album: ArchiveMusicAlbum) => {
    if (
      quickPreview?.kind === 'audio' &&
      quickPreview.track.id.startsWith(`archive-audio:${album.identifier}:`)
    ) {
      onQuickPreview(quickPreview);
      return;
    }
    setMusicError(null);
    setPreviewingAlbumId(album.identifier);
    try {
      const tracks = await resolveArchiveMusicAlbum(album.identifier, {
        title: album.year ? `${album.title} (${album.year})` : album.title,
        artist: album.artist,
      });
      const firstTrack = tracks[0];
      if (!firstTrack) throw new Error('No playable tracks were found for this release.');
      onQuickPreview({ kind: 'audio', track: firstTrack });
    } catch (err) {
      setMusicError(err instanceof Error ? err.message : 'Unable to preview this release.');
    } finally {
      setPreviewingAlbumId(null);
    }
  };

  const tabGroups: Array<{
    heading: string;
    items: Array<{
      id: SourceModalTab;
      label: string;
      icon: React.ReactNode;
    }>;
  }> = [
    {
      heading: 'Integrations',
      items: [
        { id: 'github', label: 'GitHub', icon: <SourceIcon source="github" className="h-4 w-4" /> },
        { id: 'gdrive', label: 'Google Drive', icon: <SourceIcon source="gdrive" className="h-4 w-4" /> },
        { id: 'folder', label: 'Local Folder', icon: <SourceIcon source="folder" className="h-4 w-4" /> },
        {
          id: 'cloud',
          label: 'Public Media URLs',
          icon: <SourceIcon source="cloud" className="h-4 w-4" />,
        },
        { id: 'direct', label: 'Files & URL', icon: <SourceIcon source="local" className="h-4 w-4" /> },
      ],
    },
    {
      heading: 'Live & Archive',
      items: [
        { id: 'radio', label: 'Live Radio', icon: <Radio className="h-4 w-4 text-[var(--pink)]" /> },
        { id: 'tv', label: 'Live TV & Cinema', icon: <Tv className="h-4 w-4 text-[var(--pink)]" /> },
        { id: 'music', label: 'Music Archive', icon: <Film className="h-4 w-4 text-[var(--pink)]" /> },
      ],
    },
  ];

  const visibleTabGroups = presentation === 'integrations'
    ? [{
        ...tabGroups[0],
        items: [
          { id: 'overview' as const, label: 'Overview', icon: <FolderGit2 className="h-4 w-4" /> },
          ...tabGroups[0].items
            .filter((item) => item.id !== 'direct')
            .map((item) => item.id === 'github' ? { ...item, label: 'GitHub & Files' } : item),
        ],
      }]
    : tabGroups;
  const visibleTabItems = visibleTabGroups.flatMap((g) => g.items);
  const pageTitle = presentation === 'radio' ? 'Live Radio'
    : presentation === 'tv' ? 'Live TV'
    : presentation === 'archive' ? 'Archive Discoveries'
    : presentation === 'integrations' ? 'Integrations' : 'Media & Stream Sources';
  const pageDescription = presentation === 'radio' ? 'Find a station, settle in, and let the sound run.'
    : presentation === 'tv' ? 'Browse live channels, anime, documentaries, and more.'
    : presentation === 'archive' ? 'Explore films, animation, documentaries, concerts, and music.'
    : presentation === 'integrations' ? 'Connect your personal libraries and cloud media.'
    : 'Connect your personal libraries and cloud media.';

  const radioCategoryOptions = [
    { id: 'all', label: 'All stations' },
    { id: 'favorites', label: 'Favorites' },
    { id: 'ph', label: 'Philippines' },
    { id: 'en', label: 'Focus & Electronic' },
    { id: 'sleep', label: 'Sleep & Spa' },
  ] as const;
  const featuredRadioIds = ['radio:ph-monsterrx', 'radio:en-nightride', 'radio:sleep-nature-rain'];
  const normalizedRadioSearch = radioSearch.trim().toLowerCase();
  const favoriteRadioCount = PRESET_RADIO_STATIONS.filter((station) => favoriteRadioIds.has(station.id)).length;
  const baseFilteredRadioStations = PRESET_RADIO_STATIONS.filter((station) => {
    const matchesCategory = radioRegionFilter === 'all'
      || (radioRegionFilter === 'favorites'
        ? favoriteRadioIds.has(station.id)
        : station.region === radioRegionFilter);
    const matchesSearch = !normalizedRadioSearch || [
      station.title,
      station.genre,
      station.format,
    ].some((value) => value.toLowerCase().includes(normalizedRadioSearch));
    return matchesCategory && matchesSearch;
  });
  const filteredRadioStations = baseFilteredRadioStations.filter((station) => {
    if (radioStatusFilter === 'online') return streamStatuses[station.id] === 'online';
    if (radioStatusFilter === 'unavailable') return streamStatuses[station.id] === 'unavailable';
    return true;
  });
  const featuredRadioStations = filteredRadioStations.filter((station) => featuredRadioIds.includes(station.id));
  const visibleRadioStations = radioRegionFilter === 'all' && !normalizedRadioSearch
    ? filteredRadioStations.filter((station) => !featuredRadioIds.includes(station.id))
    : filteredRadioStations;
  const selectedRadioStations = filteredRadioStations.filter((station) => selectedRadioIds.has(station.id));

  const checkSelectedRadioStations = async (stations = selectedRadioStations) => {
    if (stations.length === 0) return;
    let nextIndex = 0;
    let completed = 0;
    setRadioCheckTotal(stations.length);
    setRadioCheckProgress(0);
    await Promise.all(Array.from({ length: Math.min(4, stations.length) }, async () => {
      while (nextIndex < stations.length) {
        const station = stations[nextIndex++];
        try {
          await checkStreamStatus(station.id, station.url, 'audio');
        } catch {
          setStreamStatuses((current) => ({ ...current, [station.id]: 'unavailable' }));
        }
        completed++;
        setRadioCheckProgress(completed);
      }
    }));
    setRadioCheckProgress(null);
  };

  return (
    <div
      role={presentation ? 'region' : 'dialog'}
      aria-modal={presentation ? undefined : true}
      aria-labelledby="sources-modal-title"
      className={
        presentation
          ? 'mx-auto w-full max-w-[1440px] px-3 pt-6 sm:px-6 sm:pt-8'
          : 'fixed inset-0 z-50 flex items-center justify-center nook-modal-backdrop p-3 sm:p-4'
      }
      onClick={presentation ? undefined : onClose}
    >
      <div
        ref={presentation ? undefined : modalDialogRef}
        tabIndex={presentation ? undefined : -1}
        className={
          presentation
            ? 'w-full'
            : 'nook-modal-surface flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border focus:outline-none'
        }
        onClick={(e) => e.stopPropagation()}
      >
        {presentation ? (
          <PageHeader
            titleId="sources-modal-title"
            eyebrow={presentation === 'integrations' ? 'Manage your media sources' : 'Discover media'}
            title={pageTitle}
            description={pageDescription}
          />
        ) : (
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4 sm:px-6">
            <div>
              <h2 id="sources-modal-title" className="font-display text-lg font-semibold text-[var(--text)]">
                {pageTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{pageDescription}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close source dialog"
              className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs text-[var(--muted)] transition-colors hover:bg-black/50 hover:text-[var(--text)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {presentation === 'archive' && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--bg)]/60 px-4 py-3 sm:px-6">
            <button type="button" onClick={() => setActiveTab('tv')} className={`rounded-lg border px-3 py-2 text-xs font-medium ${activeTab === 'tv' ? 'border-[var(--rose)] bg-[var(--card)] text-[var(--pink)]' : 'border-[var(--border)] text-[var(--muted)]'}`}>Films &amp; Documentaries</button>
            <button type="button" onClick={() => setActiveTab('music')} className={`rounded-lg border px-3 py-2 text-xs font-medium ${activeTab === 'music' ? 'border-[var(--rose)] bg-[var(--card)] text-[var(--pink)]' : 'border-[var(--border)] text-[var(--muted)]'}`}>Music &amp; Concerts</button>
          </div>
        )}

        {/* Mobile horizontal tabs */}
        {(!presentation || presentation === 'integrations') && <div
          role="tablist"
          aria-label="Media source integrations"
          className={`flex gap-1.5 overflow-x-auto border-b border-[var(--border)] bg-[var(--bg)]/70 px-3 py-2 ${
            presentation === 'integrations' ? 'lg:hidden' : 'md:hidden'
          }`}
        >
          {visibleTabItems.map((tab) => {
            const active =
              presentation === 'integrations' && tab.id === 'github'
                ? activeTab === 'github' || activeTab === 'direct'
                : activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[var(--rose)]/60 bg-[var(--card)] text-[var(--pink)]'
                    : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>}

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Destination-specific integrations navigation; modal keeps all source tabs. */}
          {(!presentation || presentation === 'integrations') && <aside
            role="tablist"
            aria-label="Media source integrations"
            aria-orientation="vertical"
            className={`hidden shrink-0 flex-col gap-5 overflow-y-auto border-r border-[var(--border)] bg-[var(--bg)]/50 p-3.5 ${
              presentation === 'integrations' ? 'lg:flex lg:w-56' : 'md:flex md:w-56'
            }`}
          >
            {visibleTabGroups.map((group) => (
              <div key={group.heading}>
                <p className="px-2 nook-type-caption font-semibold tracking-[0.12em] uppercase text-[var(--muted)]/80">
                  {group.heading}
                </p>
                <div className="mt-1.5 space-y-1">
                  {group.items.map((tab) => {
                    const active =
                      presentation === 'integrations' && tab.id === 'github'
                        ? activeTab === 'github' || activeTab === 'direct'
                        : activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--rose)]/50 bg-[var(--card)] text-[var(--pink)]'
                            : 'border-transparent text-[var(--muted)] hover:bg-[var(--card)]/50 hover:text-[var(--text)]'
                        }`}
                      >
                        {tab.icon}
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </aside>}

          {/* Right active panel */}
          <div className={presentation ? 'min-w-0 flex-1' : 'min-w-0 flex-1 overflow-y-auto p-5 sm:p-6'}>
        {presentation === 'integrations' && (activeTab === 'github' || activeTab === 'direct') && (
          <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-4" aria-label="GitHub and file media options">
            <button
              type="button"
              aria-pressed={activeTab === 'github'}
              onClick={() => setActiveTab('github')}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${activeTab === 'github' ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]' : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'}`}
            >
              GitHub Repositories
            </button>
            <button
              type="button"
              aria-pressed={activeTab === 'direct'}
              onClick={() => setActiveTab('direct')}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${activeTab === 'direct' ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]' : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'}`}
            >
              Local Files &amp; Direct URLs
            </button>
          </div>
        )}
        {presentation === 'integrations' && activeTab === 'overview' && (
          <section className="space-y-5" aria-labelledby="integration-overview-title">
            <div>
              <h3 id="integration-overview-title" className="text-sm font-semibold text-[var(--text)]">
                Your media connections
              </h3>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--muted)]">
                Bring your own music and visuals into Nook. Choose a source below to connect it or add media.
                Your files stay with their provider or on your device; Nook only loads the media you select.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <button type="button" onClick={() => setActiveTab('github')} className="group rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left transition-colors hover:border-[var(--rose)]">
                <div className="flex items-center justify-between gap-3">
                  <SourceIcon source="github" className="h-5 w-5" />
                  <span className="nook-status-badge nook-status-unknown">
                    {savedRepos.length > 0 ? `${savedRepos.length} saved` : 'Not connected'}
                  </span>
                </div>
                <h4 className="mt-4 text-sm font-semibold text-[var(--text)]">GitHub &amp; Files</h4>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">Manage repository media, add local audio, video, and GIF files, or paste direct media URLs—all from one place.</p>
                <span className="mt-4 inline-block text-xs font-semibold text-[var(--pink)]">Manage media sources →</span>
              </button>

              <button type="button" onClick={() => setActiveTab('gdrive')} className="group rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left transition-colors hover:border-[var(--rose)]">
                <div className="flex items-center justify-between gap-3">
                  <SourceIcon source="gdrive" className="h-5 w-5" />
                  <span
                    role="status"
                    aria-live="polite"
                    title={driveStreamSnapshot.message}
                    className={`nook-status-badge ${driveToken ? 'nook-status-online' : driveUser ? 'nook-status-warning' : 'nook-status-unknown'}`}
                  >
                    {driveToken ? 'Connected' : driveUser ? 'Reconnect needed' : 'Not connected'}
                  </span>
                </div>
                <h4 className="mt-4 text-sm font-semibold text-[var(--text)]">Google Drive</h4>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">Use Google Picker to choose the specific media files Nook can access.</p>
                <span className="mt-4 inline-block text-xs font-semibold text-[var(--pink)]">{driveToken ? 'Choose Drive files →' : 'Connect Google Drive →'}</span>
              </button>

              <button type="button" onClick={() => setActiveTab('folder')} className="group rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left transition-colors hover:border-[var(--rose)]">
                <div className="flex items-center justify-between gap-3">
                  <SourceIcon source="folder" className="h-5 w-5" />
                  <span className="nook-status-badge nook-status-unknown">On this device</span>
                </div>
                <h4 className="mt-4 text-sm font-semibold text-[var(--text)]">Local folders</h4>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">Select a folder and load supported media directly in your browser—no upload.</p>
                <span className="mt-4 inline-block text-xs font-semibold text-[var(--pink)]">Choose a folder →</span>
              </button>

              <button type="button" onClick={() => setActiveTab('cloud')} className="group rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left transition-colors hover:border-[var(--rose)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2"><SourceIcon source="cloud" className="h-5 w-5" /></span>
                  <span className="nook-status-badge nook-status-unknown">Any public host</span>
                </div>
                <h4 className="mt-4 text-sm font-semibold text-[var(--text)]">Public Media URLs</h4>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">Play supported media from public links across the internet—not just one storage provider.</p>
                <span className="mt-4 inline-block text-xs font-semibold text-[var(--pink)]">Add media URL →</span>
              </button>

            </div>

            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)]/70 px-4 py-3">
              <p className="text-xs font-medium text-[var(--text)]">Privacy by design</p>
              <p className="mt-1 nook-type-label leading-relaxed text-[var(--muted)]">
                Google Drive uses the limited file-selection permission. Its access token stays in memory and may need reconnecting after a reload. Local folders are read in your browser; cloud links must be publicly accessible or shared for playback.
              </p>
            </div>
          </section>
        )}

        {/* 1. GitHub Repository */}
        {activeTab === 'github' && (
          <div className="space-y-6">
            <form onSubmit={handleSubmitRepo} className="space-y-3.5">
              <div>
                <label htmlFor="github-repository-url" className="block text-xs font-medium text-[var(--text)]/90">
                  GitHub Repository or Folder URL
                </label>
                <input
                  id="github-repository-url"
                  name="github-repository-url"
                  type="text"
                  required
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="username/my-gaming-ost  or  https://github.com/username/repo/tree/main/music"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="github-branch" className="block text-xs font-medium text-[var(--text)]/90">
                    Branch (optional)
                  </label>
                  <input
                    id="github-branch"
                    name="github-branch"
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="Auto-detect default"
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="github-subfolder" className="block text-xs font-medium text-[var(--text)]/90">
                    Subfolder Path (optional)
                  </label>
                  <input
                    id="github-subfolder"
                    name="github-subfolder"
                    type="text"
                    value={folder}
                    onChange={(e) => setFolder(e.target.value)}
                    placeholder="e.g. tracks/boss-themes"
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="github-personal-access-token" className="block text-xs font-medium text-[var(--text)]/90">
                  Personal Access Token (optional, kept for this tab only)
                </label>
                <input
                  id="github-personal-access-token"
                  type="password"
                  autoComplete="off"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Required only for private repos or higher API limits"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>

              {errorMessage && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {errorMessage}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="flex items-center gap-2 rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                >
                  <FolderGit2 className="h-3.5 w-3.5" />
                  <span>{isSyncing ? 'Scanning Repo...' : 'Load Tracks & Videos'}</span>
                </button>
              </div>
            </form>

            {savedRepos.length > 0 && (
              <div className="border-t border-[var(--border)] pt-4">
                <h3 className="text-xs font-semibold text-[var(--text)]">Connected Repositories</h3>
                <div className="mt-2.5 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                  {savedRepos.map((repo) => (
                    <div
                      key={repo.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <SourceIcon source="github" className="h-4 w-4" />
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs font-medium text-[var(--text)]">
                            {repo.owner}/{repo.repo}
                            {repo.folder ? `/${repo.folder}` : ''}
                          </p>
                          <p className="mt-0.5 nook-type-label text-[var(--muted)] tabular-nums">
                            {repo.branch} · {repo.trackCount} tracks · {repo.videoCount} videos
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRefreshRepo(repo)}
                          disabled={isSyncing}
                          aria-label={`Sync ${repo.label}`}
                          className="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--pink)] cursor-pointer"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveRepo(repo.id)}
                          aria-label={`Remove ${repo.label}`}
                          className="rounded-md p-1.5 text-[var(--muted)] hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. Google Drive Integration */}
        {activeTab === 'gdrive' && (
          <div className="space-y-4">
            {!driveToken && !driveUser ? (
              <div className="flex flex-col items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 py-8 text-center">
                <SourceIcon source="gdrive" className="mb-3 h-9 w-9" />
                <h3 className="text-sm font-semibold text-[var(--text)]">
                  Choose Music &amp; Visual Loops from Google Drive
                </h3>
                <p className="mt-1 max-w-md text-xs text-[var(--muted)]">
                  Sign in with Google, then choose the specific audio and video files Nook may access. Your entire Drive is never scanned.
                </p>

                <button
                  type="button"
                  onClick={() => void handleGoogleLoginClick()}
                  disabled={driveLoading}
                  className="mt-5 inline-flex items-center gap-3 rounded-lg border border-[#747775] bg-white px-4 py-2.5 text-sm font-medium text-[#1F1F1F] transition-colors hover:bg-[#F8F9FA] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                >
                  <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>{driveLoading ? 'Connecting...' : 'Sign in with Google'}</span>
                </button>

                {driveError && <p className="mt-3 text-xs text-red-400">{driveError}</p>}
              </div>
            ) : !driveToken && driveUser ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <SourceIcon source="gdrive" className="h-4 w-4" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[var(--text)]">
                        {driveUser.displayName || driveUser.email || 'Google Account Connected'}
                      </p>
                      <p className="nook-type-label text-[var(--muted)]">
                        Session paused after reload · memory-only Drive token
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDriveSignOut()}
                    className="flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>Sign Out</span>
                  </button>
                </div>

                <div className="flex flex-col items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 py-8 text-center">
                  <SourceIcon source="gdrive" className="mb-3 h-8 w-8" />
                  <h3 className="text-sm font-semibold text-[var(--text)]">
                    Reconnect Google Drive
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-[var(--muted)]">
                    For security, Nook keeps your Drive access token in memory only. Reconnect to open Google Picker or stream Drive files.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleGoogleLoginClick()}
                      disabled={driveLoading}
                      className="flex items-center gap-2 rounded-lg bg-[var(--pink)] px-4 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                    >
                      <SourceIcon source="gdrive" className="h-4 w-4" />
                      <span>{driveLoading ? 'Reconnecting...' : 'Reconnect Google Drive'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleGoogleLoginClick({ forceConsent: true })}
                      disabled={driveLoading}
                      className="rounded-lg border border-[var(--border)] px-3.5 py-2.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-60 cursor-pointer"
                    >
                      Switch Account
                    </button>
                  </div>
                  {driveError && <p className="mt-3 text-xs text-red-400">{driveError}</p>}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <SourceIcon source="gdrive" className="h-4 w-4" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[var(--text)]">
                        {driveUser?.displayName || driveUser?.email || 'Google Drive Connected'}
                      </p>
                      <p className="nook-type-label text-[var(--muted)]">
                        Limited access · files you choose only
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDriveSignOut()}
                    className="flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>Sign Out</span>
                  </button>
                </div>

                <div className="flex flex-col items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 py-8 text-center">
                  <SourceIcon source="gdrive" className="mb-3 h-8 w-8" />
                  <h3 className="text-sm font-semibold text-[var(--text)]">
                    Select files to add to Nook
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-[var(--muted)]">
                    Google Picker opens your Drive. Select one or more audio tracks, videos, or GIFs. Only selected files are shared with Nook.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handlePickDriveFiles()}
                    disabled={driveLoading}
                    className="mt-5 flex items-center gap-2 rounded-lg bg-[var(--pink)] px-4 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                  >
                    <SourceIcon source="gdrive" className="h-4 w-4" />
                    <span>{driveLoading ? 'Opening Google Drive...' : 'Choose Drive Files'}</span>
                  </button>
                  {driveStatus && <p className="mt-3 text-xs text-[var(--pink)]">{driveStatus}</p>}
                </div>

                {driveError && (
                  <div className="space-y-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs text-red-200">
                    <p>{driveError}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {driveNeedsReauth && (
                        <button
                          type="button"
                          onClick={() => void handleGoogleLoginClick({ forceConsent: true })}
                          className="rounded-md bg-[var(--pink)] px-2.5 py-1 nook-type-label font-semibold text-black hover:bg-[var(--rose)] cursor-pointer"
                        >
                          Re-authorize Google Drive
                        </button>
                      )}
                      {driveActivationUrl && (
                        <a
                          href={driveActivationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-md border border-red-300/40 bg-black/40 px-2.5 py-1 nook-type-label font-medium text-white hover:border-white"
                        >
                          Enable Drive API in Google Cloud
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. Local Folder Sync */}
        {activeTab === 'folder' && (
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 py-8 text-center">
              <SourceIcon source="folder" className="mb-3 h-9 w-9" />
              <h3 className="text-sm font-semibold text-[var(--text)]">
                Sync a Local Music &amp; Video Folder
              </h3>
              <p className="mt-1 max-w-md text-xs text-[var(--muted)]">
                Pick any folder on your computer or phone to load all nested audio tracks and looping MP4/WebM clips instantly without uploading them anywhere.
              </p>

              <button
                type="button"
                onClick={() => void handlePickLocalFolderClick()}
                className="mt-5 flex items-center gap-2 rounded-lg bg-[var(--pink)] px-4 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-[var(--rose)] cursor-pointer"
              >
                <FolderSync className="h-4 w-4" />
                <span>Choose Local Folder</span>
              </button>

              <input
                id="github-directory-picker"
                ref={dirFallbackRef}
                type="file"
                multiple
                webkitdirectory=""
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    const res = onPickDirectoryFallback(e.target.files);
                    setFolderStatus(
                      `Synced "${res.folderName}" — ${res.trackCount} audio tracks & ${res.videoCount} video loops.`
                    );
                  }
                  e.target.value = '';
                }}
              />

              {folderStatus && (
                <p className="mt-3 text-xs text-[var(--pink)]">{folderStatus}</p>
              )}
              {folderError && (
                <p className="mt-3 text-xs text-red-400">{folderError}</p>
              )}
            </div>
          </div>
        )}

        {/* 4. Internet Radio / Live Streams */}
        {activeTab === 'radio' && (
          <div className="space-y-5">
            <section aria-labelledby="radio-stations-heading" className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 id="radio-stations-heading" className="text-sm font-semibold text-[var(--text)]">
                    Find your frequency
                  </h3>
                  <p className="mt-1 nook-type-label text-[var(--muted)]">
                    {PRESET_RADIO_STATIONS.length} stations · curated sounds from home and around the world
                  </p>
                </div>
                <span className="nook-type-caption tracking-[0.12em] text-[var(--faint)] uppercase">
                  Live radio directory
                </span>
              </div>

              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="radio-station-search"
                  name="radio-station-search"
                  type="search"
                  value={radioSearch}
                  onChange={(e) => setRadioSearch(e.target.value)}
                  placeholder="Search stations, genres, or sounds..."
                  aria-label="Search radio stations"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2.5 pl-9 pr-3 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter radio stations">
                {radioCategoryOptions.map((opt) => {
                  const count = opt.id === 'all'
                    ? PRESET_RADIO_STATIONS.length
                    : opt.id === 'favorites'
                      ? favoriteRadioCount
                      : PRESET_RADIO_STATIONS.filter((station) => station.region === opt.id).length;
                  const active = radioRegionFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRadioRegionFilter(opt.id)}
                      className={`rounded-full border px-3 py-1.5 nook-type-label font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--rose)]/70 bg-[var(--pink)] text-black'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      {opt.label} <span className={active ? 'opacity-70' : 'opacity-60'}>{count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter radio streams by availability">
                {([
                  { id: 'all', label: 'All status', count: baseFilteredRadioStations.length },
                  { id: 'online', label: 'Online', count: baseFilteredRadioStations.filter((station) => streamStatuses[station.id] === 'online').length },
                  { id: 'unavailable', label: 'Unavailable', count: baseFilteredRadioStations.filter((station) => streamStatuses[station.id] === 'unavailable').length },
                ] as const).map((filter) => (
                  <button key={filter.id} type="button" aria-pressed={radioStatusFilter === filter.id} onClick={() => setRadioStatusFilter(filter.id)} className={`rounded-full border px-2.5 py-1 nook-type-caption transition-colors ${radioStatusFilter === filter.id ? 'border-[var(--rose)]/70 bg-[var(--pink)]/10 text-[var(--pink)]' : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'}`}>
                    {filter.label} ({filter.count})
                  </button>
                ))}
                <button type="button" onClick={() => { setRadioSearch(''); setRadioRegionFilter('all'); setRadioStatusFilter('all'); }} className="rounded-md px-2 py-1 nook-type-caption text-[var(--muted)] hover:text-[var(--text)]">Clear filters</button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setSelectedRadioIds(new Set(filteredRadioStations.map((station) => station.id)))} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)]">Select visible ({filteredRadioStations.length})</button>
                <button type="button" onClick={() => setSelectedRadioIds(new Set())} disabled={selectedRadioIds.size === 0} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Unselect all</button>
                <button type="button" onClick={() => void checkSelectedRadioStations(filteredRadioStations)} disabled={filteredRadioStations.length === 0 || radioCheckProgress !== null} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">{radioCheckProgress === null ? `Check visible (${filteredRadioStations.length})` : `Checking ${radioCheckProgress}/${radioCheckTotal}…`}</button>
                <button type="button" onClick={() => void checkSelectedRadioStations()} disabled={selectedRadioStations.length === 0 || radioCheckProgress !== null} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Check selected ({selectedRadioStations.length})</button>
                <button type="button" onClick={() => selectedRadioStations.filter((station) => !favoriteRadioIds.has(station.id)).forEach(onToggleRadioFavorite)} disabled={selectedRadioStations.length === 0} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Favorite selected</button>
                <button type="button" onClick={() => selectedRadioStations.filter((station) => favoriteRadioIds.has(station.id)).forEach(onToggleRadioFavorite)} disabled={!selectedRadioStations.some((station) => favoriteRadioIds.has(station.id))} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Remove selected from favorites</button>
              </div>

              {radioRegionFilter === 'all' && !normalizedRadioSearch && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-[var(--text)]">Featured frequencies</h4>
                    <span className="nook-type-caption text-[var(--muted)]">A little something to start with</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {featuredRadioStations.map((station) => (
                      <article key={station.id} className="flex min-w-0 flex-col justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3">
                        <div className="flex items-start gap-2.5">
                          <input type="checkbox" checked={selectedRadioIds.has(station.id)} onChange={(event) => setSelectedRadioIds((current) => { const next = new Set(current); if (event.target.checked) next.add(station.id); else next.delete(station.id); return next; })} aria-label={`Select ${station.title}`} className="mt-1 h-3.5 w-3.5 shrink-0 accent-[var(--pink)]" />
                          <span className="mt-0.5 rounded-md border border-[var(--border)] bg-[var(--card)] p-2 text-[var(--pink)]">
                            <Radio className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2"> <p className="truncate text-xs font-semibold text-[var(--text)]">{station.title}</p>{renderStreamStatus(station.id)}</div>
                            <p className="mt-1 line-clamp-2 nook-type-label text-[var(--muted)]">{station.genre}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => void checkStreamStatus(station.id, station.url, 'audio')} disabled={streamStatuses[station.id] === 'checking'} className="rounded-lg border border-[var(--border)] px-2 py-2 nook-type-caption text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-50 cursor-pointer">{streamStatuses[station.id] === 'checking' ? 'Checking…' : 'Check'}</button>
                          <button
                            type="button"
                            onClick={() => onToggleRadioFavorite(station)}
                            aria-label={favoriteRadioIds.has(station.id) ? `Remove ${station.title} from favorites` : `Add ${station.title} to favorites`}
                            aria-pressed={favoriteRadioIds.has(station.id)}
                            title={favoriteRadioIds.has(station.id) ? 'Remove from favorites' : 'Add to favorites'}
                            className={`rounded-lg border border-[var(--border)] p-2 transition-colors hover:border-[var(--rose)] cursor-pointer ${favoriteRadioIds.has(station.id) ? 'text-[var(--pink)]' : 'text-[var(--muted)]'}`}
                          >
                            <Heart className="h-4 w-4" fill={favoriteRadioIds.has(station.id) ? 'currentColor' : 'none'} />
                          </button>
                          {(() => {
                            const previewId = `radio-preview:${station.id}`;
                            const isPreviewing = quickPreview?.kind === 'audio' && quickPreview.track.id === previewId;
                            return (
                              <button
                                type="button"
                                onClick={() => onQuickPreview({
                                  kind: 'audio',
                                  track: makeRadioPreviewTrack(
                                    previewId,
                                    station.title,
                                    station.genre,
                                    station.url,
                                    station.format
                                  ),
                                })}
                                aria-label={`${isPreviewing ? 'Stop preview of' : 'Preview'} ${station.title}`}
                                title={isPreviewing ? 'Stop preview' : 'Quick preview'}
                                className="rounded-lg border border-[var(--border)] p-2 text-[var(--muted)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] cursor-pointer"
                              >
                                {isPreviewing
                                  ? <Pause className="h-4 w-4" />
                                  : <Play className="h-4 w-4" />}
                              </button>
                            );
                          })()}
                          <button
                            type="button"
                            disabled={radioLoading}
                            onClick={() => {
                              setRadioError(null);
                              setRadioLoading(true);
                              void onAddRadioStream(station.url, station.title)
                                .then(() => onClose())
                                .catch((err) => setRadioError(err instanceof Error ? err.message : 'Failed to load radio stream.'))
                                .finally(() => setRadioLoading(false));
                            }}
                            className="flex-1 rounded-lg bg-[var(--pink)] px-3 py-2 text-xs font-semibold text-black transition-colors hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                          >
                            Tune In
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-[var(--text)]">
                    {radioRegionFilter === 'all' && !normalizedRadioSearch ? 'More stations' : 'Stations'}
                  </h4>
                  <span className="nook-type-caption tabular-nums text-[var(--muted)]">
                    {visibleRadioStations.length} {visibleRadioStations.length === 1 ? 'station' : 'stations'}
                  </span>
                </div>
                <div className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                  {visibleRadioStations.length > 0 ? visibleRadioStations.map((station) => (
                    <div key={station.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <input type="checkbox" checked={selectedRadioIds.has(station.id)} onChange={(event) => setSelectedRadioIds((current) => { const next = new Set(current); if (event.target.checked) next.add(station.id); else next.delete(station.id); return next; })} aria-label={`Select ${station.title}`} className="h-3.5 w-3.5 shrink-0 accent-[var(--pink)]" />
                        <Radio className="h-4 w-4 shrink-0 text-[var(--pink)]" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2"><p className="truncate text-xs font-medium text-[var(--text)]">{station.title}</p>{renderStreamStatus(station.id)}</div>
                          <p className="truncate nook-type-label text-[var(--muted)]">{station.genre} · {station.format}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button type="button" onClick={() => void checkStreamStatus(station.id, station.url, 'audio')} disabled={streamStatuses[station.id] === 'checking'} className="rounded-lg border border-[var(--border)] px-2 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-50 cursor-pointer">{streamStatuses[station.id] === 'checking' ? '…' : 'Check'}</button>
                        <button
                          type="button"
                          onClick={() => onToggleRadioFavorite(station)}
                          aria-label={favoriteRadioIds.has(station.id) ? `Remove ${station.title} from favorites` : `Add ${station.title} to favorites`}
                          aria-pressed={favoriteRadioIds.has(station.id)}
                          title={favoriteRadioIds.has(station.id) ? 'Remove from favorites' : 'Add to favorites'}
                          className={`rounded-lg border border-[var(--border)] p-2 transition-colors hover:border-[var(--rose)] cursor-pointer ${favoriteRadioIds.has(station.id) ? 'text-[var(--pink)]' : 'text-[var(--muted)]'}`}
                        >
                          <Heart className="h-4 w-4" fill={favoriteRadioIds.has(station.id) ? 'currentColor' : 'none'} />
                        </button>
                        {(() => {
                          const previewId = `radio-preview:${station.id}`;
                          const isPreviewing = quickPreview?.kind === 'audio' && quickPreview.track.id === previewId;
                          return (
                            <button
                              type="button"
                              onClick={() => onQuickPreview({
                                kind: 'audio',
                                track: makeRadioPreviewTrack(
                                  previewId,
                                  station.title,
                                  station.genre,
                                  station.url,
                                  station.format
                                ),
                              })}
                              aria-label={`${isPreviewing ? 'Stop preview of' : 'Preview'} ${station.title}`}
                              title={isPreviewing ? 'Stop preview' : 'Quick preview'}
                              className="rounded-lg border border-[var(--border)] p-2 text-[var(--muted)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] cursor-pointer"
                            >
                              {isPreviewing
                                ? <Pause className="h-4 w-4" />
                                : <Play className="h-4 w-4" />}
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          disabled={radioLoading}
                          onClick={() => {
                            setRadioError(null);
                            setRadioLoading(true);
                            void onAddRadioStream(station.url, station.title)
                              .then(() => onClose())
                              .catch((err) => setRadioError(err instanceof Error ? err.message : 'Failed to load radio stream.'))
                              .finally(() => setRadioLoading(false));
                          }}
                          className="shrink-0 whitespace-nowrap rounded-lg bg-[var(--pink)] px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                        >
                          Tune In
                        </button>
                      </div>
                    </div>
                  )) : (
                    <div className="px-4 py-8 text-center">
                      <Radio className="mx-auto h-5 w-5 text-[var(--muted)]" />
                      <p className="mt-2 text-xs font-medium text-[var(--text)]">No stations found</p>
                      <p className="mt-1 nook-type-label text-[var(--muted)]">{radioRegionFilter === 'favorites' && favoriteRadioCount === 0 ? 'Save stations with the heart button and they will appear here.' : 'Try another search or switch to a different category.'}</p>
                      <button
                        type="button"
                        onClick={() => { setRadioSearch(''); setRadioRegionFilter('all'); }}
                        className="mt-3 text-xs font-medium text-[var(--pink)] hover:underline cursor-pointer"
                      >
                        Clear filters
                      </button>
                    </div>
                  )}
                </div>
              </div>
              {radioError && <p role="alert" className="text-xs text-red-400">{radioError}</p>}
            </section>

            <form onSubmit={handleRadioSubmit} className="space-y-3 border-t border-[var(--border)] pt-4">
              <div>
                <label htmlFor="custom-radio-stream-url" className="block text-xs font-medium text-[var(--text)]/90">
                  Custom Stream URL (MP3, AAC, OGG, M3U, PLS, or HLS .m3u8)
                </label>
                <input
                  id="custom-radio-stream-url"
                  name="custom-radio-stream-url"
                  type="url"
                  required
                  value={radioUrl}
                  onChange={(e) => setRadioUrl(e.target.value)}
                  placeholder="https://stream.example.com/lofi.m3u8  or  https://icecast.example.com/live.mp3"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="custom-radio-station-name" className="block text-xs font-medium text-[var(--text)]/90">
                  Station Name (optional)
                </label>
                <input
                  id="custom-radio-station-name"
                  name="custom-radio-station-name"
                  type="text"
                  value={radioTitle}
                  onChange={(e) => setRadioTitle(e.target.value)}
                  placeholder="Nightride Synth FM"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={radioPreviewLoading || radioLoading}
                  onClick={() => void handlePreviewRadioStream()}
                  className="mr-2 flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--rose)] disabled:opacity-60 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{radioPreviewLoading ? 'Loading...' : 'Preview'}</span>
                </button>
                <button
                  type="submit"
                  disabled={radioLoading}
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>{radioLoading ? 'Connecting...' : 'Add & Play Stream'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
        
        {(activeTab === 'tv' || activeTab === 'music') && (
          <Suspense
            fallback={
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-[var(--muted)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--pink)]" />
                <span>Loading media discovery…</span>
              </div>
            }
          >
            <ArchiveDiscoveryTabs
              activeTab={activeTab}
              presentation={presentation}
              tvSubTab={tvSubTab}
              setTvSubTab={setTvSubTab}
              tvCategoryFilter={tvCategoryFilter}
              setTvCategoryFilter={setTvCategoryFilter}
              iptvCountryFilter={iptvCountryFilter}
              setIptvCountryFilter={setIptvCountryFilter}
              customTvUrl={customTvUrl}
              setCustomTvUrl={setCustomTvUrl}
              customTvTitle={customTvTitle}
              setCustomTvTitle={setCustomTvTitle}
              quickPreview={quickPreview}
              onQuickPreview={onQuickPreview}
              tvError={tvError}
              iptvChannels={iptvChannels}
              englishIptvChannels={englishIptvChannels}
              iptvCatalogError={iptvCatalogError}
              curatedTvChannels={curatedTvChannels}
              onImportIptv={handleImportIptv}
              onClearIptv={handleClearIptv}
              onIptvVpnCheck={updateIptvVpnSuspicion}
              onToggleCuratedTvChannel={handleToggleCuratedTvChannel}
              handleCustomTvSubmit={handleCustomTvSubmit}
              handleCustomTvPreview={handleCustomTvPreview}
              pinnedVideoIds={pinnedVideoIds}
              pinnedVideos={pinnedVideos}
              onTogglePinnedVideo={onTogglePinnedVideo}
              onWatchTvOrMovie={onWatchTvOrMovie}
              onClose={onClose}
              streamStatuses={streamStatuses}
              checkStreamStatus={checkStreamStatus}
              renderStreamStatus={renderStreamStatus}
              archiveQuery={archiveQuery}
              setArchiveQuery={setArchiveQuery}
              archiveCategory={archiveCategory}
              setArchiveCategory={setArchiveCategory}
              runArchiveSearch={runArchiveSearch}
              archiveLoading={archiveLoading}
              archiveError={archiveError}
              archiveResults={archiveResults}
              resolvingMovieId={resolvingMovieId}
              previewingMovieId={previewingMovieId}
              handlePinArchiveMovie={handlePinArchiveMovie}
              handleWatchArchiveMovie={handleWatchArchiveMovie}
              handlePreviewArchiveMovie={handlePreviewArchiveMovie}
              checkArchiveMovie={checkArchiveMovie}
              musicQuery={musicQuery}
              setMusicQuery={setMusicQuery}
              musicCategory={musicCategory}
              setMusicCategory={setMusicCategory}
              runMusicSearch={runMusicSearch}
              musicLoading={musicLoading}
              musicError={musicError}
              musicResults={musicResults}
              resolvingAlbumId={resolvingAlbumId}
              previewingAlbumId={previewingAlbumId}
              handleLoadMusicAlbum={handleLoadMusicAlbum}
              handlePreviewMusicAlbum={handlePreviewMusicAlbum}
            />
          </Suspense>
        )}

        {/* 5. Public media URLs from any host */}
        {activeTab === 'cloud' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs text-[var(--muted)]">
              <SourceIcon source="cloud" className="h-4 w-4" />
              <span>
                Paste a direct public HTTPS audio, video, or GIF link from <strong className="text-[var(--text)]">any website or file host</strong>. Dropbox links are converted automatically; public S3/R2 buckets can also be browsed when listing is enabled. A normal webpage link is not enough—the host must expose the media file and allow browser playback.
              </span>
            </div>

            <form onSubmit={handleCloudSubmit} className="space-y-3">
              <div>
                <label htmlFor="public-cloud-media-url" className="block text-xs font-medium text-[var(--text)]/90">
                  Public media URL
                </label>
                <input
                  id="public-cloud-media-url"
                  name="public-cloud-media-url"
                  type="url"
                  required
                  value={cloudUrl}
                  onChange={(e) => setCloudUrl(e.target.value)}
                  placeholder="https://example.com/media/song.mp3"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="public-cloud-media-label" className="block text-xs font-medium text-[var(--text)]/90">
                  Label (optional, for single files)
                </label>
                <input
                  id="public-cloud-media-label"
                  name="public-cloud-media-label"
                  type="text"
                  value={cloudTitle}
                  onChange={(e) => setCloudTitle(e.target.value)}
                  placeholder="Arcade Rain Loop / Boss OST"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>

              {cloudError && <p className="text-xs text-red-400">{cloudError}</p>}
              {cloudStatus && <p className="text-xs text-[var(--pink)]">{cloudStatus}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={cloudLoading}
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                >
                  <SourceIcon source="cloud" className="h-3.5 w-3.5" />
                  <span>{cloudLoading ? 'Loading...' : 'Add Media URL'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 6. Direct URL or Local Files */}
        {activeTab === 'direct' && (
          <div className="space-y-5">
            <form onSubmit={handleDirectSubmit} className="space-y-3">
              <div>
                <label htmlFor="direct-audio-url" className="block text-xs font-medium text-[var(--text)]/90">
                  Direct Raw GitHub Audio Link or MP3/OGG/FLAC URL
                </label>
                <input
                  id="direct-audio-url"
                  name="direct-audio-url"
                  type="url"
                  required
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  placeholder="https://raw.githubusercontent.com/user/repo/main/boss_theme.mp3"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="direct-audio-title" className="block text-xs font-medium text-[var(--text)]/90">
                  Track Title (optional)
                </label>
                <input
                  id="direct-audio-title"
                  name="direct-audio-title"
                  type="text"
                  value={directTitle}
                  onChange={(e) => setDirectTitle(e.target.value)}
                  placeholder="My Boss Theme"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] cursor-pointer"
                >
                  Add Audio Track
                </button>
              </div>
            </form>

            <div className="border-t border-[var(--border)] pt-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg)] px-4 py-6 text-center transition-colors hover:border-[var(--rose)]">
                <Upload className="mb-2 h-5 w-5 text-[var(--rose)]" />
                <span className="text-xs font-medium text-[var(--text)]">
                  Select local audio, video, or GIF files to add
                </span>
                <span className="mt-1 nook-type-label text-[var(--muted)]">
                  MP3, WAV, OGG, FLAC, M4A, MP4, WebM, and animated GIF supported directly in browser
                </span>
                <input
                  id="local-media-files"
                  type="file"
                  multiple
                  accept="audio/*,video/*,image/gif,.gif"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onUploadLocalAudioFiles(e.target.files);
                      onClose();
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        )}
          </div>
        </div>
      </div>
    </div>
  );
}
