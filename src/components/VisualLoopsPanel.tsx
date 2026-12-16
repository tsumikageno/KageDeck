import { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, Download, Film, Pause, Play, Plus, RefreshCw, Search, Sparkles, Trash2, Upload } from 'lucide-react';
import type { QuickPreviewMedia, VideoLoopItem } from '../types/media';
import { getSourceLabel, SourceIcon } from './SourceIcon';
import type { OfflineMediaDescriptor, OfflineMediaEntry } from '../utils/offlineMedia';
import { canQuickPreviewVisual } from '../utils/quickPreview';

interface VisualLoopsPanelProps {
  visualLoops: VideoLoopItem[];
  ambientScenes: VideoLoopItem[];
  activeVisual: VideoLoopItem;
  quickPreview: QuickPreviewMedia | null;
  onQuickPreview: (media: QuickPreviewMedia) => void;
  onSelectVisual: (item: VideoLoopItem) => void;
  onSelectDefaultVisual: () => void;
  onAddVideoUrl: (url: string, title?: string) => void;
  onUploadLocalVideo: (file: File) => void;
  onDeleteCustomVisual: (id: string) => void;
  pinnedVideoIds: Set<string>;
  onTogglePinnedVideo: (item: VideoLoopItem) => void;
  offlineEntries: OfflineMediaEntry[];
  offlineBusyIds: ReadonlySet<string>;
  offlineProgressById: Record<string, number | null>;
  onDownloadOffline: (item: OfflineMediaDescriptor) => void;
  onRemoveOffline: (item: Pick<OfflineMediaDescriptor, 'id' | 'url'>) => void;
}

function LazyVideoThumbnail({ src }: { src: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (shouldLoad || typeof IntersectionObserver === 'undefined') return;
    const node = containerRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -160px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldLoad]);

  return (
    <div ref={containerRef} className="h-full w-full bg-black">
      {shouldLoad ? (
        <video
          src={src}
          muted
          aria-hidden="true"
          playsInline
          preload="metadata"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--card)] to-black">
          <Film className="h-5 w-5 text-[var(--muted)]/70" />
        </div>
      )}
    </div>
  );
}

