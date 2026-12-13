import type { LocalMediaPlaceholder, VideoLoopItem } from '../types/media';
import {
  formatTrackTitle,
  getExtension,
  isGifExtension,
  isVideoExtension,
} from './githubLoader';

/**
 * Device-local media identity and re-link matching, extracted from App.tsx so the
 * delicate rules behind it (stable vs. unique keys, ambiguity handling, legacy id
 * migration) can be unit-tested in isolation and reasoned about without React.
 *
 * The guiding rule throughout: a path/title/legacy match is only trusted when it
 * is *unique* — both among the stored placeholders and among the uploaded batch.
 * Anything ambiguous is left unresolved rather than guessed, so a re-link never
 * favorites or pins the wrong file.
 */

/** The subset of a picked/dropped `File` these helpers depend on. */
export interface LocalFileLike {
  name: string;
  size: number;
  lastModified: number;
  type: string;
  webkitRelativePath?: string;
}

/** The identity fields a freshly added local track exposes to re-link matching. */
export interface TrackIdentity {
  id: string;
  title: string;
  path?: string;
  sizeBytes?: number;
}

/** Per-file descriptor shared across a single upload batch to disambiguate videos. */
export interface VideoBatchDescriptor {
  title: string;
  sizeBytes: number;
  path: string;
  legacyId: string;
}

/** Result of matching a stored audio placeholder against a set of added tracks. */
export interface LocalAudioRemapResult {
  resolvedPlaceholderIds: Set<string>;
  favoriteRemaps: Array<{ from: string; to: string }>;
}

/**
 * Stable, cross-batch identity for a device-local file: the folder-relative path
 * when the picker provides one, otherwise name + modification time (the only
 * attributes a dropped file exposes). It is what re-link matching compares, so it
 * must never depend on the order files were selected.
 */
export function stableLocalPath(
  file: Pick<LocalFileLike, 'name' | 'lastModified' | 'webkitRelativePath'>
): string {
  return file.webkitRelativePath || `${file.name}::${file.lastModified}`;
}

/**
 * Primary key fragment for a device-local file. Two files can share a stable path
 * (e.g. timestamp-preserved copies dropped together), so append a per-batch
 * occurrence suffix when that happens to keep their keys — and their IndexedDB
 * records — from colliding. The suffix guarantees uniqueness only; because it
 * follows selection order it is never used for re-link matching, so such files
 * stay unresolved until a stable discriminator exists.
 */
export function uniqueLocalKey(stablePath: string, seen: Map<string, number>): string {
  const count = (seen.get(stablePath) ?? 0) + 1;
  seen.set(stablePath, count);
  return count === 1 ? stablePath : `${stablePath}::#${count}`;
}

/** True when a dropped/picked file should be handled as a visual (video/GIF). */
export function isVideoFile(file: Pick<LocalFileLike, 'name' | 'type'>): boolean {
  const ext = getExtension(file.name);
  return (
    isVideoExtension(ext) ||
    isGifExtension(ext) ||
    file.type.startsWith('video/') ||
    file.type === 'image/gif'
  );
}

/** Pre-fix device-local audio id, keyed only by name + size. */
export function legacyLocalAudioId(file: Pick<LocalFileLike, 'name' | 'size'>): string {
  return `local:${file.name}:${file.size}`;
}

/** Pre-fix device-local video id, keyed only by name + size. */
export function legacyLocalVideoId(file: Pick<LocalFileLike, 'name' | 'size'>): string {
  return `local-vid:${file.name}:${file.size}`;
}

/** Current device-local audio id, folding in the stable path via `seenPaths`. */
export function localAudioId(file: LocalFileLike, seenPaths: Map<string, number>): string {
  return `local:${uniqueLocalKey(stableLocalPath(file), seenPaths)}:${file.size}`;
}

/** Current device-local video id, folding in the stable path via `seenPaths`. */
export function localVideoId(
  file: LocalFileLike,
  seenPaths?: Map<string, number>
): string {
  const stable = stableLocalPath(file);
  return `local-vid:${seenPaths ? uniqueLocalKey(stable, seenPaths) : stable}:${file.size}`;
}

/**
 * Build the shared video descriptors for an upload batch. Video pins re-link one
 * file at a time, so the batch's descriptors let the title/size fallback know when
 * two same-named uploads would make a match ambiguous.
 */
