import assert from 'node:assert/strict';
import test from 'node:test';
import { probeStreamAvailability } from '../src/utils/streamStatus';

type ListenerMap = Record<string, Array<() => void>>;

function installMediaProbeStub(onPlay?: (emit: (event: string) => void) => Promise<void> | void) {
  const origWindow = (globalThis as Record<string, unknown>).window;
  const origDocument = (globalThis as Record<string, unknown>).document;

  const listeners: ListenerMap = {};
  let paused = false;
  let loaded = false;
  let removedSrc = false;

  const emit = (event: string) => {
    const handlers = listeners[event] ? [...listeners[event]] : [];
    delete listeners[event];
    for (const handler of handlers) {
      handler();
    }
  };

  const fakeMedia = {
    preload: '',
    muted: false,
    playsInline: false,
    src: '',
    addEventListener(event: string, cb: () => void) {
      listeners[event] ??= [];
      listeners[event].push(cb);
    },
    removeAttribute(attr: string) {
      if (attr === 'src') {
        fakeMedia.src = '';
        removedSrc = true;
      }
    },
    pause() {
      paused = true;
    },
    load() {
      loaded = true;
    },
    play() {
      if (onPlay) {
        return Promise.resolve(onPlay(emit));
      }
      return Promise.resolve();
    },
  };

  (globalThis as Record<string, unknown>).window = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };
  (globalThis as Record<string, unknown>).document = {
    createElement: () => fakeMedia,
  };

  return {
    emit,
    getState: () => ({
      paused,
      loaded,
      removedSrc,
      src: fakeMedia.src,
      playsInline: fakeMedia.playsInline,
    }),
    restore() {
      if (origWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = origWindow;
      }
      if (origDocument === undefined) {
        delete (globalThis as Record<string, unknown>).document;
      } else {
        (globalThis as Record<string, unknown>).document = origDocument;
      }
    },
  };
}

test('probeStreamAvailability returns unavailable immediately if signal is already aborted', async () => {
  const controller = new AbortController();
  controller.abort();
  const status = await probeStreamAvailability('https://cdn.example.com/live.mp3', 'audio', 5000, controller.signal);
  assert.equal(status, 'unavailable');
});

test('probeStreamAvailability resolves online on playing event and cleans up media element', async () => {
  const stub = installMediaProbeStub((emit) => {
    queueMicrotask(() => emit('playing'));
  });
  try {
    const status = await probeStreamAvailability('https://cdn.example.com/live.mp3', 'audio', 5000);
    assert.equal(status, 'online');
    assert.deepEqual(stub.getState(), {
      paused: true,
      loaded: true,
      removedSrc: true,
      src: '',
      playsInline: false,
    });
  } finally {
    stub.restore();
  }
});

test('probeStreamAvailability starts and cleans up direct video previews', async () => {
  const stub = installMediaProbeStub((emit) => {
    queueMicrotask(() => emit('playing'));
  });
  try {
    const status = await probeStreamAvailability('https://cdn.example.com/clip.mp4', 'video', 5000);
    assert.equal(status, 'online');
    assert.deepEqual(stub.getState(), {
      paused: true,
      loaded: true,
      removedSrc: true,
      src: '',
      playsInline: true,
    });
  } finally {
    stub.restore();
  }
});

test('probeStreamAvailability resolves unavailable on media error event', async () => {
  const stub = installMediaProbeStub((emit) => {
    queueMicrotask(() => emit('error'));
  });
  try {
    const status = await probeStreamAvailability('https://cdn.example.com/live.mp3', 'audio', 5000);
    assert.equal(status, 'unavailable');
    assert.deepEqual(stub.getState(), {
      paused: true,
      loaded: true,
      removedSrc: true,
      src: '',
      playsInline: false,
    });
  } finally {
    stub.restore();
  }
});

test('probeStreamAvailability cleans up and resolves unavailable when aborted mid-probe', async () => {
  const controller = new AbortController();
  const stub = installMediaProbeStub();
  try {
    const promise = probeStreamAvailability('https://cdn.example.com/live.mp3', 'audio', 5000, controller.signal);
    controller.abort();
    const status = await promise;
    assert.equal(status, 'unavailable');
    assert.deepEqual(stub.getState(), {
      paused: true,
      loaded: true,
      removedSrc: true,
      src: '',
      playsInline: false,
    });
  } finally {
    stub.restore();
  }
});
