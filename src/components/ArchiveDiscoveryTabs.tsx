import { useState } from 'react';
import type { Dispatch, FormEvent, ReactNode, SetStateAction } from 'react';
import {
  Bookmark,
  Film,
  Loader2,
  Pause,
  Play,
  Search,
  Tv,
} from 'lucide-react';
import { PRESET_TV_CHANNELS } from '../utils/tvAndMovies';
import type {
  ArchiveCategory,
  ArchiveMovieItem,
  ArchiveMusicAlbum,
  ArchiveMusicCategory,
  TvCategory,
} from '../utils/tvAndMovies';
import type { StreamProbeKind, StreamProbeStatus } from '../utils/streamStatus';
import type { QuickPreviewMedia, VideoLoopItem } from '../types/media';
import { getYouTubeVideoId } from '../utils/youtube';
import type { SourceModalTab, MediaDestination } from './GitHubModal';

interface ArchiveDiscoveryTabsProps {
  activeTab: SourceModalTab;
  presentation: MediaDestination | null;
  tvSubTab: 'livetv' | 'movies';
  setTvSubTab: Dispatch<SetStateAction<'livetv' | 'movies'>>;
  tvCategoryFilter: 'all' | TvCategory;
  setTvCategoryFilter: Dispatch<SetStateAction<'all' | TvCategory>>;
  customTvUrl: string;
  setCustomTvUrl: Dispatch<SetStateAction<string>>;
  customTvTitle: string;
  setCustomTvTitle: Dispatch<SetStateAction<string>>;
  pinnedVideos: VideoLoopItem[];
  quickPreview: QuickPreviewMedia | null;
  onQuickPreview: (media: QuickPreviewMedia) => void;
  tvError: string | null;
  handleCustomTvSubmit: (event: FormEvent<HTMLFormElement>) => void;
  handleCustomTvPreview: () => void;
  pinnedVideoIds: Set<string>;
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
  onClose: () => void;
  streamStatuses: Record<string, StreamProbeStatus>;
  checkStreamStatus: (id: string, url: string, kind: StreamProbeKind) => Promise<void>;
  renderStreamStatus: (id: string) => ReactNode;
  archiveQuery: string;
  setArchiveQuery: Dispatch<SetStateAction<string>>;
  archiveCategory: ArchiveCategory;
  setArchiveCategory: Dispatch<SetStateAction<ArchiveCategory>>;
  runArchiveSearch: (query: string, category: ArchiveCategory) => Promise<void>;
  archiveLoading: boolean;
  archiveError: string | null;
  archiveResults: ArchiveMovieItem[];
  resolvingMovieId: string | null;
  previewingMovieId: string | null;
  handlePinArchiveMovie: (movie: ArchiveMovieItem) => Promise<void>;
  handleWatchArchiveMovie: (movie: ArchiveMovieItem) => Promise<void>;
  handlePreviewArchiveMovie: (movie: ArchiveMovieItem) => Promise<void>;
  musicQuery: string;
  setMusicQuery: Dispatch<SetStateAction<string>>;
  musicCategory: ArchiveMusicCategory;
  setMusicCategory: Dispatch<SetStateAction<ArchiveMusicCategory>>;
  runMusicSearch: (query: string, category: ArchiveMusicCategory) => Promise<void>;
  musicLoading: boolean;
  musicError: string | null;
  musicResults: ArchiveMusicAlbum[];
  resolvingAlbumId: string | null;
  previewingAlbumId: string | null;
  handleLoadMusicAlbum: (album: ArchiveMusicAlbum) => Promise<void>;
  handlePreviewMusicAlbum: (album: ArchiveMusicAlbum) => Promise<void>;
}

