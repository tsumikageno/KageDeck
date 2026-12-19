import { ArrowRight, Film, Music2, Play, Radio, Search, Tv } from 'lucide-react';
import type { AudioTrack, VideoLoopItem } from '../types/media';
import {
  DEFAULT_BROWSE_RADIO_TITLES,
  DEFAULT_BROWSE_TV_TITLES,
  rankBrowseRecommendations,
} from '../utils/browseDefaults';
import { rankRecommendations, type MediaActivity } from '../utils/mediaRecommendations';
import type { PresetRadioStation } from '../utils/mediaSources';
import type { PresetTvChannel } from '../utils/tvAndMovies';

interface StageBrowseHomeProps {
  tvChannels: PresetTvChannel[];
  continueVideos: VideoLoopItem[];
  archiveVideos: VideoLoopItem[];
  tracks: AudioTrack[];
  radioStations: PresetRadioStation[];
  activity: MediaActivity[];
  searchQuery: string;
  onPlayTv: (channel: PresetTvChannel) => void;
  onPlayVideo: (item: VideoLoopItem) => void;
  onPlayTrack: (track: AudioTrack) => void;
  onPlayRadio: (station: PresetRadioStation) => void;
  onOpenTv: () => void;
  onOpenArchive: () => void;
  onOpenMusic: () => void;
  onOpenRadio: () => void;
}

interface BrowseCardProps {
  title: string;
  subtitle: string;
  imageUrl?: string;
  icon: typeof Tv;
  onPlay: () => void;
}

function BrowseCard({ title, subtitle, imageUrl, icon: Icon, onPlay }: BrowseCardProps) {
  return (
    <button
      type="button"
      onClick={onPlay}
      className="group min-w-36 flex-1 basis-36 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)] text-left transition-colors hover:border-[var(--rose)]/60 hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pink)] sm:min-w-0 sm:basis-auto"
    >
      <div className="relative flex aspect-[16/9] items-center justify-center overflow-hidden bg-[var(--bg)]">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain p-3 transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <Icon aria-hidden="true" className="h-7 w-7 text-[var(--pink)]" />
        )}
        <span className="absolute right-2 bottom-2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pink)] text-black opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Play aria-hidden="true" className="ml-0.5 h-3.5 w-3.5 fill-current" />
        </span>
      </div>
      <div className="min-w-0 px-3 py-2.5">
        <p className="truncate text-sm font-medium text-[var(--text)]">{title}</p>
        <p className="mt-0.5 truncate nook-type-label text-[var(--muted)]">{subtitle}</p>
      </div>
    </button>
  );
}

interface BrowseSectionProps {
  title: string;
  description: string;
  icon: typeof Tv;
  onOpen: () => void;
  children: React.ReactNode;
}

function BrowseSection({ title, description, icon: Icon, onOpen, children }: BrowseSectionProps) {
  return (
    <section aria-labelledby={`stage-browse-${title.toLowerCase().replace(/\s+/g, '-')}`}>
      <div className="mb-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--pink)]" />
            <h2
              id={`stage-browse-${title.toLowerCase().replace(/\s+/g, '-')}`}
              className="font-display text-lg font-medium tracking-tight text-[var(--text)]"
            >
              {title}
            </h2>
          </div>
          <p className="mt-0.5 nook-type-label text-[var(--muted)]">{description}</p>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 nook-type-caption font-medium text-[var(--muted)] transition-colors hover:bg-[var(--card)] hover:text-[var(--pink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pink)]"
        >
          More
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:thin] sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-4">
        {children}
      </div>
    </section>
  );
}

