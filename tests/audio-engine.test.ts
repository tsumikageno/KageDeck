import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {AudioTrack} from '../src/types/media';
import type {AudioLoadingStatus} from '../src/utils/audioEngine';

class MockAudioNode {
  connect() {}
}

class MockAudioContext {
  state = 'running';
  currentTime = 0;
  destination = new MockAudioNode();
  createAnalyser() {
    return Object.assign(new MockAudioNode(), {
      fftSize: 0,
      smoothingTimeConstant: 0,
      frequencyBinCount: 128,
    });
  }
  createBiquadFilter() {
    return Object.assign(new MockAudioNode(), {
      type: 'lowshelf',
      frequency: {value: 0},
      gain: {value: 0, setTargetAtTime() {}},
    });
  }
  createGain() {
    return Object.assign(new MockAudioNode(), {
      gain: {value: 0, setTargetAtTime() {}},
    });
  }
  createMediaElementSource() {
    return new MockAudioNode();
  }
  resume() {
    return Promise.resolve();
  }
}

class MockAudio {
  static rejectNextPlay = false;
  src = '';
  preload = '';
  crossOrigin: string | null = null;
  volume = 1;
  paused = true;
  ended = false;
  currentTime = 0;
  duration = 90;
  listeners = new Map<string, () => void>();

  addEventListener(name: string, callback: () => void) {
    this.listeners.set(name, callback);
  }
  pause() {
    this.paused = true;
  }
  play() {
    if (MockAudio.rejectNextPlay) {
      MockAudio.rejectNextPlay = false;
      return Promise.reject(new Error('Autoplay was blocked'));
    }
    this.paused = false;
    this.listeners.get('play')?.();
    return Promise.resolve();
  }
}

test('audio loading status is published through a stable external-store snapshot', async () => {
  const {audioEngine} = await import('../src/utils/audioEngine');
  const notifications: Array<AudioLoadingStatus | null> = [];
  const unsubscribe = audioEngine.subscribeLoading(() => {
    notifications.push(audioEngine.getLoadingSnapshot());
  });

  try {
    audioEngine.publishLoadingStatus({
      loading: true,
      progress: {loadedBytes: 50, totalBytes: 100},
    });
    assert.deepEqual(audioEngine.getLoadingSnapshot(), {
      loading: true,
      progress: {loadedBytes: 50, totalBytes: 100},
    });
    assert.equal(notifications.length, 1);

    audioEngine.publishLoadingStatus({
      loading: true,
      progress: {loadedBytes: 50, totalBytes: 100},
    });
    assert.equal(notifications.length, 1);

    audioEngine.publishLoadingStatus(null);
    assert.equal(audioEngine.getLoadingSnapshot(), null);
    assert.equal(notifications.length, 2);
  } finally {
    audioEngine.publishLoadingStatus(null);
    unsubscribe();
  }
});

test('audio engine loads and starts a direct audio track', async () => {
  const originalWindow = globalThis.window;
  const originalAudio = globalThis.Audio;

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {AudioContext: MockAudioContext},
  });
  Object.defineProperty(globalThis, 'Audio', {
    configurable: true,
    value: MockAudio,
  });

  try {
    const {audioEngine} = await import('../src/utils/audioEngine');
    const track = {
      id: 'test-track',
      title: 'Test track',
      artist: 'KageDeck test',
      album: 'Test album',
      source: 'url',
      url: 'https://example.com/test.mp3',
      format: 'MP3',
    } as AudioTrack;

    await audioEngine.playTrack(track);

    const audioElement = (audioEngine as unknown as {audioEl: MockAudio}).audioEl;
    assert.equal(audioElement.src, track.url);
    assert.equal(audioElement.paused, false);

    const playStates: boolean[] = [];
    audioEngine.setListeners({onPlayStateChange: (playing) => playStates.push(playing)});
    MockAudio.rejectNextPlay = true;
    await assert.rejects(audioEngine.playTrack(track), /Autoplay was blocked/);
    assert.equal(audioElement.paused, true);
    assert.equal((audioEngine as unknown as {isPlayingState: boolean}).isPlayingState, false);
    assert.equal(playStates[playStates.length - 1], false);
  } finally {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: originalWindow,
    });
    Object.defineProperty(globalThis, 'Audio', {
      configurable: true,
      value: originalAudio,
    });
  }
});
