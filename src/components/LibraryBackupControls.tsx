import { useRef, useState } from 'react';
import { Download, FileUp } from 'lucide-react';
import type {
  AudioTrack,
  LocalMediaPlaceholder,
  TrackSource,
  VideoLoopItem,
} from '../types/media';
import { isSafeBackupMediaUrl } from '../utils/securityValidation';

interface LibraryBackupControlsProps {
  tracks: AudioTrack[];
  favoriteIds: Set<string>;
  pinnedVideos: VideoLoopItem[];
  localPlaceholders: LocalMediaPlaceholder[];
  onImportLibraryBackup: (
    items: VideoLoopItem[],
    favoriteTracks: AudioTrack[],
    favoriteIds: string[],
    localPlaceholders?: LocalMediaPlaceholder[]
  ) => void;
  expanded?: boolean;
}

export function LibraryBackupControls({
  tracks,
  favoriteIds,
  pinnedVideos,
  localPlaceholders,
  onImportLibraryBackup,
  expanded = false,
}: LibraryBackupControlsProps) {
  const [message, setMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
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

    const exportedPlaceholderIds = new Set(exportedPlaceholders.map((item) => item.id));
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
    setMessage(
      `Exported ${exportableFavoriteTracks.length} audio favorite(s) and ${exportablePins.length} pinned video(s).${localNote}`
    );
  };

  const handleImport = async (file?: File) => {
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
      setMessage(
        `Restored ${validFavoriteTracks.length} audio favorite(s), ${validItems.length} pinned video(s), and ${validFavoriteIds.length} favorite tag(s).${placeholderNote}${skippedNote}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not import that JSON file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const buttonClass = expanded
    ? 'flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer'
    : 'shrink-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2 text-[var(--muted)] transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer';

  return (
    <div className={expanded ? 'flex flex-wrap gap-2' : 'flex gap-2'}>
      <button
        type="button"
        onClick={handleExport}
        disabled={pinnedVideos.length === 0 && favoriteIds.size === 0}
        title="Export audio favorites and Watch Later pins as a Nook JSON backup"
        aria-label="Export full Nook library backup"
        className={buttonClass}
      >
        <Download className="h-4 w-4" />
        {expanded && 'Back up library'}
      </button>
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        title="Import a Nook library or older pins backup"
        aria-label="Import Nook library backup"
        className={buttonClass}
      >
        <FileUp className="h-4 w-4" />
        {expanded && 'Import library backup'}
      </button>
      <input
        id="library-backup-import-file"
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(event) => void handleImport(event.target.files?.[0])}
      />
      {message && (
        <p role="status" className={`basis-full rounded-md border border-[var(--border)] bg-[var(--bg)]/70 px-2.5 py-1.5 nook-type-label text-[var(--muted)] ${expanded ? '' : 'mt-2'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