export function VisualLoopsPanel({
  visualLoops,
  ambientScenes,
  activeVisual,
  quickPreview,
  onQuickPreview,
  onSelectVisual,
  onSelectDefaultVisual,
  onAddVideoUrl,
  onUploadLocalVideo,
  onDeleteCustomVisual,
  pinnedVideoIds,
  onTogglePinnedVideo,
  offlineEntries,
  offlineBusyIds,
  offlineProgressById,
  onDownloadOffline,
  onRemoveOffline,
}: VisualLoopsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showUrlForm, setShowUrlForm] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoTitleInput, setVideoTitleInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [assetFilter, setAssetFilter] = useState<'all' | 'visualizer' | 'tv' | 'archive' | 'gif'>('all');

  const filteredVisualLoops = visualLoops.filter((item) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch = !query || [
      item.title,
      item.format,
      item.repoSlug || '',
      getSourceLabel(item.source, item.cloudProvider),
      item.videoCategory || '',
    ].some((value) => value.toLowerCase().includes(query));
    const matchesType = assetFilter === 'all'
      || (assetFilter === 'visualizer' && (!item.videoCategory || item.videoCategory === 'loop'))
      || (assetFilter === 'tv' && item.videoCategory === 'tv')
      || (assetFilter === 'archive' && item.videoCategory === 'movie')
      || (assetFilter === 'gif' && item.kind === 'gif');
    return matchesSearch && matchesType;
  });

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = videoUrlInput.trim();
    if (!trimmed) return;
    setUrlError(null);
    try {
      onAddVideoUrl(trimmed, videoTitleInput.trim() || undefined);
      setVideoUrlInput('');
      setVideoTitleInput('');
      setShowUrlForm(false);
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : 'Enter a valid HTTPS video or GIF URL.');
    }
  };

  return (
    <div
      className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text)]">
            Stage Visuals &amp; Video Library
          </h2>
          <p className="mt-0.5 max-w-2xl text-xs text-[var(--muted)]">
            Browse the media used on Stage: looping visualizer backgrounds, Live TV channels, Archive films, and animated GIFs. Search by title or source, then filter by asset type. Add your own MP4, WebM, or GIF from a URL or upload.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <button
            type="button"
            onClick={() => {
              setUrlError(null);
              setShowUrlForm((v) => !v);
            }}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Video / GIF URL</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Video / GIF</span>
          </button>

          <input
            id="visual-loop-file"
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
          className="mt-3 space-y-2 border-t border-[var(--border)] pt-3"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              id="visual-loop-url"
              name="visual-loop-url"
              type="url"
              required
              value={videoUrlInput}
              onChange={(e) => {
                setVideoUrlInput(e.target.value);
                if (urlError) setUrlError(null);
              }}
              aria-label="Video or GIF URL"
              placeholder="https://raw.githubusercontent.com/user/repo/main/loop.mp4"
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
            />
            <input
              id="visual-loop-title"
              name="visual-loop-title"
              type="text"
              value={videoTitleInput}
              onChange={(e) => setVideoTitleInput(e.target.value)}
              aria-label="Optional loop title"
              placeholder="Optional title"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none sm:w-44"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="min-h-9 rounded-lg bg-[var(--pink)] px-3.5 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] whitespace-nowrap cursor-pointer"
              >
                Save Loop
              </button>
              <button
                type="button"
                onClick={() => {
                  setUrlError(null);
                  setShowUrlForm(false);
                }}
                className="min-h-9 rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
          {urlError && (
            <p role="alert" className="text-xs text-red-400">
              {urlError}
            </p>
          )}
        </form>
      )}

      {/* Asset search and type filters */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
          <input
            id="stage-asset-search"
            name="stage-asset-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search visuals, channels, films, or sources..."
            aria-label="Search Stage assets"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 pr-3 pl-9 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
          />
        </div>
        <select
          id="stage-asset-type-filter"
          name="stage-asset-type-filter"
          value={assetFilter}
          onChange={(e) => setAssetFilter(e.target.value as typeof assetFilter)}
          aria-label="Filter Stage assets by type"
          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] focus:border-[var(--rose)] focus:outline-none sm:w-48"
        >
          <option value="all">All asset types ({visualLoops.length})</option>
          <option value="visualizer">Visualizer loops ({visualLoops.filter((item) => !item.videoCategory || item.videoCategory === 'loop').length})</option>
          <option value="tv">Live TV ({visualLoops.filter((item) => item.videoCategory === 'tv').length})</option>
          <option value="archive">Archive films ({visualLoops.filter((item) => item.videoCategory === 'movie').length})</option>
          <option value="gif">Animated GIFs ({visualLoops.filter((item) => item.kind === 'gif').length})</option>
        </select>
      </div>

      {/* Ambient Scenes collection */}
      {ambientScenes.length > 0 && (
        <section
          aria-labelledby="ambient-scenes-title"
          className="mt-4 border-t border-[var(--border)] pt-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id="ambient-scenes-title"
                className="font-display text-sm font-semibold text-[var(--text)]"
              >
                Ambient Scenes
              </h3>
              <p className="mt-0.5 max-w-2xl text-xs text-[var(--muted)]">
                Optional atmospheric loops for the Stage. They play muted and never interrupt your
                music.
              </p>
            </div>
            <button
              type="button"
              onClick={onSelectDefaultVisual}
              className="flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Default Visualizer</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {ambientScenes.map((scene) => {
              const isSelected = scene.id === activeVisual.id;
              const isConfigured = Boolean(scene.url);
              const isPreviewing =
                quickPreview?.kind === 'visual' && quickPreview.item.id === scene.id;
              const offlineEntry = offlineEntries.find((entry) => entry.url === scene.url);
              const isOfflineBusy = offlineBusyIds.has(scene.id);
              const progress = offlineProgressById[scene.id];
              return (
                <div
                  key={scene.id}
                  className={`group relative overflow-hidden rounded-lg border transition-colors ${
                    isSelected
                      ? 'border-[var(--rose)] bg-black'
                      : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--rose)]/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => isConfigured && onSelectVisual(scene)}
                    disabled={!isConfigured}
                    aria-pressed={isSelected}
                    title={
                      isConfigured
                        ? `Play ${scene.title} on the Stage`
                        : 'Media not configured yet — add a hosted video URL.'
                    }
                    className="block w-full text-left cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-black">
                      {scene.posterUrl ? (
                        <img
                          src={scene.posterUrl}
                          alt={scene.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : isConfigured ? (
                        <LazyVideoThumbnail src={scene.url} />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1B1016] via-[var(--card)] to-black">
                          <Sparkles className="h-6 w-6 text-[var(--rose)]/80" />
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                      {isSelected && (
                        <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded bg-black/75 text-[var(--pink)]">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                      {!isConfigured && (
                        <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono nook-type-caption text-[var(--muted)]">
                          Media pending
                        </span>
                      )}
                    </div>
                    <div className="px-2.5 py-2">
                      <p
                        className={`truncate text-xs font-medium ${
                          isSelected ? 'text-[var(--pink)]' : 'text-[var(--text)]'
                        }`}
                      >
                        {scene.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 nook-type-label leading-snug text-[var(--muted)]">
                        {scene.description}
                      </p>
                    </div>
                  </button>
                  {isConfigured && canQuickPreviewVisual(scene) && (
                    <button
                      type="button"
                      onClick={() => onQuickPreview({ kind: 'visual', item: scene })}
                      aria-label={isPreviewing ? `Stop preview of ${scene.title}` : `Preview ${scene.title}`}
                      aria-pressed={isPreviewing}
                      title={isPreviewing ? 'Stop preview' : `Preview ${scene.title}`}
                      className={`absolute bottom-2 left-2 flex h-8 items-center gap-1 rounded-md bg-black/80 px-2 nook-type-caption font-medium cursor-pointer ${
                        isPreviewing ? 'text-[var(--pink)]' : 'text-white hover:text-[var(--pink)]'
                      }`}
                    >
                      {isPreviewing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      <span>{isPreviewing ? 'Stop' : 'Preview'}</span>
                    </button>
                  )}
                  {isConfigured && (
                    <button
                      type="button"
                      onClick={() => offlineEntry
                        ? onRemoveOffline(offlineEntry)
                        : onDownloadOffline({ id: scene.id, title: scene.title, url: scene.url, kind: 'scene' })}
                      disabled={isOfflineBusy}
                      title={offlineEntry ? 'Remove offline download' : 'Download scene for offline use'}
                      aria-label={offlineEntry ? `Remove ${scene.title} from offline storage` : `Download ${scene.title} for offline use`}
                      aria-pressed={Boolean(offlineEntry)}
                      className={`absolute bottom-2 right-2 flex h-8 items-center gap-1.5 rounded-md bg-black/80 px-2 nook-type-caption font-medium transition-colors disabled:opacity-50 cursor-pointer ${offlineEntry ? 'text-[var(--pink)] hover:text-red-300' : 'text-white hover:text-[var(--pink)]'}`}
                    >
                      {isOfflineBusy ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : offlineEntry ? (
                        <Trash2 className="h-3.5 w-3.5" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>{isOfflineBusy && progress !== undefined ? (progress === null ? 'Saving…' : `${progress}%`) : offlineEntry ? 'Saved offline' : 'Download'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Assets Grid */}
      {filteredVisualLoops.length > 0 ? (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {filteredVisualLoops.map((item) => {
          const isSelected = item.id === activeVisual.id;
          const isPinned = pinnedVideoIds.has(item.id) || (Boolean(item.url) && pinnedVideoIds.has(item.url));
          const canPreview = canQuickPreviewVisual(item);
          const isPreviewing =
            quickPreview?.kind === 'visual' && quickPreview.item.id === item.id;
          const canDownloadOffline =
            item.source === 'local' && item.id.startsWith('dir-vid:') && Boolean(item.url);
          const offlineEntry = offlineEntries.find((entry) => entry.url === item.url);
          const isOfflineBusy = offlineBusyIds.has(item.id);
          const progress = offlineProgressById[item.id];
          const isDeviceLocal =
            item.source === 'folder' ||
            (item.source === 'local' && !item.id.startsWith('dir-vid:'));
          const canDelete =
            Boolean(item.localDbKey) ||
            item.source === 'url' ||
            item.source === 'cloud' ||
            item.source === 'gdrive' ||
            item.source === 'folder';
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
                      <span className="font-mono nook-type-caption text-[var(--muted)]">
                        {item.format}
                      </span>
                    </div>
                  ) : item.posterUrl ? (
                    <img
                      src={item.posterUrl}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : item.isLiveStream || item.url.toLowerCase().includes('.m3u8') ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#1B1016] via-[var(--card)] to-black">
                      <SourceIcon
                        source={item.source}
                        cloudProvider={item.cloudProvider}
                        className="h-6 w-6 text-[var(--pink)]"
                      />
                      <span className="font-mono nook-type-caption font-semibold tracking-wider text-[var(--rose)]">
                        {item.format || 'LIVE TV'}
                      </span>
                    </div>
                  ) : item.kind === 'backdrop' || item.kind === 'gif' ? (
                    <img
                      src={item.url}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <LazyVideoThumbnail src={item.url} />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                </div>

                <div className="px-2.5 py-2">
                  <p
                    className={`truncate text-xs font-medium ${
                      isSelected ? 'text-[var(--pink)]' : 'text-[var(--text)]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono nook-type-label text-[var(--muted)]">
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
                    {isDeviceLocal && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          title="Stored on this device only"
                          className="shrink-0 nook-type-caption text-[var(--rose)]/90"
                        >
                          Device-local
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </button>

              {canPreview && (
                <button
                  type="button"
                  onClick={() => onQuickPreview({ kind: 'visual', item })}
                  aria-label={isPreviewing ? `Stop preview of ${item.title}` : `Preview ${item.title}`}
                  aria-pressed={isPreviewing}
                  title={isPreviewing ? 'Stop preview' : `Preview ${item.title}`}
                  className={`absolute top-1.5 right-1.5 z-10 flex h-8 items-center gap-1 rounded-md bg-black/80 px-2 nook-type-caption font-medium cursor-pointer ${
                    isPreviewing ? 'text-[var(--pink)]' : 'text-white hover:text-[var(--pink)]'
                  }`}
                >
                  {isPreviewing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPreviewing ? 'Stop' : 'Preview'}</span>
                </button>
              )}

              {canDownloadOffline && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (offlineEntry) onRemoveOffline(offlineEntry);
                    else onDownloadOffline({ id: item.id, title: item.title, url: item.url, kind: 'video' });
                  }}
                  disabled={isOfflineBusy}
                  title={offlineEntry ? 'Remove offline download' : 'Download for offline'}
                  aria-label={offlineEntry ? `Remove ${item.title} from offline storage` : `Download ${item.title} for offline use`}
                  aria-pressed={Boolean(offlineEntry)}
                  className={`absolute bottom-1.5 right-1.5 z-10 flex h-8 items-center gap-1 rounded-md bg-black/80 px-2 nook-type-caption font-medium disabled:opacity-50 cursor-pointer ${offlineEntry ? 'text-[var(--pink)] hover:text-red-300' : 'text-white hover:text-[var(--pink)]'}`}
                >
                  {isOfflineBusy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : offlineEntry ? <Trash2 className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                  <span>{isOfflineBusy && progress !== undefined ? (progress === null ? 'Saving…' : `${progress}%`) : offlineEntry ? 'Offline' : 'Download'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePinnedVideo(item);
                }}
                aria-label={isPinned ? `Unpin ${item.title}` : `Pin ${item.title} to Watch Later`}
                aria-pressed={isPinned}
                title={isPinned ? 'Pinned to Watch Later' : 'Pin to Watch Later'}
                className={`absolute top-1.5 left-1.5 flex h-8 w-8 items-center justify-center rounded-md bg-black/75 transition-colors cursor-pointer ${isPinned ? 'text-[var(--pink)]' : 'text-white/80 hover:text-[var(--pink)]'}`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`} />
              </button>

              {canDelete && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteCustomVisual(item.id);
                  }}
                  aria-label={`Remove ${item.title}`}
                  className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-md bg-black/75 text-[var(--text)] opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 hover:bg-red-600 hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
        </div>
      ) : (
        <div className="mt-3 rounded-lg border border-dashed border-[var(--border)] px-4 py-10 text-center">
          <p className="text-xs font-medium text-[var(--text)]">No matching Stage assets</p>
          <p className="mt-1 text-xs text-[var(--muted)]">Try another search or choose a different asset type.</p>
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setAssetFilter('all'); }}
            className="mt-3 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text)] hover:border-[var(--rose)] hover:text-[var(--pink)] cursor-pointer"
          >
            Clear search and filters
          </button>
        </div>
      )}
    </div>
  );
}
