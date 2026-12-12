import assert from 'node:assert/strict';
import test from 'node:test';
import type { LocalMediaPlaceholder, VideoLoopItem } from '../src/types/media';
import {
  buildPinnedLocalBackupPin,
  buildVideoBatchDescriptors,
  computeLocalAudioFavoriteRemaps,
  isVideoFile,
  legacyLocalAudioId,
  legacyLocalVideoId,
  localAudioId,
  localVideoId,
  resolveAddedLocalAudioTrack,
  resolveVideoPinRemapId,
  shouldMigrateLegacyVideoId,
  stableLocalPath,
  uniqueLocalKey,
  type LocalFileLike,
  type TrackIdentity,
  type VideoBatchDescriptor,
} from '../src/utils/localMedia';

function file(
  name: string,
  opts: { size?: number; lastModified?: number; type?: string; path?: string } = {}
): LocalFileLike {
  return {
    name,
    size: opts.size ?? 1000,
    lastModified: opts.lastModified ?? 1,
    type: opts.type ?? '',
    webkitRelativePath: opts.path,
  };
}

function audioPlaceholder(over: Partial<LocalMediaPlaceholder> = {}): LocalMediaPlaceholder {
  return { id: 'ph-audio', mediaType: 'audio', title: 'Song', source: 'folder', format: 'MP3', ...over };
}

function videoPlaceholder(over: Partial<LocalMediaPlaceholder> = {}): LocalMediaPlaceholder {
  return { id: 'ph-video', mediaType: 'video', title: 'Clip', source: 'folder', format: 'MP4', ...over };
}

function track(over: Partial<TrackIdentity> & { id: string }): TrackIdentity {
  return { title: 'Song', ...over };
}

test('stableLocalPath prefers the folder-relative path and falls back to name::mtime', () => {
  assert.equal(stableLocalPath(file('a.mp3', { path: 'album/a.mp3', lastModified: 5 })), 'album/a.mp3');
  assert.equal(stableLocalPath(file('a.mp3', { lastModified: 5 })), 'a.mp3::5');
});

test('uniqueLocalKey keeps the first key stable and suffixes later duplicates', () => {
  const seen = new Map<string, number>();
  assert.equal(uniqueLocalKey('p', seen), 'p');
  assert.equal(uniqueLocalKey('p', seen), 'p::#2');
  assert.equal(uniqueLocalKey('p', seen), 'p::#3');
  assert.equal(uniqueLocalKey('q', seen), 'q');
});

test('isVideoFile classifies by extension and MIME type', () => {
  assert.equal(isVideoFile(file('clip.mp4')), true);
  assert.equal(isVideoFile(file('anim.gif')), true);
  assert.equal(isVideoFile(file('clip', { type: 'video/webm' })), true);
  assert.equal(isVideoFile(file('pic', { type: 'image/gif' })), true);
  assert.equal(isVideoFile(file('song.mp3', { type: 'audio/mpeg' })), false);
});

test('legacy id helpers reproduce the pre-fix name::size keys', () => {
  const f = file('clip.mp4', { size: 100 });
  assert.equal(legacyLocalAudioId(f), 'local:clip.mp4:100');
  assert.equal(legacyLocalVideoId(f), 'local-vid:clip.mp4:100');
});

test('localAudioId is order-independent when stable paths differ', () => {
  const a = file('a.mp3', { size: 1, path: 'a.mp3' });
  const b = file('b.mp3', { size: 2, path: 'b.mp3' });
  const forward = new Map<string, number>();
  const reverse = new Map<string, number>();
  const idsForward = [localAudioId(a, forward), localAudioId(b, forward)];
  const idsReverse = [localAudioId(b, reverse), localAudioId(a, reverse)];
  assert.deepEqual(idsForward, ['local:a.mp3:1', 'local:b.mp3:2']);
  assert.deepEqual(idsReverse, ['local:b.mp3:2', 'local:a.mp3:1']);
  assert.equal(idsForward[0], idsReverse[1]);
  assert.equal(idsForward[1], idsReverse[0]);
});

test('two identical-name/size/mtime files get distinct keys via the occurrence suffix', () => {
  const a = file('dup.mp3', { size: 5, lastModified: 9, path: 'x/dup.mp3' });
  const b = file('dup.mp3', { size: 5, lastModified: 9, path: 'x/dup.mp3' });
  const seen = new Map<string, number>();
  assert.equal(localAudioId(a, seen), 'local:x/dup.mp3:5');
  assert.equal(localAudioId(b, seen), 'local:x/dup.mp3::#2:5');
});

test('localVideoId folds the stable path and disambiguates duplicates', () => {
  assert.equal(localVideoId(file('clip.mp4', { size: 7, path: 'v/clip.mp4' })), 'local-vid:v/clip.mp4:7');
  const seen = new Map<string, number>();
  const a = file('clip.mp4', { size: 7, lastModified: 3, path: 'v/clip.mp4' });
  const b = file('clip.mp4', { size: 7, lastModified: 3, path: 'v/clip.mp4' });
  assert.equal(localVideoId(a, seen), 'local-vid:v/clip.mp4:7');
  assert.equal(localVideoId(b, seen), 'local-vid:v/clip.mp4::#2:7');
});

