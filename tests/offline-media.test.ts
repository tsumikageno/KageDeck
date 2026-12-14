import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isOfflineMediaUrlSupported,
  isRequiredStorageAvailable,
} from '../src/utils/offlineMedia';

test('offline storage guard accepts unknown estimates and rejects exhausted quota', () => {
  assert.equal(isRequiredStorageAvailable(undefined, undefined, 1024), true);
  assert.equal(isRequiredStorageAvailable(10000, 9000, 1001), false);
  assert.equal(isRequiredStorageAvailable(10000, 9000, 1000), true);
});

test('offline media eligibility is limited to same-origin built-in media files', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      location: {
        href: 'https://nook.example/library',
        origin: 'https://nook.example',
        protocol: 'https:',
      },
      caches: {},
    },
  });

  try {
    assert.equal(isOfflineMediaUrlSupported('/assets/built-in.mp3'), true);
    assert.equal(isOfflineMediaUrlSupported('/media/movie.mp4'), true);
    assert.equal(isOfflineMediaUrlSupported('https://cdn.example/movie.mp4'), false);
    assert.equal(isOfflineMediaUrlSupported('/api/movie.mp4'), false);
    assert.equal(isOfflineMediaUrlSupported('/assets/live.m3u8'), false);
  } finally {
    if (originalWindow) {
      Object.defineProperty(globalThis, 'window', originalWindow);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  }
});
