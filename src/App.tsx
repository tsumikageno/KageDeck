import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { GitHubModal } from './components/GitHubModal';
import { LibraryPanel } from './components/LibraryPanel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StagePanel } from './components/StagePanel';
import { TopBar } from './components/TopBar';
import { TransportBar } from './components/TransportBar';
import { VisualLoopsPanel } from './components/VisualLoopsPanel';
import type {
  AudioTrack,
  LoopMode,
  SavedGitHubRepo,
  StageColorFilter,
  VideoLoopItem,
  VisualizerStyle,
} from './types/media';
import { audioEngine } from './utils/audioEngine';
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
  CUSTOM_VIDEOS: 'kurodeck_custom_videos_v1',
  DIRECT_TRACKS: 'kurodeck_direct_tracks_v1',
  RADIO_TRACKS: 'kurodeck_radio_tracks_v1',
  CLOUD_TRACKS: 'kurodeck_cloud_tracks_v1',
  CLOUD_VIDEOS: 'kurodeck_cloud_videos_v1',
  PREFS: 'kurodeck_prefs_v1',
};

interface StoredPrefs {
  activeVisualId?: string;
  visualizerStyle?: VisualizerStyle;
  colorFilter?: StageColorFilter;
  filterIntensity?: number;
  filterPulse?: boolean;
  visualizerOpacity?: number;
  lowPowerFps?: boolean;
  videoSpeed?: number;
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

const FALLBACK_DEFAULT_VISUAL: VideoLoopItem = {
  id: 'dir-vid:/media/video/default_visualizer.mp4',
  title: 'Default Visualizer',
  kind: 'video',
  url: '/media/video/default_visualizer.mp4',
  source: 'local',
  format: 'MP4',
};

export default function App() {
  const initialPrefs = useMemo(() => readJson<StoredPrefs>(STORAGE_KEYS.PREFS, {}), []);

  const [savedRepos, setSavedRepos] = useState<SavedGitHubRepo[]>(() =>
    readJson<SavedGitHubRepo[]>(STORAGE_KEYS.REPOS, [])
  );
  const [githubToken, setGithubToken] = useState<string>(
    () => localStorage.getItem(STORAGE_KEYS.TOKEN) || ''
  );

  const [githubTracks, setGithubTracks] = useState<AudioTrack[]>([]);
  const [githubVideos, setGithubVideos] = useState<VideoLoopItem[]>([]);
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveTracks, setDriveTracks] = useState<AudioTrack[]>([]);
  const [driveVideos, setDriveVideos] = useState<VideoLoopItem[]>([]);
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
    () => new Set(readJson<string[]>(STORAGE_KEYS.FAVORITES, []))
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

  const [activeVisualId, setActiveVisualId] = useState<string>(() => {
    const dirVideos = getDirectoryVideoLoops();
    const preferred =
      dirVideos.find((v) => v.id.endsWith('/default_visualizer.mp4')) ||
      dirVideos[0] ||
      FALLBACK_DEFAULT_VISUAL;
    if (
      initialPrefs.activeVisualId &&
      !initialPrefs.activeVisualId.startsWith('preset:') &&
      !initialPrefs.activeVisualId.endsWith('/zero_two.gif')
    ) {
      // Prefer new default if stored id points at missing/legacy visuals
      const stillExists = dirVideos.some((v) => v.id === initialPrefs.activeVisualId);
      if (stillExists) return initialPrefs.activeVisualId;
    }
    return preferred.id;
  });
  const [visualizerStyle, setVisualizerStyle] = useState<VisualizerStyle>(
    initialPrefs.visualizerStyle || 'horizon'
  );
  const [colorFilter, setColorFilter] = useState<StageColorFilter>(
    initialPrefs.colorFilter || 'kage'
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
  const [shuffle, setShuffle] = useState<boolean>(initialPrefs.shuffle ?? false);
  const [loopMode, setLoopMode] = useState<LoopMode>(initialPrefs.loopMode ?? 'all');
  const [bassBoost, setBassBoost] = useState<boolean>(initialPrefs.bassBoost ?? false);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const [isConnectOpen, setIsConnectOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'queue' | 'loops'>('queue');

  const loopsSectionRef = useRef<HTMLDivElement | null>(null);
  const libraryRef = useRef<HTMLDivElement | null>(null);

  // IMPORTANT: Full application body was truncated in a prior bad push.
  // This is an emergency minimal shell so the site builds while the full App is restored.
  // Prefer the full historical App.tsx from git history if this is still incomplete.

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <TopBar
        onNavigate={(target) => {
          if (target === 'shortcuts') setIsShortcutsOpen(true);
          if (target === 'library' && libraryRef.current) {
            libraryRef.current.scrollIntoView({ behavior: 'smooth' });
          }
          if (target === 'loops' && loopsSectionRef.current) {
            loopsSectionRef.current.scrollIntoView({ behavior: 'smooth' });
          }
        }}
        onOpenConnect={() => setIsConnectOpen(true)}
      />
      <main className="mx-auto flex max-w-[1440px] flex-col gap-6 px-3 py-4 sm:px-6">
        <StagePanel
          currentTrack={null}
          isPlaying={false}
          onTogglePlay={() => {}}
          activeVisual={defaultVisual}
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
        />
        <p className="text-sm text-[var(--muted)]">
          Default visual is set to <code>default_visualizer.mp4</code>. If the full player UI is missing,
          restore <code>src/App.tsx</code> from git history (previous good commit before the truncated push).
        </p>
      </main>
      <ShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
    </div>
  );
}