test('buildVideoBatchDescriptors describes video files only', () => {
  const batch = buildVideoBatchDescriptors([
    file('Movie.mp4', { size: 100, path: 'v/Movie.mp4' }),
    file('song.mp3', { size: 5 }),
  ]);
  assert.equal(batch.length, 1);
  assert.equal(batch[0].title, 'Movie');
  assert.equal(batch[0].sizeBytes, 100);
  assert.equal(batch[0].path, 'v/Movie.mp4');
  assert.equal(batch[0].legacyId, 'local-vid:Movie.mp4:100');
});

test('resolveAddedLocalAudioTrack matches on a unique stable path', () => {
  const ph = audioPlaceholder({ id: 'ph1', title: 'Song', path: 'disc/song.mp3', sizeBytes: 10 });
  const linked = track({ id: 'local:disc/song.mp3:10', path: 'disc/song.mp3', sizeBytes: 10 });
  assert.equal(resolveAddedLocalAudioTrack(ph, [linked], [ph])?.id, linked.id);
});

test('resolveAddedLocalAudioTrack leaves a path shared by two placeholders unresolved', () => {
  const phA = audioPlaceholder({ id: 'phA', path: 'dup.mp3', sizeBytes: 5 });
  const phB = audioPlaceholder({ id: 'phB', path: 'dup.mp3', sizeBytes: 5 });
  const linked = track({ id: 'local:dup.mp3:5', path: 'dup.mp3', sizeBytes: 5 });
  assert.equal(resolveAddedLocalAudioTrack(phA, [linked], [phA, phB]), null);
});

test('resolveAddedLocalAudioTrack falls back to title/size only when unique', () => {
  const ph = audioPlaceholder({ id: 'ph1', title: 'Song', sizeBytes: 10 });
  const a = track({ id: 'local:a:10', path: 'a.mp3', sizeBytes: 10 });
  const b = track({ id: 'local:b:10', path: 'b.mp3', sizeBytes: 10 });
  assert.equal(resolveAddedLocalAudioTrack(ph, [a, b], [ph]), null);
  assert.equal(resolveAddedLocalAudioTrack(ph, [a], [ph])?.id, 'local:a:10');
});

test('resolveAddedLocalAudioTrack ignores video placeholders', () => {
  const ph = videoPlaceholder({ id: 'v1', title: 'Song' });
  assert.equal(resolveAddedLocalAudioTrack(ph, [track({ id: 't', sizeBytes: 10 })], [ph]), null);
});

test('computeLocalAudioFavoriteRemaps moves a favorite from a resolved placeholder', () => {
  const ph = audioPlaceholder({ id: 'ph1', title: 'Song', path: 'disc/song.mp3', sizeBytes: 10 });
  const linked = track({ id: 'local:disc/song.mp3:10', path: 'disc/song.mp3', sizeBytes: 10 });
  const res = computeLocalAudioFavoriteRemaps({
    placeholders: [ph],
    addedTracks: [linked],
    addedTrackLegacyIds: [],
    favoriteIds: new Set(['ph1']),
  });
  assert.ok(res.resolvedPlaceholderIds.has('ph1'));
  assert.deepEqual(res.favoriteRemaps, [{ from: 'ph1', to: 'local:disc/song.mp3:10' }]);
});

test('computeLocalAudioFavoriteRemaps migrates a legacy favorite only when it is the sole claimant', () => {
  const legacy = 'local:song.mp3:10';
  const sole = computeLocalAudioFavoriteRemaps({
    placeholders: [],
    addedTracks: [],
    addedTrackLegacyIds: [{ id: 'local:disc/song.mp3:10', legacyId: legacy }],
    favoriteIds: new Set([legacy]),
  });
  assert.deepEqual(sole.favoriteRemaps, [{ from: legacy, to: 'local:disc/song.mp3:10' }]);

  const ambiguous = computeLocalAudioFavoriteRemaps({
    placeholders: [],
    addedTracks: [],
    addedTrackLegacyIds: [
      { id: 'local:a:10', legacyId: legacy },
      { id: 'local:b:10', legacyId: legacy },
    ],
    favoriteIds: new Set([legacy]),
  });
  assert.deepEqual(ambiguous.favoriteRemaps, []);
});

