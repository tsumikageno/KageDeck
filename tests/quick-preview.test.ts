import assert from 'node:assert/strict';
import test from 'node:test';
import type { AudioTrack, VideoLoopItem } from '../src/types/media';
import { canQuickPreviewTrack, canQuickPreviewVisual } from '../src/utils/quickPreview';

function audioTrack(overrides: Partial<AudioTrack> = {}): AudioTrack {
  return {
    id: 'track-1',
    title: 'Preview track',
    artist: 'Artist',
    album: 'Album',
    url: 'https://media.example/track.mp3',
    source: 'url',
    format: 'MP3',
    ...overrides,
  };
}

function visualItem(overrides: Partial<VideoLoopItem> = {}): VideoLoopItem {
  return {
    id: 'visual-1',
    title: 'Preview visual',
    kind: 'video',
    url: 'https://media.example/visual.mp4',
    source: 'url',
    format: 'MP4',
    ...overrides,
  };
}

test('quick preview accepts directly playable audio and visuals', () => {
  assert.equal(canQuickPreviewTrack(audioTrack()), true);
  assert.equal(canQuickPreviewVisual(visualItem()), true);
});

test('quick preview rejects live and authenticated audio sources', () => {
  assert.equal(canQuickPreviewTrack(audioTrack({ isLiveStream: true })), false);
  assert.equal(canQuickPreviewTrack(audioTrack({ source: 'radio' })), false);
  assert.equal(canQuickPreviewTrack(audioTrack({ source: 'gdrive' })), false);
  assert.equal(canQuickPreviewTrack(audioTrack({ isPrivateRepo: true })), false);
});

test('quick preview rejects live, HLS, and authenticated visual sources', () => {
  assert.equal(canQuickPreviewVisual(visualItem({ isLiveStream: true })), false);
  assert.equal(canQuickPreviewVisual(visualItem({ url: 'https://media.example/live.m3u8' })), false);
  assert.equal(canQuickPreviewVisual(visualItem({ source: 'gdrive' })), false);
  assert.equal(canQuickPreviewVisual(visualItem({ isPrivateRepo: true })), false);
});