export function StageBrowseHome({
  tvChannels,
  continueVideos,
  archiveVideos,
  tracks,
  radioStations,
  activity,
  searchQuery,
  onPlayTv,
  onPlayVideo,
  onPlayTrack,
  onPlayRadio,
  onOpenTv,
  onOpenArchive,
  onOpenMusic,
  onOpenRadio,
}: StageBrowseHomeProps) {
  const query = searchQuery.trim().toLowerCase();
  const emptyMessage = (defaultMessage: string, filteredMessage: string) =>
    query ? filteredMessage.replace('{query}', searchQuery.trim()) : defaultMessage;
  const matches = (...values: Array<string | undefined>) =>
    !query || values.some((value) => value?.toLowerCase().includes(query));
  const liveTv = rankBrowseRecommendations(
    tvChannels.filter((channel) => matches(channel.title, channel.genre, channel.country)),
    activity,
    (channel) => ({ id: channel.id, kind: 'tv', category: channel.genre }),
    (channel) => channel.title,
    DEFAULT_BROWSE_TV_TITLES,
    Boolean(query),
    8
  );
  const continueWatching = rankRecommendations(
    continueVideos.filter((item) => matches(item.title, item.format)),
    activity,
    (item) => ({
      id: item.id,
      kind: item.videoCategory === 'movie' ? 'movie' : 'tv',
      category: item.videoCategory || 'tv',
    }),
    8
  );
  const archive = rankRecommendations(
    archiveVideos.filter((item) => matches(item.title, item.format)),
    activity,
    (item) => ({ id: item.id, kind: 'movie', category: 'movie' }),
    8
  );
  const music = rankRecommendations(
    tracks.filter((track) => matches(track.title, track.artist, track.album)),
    activity,
    (track) => ({
      id: track.id,
      kind: track.source === 'radio' ? 'radio' : 'music',
      category: track.source === 'radio' ? 'radio' : track.artist,
    }),
    8
  );
  const radio = rankBrowseRecommendations(
    radioStations.filter((station) => matches(station.title, station.genre, station.region)),
    activity,
    (station) => ({ id: station.id, kind: 'radio', category: station.region }),
    (station) => station.title,
    DEFAULT_BROWSE_RADIO_TITLES,
    Boolean(query),
    8
  );
  const searchResults = query
    ? [
        ...liveTv.slice(0, 4).map((channel) => ({
          id: `tv:${channel.id}`,
          title: channel.title,
          subtitle: `TV · ${channel.country || channel.genre}`,
          imageUrl: channel.logo,
          icon: Tv,
          onPlay: () => onPlayTv(channel),
        })),
        ...radio.slice(0, 4).map((station) => ({
          id: `radio:${station.id}`,
          title: station.title,
          subtitle: `Radio · ${station.genre}`,
          imageUrl: undefined,
          icon: Radio,
          onPlay: () => onPlayRadio(station),
        })),
        ...continueWatching.slice(0, 4).map((item) => ({
          id: `video:${item.id}`,
          title: item.title,
          subtitle: item.videoCategory === 'movie' ? 'Archive movie' : 'Pinned video',
          imageUrl: item.posterUrl || item.logo,
          icon: Film,
          onPlay: () => onPlayVideo(item),
        })),
        ...music
          .filter((track) => track.source !== 'radio')
          .slice(0, 4)
          .map((track) => ({
            id: `music:${track.id}`,
            title: track.title,
            subtitle: `Music · ${track.artist || track.album || 'Track'}`,
            imageUrl: undefined,
            icon: Music2,
            onPlay: () => onPlayTrack(track),
          })),
      ].slice(0, 12)
    : [];

  return (
    <div className="mb-6 space-y-7 rounded-2xl border border-[var(--border)] bg-[var(--bg)]/70 p-4 sm:p-5">
      <div>
        <p className="nook-type-caption font-semibold uppercase tracking-[0.18em] text-[var(--pink)]">
          Browse your nook
        </p>
        <h1 className="mt-1 font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
          What do you want to carry?
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
          Pick something to watch or listen to. Use the detailed tabs when you want to search, filter, or manage the library.
        </p>
      </div>

      {query && (
        <BrowseSection
          title="Search results"
          description={`${searchResults.length} matches across TV, radio, music, and saved media`}
          icon={Search}
          onOpen={onOpenTv}
        >
          {searchResults.length > 0 ? (
            searchResults.map((result) => (
              <BrowseCard
                key={result.id}
                title={result.title}
                subtitle={result.subtitle}
                imageUrl={result.imageUrl}
                icon={result.icon}
                onPlay={result.onPlay}
              />
            ))
          ) : (
            <p className="py-5 text-sm text-[var(--muted)]">
              No local matches yet. Try the detailed TV, Archive, or Radio tabs for broader discovery.
            </p>
          )}
        </BrowseSection>
      )}

      <BrowseSection
        title="Continue Watching"
        description="Your pinned live channels and archive picks"
        icon={Play}
        onOpen={onOpenTv}
      >
        {continueWatching.length > 0 ? (
          continueWatching.map((item) => (
            <BrowseCard
              key={item.id}
              title={item.title}
              subtitle={item.videoCategory === 'movie' ? 'Archive movie' : 'Pinned video'}
              imageUrl={item.posterUrl || item.logo}
              icon={Film}
              onPlay={() => onPlayVideo(item)}
            />
          ))
        ) : (
          <p className="py-5 text-sm text-[var(--muted)]">
            {emptyMessage('Pin a channel or movie and it will appear here.', 'No saved videos match “{query}”.')}
          </p>
        )}
      </BrowseSection>

      <BrowseSection
        title="Live TV"
        description="Logo-first channels from the shared TV catalog"
        icon={Tv}
        onOpen={onOpenTv}
      >
        {liveTv.length > 0 ? (
          liveTv.map((channel) => (
            <BrowseCard
              key={channel.id}
              title={channel.title}
              subtitle={channel.country || channel.genre}
              imageUrl={channel.logo}
              icon={Tv}
              onPlay={() => onPlayTv(channel)}
            />
          ))
        ) : (
          <p className="py-5 text-sm text-[var(--muted)]">
            {emptyMessage('The TV catalog is still loading.', 'No TV channels match “{query}”.')}
          </p>
        )}
      </BrowseSection>

      <BrowseSection
        title="Archive"
        description="Public-domain movies you have pinned"
        icon={Film}
        onOpen={onOpenArchive}
      >
        {archive.length > 0 ? (
          archive.map((item) => (
            <BrowseCard
              key={`archive-${item.id}`}
              title={item.title}
              subtitle="Archive movie"
              imageUrl={item.posterUrl}
              icon={Film}
              onPlay={() => onPlayVideo(item)}
            />
          ))
        ) : (
          <p className="py-5 text-sm text-[var(--muted)]">
            {emptyMessage('Search the Archive tab to find movies to pin.', 'No archive picks match “{query}”.')}
          </p>
        )}
      </BrowseSection>

      <BrowseSection
        title="Featured Radio"
        description="Curated live stations for focus, sleep, and soundtracks"
        icon={Radio}
        onOpen={onOpenRadio}
      >
        {radio.length > 0 ? (
          radio.map((station) => (
            <BrowseCard
              key={station.id}
              title={station.title}
              subtitle={station.genre}
              icon={Radio}
              onPlay={() => onPlayRadio(station)}
            />
          ))
        ) : (
          <p className="py-5 text-sm text-[var(--muted)]">
            {emptyMessage('Featured radio stations are unavailable.', 'No radio stations match “{query}”.')}
          </p>
        )}
      </BrowseSection>

      <BrowseSection
        title="Music"
        description="Your available tracks and radio additions"
        icon={Music2}
        onOpen={onOpenMusic}
      >
        {music.length > 0 ? (
          music.map((track) => (
            <BrowseCard
              key={track.id}
              title={track.title}
              subtitle={track.artist || track.album || 'Track'}
              icon={Music2}
              onPlay={() => onPlayTrack(track)}
            />
          ))
        ) : (
          <p className="py-5 text-sm text-[var(--muted)]">
            {emptyMessage('Add music to see tracks here.', 'No tracks match “{query}”.')}
          </p>
        )}
      </BrowseSection>
    </div>
  );
}
