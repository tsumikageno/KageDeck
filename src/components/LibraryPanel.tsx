import { useMemo, useRef, useState } from 'react';
import {
  FolderGit2,
  Download,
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
  QuickPreviewMedia,
  VideoLoopItem,
} from '../types/media';
import { canQuickPreviewTrack, canQuickPreviewVisual } from '../utils/quickPreview';
import { LibraryBackupControls } from './LibraryBackupControls';
import { getSourceLabel, SourceIcon } from './SourceIcon';
import { PageHeader } from './PageHeader';
import { VideoThumbnail } from './VideoThumbnail';
import type { OfflineMediaDescriptor, OfflineMediaEntry } from '../utils/offlineMedia';

export type LibraryTab = 'all' | 'online' | 'favorites' | 'offline';

interface LibraryPanelProps {
  tracks: AudioTrack[];
  currentTrackId: string | null;
  isPlaying: boolean;
  quickPreview: QuickPreviewMedia | null;
  onQuickPreview: (media: QuickPreviewMedia) => void;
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
  quickPreview,
  onQuickPreview,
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
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [selectedSource, setSelectedSource] = useState<'all' | TrackSource>('all');
  const [quickRepoInput, setQuickRepoInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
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
      if (activeTab === 'offline') return false;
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
      if ((activeTab === 'favorites' || favoritesOnly) && !favoriteIds.has(track.id)) return false;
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
  }, [tracks, activeTab, favoritesOnly, searchQuery, selectedFolder, selectedSource, favoriteIds]);

  const filteredOfflineEntries = useMemo(() => {
    if (!favoritesOnly) return offlineEntries;

    const favoriteTrackUrls = new Set(
      tracks.filter((track) => favoriteIds.has(track.id)).map((track) => track.url)
    );
    const pinnedVideoRefs = new Set(
      pinnedVideos.flatMap((item) => [item.id, item.url])
    );

    return offlineEntries.filter((entry) =>
      entry.kind === 'audio'
        ? favoriteIds.has(entry.id) || favoriteTrackUrls.has(entry.url)
        : pinnedVideoRefs.has(entry.id) || pinnedVideoRefs.has(entry.url)
    );
  }, [offlineEntries, favoritesOnly, tracks, favoriteIds, pinnedVideos]);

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
      className={`relative flex flex-col transition-colors ${
        isDragging ? 'rounded-xl border border-[var(--pink)] bg-[var(--rose)]/10' : ''
      }`}
    >
      <PageHeader
        eyebrow="Your collection"
        title="Library"
        description="Browse your music, saved favorites, and offline media."
        actions={
          <>
            {savedRepos.length > 0 && (
              <button
                type="button"
                onClick={onRefreshAllRepos}
                disabled={isSyncing}
                aria-label="Refresh connected GitHub repositories"
                title="Refresh connected GitHub repositories"
                className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenConnectModal}
              className="min-h-9 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-xs font-medium text-[var(--text)]/85 transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] whitespace-nowrap cursor-pointer"
            >
              All Sources
            </button>
          </>
        }
      />

      {/* Quick GitHub Connect Bar */}
      <div className="mb-4 border-b border-[var(--border)] pb-4">
        <form onSubmit={handleQuickSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <FolderGit2 className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              id="library-github-repository"
              name="library-github-repository"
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
          <LibraryBackupControls
            tracks={tracks}
            favoriteIds={favoriteIds}
            pinnedVideos={pinnedVideos}
            localPlaceholders={localPlaceholders}
            onImportLibraryBackup={onImportLibraryBackup}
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

      </div>

      {/* Filter Tabs & Search */}
      <div className="space-y-2.5 border-b border-[var(--border)] px-4 py-3">
        <div
          role="group"
          aria-label="Library views"
          className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1"
        >
          {(
            [
              { id: 'all', label: `All (${tracks.length})` },
              {
                id: 'online',
                label: `Cloud (${tracks.filter((t) => t.source === 'github' || t.source === 'gdrive' || t.source === 'radio' || t.source === 'cloud' || t.source === 'url').length})`,
              },
              { id: 'favorites', label: `Saved (${favoriteIds.size + pinnedVideos.length})` },
              { id: 'offline', label: `Offline (${offlineEntries.length})` },
            ] as Array<{ id: LibraryTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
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

        {offlineError && (
          <p role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 nook-type-label text-red-300">
            {offlineError}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {activeTab !== 'offline' && (
            <>
              <div className="relative min-w-[140px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="library-track-search"
                  name="library-track-search"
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
                  id="library-source-filter"
                  name="library-source-filter"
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
                  id="library-folder-filter"
                  name="library-folder-filter"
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
            </>
          )}

          <button
            type="button"
            onClick={() => setFavoritesOnly((value) => !value)}
            disabled={activeTab === 'favorites'}
            aria-label="Show favorites only"
            aria-pressed={activeTab === 'favorites' || favoritesOnly}
            title={activeTab === 'favorites' ? 'Saved view already shows favorites' : 'Show favorites only'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed cursor-pointer ${
              activeTab === 'favorites' || favoritesOnly
                ? 'border-[var(--rose)] bg-[var(--rose)]/10 text-[var(--pink)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--rose)]/60 hover:text-[var(--pink)]'
            }`}
          >
            <Heart
              className="h-3.5 w-3.5"
              fill={activeTab === 'favorites' || favoritesOnly ? 'currentColor' : 'none'}
            />
            Favorites only
          </button>
        </div>
      </div>

      {/* Track List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 lg:max-h-[540px]">
        {activeTab === 'offline' ? (
          <section aria-labelledby="offline-downloads-title" className="space-y-3 p-2">
            <header className="flex items-start justify-between gap-3">
              <div>
                <h3 id="offline-downloads-title" className="text-sm font-semibold text-[var(--text)]">
                  Offline Downloads
                </h3>
                <p className="mt-1 nook-type-label text-[var(--muted)]">
                  Stored on this device · {(offlineStorageBytes / (1024 * 1024)).toFixed(1)} MB used
                </p>
              </div>
              <Download className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pink)]" aria-hidden="true" />
            </header>
            {offlineEntries.length === 0 ? (
              <p className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-3 nook-type-label text-[var(--muted)]">
                Nothing downloaded yet. Use a Download action on built-in tracks or ambient scenes to make them available offline.
              </p>
            ) : filteredOfflineEntries.length === 0 ? (
              <p className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-3 nook-type-label text-[var(--muted)]">
                No saved favorites are downloaded on this device yet.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {filteredOfflineEntries.map((entry) => (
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
              Removing a download never deletes the original media.
            </p>
          </section>
        ) : isSyncing && tracks.length === 0 ? (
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
                : favoritesOnly
                ? 'No favorite tracks in this view'
                : activeTab === 'online'
                ? 'No cloud or radio tracks loaded yet'
                : 'No matching tracks'}
            </p>
            <p className="mt-1 max-w-xs text-xs text-[var(--muted)]">
              {tracks.length === 0
                ? 'Drop audio files here, place tracks in media/audio, or add a cloud or radio source.'
                : favoritesOnly
                ? 'Use the heart on a track to add it to Saved, or turn off Favorites only.'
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
              const canPreview = canQuickPreviewTrack(track);
              const isPreviewing =
                quickPreview?.kind === 'audio' && quickPreview.track.id === track.id;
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
                    {canPreview && (
                      <button
                        type="button"
                        onClick={() => onQuickPreview({ kind: 'audio', track })}
                        aria-label={isPreviewing ? `Stop preview of ${track.title}` : `Preview ${track.title}`}
                        aria-pressed={isPreviewing}
                        title={isPreviewing ? 'Stop preview' : `Preview ${track.title}`}
                        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
                          isPreviewing ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-[var(--pink)]'
                        }`}
                      >
                        {isPreviewing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </button>
                    )}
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
                        !needsRelink &&
                        !requiresAuthThumbnail &&
                        canQuickPreviewVisual(item);
                      const isPreviewing =
                        quickPreview?.kind === 'visual' &&
                        quickPreview.item.id === item.id;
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
                              onClick={() => onQuickPreview({ kind: 'visual', item })}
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
                              onClick={() => onTogglePinnedVideo(item)}
                              title={`Unpin ${item.title}`}
                              aria-label={`Unpin ${item.title}`}
                              aria-pressed={true}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--pink)] transition-colors hover:text-[var(--rose)] cursor-pointer"
                            >
                              <Bookmark className="h-3.5 w-3.5 fill-current" />
                            </button>
                          </div>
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
                            id="relink-local-media-files"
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
        <span className="font-mono tabular-nums">
          {activeTab === 'offline' ? filteredOfflineEntries.length : filteredTracks.length} listed
        </span>
      </div>
    </aside>
  );
}