export function buildVideoBatchDescriptors(files: LocalFileLike[]): VideoBatchDescriptor[] {
  return files.filter(isVideoFile).map((file) => ({
    title: formatTrackTitle(file.name),
    sizeBytes: file.size,
    path: stableLocalPath(file),
    legacyId: legacyLocalVideoId(file),
  }));
}

/** Title + size equality used as the audio re-link fallback. */
export function audioTitleSizeMatches(
  placeholder: Pick<LocalMediaPlaceholder, 'mediaType' | 'title' | 'sizeBytes'>,
  track: TrackIdentity
): boolean {
  return (
    placeholder.mediaType === 'audio' &&
    placeholder.title === track.title &&
    (!placeholder.sizeBytes || placeholder.sizeBytes === track.sizeBytes)
  );
}

/**
 * Resolve the freshly added track a stored audio placeholder should re-link to.
 *
 * Match on the stable path first; fall back to title/size only when it maps
 * exactly one placeholder to one added track. Order-derived keys are never
 * compared, so ambiguous uploads stay unresolved.
 */
export function resolveAddedLocalAudioTrack(
  placeholder: LocalMediaPlaceholder,
  addedTracks: TrackIdentity[],
  allPlaceholders: LocalMediaPlaceholder[],
  reservedTrackIds?: ReadonlySet<string>
): TrackIdentity | null {
  if (placeholder.mediaType !== 'audio') return null;
  const pathMatches = addedTracks.filter(
    (t) =>
      placeholder.path !== undefined &&
      t.path === placeholder.path &&
      (!placeholder.sizeBytes || placeholder.sizeBytes === t.sizeBytes)
  );
  if (pathMatches.length === 1) {
    // The path must single out one placeholder as well as one track: two favorites
    // can share a stable path (same-name, same-mtime drops), and collapsing both
    // onto one freshly linked file would lose a favorite.
    const track = pathMatches[0];
    const pathClaimants = allPlaceholders.filter(
      (q) =>
        q.mediaType === 'audio' &&
        q.path === track.path &&
        (!q.sizeBytes || q.sizeBytes === track.sizeBytes)
    );
    return pathClaimants.length === 1 ? track : null;
  }
  // Never let the title/size fallback reclaim a track another placeholder already
  // owns by an exact stable-path match (see the reservation pass in
  // `computeLocalAudioFavoriteRemaps`).
  const candidates = addedTracks.filter(
    (t) => !reservedTrackIds?.has(t.id) && audioTitleSizeMatches(placeholder, t)
  );
  if (candidates.length !== 1) return null;
  const match = candidates[0];
  if (allPlaceholders.filter((q) => audioTitleSizeMatches(q, match)).length !== 1) return null;
  return match;
}

/**
 * Compute which stored audio placeholders resolved to freshly added tracks, and
 * which favorite tags must move as a result. Also migrates favorites persisted
 * under the legacy `local:<name>:<size>` id, trusting a legacy id only when
 * exactly one freshly added file claims it.
 */
export function computeLocalAudioFavoriteRemaps(params: {
  placeholders: LocalMediaPlaceholder[];
  addedTracks: TrackIdentity[];
  addedTrackLegacyIds: Array<{ id: string; legacyId: string }>;
  favoriteIds: Set<string>;
}): LocalAudioRemapResult {
  const { placeholders, addedTracks, addedTrackLegacyIds, favoriteIds } = params;
  const resolvedPlaceholderIds = new Set<string>();
  const favoriteRemaps: Array<{ from: string; to: string }> = [];
  // Reserve every track a placeholder claims by an exact stable-path match *before*
  // running the title/size fallback. Otherwise a placeholder with a stale path but a
  // matching title/size could snatch a track that another placeholder already owns
  // by path, collapsing two favorites onto one file.
  const reservedTrackIds = new Set<string>();
  for (const p of placeholders) {
    if (p.mediaType !== 'audio' || p.path === undefined) continue;
    const pathMatches = addedTracks.filter(
      (t) => t.path === p.path && (!p.sizeBytes || p.sizeBytes === t.sizeBytes)
    );
    if (pathMatches.length === 1) reservedTrackIds.add(pathMatches[0].id);
  }
  for (const p of placeholders) {
    const match = resolveAddedLocalAudioTrack(p, addedTracks, placeholders, reservedTrackIds);
    if (!match) continue;
    resolvedPlaceholderIds.add(p.id);
    if (match.id !== p.id) favoriteRemaps.push({ from: p.id, to: match.id });
  }
  for (const { id, legacyId } of addedTrackLegacyIds) {
    if (id === legacyId || !favoriteIds.has(legacyId)) continue;
    if (addedTrackLegacyIds.filter((r) => r.legacyId === legacyId).length !== 1) continue;
    favoriteRemaps.push({ from: legacyId, to: id });
  }
  return { resolvedPlaceholderIds, favoriteRemaps };
}

