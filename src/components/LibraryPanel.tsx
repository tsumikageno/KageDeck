import { useMemo, useRef, useState } from 'react';
import {
  FolderGit2,
  Download,
  FileUp,
  Pause,
  Play,
  RefreshCw,
  Search,
  Heart,
  Bookmark,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AudioTrack,
  LocalMediaPlaceholder,
  SavedGitHubRepo,
  TrackSource,
  VideoLoopItem,
} from '../types/media';
import { isSafeBackupMediaUrl } from '../utils/securityValidation';
import { getSourceLabel, SourceIcon } from './SourceIcon';
import { VideoThumbnail } from './VideoThumbnail';
import type { OfflineMediaDescriptor, OfflineMediaEntry } from '../utils/offlineMedia';

export type LibraryTab = 'all' | 'online' | 'favorites';

interface LibraryPanelProps {
  tracks: AudioTrack[];
  currentTrackId: string | null;
  isPlaying: boolean;
  favoriteIds: Set<string>;
  pinnedVideos: VideoLoopItem[];
  liveVisualIds?: Set<string>;
  localPlaceholders?: LocalMediaPlaceholder[];
  onDismissLocalPlaceholder?: (id: string) => void;
  onRelinkLocalFiles?: (files: FileList) => void;
  onOpenLocalFolderTab?: () => void;
  onTogglePinnedVideo: (item: VideoLoopItem) => void;
  onWatchPinnedVideo: (item: VideoLoopItem) => void;
  onImportLibraryBackup: (
    items: VideoLoopItem[],
    favoriteTracks: AudioTrack[],
    favoriteIds: string[],
    localPlaceholders?: LocalMediaPlaceholder[]
  ) => void;
  onSelectTrack: (track: AudioTrack) => void;
  onToggleFavorite: (trackId: string) => void;
  onRemoveTrack?: (trackId: string) => void;
  savedRepos: SavedGitHubRepo[];
  onQuickConnectRepo: (repoInput: string) => Promise<void>;
  onRefreshAllRepos: () => Promise<void>;
  onOpenConnectModal: () => void;
  onDropFiles: (files: FileList) => void;
  isSyncing: boolean;
  syncError: string | null;
  libraryRef: React.RefObject<HTMLDivElement | null>;
  offlineEntries: OfflineMediaEntry[];
  offlineBusyIds: ReadonlySet<string>;
  offlineProgressById: Record<string, number | null>;
  offlineStorageBytes: number;
  offlineError: string | null;
  onDownloadOffline: (item: OfflineMediaDescriptor) => void;
  onRemoveOffline: (item: Pick<OfflineMediaDescriptor, 'id' | 'url'>) => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function LibraryPanel({
  tracks,
  currentTrackId,
  isPlaying,
  favoriteIds,
  pinnedVideos,
  liveVisualIds,
  localPlaceholders = [],
  onDismissLocalPlaceholder,
  onRelinkLocalFiles,
  onOpenLocalFolderTab,
  onTogglePinnedVideo,
  onWatchPinnedVideo,
  onImportLibraryBackup,
  onSelectTrack,
  onToggleFavorite,
  onRemoveTrack,
  savedRepos,
  onQuickConnectRepo,
  onRefreshAllRepos,
  onOpenConnectModal,
  onDropFiles,
  isSyncing,
  syncError,
  libraryRef,
  offlineEntries,
  offlineBusyIds,
  offlineProgressById,
  offlineStorageBytes,
  offlineError,
  onDownloadOffline,
  onRemoveOffline,
}: LibraryPanelProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [selectedSource, setSelectedSource] = useState<'all' | TrackSource>('all');
  const [quickRepoInput, setQuickRepoInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [pinImportMessage, setPinImportMessage] = useState('');
  const [showOfflineManager, setShowOfflineManager] = useState(false);
  const [previewingVideoId, setPreviewingVideoId] = useState<string | null>(null);
  const pinFileInputRef = useRef<HTMLInputElement>(null);
  const relinkFileInputRef = useRef<HTMLInputElement>(null);

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const t of tracks) {
      if (t.album) set.add(t.album);
    }
    return Array.from(set).sort();
  }, [tracks]);

  const availableSources = useMemo(() => {
    const set = new Set<TrackSource>();
    for (const t of tracks) set.add(t.source);
    return Array.from(set);
  }, [tracks]);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tracks.filter((track) => {
      if (
        activeTab === 'online' &&
        track.source !== 'github' &&
        track.source !== 'gdrive' &&
        track.source !== 'radio' &&
        track.source !== 'cloud' &&
        track.source !== 'url'
      ) {
        return false;
      }
      if (activeTab === 'favorites' && !favoriteIds.has(track.id)) return false;
      if (selectedSource !== 'all' && track.source !== selectedSource) return false;
      if (selectedFolder !== 'all' && track.album !== selectedFolder) return false;
      if (!q) return true;
      return (
        track.title.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q) ||
        track.album.toLowerCase().includes(q) ||
        (track.path || '').toLowerCase().includes(q)
      );
    });
  }, [tracks, activeTab, searchQuery, selectedFolder, selectedSource, favoriteIds]);

  const handleExportPins = () => {
    const exportablePins = pinnedVideos.filter((item) =>
      isSafeBackupMediaUrl(item.url)
    );
    const favoriteTracks = tracks.filter((track) => favoriteIds.has(track.id));
    const exportableFavoriteTracks = favoriteTracks.filter((track) =>
      isSafeBackupMediaUrl(track.url, { allowHttp: track.source === 'radio' })
    );

    const exportedPlaceholders: LocalMediaPlaceholder[] = [];
    for (const track of favoriteTracks) {
      if (
        (track.source === 'local' || track.source === 'folder') &&
        !track.id.startsWith('dir:') &&
        !track.id.startsWith('dir-audio:')
      ) {
        exportedPlaceholders.push({
          id: track.id,
          mediaType: 'audio',
          title: track.title,
          source: track.source === 'folder' ? 'folder' : 'local',
          format: track.format,
          artist: track.artist,
          album: track.album,
          path: track.path,
          sizeBytes: track.sizeBytes,
        });
      }
    }
    for (const item of pinnedVideos) {
      if (
        (item.source === 'local' || item.source === 'folder') &&
        !item.id.startsWith('dir-vid:')
      ) {
        exportedPlaceholders.push({
          id: item.id,
          mediaType: 'video',
          title: item.title,
          source: item.source === 'folder' ? 'folder' : 'local',
          format: item.format,
          kind: item.kind,
          path: item.path,
          sizeBytes: item.sizeBytes,
        });
      }
    }

    // Preserve unresolved audio placeholders from an imported backup so a
    // re-export before re-linking keeps their file metadata. Merge by id and
    // prefer the live track metadata above when a favorite is already loaded.
    const exportedPlaceholderIds = new Set(exportedPlaceholders.map((p) => p.id));
    for (const placeholder of localPlaceholders) {
      if (placeholder.mediaType !== 'audio') continue;
      if (exportedPlaceholderIds.has(placeholder.id)) continue;
      exportedPlaceholders.push(placeholder);
      exportedPlaceholderIds.add(placeholder.id);
    }

    const backup = {
      app: 'KageDeck',
      type: 'library-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      favoriteIds: Array.from(favoriteIds),
      favoriteTracks: exportableFavoriteTracks,
      pinnedVideos: exportablePins,
      localPlaceholders: exportedPlaceholders,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `nook-library-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    const skippedTracks = favoriteTracks.length - exportableFavoriteTracks.length;
    const skippedPins = pinnedVideos.length - exportablePins.length;
    const localNote =
      exportedPlaceholders.length > 0
        ? ` Recorded ${exportedPlaceholders.length} device-local manifest entry(s) for re-linking on another device (raw local bytes are not included).`
        : skippedTracks + skippedPins > 0
        ? ` Skipped ${skippedTracks} audio and ${skippedPins} video item(s) with temporary or unsupported local URLs.`
        : '';
    setPinImportMessage(
      `Exported ${exportableFavoriteTracks.length} audio favorite(s) and ${exportablePins.length} pinned video(s).${localNote}`
    );
  };

  const handleImportPins = async (file?: File) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
        !('app' in parsed) || parsed.app !== 'KageDeck' || !('type' in parsed) ||
        !('version' in parsed)) {
        throw new Error('Choose a valid Nook library backup.');
      }
      const backup = parsed as {
        type: unknown;
        version: unknown;
        items?: unknown;
        pinnedVideos?: unknown;
        favoriteIds?: unknown;
        favoriteTracks?: unknown;
        localPlaceholders?: unknown;
      };
      const isLegacy = backup.type === 'pinned-watchlist' && backup.version === 1 && Array.isArray(backup.items);
      const isCurrent = backup.type === 'library-backup' && backup.version === 2 &&
        Array.isArray(backup.pinnedVideos) && Array.isArray(backup.favoriteIds) &&
        Array.isArray(backup.favoriteTracks);
      if (!isLegacy && !isCurrent) {
        throw new Error('Unsupported backup format. Choose a Nook library backup (version 2) or an older pins backup (version 1).');
      }
      const rawPins = (isLegacy ? backup.items : backup.pinnedVideos) as unknown[];
      const validItems = rawPins.filter((item): item is VideoLoopItem => {
        if (!item || typeof item !== 'object') return false;
        const candidate = item as Partial<VideoLoopItem>;
        if (
          typeof candidate.id !== 'string' || !candidate.id.trim() ||
          typeof candidate.title !== 'string' || !candidate.title.trim() ||
          typeof candidate.url !== 'string' || !candidate.url.trim() ||
          typeof candidate.format !== 'string' ||
          !['video', 'gif', 'backdrop'].includes(candidate.kind || '') ||
          !['github', 'gdrive', 'folder', 'cloud', 'local', 'url'].includes(candidate.source || '')
        ) return false;
        return isSafeBackupMediaUrl(candidate.url);
      });
      const validFavoriteIds = isCurrent
        ? (backup.favoriteIds as unknown[]).filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        : [];
      const validFavoriteTracks: AudioTrack[] = isCurrent
        ? (backup.favoriteTracks as unknown[]).flatMap((track): AudioTrack[] => {
            if (!track || typeof track !== 'object') return [];
            const candidate = track as Partial<AudioTrack>;
            if (
              typeof candidate.id !== 'string' || !candidate.id.trim() ||
              typeof candidate.title !== 'string' || !candidate.title.trim() ||
              typeof candidate.artist !== 'string' || typeof candidate.album !== 'string' ||
              typeof candidate.url !== 'string' || !candidate.url.trim() ||
              typeof candidate.format !== 'string' ||
              !['github', 'gdrive', 'folder', 'radio', 'cloud', 'local', 'url'].includes(candidate.source || '')
            ) return [];
            if (!isSafeBackupMediaUrl(candidate.url, { allowHttp: candidate.source === 'radio' })) {
              return [];
            }
            // Build a validated track, omitting optional metadata of the wrong
            // type so a later `.toLowerCase()` on a search field never sees a
            // non-string (e.g. a numeric `path`).
            return [{
              id: candidate.id,
              title: candidate.title,
              artist: candidate.artist,
              album: candidate.album,
              url: candidate.url,
              source: candidate.source as TrackSource,
              format: candidate.format,
              ...(typeof candidate.path === 'string' ? { path: candidate.path } : {}),
              ...(typeof candidate.cloudProvider === 'string' ? { cloudProvider: candidate.cloudProvider as AudioTrack['cloudProvider'] } : {}),
              ...(typeof candidate.sizeBytes === 'number' ? { sizeBytes: candidate.sizeBytes } : {}),
              ...(typeof candidate.repoId === 'string' ? { repoId: candidate.repoId } : {}),
              ...(typeof candidate.repoSlug === 'string' ? { repoSlug: candidate.repoSlug } : {}),
              ...(typeof candidate.branch === 'string' ? { branch: candidate.branch } : {}),
              ...(typeof candidate.isPrivateRepo === 'boolean' ? { isPrivateRepo: candidate.isPrivateRepo } : {}),
              ...(typeof candidate.driveFileId === 'string' ? { driveFileId: candidate.driveFileId } : {}),
              ...(typeof candidate.isLiveStream === 'boolean' ? { isLiveStream: candidate.isLiveStream } : {}),
              ...(typeof candidate.durationSec === 'number' ? { durationSec: candidate.durationSec } : {}),
            }];
          })
        : [];
      const validPlaceholders = isCurrent && Array.isArray(backup.localPlaceholders)
        ? backup.localPlaceholders.filter((entry): entry is LocalMediaPlaceholder => {
            if (!entry || typeof entry !== 'object') return false;
            const candidate = entry as Partial<LocalMediaPlaceholder>;
            return (
              typeof candidate.id === 'string' && candidate.id.trim().length > 0 &&
              typeof candidate.title === 'string' && candidate.title.trim().length > 0 &&
              typeof candidate.format === 'string' && candidate.format.trim().length > 0 &&
              (candidate.mediaType === 'audio' || candidate.mediaType === 'video') &&
              (candidate.source === 'local' || candidate.source === 'folder')
            );
          })
        : [];
      if (
        validItems.length === 0 &&
        validFavoriteTracks.length === 0 &&
        validFavoriteIds.length === 0 &&
        validPlaceholders.length === 0 &&
        rawPins.length > 0
      ) {
        throw new Error('No restorable library items were found in that file.');
      }
      onImportLibraryBackup(validItems, validFavoriteTracks, validFavoriteIds, validPlaceholders);
      const skippedPins = rawPins.length - validItems.length;
      const rawTracks = isCurrent ? (backup.favoriteTracks as unknown[]).length : 0;
      const skippedTracks = rawTracks - validFavoriteTracks.length;
      const placeholderNote =
        validPlaceholders.length > 0
          ? ` Found ${validPlaceholders.length} device-local file(s) needing re-link in Saved.`
          : '';
      const skippedNote =
        skippedPins + skippedTracks > 0
          ? ` Skipped ${skippedTracks} audio and ${skippedPins} video item(s) that were invalid or device-local URLs.`
          : '';
      setPinImportMessage(
        `Restored ${validFavoriteTracks.length} audio favorite(s), ${validItems.length} pinned video(s), and ${validFavoriteIds.length} favorite tag(s).${placeholderNote}${skippedNote}`
      );
    } catch (error) {
      setPinImportMessage(error instanceof Error ? error.message : 'Could not import that JSON file.');
    } finally {
      if (pinFileInputRef.current) pinFileInputRef.current.value = '';
    }
  };

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = quickRepoInput.trim();
    if (!val) return;
    await onQuickConnectRepo(val);
    setQuickRepoInput('');
    setActiveTab('online');
  };

  return (
    <aside
      ref={libraryRef}
      id="library"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
      className={`relative flex flex-col rounded-xl border bg-[var(--card)] transition-colors ${
        isDragging ? 'border-[var(--pink)] bg-[var(--rose)]/10' : 'border-[var(--border)]'
      }`}
    >
      {/* Quick GitHub Connect Bar */}
      <div className="border-b border-[var(--border)] p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[var(--text)]">
            Track Queue &amp; GitHub Library
          </h2>
          <div className="flex items-center gap-1.5">
            {savedRepos.length > 0 && (
              <button
                type="button"
                onClick={onRefreshAllRepos}
                disabled={isSyncing}
                aria-label="Refresh connected GitHub repositories"
                title="Refresh connected GitHub repositories"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenConnectModal}
              className="min-h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--text)]/85 transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] whitespace-nowrap cursor-pointer"
            >
              All Sources
            </button>
          </div>
        </div>

        <form onSubmit={handleQuickSubmit} className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <FolderGit2 className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={quickRepoInput}
              onChange={(e) => setQuickRepoInput(e.target.value)}
              placeholder="owner/repo or github.com/user/music-repo"
              aria-label="GitHub repository path"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 pr-3 pl-8 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isSyncing || !quickRepoInput.trim()}
            className="rounded-lg bg-[var(--pink)] px-3 py-2 text-xs font-semibold text-black transition-colors hover:bg-[var(--rose)] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSyncing ? 'Loading' : 'Load'}
          </button>
          <button
            type="button"
            onClick={handleExportPins}
            disabled={pinnedVideos.length === 0 && favoriteIds.size === 0}
            title="Export audio favorites and Watch Later pins as a Nook JSON backup"
            aria-label="Export full Nook library backup"
            className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2 text-[var(--muted)] transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => pinFileInputRef.current?.click()}
            title="Import a Nook library or older pins backup"
            aria-label="Import Nook library backup"
            className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2 text-[var(--muted)] transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] cursor-pointer"
          >
            <FileUp className="h-4 w-4" />
          </button>
          <input
            ref={pinFileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(event) => void handleImportPins(event.target.files?.[0])}
          />
        </form>

        {syncError && (
          <p role="alert" className="mt-2 text-xs text-red-400">{syncError}</p>
        )}

        {savedRepos.length > 0 && (
          <p className="mt-2 truncate font-mono nook-type-label text-[var(--muted)]">
            Synced: {savedRepos.map((r) => `${r.owner}/${r.repo}`).join(' · ')}
          </p>
        )}

        {pinImportMessage && (
          <p role="status" className="mt-2 rounded-md border border-[var(--border)] bg-[var(--bg)]/70 px-2.5 py-1.5 nook-type-label text-[var(--muted)]">
            {pinImportMessage}
          </p>
        )}
      </div>

      <section className="border-b border-[var(--border)] px-4 py-3">
        <button
          type="button"
          onClick={() => setShowOfflineManager((value) => !value)}
          aria-expanded={showOfflineManager}
          aria-label={`Offline downloads, ${offlineEntries.length} saved`}
          title="Offline downloads"
          className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Download className="h-4 w-4 shrink-0 text-[var(--pink)]" />
          </span>
          <span className="shrink-0 font-mono nook-type-caption text-[var(--muted)]">
            {(offlineStorageBytes / (1024 * 1024)).toFixed(1)} MB
          </span>
        </button>
        {offlineError && (
          <p role="alert" className="mt-2 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 nook-type-label text-red-300">
            {offlineError}
          </p>
        )}
        {showOfflineManager && (
          <div className="mt-3 space-y-1.5">
            {offlineEntries.length === 0 ? (
              <p className="rounded-md bg-[var(--bg)] px-3 py-2 nook-type-label text-[var(--muted)]">
                Nothing downloaded yet. Save built-in albums or ambient scenes to use them offline.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {offlineEntries.map((entry) => (
                  <li key={entry.url} className="flex items-center gap-2 rounded-md bg-[var(--bg)] px-2.5 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[var(--text)]">{entry.title}</p>
                      <p className="mt-0.5 font-mono nook-type-caption text-[var(--muted)]">
                        {entry.kind === 'audio' ? 'Audio' : entry.kind === 'scene' ? 'Ambient scene' : 'Visual'} · {(entry.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveOffline(entry)}
                      disabled={offlineBusyIds.has(entry.id)}
                      title={`Remove ${entry.title} from offline storage`}
                      aria-label={`Remove ${entry.title} from offline storage`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--muted)] transition-colors hover:bg-red-500/15 hover:text-red-300 disabled:opacity-40 cursor-pointer"
                    >
                      {offlineBusyIds.has(entry.id) ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="nook-type-caption leading-relaxed text-[var(--muted)]">
              Downloads are stored on this device only. Removing one never deletes the original media.
            </p>
          </div>
        )}
      </section>

      {/* Filter Tabs & Search */}
      <div className="space-y-2.5 border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1">
          {(
            [
              { id: 'all', label: `All (${tracks.length})` },
              {
                id: 'online',
                label: `Cloud (${tracks.filter((t) => t.source === 'github' || t.source === 'gdrive' || t.source === 'radio' || t.source === 'cloud' || t.source === 'url').length})`,
              },
              { id: 'favorites', label: `Saved (${favoriteIds.size + pinnedVideos.length})` },
            ] as Array<{ id: LibraryTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[var(--card)] text-[var(--pink)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[140px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter tracks..."
              aria-label="Filter tracks"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-1.5 pr-3 pl-8 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
            />
          </div>

          {availableSources.length > 1 && (
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value as 'all' | TrackSource)}
              aria-label="Filter by source"
              className="max-w-[125px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs text-[var(--text)] focus:border-[var(--rose)] focus:outline-none"
            >
              <option value="all">All Sources</option>
              {availableSources.map((src) => (
                <option key={src} value={src}>
                  {getSourceLabel(src)}
                </option>
              ))}
            </select>
          )}

          {folders.length > 1 && (
            <select
              value={selectedFolder}
              onChange={(e) => setSelectedFolder(e.target.value)}
              aria-label="Filter by folder or album"
              className="max-w-[125px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs text-[var(--text)] focus:border-[var(--rose)] focus:outline-none"
            >
              <option value="all">All Folders</option>
              {folders.map((folderName) => (
                <option key={folderName} value={folderName}>
                  {folderName}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Track List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 lg:max-h-[540px]">
        {isSyncing && tracks.length === 0 ? (
          <div className="space-y-2 p-2">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-12 animate-pulse rounded-lg border border-[var(--border)] bg-[var(--bg)]/60"
              />
            ))}
          </div>
        ) : filteredTracks.length === 0 && activeTab !== 'favorites' ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-[var(--text)]">
              {tracks.length === 0
                ? 'No audio tracks loaded yet'
                : activeTab === 'online'
                ? 'No cloud or radio tracks loaded yet'
                : 'No matching tracks'}
            </p>
            <p className="mt-1 max-w-xs text-xs text-[var(--muted)]">
              {tracks.length === 0
                ? 'Drop audio files here, place tracks in media/audio, or add a cloud or radio source.'
                : activeTab === 'online'
                ? 'Connect GitHub, Google Drive, Dropbox / R2 / S3, or tune into a live radio stream.'
                : 'Clear your search filter or drop local audio files here.'}
            </p>
            {(activeTab === 'online' || tracks.length === 0) && (
              <button
                type="button"
                onClick={onOpenConnectModal}
                className="mt-4 rounded-lg bg-[var(--pink)] px-3.5 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] cursor-pointer"
              >
                Add Sources
              </button>
            )}
          </div>
        ) : (
          <>
          <ul className="space-y-0.5">
            {filteredTracks.map((track, idx) => {
              const isCurrent = track.id === currentTrackId;
              const isFav = favoriteIds.has(track.id);
              const sizeLabel = formatBytes(track.sizeBytes);
              const canDownloadOffline =
                track.source === 'local' &&
                track.id.startsWith('dir-audio:') &&
                track.url.length > 0;
              const offlineEntry = offlineEntries.find((entry) => entry.url === track.url);
              const isOfflineBusy = offlineBusyIds.has(track.id);

              return (
                <li
                  key={track.id}
                  className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                    isCurrent
                      ? 'bg-[var(--bg)] text-[var(--text)]'
                      : 'text-[var(--text)]/85 hover:bg-black/50 hover:text-[var(--text)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTrack(track)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-black/70 font-mono nook-type-label tabular-nums text-[var(--muted)]">
                      {isCurrent && isPlaying ? (
                        <Pause className="h-3.5 w-3.5 text-[var(--pink)]" />
                      ) : isCurrent ? (
                        <Play className="h-3.5 w-3.5 translate-x-[1px] text-[var(--pink)]" />
                      ) : (
                        <>
                          <span className="group-hover:hidden">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <Play className="hidden h-3.5 w-3.5 translate-x-[1px] text-[var(--text)] group-hover:block" />
                        </>
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-xs font-medium ${
                          isCurrent ? 'text-[var(--pink)]' : 'text-[var(--text)]'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 truncate nook-type-label text-[var(--muted)]">
                        <SourceIcon
                          source={track.source}
                          cloudProvider={track.cloudProvider}
                          className="h-3 w-3"
                        />
                        <span className="truncate">{track.album}</span><span className="rounded border border-[var(--border)] px-1 py-0.5 nook-type-micro uppercase tracking-wide text-[var(--pink)]">{getSourceLabel(track.source)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono shrink-0">{track.format}</span>
                        {sizeLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums shrink-0">{sizeLabel}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {canDownloadOffline && (
                      <button
                        type="button"
                        onClick={() => offlineEntry
                          ? onRemoveOffline(offlineEntry)
                          : onDownloadOffline({ id: track.id, title: track.title, url: track.url, kind: 'audio' })}
                        disabled={isOfflineBusy}
                        title={isOfflineBusy ? (offlineProgressById[track.id] === null ? 'Saving offline…' : `Downloading ${offlineProgressById[track.id] ?? 0}%`) : offlineEntry ? 'Remove offline download' : 'Download for offline'}
                        aria-label={offlineEntry ? `Remove ${track.title} from offline storage` : `Download ${track.title} for offline use`}
                        aria-pressed={Boolean(offlineEntry)}
                        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors disabled:opacity-40 cursor-pointer ${offlineEntry ? 'text-[var(--pink)] hover:text-red-300' : 'text-[var(--muted)] hover:text-[var(--pink)]'}`}
                      >
                        {isOfflineBusy ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : offlineEntry ? (
                          <Trash2 className="h-3.5 w-3.5" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(track.id)}
                      aria-label={isFav ? `Remove ${track.title} from saved` : `Save ${track.title}`}
                      aria-pressed={isFav}
                      className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
                        isFav
                          ? 'text-[var(--rose)] hover:text-[var(--pink)]'
                          : 'text-[var(--muted)] opacity-75 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 hover:text-[var(--text)]'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                    </button>

                    {onRemoveTrack &&
                      !track.id.startsWith('dir:') &&
                      !track.id.startsWith('dir-audio:') &&
                      !track.repoId && (
                        <button
                          type="button"
                          onClick={() => onRemoveTrack(track.id)}
                          title="Remove from Nook"
                          aria-label={`Remove ${track.title} from Nook`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--muted)] opacity-75 transition-colors sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                  </div>
                </li>
              );
            })}
          </ul>
          {activeTab === 'favorites' && (
            <section className="mt-4 space-y-4 border-t border-[var(--border)] pt-3">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2 px-2">
                  <h3 className="text-xs font-semibold text-[var(--text)]">Pinned to Watch Later</h3>
                </div>
                {pinnedVideos.length > 0 ? (
                  <ul className="space-y-1">
                    {pinnedVideos.map((item) => {
                      const isDeviceLocalPin =
                        (item.source === 'local' || item.source === 'folder') &&
                        !item.id.startsWith('dir-vid:');
                      const needsRelink =
                        isDeviceLocalPin &&
                        (!item.url || item.url.startsWith('blob:')) &&
                        (!liveVisualIds || !liveVisualIds.has(item.id));
                      const requiresAuthThumbnail =
                        item.source === 'gdrive' || Boolean(item.isPrivateRepo);
                      const canCaptureThumbnail =
                        !requiresAuthThumbnail &&
                        !item.isLiveStream &&
                        !item.url.toLowerCase().includes('.m3u8') &&
                        !needsRelink &&
                        Boolean(item.url);
                      const canPreview =
                        Boolean(item.url) &&
                        !needsRelink &&
                        !requiresAuthThumbnail &&
                        !item.isLiveStream &&
                        !item.url.toLowerCase().includes('.m3u8');
                      const isPreviewing = previewingVideoId === item.id;
                      const isImagePreview = item.kind === 'gif' || item.kind === 'backdrop';
                      return (
                        <li key={item.id} className="group flex flex-wrap items-center gap-2 rounded-lg bg-[var(--bg)] px-2.5 py-2">
                          <span className="block h-11 w-[4.5rem] shrink-0 overflow-hidden rounded-md border border-[var(--border)]">
                            <VideoThumbnail
                              src={item.url}
                              posterUrl={item.posterUrl}
                              alt=""
                              allowFrameCapture={canCaptureThumbnail}
                              isImage={isImagePreview}
                            />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium text-[var(--text)]">{item.title}</span>
                            <span className="block nook-type-label text-[var(--muted)]">
                              {item.videoCategory === 'tv'
                                ? 'Live TV channel'
                                : item.videoCategory === 'movie'
                                ? 'Archive video'
                                : 'Visualizer video / scene'}
                              {needsRelink ? ' · Needs re-link on this device' : isDeviceLocalPin ? ' · Device-local' : ''}
                            </span>
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setPreviewingVideoId(isPreviewing ? null : item.id)}
                              disabled={!canPreview}
                              title={canPreview ? (isPreviewing ? 'Close preview' : `Preview ${item.title}`) : 'Preview unavailable for this source'}
                              aria-label={isPreviewing ? `Close preview of ${item.title}` : `Preview ${item.title}`}
                              aria-expanded={isPreviewing}
                              className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[var(--border)] px-2 nook-type-caption font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                            >
                              {isPreviewing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                              {isPreviewing ? 'Close' : 'Preview'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewingVideoId(null);
                                onWatchPinnedVideo(item);
                              }}
                              title={`Add ${item.title} to Stage`}
                              aria-label={`Add ${item.title} to Stage`}
                              className="inline-flex min-h-8 items-center gap-1 rounded-md bg-[var(--pink)] px-2 nook-type-caption font-semibold text-black transition-colors hover:bg-[var(--rose)] cursor-pointer"
                            >
                              <Play className="h-3 w-3" />
                              Add to Stage
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onTogglePinnedVideo(item);
                                if (isPreviewing) setPreviewingVideoId(null);
                              }}
                              title={`Unpin ${item.title}`}
                              aria-label={`Unpin ${item.title}`}
                              aria-pressed={true}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--pink)] transition-colors hover:text-[var(--rose)] cursor-pointer"
                            >
                              <Bookmark className="h-3.5 w-3.5 fill-current" />
                            </button>
                          </div>
                          {isPreviewing && (
                            <div className="w-full overflow-hidden rounded-lg border border-[var(--border)] bg-black">
                              {isImagePreview ? (
                                <img src={item.url} alt={item.title} className="max-h-64 w-full object-contain" />
                              ) : (
                                <video
                                  key={item.id}
                                  src={item.url}
                                  poster={item.posterUrl}
                                  controls
                                  autoPlay
                                  muted
                                  playsInline
                                  preload="metadata"
                                  aria-label={`Preview of ${item.title}`}
                                  className="max-h-64 w-full bg-black"
                                />
                              )}
                              <p className="px-2.5 py-1.5 nook-type-caption text-[var(--muted)]">
                                Preview only · Your Stage and music stay unchanged.
                              </p>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="px-2 py-2 nook-type-label text-[var(--muted)]">
                    No pinned videos yet. Pin a TV channel, Archive pick, or visualizer scene to save it here.
                  </p>
                )}
              </div>

              {localPlaceholders.length > 0 && (
                <div className="border-t border-[var(--border)] pt-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[var(--text)]">
                        Device-local media to re-link ({localPlaceholders.length})
                      </h3>
                      <p className="nook-type-label text-[var(--muted)]">
                        Imported from a backup. Reselect matching files or folders on this device to restore playback.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {onRelinkLocalFiles && (
                        <>
                          <button
                            type="button"
                            onClick={() => relinkFileInputRef.current?.click()}
                            className="min-h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 nook-type-label font-medium text-[var(--pink)] hover:border-[var(--rose)] cursor-pointer"
                          >
                            Re-link Files
                          </button>
                          <input
                            ref={relinkFileInputRef}
                            type="file"
                            multiple
                            accept="audio/*,video/*,image/gif,.gif"
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files && e.target.files.length > 0) {
                                onRelinkLocalFiles(e.target.files);
                              }
                              e.target.value = '';
                            }}
                          />
                        </>
                      )}
                      {onOpenLocalFolderTab && (
                        <button
                          type="button"
                          onClick={onOpenLocalFolderTab}
                          className="min-h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 nook-type-label font-medium text-[var(--text)] hover:border-[var(--rose)] cursor-pointer"
                        >
                          Sync Folder
                        </button>
                      )}
                    </div>
                  </div>
                  <ul className="space-y-1">
                    {localPlaceholders.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg)] px-2.5 py-2">
                        <div className="min-w-0">
                          <span className="block truncate text-xs font-medium text-[var(--text)]">{item.title}</span>
                          <span className="block truncate font-mono nook-type-caption text-[var(--muted)]">
                            {item.mediaType === 'audio' ? 'Audio' : 'Visual'} · {item.source === 'folder' ? 'Local Folder' : 'Local File'} · {item.format}
                            {item.path ? ` · ${item.path}` : ''}
                          </span>
                        </div>
                        {onDismissLocalPlaceholder && (
                          <button
                            type="button"
                            onClick={() => onDismissLocalPlaceholder(item.id)}
                            aria-label={`Dismiss placeholder for ${item.title}`}
                            title="Dismiss placeholder"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--muted)] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
          </>
        )}
      </div>

      {/* Drop Hint Footer */}
      <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-2.5 nook-type-label text-[var(--muted)]">
        <span className="flex items-center gap-1.5">
          <Upload className="h-3 w-3 text-[var(--muted)]" />
          <span>Drag &amp; drop audio or MP4 loops anywhere here</span>
        </span>
        <span className="font-mono tabular-nums">{filteredTracks.length} listed</span>
      </div>
    </aside>
  );
}