export default function ArchiveDiscoveryTabs({
  activeTab,
  presentation,
  tvSubTab,
  setTvSubTab,
  tvCategoryFilter,
  setTvCategoryFilter,
  customTvUrl,
  setCustomTvUrl,
  customTvTitle,
  setCustomTvTitle,
  pinnedVideos,
  quickPreview,
  onQuickPreview,
  tvError,
  handleCustomTvSubmit,
  handleCustomTvPreview,
  pinnedVideoIds,
  onTogglePinnedVideo,
  onWatchTvOrMovie,
  onClose,
  streamStatuses,
  checkStreamStatus,
  renderStreamStatus,
  archiveQuery,
  setArchiveQuery,
  archiveCategory,
  setArchiveCategory,
  runArchiveSearch,
  archiveLoading,
  archiveError,
  archiveResults,
  resolvingMovieId,
  previewingMovieId,
  handlePinArchiveMovie,
  handleWatchArchiveMovie,
  handlePreviewArchiveMovie,
  musicQuery,
  setMusicQuery,
  musicCategory,
  setMusicCategory,
  runMusicSearch,
  musicLoading,
  musicError,
  musicResults,
  resolvingAlbumId,
  previewingAlbumId,
  handleLoadMusicAlbum,
  handlePreviewMusicAlbum,
}: ArchiveDiscoveryTabsProps) {
  const [pinnedTvOnly, setPinnedTvOnly] = useState(false);
  const [pinnedArchiveOnly, setPinnedArchiveOnly] = useState(false);
  const pinnedTvCount = PRESET_TV_CHANNELS.filter(
    (channel) => pinnedVideoIds.has(channel.id) || pinnedVideoIds.has(channel.url)
  ).length;
  const visibleTvChannels = PRESET_TV_CHANNELS.filter(
    (channel) =>
      (tvCategoryFilter === 'all' || channel.category === tvCategoryFilter) &&
      (!pinnedTvOnly || pinnedVideoIds.has(channel.id) || pinnedVideoIds.has(channel.url))
  );
  const pinnedArchiveMovies: ArchiveMovieItem[] = pinnedVideos
    .filter((item) => item.id.startsWith('archive:'))
    .map((item) => ({
      identifier: item.id.slice('archive:'.length),
      title: item.title,
      posterUrl: item.posterUrl || '',
    }));
  const visibleArchiveMovies = pinnedArchiveOnly ? pinnedArchiveMovies : archiveResults;

  return (
    <>
        {/* 4b. Live Television & Archive Discoveries */}
        {activeTab === 'tv' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!presentation && <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1">
                <button
                  type="button"
                  onClick={() => setTvSubTab('livetv')}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    tvSubTab === 'livetv'
                      ? 'bg-[var(--card)] text-[var(--pink)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Tv className="h-3.5 w-3.5" />
                  <span>Live TV Channels</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTvSubTab('movies')}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    tvSubTab === 'movies'
                      ? 'bg-[var(--card)] text-[var(--pink)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>Archive Discoveries</span>
                </button>
              </div>}
              <span className="nook-type-label text-[var(--muted)]">
                Auto-pauses music &amp; plays on Stage
              </span>
            </div>

            {tvSubTab === 'livetv' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--text)]">
                    Free Live Television (HLS)
                  </h3>
                  <div className="flex flex-wrap items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5 nook-type-label">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'anime', label: 'Anime' },
                        { id: 'animation', label: 'Animation' },
                        { id: 'docs', label: 'Docs' },
                        { id: 'movies', label: 'Movies' },
                        { id: 'ph', label: 'PH' },
                        { id: 'news', label: 'News' },
                        { id: 'sports', label: 'Sports' },
                        { id: 'chill', label: 'Music & Chill' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTvCategoryFilter(opt.id)}
                        className={`rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                          tvCategoryFilter === opt.id
                            ? 'bg-[var(--card)] text-[var(--pink)]'
                            : 'text-[var(--muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPinnedTvOnly((current) => !current)}
                      aria-label="Show pinned Live TV channels"
                      aria-pressed={pinnedTvOnly}
                      title="Show pinned Live TV channels"
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                        pinnedTvOnly
                          ? 'bg-[var(--card)] text-[var(--pink)]'
                          : 'text-[var(--muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      <Bookmark
                        className="h-3 w-3"
                        fill={pinnedTvOnly ? 'currentColor' : 'none'}
                      />
                      Pinned ({pinnedTvCount})
                    </button>
                  </div>
                </div>

                <div className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                  {visibleTvChannels.length === 0 ? (
                    <p className="px-3.5 py-5 text-center nook-type-label text-[var(--muted)]">
                      {pinnedTvOnly
                        ? 'No pinned channels match this category. Pin a channel with the bookmark button.'
                        : 'No channels match this category.'}
                    </p>
                  ) : visibleTvChannels.map((ch) => {
                    const isPinned = pinnedVideoIds.has(ch.id) || pinnedVideoIds.has(ch.url);
                    const isPreviewing = quickPreview?.kind === 'visual' && quickPreview.item.id === ch.id;
                    return (
                    <div
                      key={ch.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Tv className="h-4 w-4 shrink-0 text-[var(--pink)]" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2"><p className="truncate text-xs font-medium text-[var(--text)]">{ch.title}</p>{renderStreamStatus(ch.id)}</div>
                          <p className="truncate nook-type-label text-[var(--muted)]">{ch.genre} · {ch.format}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                      {ch.platform === 'youtube' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onTogglePinnedVideo({
                              id: ch.id,
                              title: ch.title,
                              kind: 'video',
                              url: ch.url,
                              source: 'url',
                              format: ch.format,
                              isLiveStream: true,
                              videoCategory: 'tv',
                              youtubeChannelId: ch.youtubeChannelId,
                            })}
                            aria-label={isPinned ? `Unpin ${ch.title} from Watch Later` : `Pin ${ch.title} to Watch Later`}
                            aria-pressed={isPinned}
                            title={isPinned ? 'Pinned to Watch Later' : 'Pin to Watch Later'}
                            className={`flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] transition-colors cursor-pointer ${isPinned ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-[var(--pink)]'}`}
                          >
                            <Bookmark className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`} />
                          </button>
                          <a
                            href={ch.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)] whitespace-nowrap cursor-pointer"
                          >
                            Open YouTube
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              onWatchTvOrMovie({
                                id: ch.id,
                                url: ch.url,
                                title: ch.title,
                                format: ch.format,
                                isLiveStream: true,
                                videoCategory: 'tv',
                                youtubeChannelId: ch.youtubeChannelId,
                              });
                              onClose();
                            }}
                            className="rounded-lg bg-[var(--pink)] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[var(--rose)] whitespace-nowrap cursor-pointer"
                          >
                            Watch on Stage
                          </button>
                        </>
                      ) : (
                        <>
                      <button type="button" onClick={() => void checkStreamStatus(ch.id, ch.url, 'video')} disabled={streamStatuses[ch.id] === 'checking'} className="rounded-lg border border-[var(--border)] px-2 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-50 cursor-pointer">{streamStatuses[ch.id] === 'checking' ? '…' : 'Check'}</button>
                      <button type="button" onClick={() => onTogglePinnedVideo({ id: ch.id, title: ch.title, kind: 'video', url: ch.url, source: 'url', format: ch.format, isLiveStream: true, videoCategory: 'tv' })} aria-label={isPinned ? `Unpin ${ch.title} from Watch Later` : `Pin ${ch.title} to Watch Later`} aria-pressed={isPinned} title={isPinned ? 'Pinned to Watch Later' : 'Pin to Watch Later'} className={`flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] transition-colors cursor-pointer ${isPinned ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-[var(--pink)]'}`}><Bookmark className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`} /></button>
                      <button
                        type="button"
                        onClick={() => onQuickPreview({
                          kind: 'visual',
                          item: {
                            id: ch.id,
                            title: ch.title,
                            kind: 'video',
                            url: ch.url,
                            source: 'url',
                            format: ch.format,
                            isLiveStream: true,
                            videoCategory: 'tv',
                          },
                        })}
                        aria-label={`${isPreviewing ? 'Stop preview of' : 'Preview'} ${ch.title}`}
                        title={isPreviewing ? 'Stop preview' : 'Quick preview'}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--muted)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] cursor-pointer"
                      >
                        {isPreviewing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onWatchTvOrMovie({
                            id: ch.id,
                            url: ch.url,
                            title: ch.title,
                            format: ch.format,
                            isLiveStream: true,
                            videoCategory: 'tv',
                          });
                          onClose();
                        }}
                        className="rounded-lg bg-[var(--pink)] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[var(--rose)] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Watch
                      </button>
                        </>
                      )}
                      </div>
                    </div>
                  );
                  })}
                </div>

                <form
                  onSubmit={handleCustomTvSubmit}
                  className="space-y-3 border-t border-[var(--border)] pt-4"
                >
                  <div>
                    <label htmlFor="custom-tv-url" className="block text-xs font-medium text-[var(--text)]/90">
                      Custom Live TV / Video URL (.m3u8 HLS, .mp4, or YouTube video)
                    </label>
                    <input
                      id="custom-tv-url"
                      name="custom-tv-url"
                      type="url"
                      required
                      value={customTvUrl}
                      onChange={(e) => setCustomTvUrl(e.target.value)}
                      placeholder="https://example.com/live.m3u8 or youtube.com/watch?v=..."
                      className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="custom-tv-title" className="block text-xs font-medium text-[var(--text)]/90">
                      Channel or Movie Title (optional)
                    </label>
                    <input
                      id="custom-tv-title"
                      name="custom-tv-title"
                      type="text"
                      value={customTvTitle}
                      onChange={(e) => setCustomTvTitle(e.target.value)}
                      placeholder="Cinema TV"
                      className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                    />
                  </div>
                  {tvError && <p className="text-xs text-red-400">{tvError}</p>}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCustomTvPreview}
                      disabled={!customTvUrl.trim() || Boolean(getYouTubeVideoId(customTvUrl.trim()))}
                      title={getYouTubeVideoId(customTvUrl.trim()) ? 'Use Watch Stream to play YouTube videos on Stage' : 'Preview a direct HLS or MP4 stream'}
                      className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--rose)] disabled:opacity-60 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] cursor-pointer"
                    >
                      <Tv className="h-3.5 w-3.5" />
                      <span>Watch Stream</span>
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="space-y-3.5">
                {!pinnedArchiveOnly && (
                  <>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runArchiveSearch(archiveQuery, archiveCategory);
                      }}
                      className="flex gap-2"
                    >
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
                        <input
                          id="archive-movie-search"
                          name="archive-movie-search"
                          type="text"
                          value={archiveQuery}
                          onChange={(e) => setArchiveQuery(e.target.value)}
                          placeholder="Search films, animation, documentaries, and more..."
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 pr-3 pl-8 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={archiveLoading}
                        className="rounded-lg bg-[var(--pink)] px-3.5 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {archiveLoading ? 'Searching...' : 'Search'}
                      </button>
                    </form>
                  </>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {!pinnedArchiveOnly && (
                    <>
                      {(
                        [
                          { id: 'all', label: 'All Videos' },
                          { id: 'anime', label: 'PD Anime & Open Animation' },
                          { id: 'docs', label: 'Documentaries' },
                          { id: 'cartoons', label: 'Classic Cartoons' },
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setArchiveCategory(cat.id);
                            void runArchiveSearch(archiveQuery, cat.id);
                          }}
                          className={`rounded-md border px-2.5 py-1 nook-type-label font-medium transition-colors cursor-pointer ${
                            archiveCategory === cat.id
                              ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setPinnedArchiveOnly((current) => !current)}
                    aria-label="Show pinned Archive discoveries"
                    aria-pressed={pinnedArchiveOnly}
                    title="Show pinned Archive discoveries"
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 nook-type-label font-medium transition-colors cursor-pointer ${
                      pinnedArchiveOnly
                        ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    <Bookmark
                      className="h-3 w-3"
                      fill={pinnedArchiveOnly ? 'currentColor' : 'none'}
                    />
                    Pinned ({pinnedArchiveMovies.length})
                  </button>
                </div>

                {archiveError && !pinnedArchiveOnly && (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {archiveError}
                  </div>
                )}

                <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {!pinnedArchiveOnly && archiveLoading && visibleArchiveMovies.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 py-10 text-xs text-[var(--muted)]">
                      <Loader2 className="h-4 w-4 animate-spin text-[var(--pink)]" />
                      <span>Loading discoveries...</span>
                    </div>
                  ) : visibleArchiveMovies.length === 0 ? (
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] py-8 text-center text-xs text-[var(--muted)]">
                      {pinnedArchiveOnly
                        ? 'No pinned Archive discoveries yet. Pin a film from the search results to save it here.'
                        : 'No matching videos found. Try another keyword or category.'}
                    </div>
                  ) : (
                    visibleArchiveMovies.map((movie) => {
                      const isResolving = resolvingMovieId === movie.identifier;
                      const isLoadingPreview = previewingMovieId === movie.identifier;
                      const isPreviewing =
                        quickPreview?.kind === 'visual' &&
                        quickPreview.item.id === `archive:${movie.identifier}`;
                      const isBusy = Boolean(resolvingMovieId || previewingMovieId);
                      return (
                        <div
                          key={movie.identifier}
                          className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {movie.posterUrl ? (
                              <img
                                src={movie.posterUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="h-14 w-10 shrink-0 rounded bg-black object-cover"
                              />
                            ) : (
                              <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded bg-black text-[var(--muted)]">
                                <Film className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-[var(--text)]">
                                {movie.title}
                              </p>
                              <p className="mt-0.5 nook-type-label text-[var(--muted)]">
                                {movie.year ? `${movie.year} · ` : ''}
                                Video
                                {movie.downloads
                                  ? ` · ${movie.downloads.toLocaleString()} views`
                                  : ''}
                              </p>
                              {movie.description && (
                                <p className="mt-0.5 line-clamp-1 nook-type-label text-[var(--muted)]/80">
                                  {movie.description}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" disabled={isBusy} onClick={() => void handlePinArchiveMovie(movie)} aria-label={pinnedVideoIds.has(`archive:${movie.identifier}`) ? `Unpin ${movie.title} from Watch Later` : `Pin ${movie.title} to Watch Later`} title={pinnedVideoIds.has(`archive:${movie.identifier}`) ? 'Pinned to Watch Later' : 'Pin to Watch Later'} className={`rounded-md border border-[var(--border)] p-2 transition-colors cursor-pointer disabled:opacity-50 ${pinnedVideoIds.has(`archive:${movie.identifier}`) ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-[var(--pink)]'}`}><Bookmark className={`h-3.5 w-3.5 ${pinnedVideoIds.has(`archive:${movie.identifier}`) ? 'fill-current' : ''}`} /></button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handlePreviewArchiveMovie(movie)}
                            aria-label={`${isPreviewing ? 'Stop preview of' : 'Preview'} ${movie.title}`}
                            title={isPreviewing ? 'Stop preview' : 'Quick preview'}
                            className="rounded-md border border-[var(--border)] p-2 text-[var(--muted)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] disabled:opacity-50 cursor-pointer"
                          >
                            {isLoadingPreview
                              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              : isPreviewing
                                ? <Pause className="h-3.5 w-3.5" />
                                : <Play className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleWatchArchiveMovie(movie)}
                            className="flex items-center gap-1.5 rounded-lg bg-[var(--pink)] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[var(--rose)] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isResolving && <Loader2 className="h-3 w-3 animate-spin" />}
                            <span>{isResolving ? 'Loading...' : 'Watch'}</span>
                          </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4c. Archive Music & Concerts */}
        {activeTab === 'music' && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--muted)]">
                Discover live concerts, independent albums, and music collections.
              </p>
              <span className="nook-type-label text-[var(--muted)]">
                WebAudio EQ &amp; Visualizers supported
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runMusicSearch(musicQuery, musicCategory);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="archive-music-search"
                  name="archive-music-search"
                  type="text"
                  value={musicQuery}
                  onChange={(e) => setMusicQuery(e.target.value)}
                  placeholder="Search bands, live shows, lo-fi albums (e.g. Grateful Dead, Smashing Pumpkins, ProleteR)..."
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 pr-3 pl-8 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={musicLoading}
                className="rounded-lg bg-[var(--pink)] px-3.5 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {musicLoading ? 'Searching...' : 'Search'}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Audio' },
                  { id: 'etree', label: 'Live Concerts & Bands' },
                  { id: 'netlabels', label: 'Electronic & Lo-Fi' },
                  { id: 'fma', label: 'Free Music Archive' },
                  { id: 'jazz', label: 'Vintage Jazz & Classics' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setMusicCategory(cat.id);
                    void runMusicSearch(musicQuery, cat.id);
                  }}
                  className={`rounded-md border px-2.5 py-1 nook-type-label font-medium transition-colors cursor-pointer ${
                    musicCategory === cat.id
                      ? 'border-[var(--rose)] bg-[var(--rose)]/15 text-[var(--pink)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {musicError && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {musicError}
              </div>
            )}

            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {musicLoading && musicResults.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-[var(--muted)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--pink)]" />
                  <span>Loading bands &amp; music archive...</span>
                </div>
              ) : musicResults.length === 0 ? (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] py-8 text-center text-xs text-[var(--muted)]">
                  No matching releases found. Try another band name or category.
                </div>
              ) : (
                musicResults.map((album) => {
                  const isResolving = resolvingAlbumId === album.identifier;
                  const isLoadingPreview = previewingAlbumId === album.identifier;
                  const isPreviewing =
                    quickPreview?.kind === 'audio' &&
                    quickPreview.track.id.startsWith(`archive-audio:${album.identifier}:`);
                  const isBusy = Boolean(resolvingAlbumId || previewingAlbumId);
                  return (
                    <div
                      key={album.identifier}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={album.posterUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-12 w-12 shrink-0 rounded bg-black object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-[var(--text)]">
                            {album.title}
                          </p>
                          <p className="mt-0.5 truncate nook-type-label text-[var(--pink)]/90">
                            {album.artist}
                          </p>
                          <p className="mt-0.5 nook-type-label text-[var(--muted)] tabular-nums">
                            {album.year ? `${album.year} · ` : ''}
                            Audio
                            {album.downloads
                              ? ` · ${album.downloads.toLocaleString()} plays`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handlePreviewMusicAlbum(album)}
                          aria-label={`${isPreviewing ? 'Stop preview of' : 'Preview'} ${album.title}`}
                          title={isPreviewing ? 'Stop preview' : 'Quick preview'}
                          className="rounded-md border border-[var(--border)] p-2 text-[var(--muted)] transition-colors hover:border-[var(--rose)] hover:text-[var(--pink)] disabled:opacity-50 cursor-pointer"
                        >
                          {isLoadingPreview
                            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            : isPreviewing
                              ? <Pause className="h-3.5 w-3.5" />
                              : <Play className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleLoadMusicAlbum(album)}
                          className="flex items-center gap-1.5 rounded-lg bg-[var(--pink)] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[var(--rose)] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                        >
                          {isResolving && <Loader2 className="h-3 w-3 animate-spin" />}
                          <span>{isResolving ? 'Loading...' : 'Load & Play'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}


    </>
  );
}