/**
 * Pick the placeholder a re-linked video pin should move onto, or `null` when no
 * unambiguous candidate exists. Prefer an exact stored-path match (only when the
 * batch also holds just one file at that path); otherwise fall back to title/size
 * only when both the placeholder set and the batch identify a single candidate.
 */
export function resolveVideoPinRemapId(params: {
  placeholders: LocalMediaPlaceholder[];
  batch?: VideoBatchDescriptor[];
  currentId: string;
  title: string;
  path: string;
  sizeBytes: number;
}): string | null {
  const { placeholders, batch, currentId, title, path, sizeBytes } = params;
  // If a placeholder already carries this upload's id, the pin is already linked:
  // leave it untouched. Running the title/size fallback here would let the
  // `p.id !== currentId` exclusion expose a second same-title/size placeholder with
  // a different path and move the pin onto the wrong file.
  if (placeholders.some((p) => p.mediaType === 'video' && p.id === currentId)) return null;
  const pathMatches = placeholders.filter(
    (p) =>
      p.mediaType === 'video' &&
      p.id !== currentId &&
      p.path === path &&
      (!p.sizeBytes || p.sizeBytes === sizeBytes)
  );
  const titleSizeMatches = placeholders.filter(
    (p) =>
      p.mediaType === 'video' &&
      p.id !== currentId &&
      p.title === title &&
      (!p.sizeBytes || p.sizeBytes === sizeBytes)
  );
  const batchMatches = (batch ?? []).filter(
    (b) => b.title === title && (!b.sizeBytes || !sizeBytes || b.sizeBytes === sizeBytes)
  );
  // Two files can share a stable path (identical name, size, and mtime — e.g.
  // timestamp-preserved copies). The path then no longer identifies *this* file,
  // so refuse to re-link on it: otherwise which copy claims the pin would hinge on
  // selection order. A lone upload (no batch) is always unambiguous.
  const pathIsUniqueInBatch = batch ? batch.filter((b) => b.path === path).length === 1 : true;
  if (pathMatches.length === 1 && pathIsUniqueInBatch) return pathMatches[0].id;
  if (titleSizeMatches.length === 1 && batchMatches.length <= 1) return titleSizeMatches[0].id;
  return null;
}

/**
 * Whether a video upload should retire the pre-fix `local-vid:<name>:<size>` id.
 * Migrate only when this upload is the sole claimant of the legacy key and a
 * pre-fix record or pin actually exists under it.
 */
export function shouldMigrateLegacyVideoId(params: {
  legacyId: string;
  currentId: string;
  batch?: VideoBatchDescriptor[];
  hasLegacyRecord: boolean;
  hasLegacyPin: boolean;
}): boolean {
  const { legacyId, currentId, batch, hasLegacyRecord, hasLegacyPin } = params;
  const legacyIdIsSoleClaim =
    legacyId !== currentId &&
    (batch ? batch.filter((b) => b.legacyId === legacyId).length === 1 : true);
  return legacyIdIsSoleClaim && (hasLegacyRecord || hasLegacyPin);
}

/**
 * Build the Watch Later pin restored from a backup import. Use the live visual
 * when the media is already present on this device (folding the placeholder's
 * stable path/size in, since a live IndexedDB item carries none), otherwise a
 * blank placeholder pin that re-linking will later resolve.
 */
export function buildPinnedLocalBackupPin(
  live: VideoLoopItem | undefined,
  placeholder: LocalMediaPlaceholder
): VideoLoopItem {
  if (live) {
    return {
      ...live,
      url: live.url.startsWith('blob:') ? '' : live.url,
      path: placeholder.path ?? live.path,
      sizeBytes: placeholder.sizeBytes ?? live.sizeBytes,
    };
  }
  return {
    id: placeholder.id,
    title: placeholder.title,
    kind: placeholder.kind ?? 'video',
    url: '',
    source: placeholder.source,
    format: placeholder.format,
    path: placeholder.path,
    sizeBytes: placeholder.sizeBytes,
  };
}
