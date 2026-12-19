import { useState } from 'react';
import type { Dispatch, FormEvent, ReactNode, SetStateAction } from 'react';
import {
  Bookmark,
  Download,
  Film,
  FileUp,
  ListMinus,
  ListPlus,
  Loader2,
  Pause,
  Play,
  Search,
  ShieldAlert,
  Tv,
} from 'lucide-react';
import { PRESET_TV_CHANNELS } from '../utils/tvAndMovies';
import type {
  ArchiveCategory,
  ArchiveMovieItem,
  ArchiveMusicAlbum,
  ArchiveMusicCategory,
  TvCategory,
  PresetTvChannel,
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
  tvCategoryFilter: 'all' | 'imported' | TvCategory;
  setTvCategoryFilter: Dispatch<SetStateAction<'all' | 'imported' | TvCategory>>;
  iptvCountryFilter: string;
  setIptvCountryFilter: Dispatch<SetStateAction<string>>;
  customTvUrl: string;
  setCustomTvUrl: Dispatch<SetStateAction<string>>;
  customTvTitle: string;
  setCustomTvTitle: Dispatch<SetStateAction<string>>;
  pinnedVideos: VideoLoopItem[];
  quickPreview: QuickPreviewMedia | null;
  onQuickPreview: (media: QuickPreviewMedia) => void;
  tvError: string | null;
  iptvChannels: PresetTvChannel[];
  englishIptvChannels: PresetTvChannel[];
  iptvCatalogError: string | null;
  curatedTvChannels: PresetTvChannel[];
  onImportIptv: (file: File) => Promise<void>;
  onClearIptv: () => void;
  onIptvVpnCheck: (id: string, suspected: boolean) => void;
  onToggleCuratedTvChannel: (channel: PresetTvChannel) => void;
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
    logo?: string;
    videoCategory: 'tv' | 'movie';
    youtubeChannelId?: string;
  }) => void;
  onClose: () => void;
  streamStatuses: Record<string, StreamProbeStatus>;
  checkStreamStatus: (id: string, url: string, kind: StreamProbeKind) => Promise<'online' | 'unavailable'>;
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
  checkArchiveMovie: (movie: ArchiveMovieItem) => Promise<'online' | 'unavailable'>;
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
  iptvCountryFilter,
  setIptvCountryFilter,
  customTvUrl,
  setCustomTvUrl,
  customTvTitle,
  setCustomTvTitle,
  pinnedVideos,
  quickPreview,
  onQuickPreview,
  tvError,
  iptvChannels,
  englishIptvChannels,
  iptvCatalogError,
  curatedTvChannels,
  onImportIptv,
  onClearIptv,
  onIptvVpnCheck,
  onToggleCuratedTvChannel,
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
  checkArchiveMovie,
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
  const [tvSearch, setTvSearch] = useState('');
  const [tvStatusFilter, setTvStatusFilter] = useState<'all' | 'online' | 'unavailable' | 'vpn'>('all');
  const [pinnedArchiveOnly, setPinnedArchiveOnly] = useState(false);
  const [archiveStatusFilter, setArchiveStatusFilter] = useState<'all' | 'online' | 'unavailable'>('all');
  const [selectedTvIds, setSelectedTvIds] = useState<Set<string>>(new Set());
  const [selectedArchiveIds, setSelectedArchiveIds] = useState<Set<string>>(new Set());
  const [tvCheckProgress, setTvCheckProgress] = useState<number | null>(null);
  const [tvCheckTotal, setTvCheckTotal] = useState(0);
  const [archiveCheckProgress, setArchiveCheckProgress] = useState<number | null>(null);
  const [archiveCheckTotal, setArchiveCheckTotal] = useState(0);
  const allIptvChannels = Array.from(
    new Map(
      [...englishIptvChannels, ...iptvChannels].map((channel) => [channel.url, channel])
    ).values()
  );
  const iptvCountryCounts = new Map<string, number>();
  for (const channel of allIptvChannels) {
    if (channel.country) {
      iptvCountryCounts.set(channel.country, (iptvCountryCounts.get(channel.country) ?? 0) + 1);
    }
  }
  const iptvCountries = Array.from(iptvCountryCounts.keys()).sort((a, b) => a.localeCompare(b));
  const catalogTvChannels = englishIptvChannels.length > 0
    ? allIptvChannels
    : [...PRESET_TV_CHANNELS, ...iptvChannels];
  const channelSource = tvCategoryFilter === 'imported'
    ? iptvChannels
    : tvCategoryFilter === 'iptv'
    ? allIptvChannels
    : tvCategoryFilter === 'curated'
      ? curatedTvChannels
      : tvCategoryFilter === 'all'
        ? [...catalogTvChannels, ...curatedTvChannels]
        : catalogTvChannels;
  const pinnedTvCount = channelSource.filter(
    (channel) =>
      (!['iptv', 'imported'].includes(tvCategoryFilter) || iptvCountryFilter === 'all' || channel.country === iptvCountryFilter) &&
      (pinnedVideoIds.has(channel.id) || pinnedVideoIds.has(channel.url))
  ).length;
  const baseTvChannels = channelSource.filter(
    (channel) =>
      (tvCategoryFilter === 'all' || tvCategoryFilter === 'imported' || channel.category === tvCategoryFilter) &&
      (!['iptv', 'imported'].includes(tvCategoryFilter) || iptvCountryFilter === 'all' || channel.country === iptvCountryFilter) &&
      (!tvSearch || `${channel.title} ${channel.genre} ${channel.country ?? ''}`.toLowerCase().includes(tvSearch.toLowerCase())) &&
      (!pinnedTvOnly || pinnedVideoIds.has(channel.id) || pinnedVideoIds.has(channel.url))
  );
  const filteredTvChannels = baseTvChannels.filter((channel) => {
    const status = streamStatuses[channel.id] || 'unknown';
    if (tvStatusFilter === 'online') return status === 'online';
    if (tvStatusFilter === 'unavailable') return status === 'unavailable';
    if (tvStatusFilter === 'vpn') return channel.requiresVpn === true || channel.vpnSuspected === true;
    return true;
  });
  const visibleTvChannels = filteredTvChannels;
  const pinnedArchiveMovies: ArchiveMovieItem[] = pinnedVideos
    .filter((item) => item.id.startsWith('archive:'))
    .map((item) => ({
      identifier: item.id.slice('archive:'.length),
      title: item.title,
      posterUrl: item.posterUrl || '',
    }));
  const baseArchiveMovies = pinnedArchiveOnly ? pinnedArchiveMovies : archiveResults;
  const visibleArchiveMovies = baseArchiveMovies.filter((movie) => {
    const status = streamStatuses[`archive:${movie.identifier}`] || 'unknown';
    if (archiveStatusFilter === 'online') return status === 'online';
    if (archiveStatusFilter === 'unavailable') return status === 'unavailable';
    return true;
  });
  const selectedTvChannels = visibleTvChannels.filter((channel) => selectedTvIds.has(channel.id));
  const selectedArchiveMovies = visibleArchiveMovies.filter((movie) => selectedArchiveIds.has(movie.identifier));

  const downloadSelectedTvChannels = () => {
    if (selectedTvChannels.length === 0 || typeof URL.createObjectURL !== 'function') return;
    const cleanAttribute = (value: string) => value.replace(/["\r\n]/g, ' ').trim();
    const playlist = [
      '#EXTM3U',
      ...selectedTvChannels.flatMap((channel) => {
        const attributes = [`tvg-name="${cleanAttribute(channel.title)}"`];
        if (channel.logo) attributes.push(`tvg-logo="${cleanAttribute(channel.logo)}"`);
        attributes.push(`group-title="${cleanAttribute(channel.genre || 'Live TV')}"`);
        return [`#EXTINF:-1 ${attributes.join(' ')},${channel.title.replace(/[\r\n]/g, ' ').trim()}`, channel.url];
      }),
    ].join('\n');
    const objectUrl = URL.createObjectURL(new Blob([playlist], { type: 'audio/x-mpegurl;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'kagedeck-selected-channels.m3u';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  };

  const checkTvChannels = async (channels = selectedTvChannels) => {
    if (channels.length === 0) return;
    let nextIndex = 0;
    let completed = 0;
    setTvCheckTotal(channels.length);
    setTvCheckProgress(0);
    await Promise.all(Array.from({ length: Math.min(4, channels.length) }, async () => {
      while (nextIndex < channels.length) {
        const channel = channels[nextIndex++];
        try {
          const status = await checkStreamStatus(channel.id, channel.url, 'video');
          onIptvVpnCheck(channel.id, status === 'unavailable');
        } catch {
          onIptvVpnCheck(channel.id, true);
        }
        completed++;
        setTvCheckProgress(completed);
      }
    }));
    setTvCheckProgress(null);
  };

  const checkArchiveMovies = async (movies = selectedArchiveMovies) => {
    if (movies.length === 0) return;
    let nextIndex = 0;
    let completed = 0;
    setArchiveCheckTotal(movies.length);
    setArchiveCheckProgress(0);
    await Promise.all(Array.from({ length: Math.min(3, movies.length) }, async () => {
      while (nextIndex < movies.length) {
        await checkArchiveMovie(movies[nextIndex++]);
        completed++;
        setArchiveCheckProgress(completed);
      }
    }));
    setArchiveCheckProgress(null);
  };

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
                        { id: 'music', label: 'Music' },
                        { id: 'kids', label: 'Kids' },
                        { id: 'lifestyle', label: 'Lifestyle' },
                        { id: 'faith', label: 'Faith' },
                        { id: 'shopping', label: 'Shopping' },
                        { id: 'community', label: 'Community' },
                        { id: 'general', label: 'General' },
                        ...(iptvChannels.length > 0 ? [{ id: 'imported' as const, label: `Imported (${iptvChannels.length})` }] : []),
                        ...(allIptvChannels.length > 0 ? [{ id: 'iptv' as const, label: `IPTV (${allIptvChannels.length})` }] : []),
                        ...(curatedTvChannels.length > 0 ? [{ id: 'curated' as const, label: `Curated (${curatedTvChannels.length})` }] : []),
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

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter channels by stream status">
                  {([
                    { id: 'all', label: 'All status', count: baseTvChannels.length },
                    { id: 'online', label: 'Online', count: baseTvChannels.filter((channel) => streamStatuses[channel.id] === 'online').length },
                    { id: 'unavailable', label: 'Unavailable', count: baseTvChannels.filter((channel) => streamStatuses[channel.id] === 'unavailable').length },
                    { id: 'vpn', label: 'VPN', count: baseTvChannels.filter((channel) => channel.requiresVpn || channel.vpnSuspected).length },
                  ] as const).map((filter) => (
                    <button key={filter.id} type="button" aria-pressed={tvStatusFilter === filter.id} onClick={() => setTvStatusFilter(filter.id)} className={`rounded-full border px-2.5 py-1 nook-type-caption transition-colors ${tvStatusFilter === filter.id ? 'border-[var(--rose)]/70 bg-[var(--pink)]/10 text-[var(--pink)]' : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'}`}>
                      {filter.label} ({filter.count})
                    </button>
                  ))}
                  <button type="button" onClick={() => { setTvSearch(''); setIptvCountryFilter('all'); setTvCategoryFilter('all'); setPinnedTvOnly(false); setTvStatusFilter('all'); }} className="rounded-md px-2 py-1 nook-type-caption text-[var(--muted)] hover:text-[var(--text)]">Clear filters</button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)]">
                    <FileUp aria-hidden="true" className="h-3.5 w-3.5" />
                    Import M3U playlist
                    <input
                      type="file"
                      accept=".m3u,.m3u8,audio/x-mpegurl,application/vnd.apple.mpegurl,text/plain"
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0];
                        if (file) void onImportIptv(file);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                  {allIptvChannels.length > 0 && (
                    <>
                      <label className="sr-only" htmlFor="tv-channel-search">Search channels</label>
                      <input
                        id="tv-channel-search"
                        type="search"
                        value={tvSearch}
                        onChange={(event) => setTvSearch(event.target.value)}
                        placeholder="Search channels..."
                        className="min-w-48 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 nook-type-caption text-[var(--text)] placeholder:text-[var(--muted)]"
                      />
                    </>
                  )}
                  {(tvCategoryFilter === 'iptv' || tvCategoryFilter === 'imported') && iptvCountries.length > 0 && (
                    <>
                      <label className="sr-only" htmlFor="iptv-country-filter">Filter IPTV channels by country</label>
                      <select
                        id="iptv-country-filter"
                        value={iptvCountryFilter}
                        onChange={(event) => setIptvCountryFilter(event.target.value)}
                        className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 nook-type-caption text-[var(--text)]"
                      >
                        <option value="all">All countries ({allIptvChannels.length})</option>
                        {iptvCountries.map((country) => (
                          <option key={country} value={country}>
                            {country} ({iptvCountryCounts.get(country)})
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  {iptvChannels.length > 0 && (
                    <>
                      <button type="button" onClick={onClearIptv} className="rounded-md px-2 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)]">Clear imported channels</button>
                    </>
                  )}
                  <span className="nook-type-caption text-[var(--muted)]">The English catalog refreshes weekly. Playlist imports are saved in this browser.</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => setSelectedTvIds(new Set(visibleTvChannels.map((channel) => channel.id)))} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)]">Select visible ({visibleTvChannels.length})</button>
                  <button type="button" onClick={() => setSelectedTvIds(new Set())} disabled={selectedTvIds.size === 0} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Unselect all</button>
                  <button type="button" onClick={downloadSelectedTvChannels} disabled={selectedTvChannels.length === 0} className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-50"><Download aria-hidden="true" className="h-3.5 w-3.5" />Download selected as M3U ({selectedTvChannels.length})</button>
                  <button type="button" onClick={() => void checkTvChannels(visibleTvChannels)} disabled={visibleTvChannels.length === 0 || tvCheckProgress !== null} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">{tvCheckProgress === null ? `Check visible (${visibleTvChannels.length})` : `Checking ${tvCheckProgress}/${tvCheckTotal}…`}</button>
                  <button type="button" onClick={() => void checkTvChannels()} disabled={selectedTvChannels.length === 0 || tvCheckProgress !== null} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">{tvCheckProgress === null ? `Check selected (${selectedTvChannels.length})` : `Checking ${tvCheckProgress}/${tvCheckTotal}…`}</button>
                  <button type="button" onClick={() => selectedTvChannels.filter((channel) => !pinnedVideoIds.has(channel.id) && !pinnedVideoIds.has(channel.url)).forEach((channel) => onTogglePinnedVideo({ id: channel.id, title: channel.title, kind: 'video', url: channel.url, source: 'url', format: channel.format, isLiveStream: true, videoCategory: 'tv', youtubeChannelId: channel.youtubeChannelId }))} disabled={selectedTvChannels.length === 0} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Pin selected ({selectedTvChannels.filter((channel) => !pinnedVideoIds.has(channel.id) && !pinnedVideoIds.has(channel.url)).length})</button>
                  <button type="button" onClick={() => selectedTvChannels.filter((channel) => pinnedVideoIds.has(channel.id) || pinnedVideoIds.has(channel.url)).forEach((channel) => onTogglePinnedVideo({ id: channel.id, title: channel.title, kind: 'video', url: channel.url, source: 'url', format: channel.format, isLiveStream: true, videoCategory: 'tv', youtubeChannelId: channel.youtubeChannelId }))} disabled={!selectedTvChannels.some((channel) => pinnedVideoIds.has(channel.id) || pinnedVideoIds.has(channel.url))} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Unpin selected</button>
                  {selectedTvChannels.some((channel) => channel.id.startsWith('iptv:')) && <button type="button" onClick={() => selectedTvChannels.filter((channel) => channel.id.startsWith('iptv:') && !curatedTvChannels.some((curated) => curated.url === channel.url)).forEach(onToggleCuratedTvChannel)} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)]">Add selected to main list</button>}
                  {selectedTvChannels.some((channel) => curatedTvChannels.some((curated) => curated.url === channel.url)) && <button type="button" onClick={() => selectedTvChannels.filter((channel) => curatedTvChannels.some((curated) => curated.url === channel.url)).forEach(onToggleCuratedTvChannel)} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)]">Remove selected from main list</button>}
                </div>

                <div className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                  {visibleTvChannels.length === 0 ? (
                    <p className="px-3.5 py-5 text-center nook-type-label text-[var(--muted)]">
                      {tvCategoryFilter === 'imported' && iptvChannels.length === 0
                        ? 'Import an M3U playlist to see its channels here.'
                        : tvCategoryFilter === 'iptv' && allIptvChannels.length === 0
                        ? 'No English IPTV channels are available. Import an M3U playlist to add channels here.'
                        : pinnedTvOnly
                        ? 'No pinned channels match this category. Pin a channel with the bookmark button.'
                        : 'No channels match this category.'}
                    </p>
                  ) : visibleTvChannels.map((ch) => {
                    const isPinned = pinnedVideoIds.has(ch.id) || pinnedVideoIds.has(ch.url);
                    const isPreviewing = quickPreview?.kind === 'visual' && quickPreview.item.id === ch.id;
                    const isCurated = curatedTvChannels.some((channel) => channel.url === ch.url);
                    return (
                    <div
                      key={ch.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <input type="checkbox" checked={selectedTvIds.has(ch.id)} onChange={(event) => setSelectedTvIds((current) => { const next = new Set(current); if (event.target.checked) next.add(ch.id); else next.delete(ch.id); return next; })} aria-label={`Select ${ch.title}`} className="h-3.5 w-3.5 shrink-0 accent-[var(--pink)]" />
                        {ch.logo ? (
                          <img
                            src={ch.logo}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-7 w-7 shrink-0 rounded object-contain"
                          />
                        ) : (
                          <Tv className="h-4 w-4 shrink-0 text-[var(--pink)]" />
                        )}
                        <div className="min-w-0">
                          <div className="flex min-w-0 items-center gap-2"><p className="truncate text-xs font-medium text-[var(--text)]">{ch.title}</p>{ch.requiresVpn && <span title="May require a VPN in your region" className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300"><ShieldAlert aria-hidden="true" className="h-3 w-3" />VPN</span>}{ch.vpnSuspected && <span title="Playback failed here. The channel may be geo-blocked, offline, or blocked by the browser." className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300"><ShieldAlert aria-hidden="true" className="h-3 w-3" />VPN?</span>}{renderStreamStatus(ch.id)}</div>
                          <p className="truncate nook-type-label text-[var(--muted)]">{ch.country ? `${ch.country} · ` : ''}{ch.genre} · {ch.format}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                      {(ch.id.startsWith('iptv:') || ch.category === 'curated') && (
                        <button
                          type="button"
                          onClick={() => onToggleCuratedTvChannel(ch)}
                          aria-label={isCurated ? `Remove ${ch.title} from the main TV list` : `Add ${ch.title} to the main TV list`}
                          title={isCurated ? 'Remove from main TV list' : 'Add to main TV list'}
                          className={`flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] transition-colors cursor-pointer ${isCurated ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-[var(--pink)]'}`}
                        >
                          {isCurated ? <ListMinus className="h-3.5 w-3.5" /> : <ListPlus className="h-3.5 w-3.5" />}
                        </button>
                      )}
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
                              logo: ch.logo,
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
                                logo: ch.logo,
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
                      <button type="button" onClick={() => void checkStreamStatus(ch.id, ch.url, 'video').then((status) => onIptvVpnCheck(ch.id, status === 'unavailable'))} disabled={streamStatuses[ch.id] === 'checking'} title="A failed check may mean geo-blocked, offline, or browser-blocked" className="rounded-lg border border-[var(--border)] px-2 py-1.5 nook-type-caption text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-50 cursor-pointer">{streamStatuses[ch.id] === 'checking' ? '…' : 'Check'}</button>
                      <button type="button" onClick={() => onTogglePinnedVideo({ id: ch.id, title: ch.title, kind: 'video', url: ch.url, source: 'url', format: ch.format, isLiveStream: true, logo: ch.logo, videoCategory: 'tv' })} aria-label={isPinned ? `Unpin ${ch.title} from Watch Later` : `Pin ${ch.title} to Watch Later`} aria-pressed={isPinned} title={isPinned ? 'Pinned to Watch Later' : 'Pin to Watch Later'} className={`flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] transition-colors cursor-pointer ${isPinned ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:text-[var(--pink)]'}`}><Bookmark className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`} /></button>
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
                            logo: ch.logo,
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
                            logo: ch.logo,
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
                  {(tvError || iptvCatalogError) && (
                    <p className="text-xs text-red-400">{tvError || iptvCatalogError}</p>
                  )}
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

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter Archive films by playback status">
                  {([
                    { id: 'all', label: 'All status', count: baseArchiveMovies.length },
                    { id: 'online', label: 'Online', count: baseArchiveMovies.filter((movie) => streamStatuses[`archive:${movie.identifier}`] === 'online').length },
                    { id: 'unavailable', label: 'Unavailable', count: baseArchiveMovies.filter((movie) => streamStatuses[`archive:${movie.identifier}`] === 'unavailable').length },
                  ] as const).map((filter) => (
                    <button key={filter.id} type="button" aria-pressed={archiveStatusFilter === filter.id} onClick={() => setArchiveStatusFilter(filter.id)} className={`rounded-full border px-2.5 py-1 nook-type-caption transition-colors ${archiveStatusFilter === filter.id ? 'border-[var(--rose)]/70 bg-[var(--pink)]/10 text-[var(--pink)]' : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'}`}>
                      {filter.label} ({filter.count})
                    </button>
                  ))}
                  <button type="button" onClick={() => { setArchiveQuery(''); setArchiveCategory('all'); setPinnedArchiveOnly(false); setArchiveStatusFilter('all'); setSelectedArchiveIds(new Set()); void runArchiveSearch('', 'all'); }} className="rounded-md px-2 py-1 nook-type-caption text-[var(--muted)] hover:text-[var(--text)]">Clear filters</button>
                </div>

                {archiveError && !pinnedArchiveOnly && (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {archiveError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => setSelectedArchiveIds(new Set(visibleArchiveMovies.map((movie) => movie.identifier)))} disabled={visibleArchiveMovies.length === 0} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Select visible ({visibleArchiveMovies.length})</button>
                  <button type="button" onClick={() => setSelectedArchiveIds(new Set())} disabled={selectedArchiveIds.size === 0} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Unselect all</button>
                  <button type="button" onClick={() => void checkArchiveMovies(visibleArchiveMovies)} disabled={visibleArchiveMovies.length === 0 || archiveCheckProgress !== null} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">{archiveCheckProgress === null ? `Check visible (${visibleArchiveMovies.length})` : `Checking ${archiveCheckProgress}/${archiveCheckTotal}…`}</button>
                  <button type="button" onClick={() => void checkArchiveMovies()} disabled={selectedArchiveMovies.length === 0 || archiveCheckProgress !== null} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">{archiveCheckProgress === null ? `Check selected (${selectedArchiveMovies.length})` : `Checking ${archiveCheckProgress}/${archiveCheckTotal}…`}</button>
                  <button type="button" onClick={() => void (async () => { for (const movie of selectedArchiveMovies) { if (!pinnedVideoIds.has(`archive:${movie.identifier}`)) await handlePinArchiveMovie(movie); } })()} disabled={selectedArchiveMovies.length === 0} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Pin selected</button>
                  <button type="button" onClick={() => void (async () => { for (const movie of selectedArchiveMovies) { if (pinnedVideoIds.has(`archive:${movie.identifier}`)) await handlePinArchiveMovie(movie); } })()} disabled={!selectedArchiveMovies.some((movie) => pinnedVideoIds.has(`archive:${movie.identifier}`))} className="rounded-md border border-[var(--border)] px-2.5 py-1.5 nook-type-caption text-[var(--muted)] disabled:opacity-50">Unpin selected</button>
                  <span className="nook-type-caption text-[var(--muted)]">Archive checks resolve each film before testing playback.</span>
                </div>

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
                            <input type="checkbox" checked={selectedArchiveIds.has(movie.identifier)} onChange={(event) => setSelectedArchiveIds((current) => { const next = new Set(current); if (event.target.checked) next.add(movie.identifier); else next.delete(movie.identifier); return next; })} aria-label={`Select ${movie.title}`} className="h-3.5 w-3.5 shrink-0 accent-[var(--pink)]" />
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
                              {renderStreamStatus(`archive:${movie.identifier}`)}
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