test('computeLocalAudioFavoriteRemaps leaves an ambiguous placeholder unresolved', () => {
  const phA = audioPlaceholder({ id: 'phA', title: 'Song', sizeBytes: 10 });
  const phB = audioPlaceholder({ id: 'phB', title: 'Song', sizeBytes: 10 });
  const a = track({ id: 'local:a:10', path: 'a.mp3', sizeBytes: 10 });
  const b = track({ id: 'local:b:10', path: 'b.mp3', sizeBytes: 10 });
  const res = computeLocalAudioFavoriteRemaps({
    placeholders: [phA, phB],
    addedTracks: [a, b],
    addedTrackLegacyIds: [],
    favoriteIds: new Set(['phA', 'phB']),
  });
  assert.equal(res.resolvedPlaceholderIds.size, 0);
  assert.deepEqual(res.favoriteRemaps, []);
});

test('resolveVideoPinRemapId re-links a unique path match', () => {
  const ph = videoPlaceholder({ id: 'pin1', title: 'Clip', path: 'v/clip.mp4', sizeBytes: 100 });
  const id = resolveVideoPinRemapId({
    placeholders: [ph],
    currentId: 'local-vid:v/clip.mp4:100',
    title: 'Clip',
    path: 'v/clip.mp4',
    sizeBytes: 100,
  });
  assert.equal(id, 'pin1');
});

test('resolveVideoPinRemapId refuses a path shared by two files in the batch', () => {
  const ph = videoPlaceholder({ id: 'pin1', title: 'Clip', path: 'v/clip.mp4', sizeBytes: 100 });
  const duplicateBatch: VideoBatchDescriptor[] = [
    { title: 'Clip', sizeBytes: 100, path: 'v/clip.mp4', legacyId: 'local-vid:clip.mp4:100' },
    { title: 'Clip', sizeBytes: 100, path: 'v/clip.mp4', legacyId: 'local-vid:clip.mp4:100' },
  ];
  const id = resolveVideoPinRemapId({
    placeholders: [ph],
    batch: duplicateBatch,
    currentId: 'local-vid:v/clip.mp4:100',
    title: 'Clip',
    path: 'v/clip.mp4',
    sizeBytes: 100,
  });
  assert.equal(id, null);
});

test('resolveVideoPinRemapId falls back to title/size when the path does not match', () => {
  const ph = videoPlaceholder({ id: 'pin1', title: 'Clip', sizeBytes: 100 });
  const id = resolveVideoPinRemapId({
    placeholders: [ph],
    currentId: 'x',
    title: 'Clip',
    path: 'v/clip.mp4',
    sizeBytes: 100,
  });
  assert.equal(id, 'pin1');
});

test('shouldMigrateLegacyVideoId requires a sole claimant and an existing record or pin', () => {
  const legacyId = 'local-vid:clip.mp4:100';
  const currentId = 'local-vid:v/clip.mp4:100';
  assert.equal(
    shouldMigrateLegacyVideoId({ legacyId, currentId, hasLegacyRecord: true, hasLegacyPin: false }),
    true
  );
  assert.equal(
    shouldMigrateLegacyVideoId({ legacyId, currentId, hasLegacyRecord: false, hasLegacyPin: false }),
    false
  );
  const batch: VideoBatchDescriptor[] = [
    { title: 'Clip', sizeBytes: 100, path: 'v/clip.mp4', legacyId },
    { title: 'Clip', sizeBytes: 100, path: 'v/clip.mp4', legacyId },
  ];
  assert.equal(
    shouldMigrateLegacyVideoId({ legacyId, currentId, batch, hasLegacyRecord: true, hasLegacyPin: true }),
    false
  );
  assert.equal(
    shouldMigrateLegacyVideoId({ legacyId, currentId: legacyId, hasLegacyRecord: true, hasLegacyPin: true }),
    false
  );
});

test('buildPinnedLocalBackupPin folds placeholder identity into a live pin and blanks blob URLs', () => {
  const live: VideoLoopItem = {
    id: 'pin1',
    title: 'Clip',
    kind: 'video',
    url: 'blob:local',
    source: 'local',
    format: 'MP4',
  };
  const ph = videoPlaceholder({ id: 'pin1', title: 'Clip', path: 'v/clip.mp4', sizeBytes: 100 });
  const pin = buildPinnedLocalBackupPin(live, ph);
  assert.equal(pin.id, 'pin1');
  assert.equal(pin.url, '');
  assert.equal(pin.path, 'v/clip.mp4');
  assert.equal(pin.sizeBytes, 100);

  const streamed = buildPinnedLocalBackupPin({ ...live, url: 'https://cdn.example.com/clip.mp4' }, ph);
  assert.equal(streamed.url, 'https://cdn.example.com/clip.mp4');
});

test('buildPinnedLocalBackupPin builds a blank placeholder pin when the media is absent', () => {
  const pin = buildPinnedLocalBackupPin(
    undefined,
    videoPlaceholder({ id: 'pin2', title: 'Gone', path: 'v/gone.mp4', sizeBytes: 42 })
  );
  assert.equal(pin.id, 'pin2');
  assert.equal(pin.title, 'Gone');
  assert.equal(pin.url, '');
  assert.equal(pin.path, 'v/gone.mp4');
  assert.equal(pin.sizeBytes, 42);
  assert.equal(pin.kind, 'video');
});
