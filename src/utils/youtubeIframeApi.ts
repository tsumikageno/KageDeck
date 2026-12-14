export interface YouTubePlayer {
  destroy: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getIframe: () => HTMLIFrameElement;
  getPlayerState: () => number;
  mute: () => void;
  pauseVideo: () => void;
  playVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setPlaybackRate: (playbackRate: number) => void;
  setVolume: (volume: number) => void;
  unMute: () => void;
}

export interface YouTubePlayerEvent {
  data: number;
  target: YouTubePlayer;
}

export interface YouTubePlayerOptions {
  height?: string | number;
  playerVars?: Record<string, number | string>;
  videoId?: string;
  width?: string | number;
  events?: {
    onAutoplayBlocked?: () => void;
    onError?: (event: YouTubePlayerEvent) => void;
    onReady?: (event: YouTubePlayerEvent) => void;
    onStateChange?: (event: YouTubePlayerEvent) => void;
  };
}

export interface YouTubeIframeApi {
  Player: new (
    target: string | HTMLElement,
    options?: YouTubePlayerOptions
  ) => YouTubePlayer;
  PlayerState: {
    BUFFERING: number;
    CUED: number;
    ENDED: number;
    PAUSED: number;
    PLAYING: number;
    UNSTARTED: number;
  };
}

declare global {
  interface Window {
    YT?: YouTubeIframeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YOUTUBE_IFRAME_API_URL = 'https://www.youtube.com/iframe_api';
let apiPromise: Promise<YouTubeIframeApi> | null = null;

export function loadYouTubeIframeApi(): Promise<YouTubeIframeApi> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube playback is only available in a browser.'));
  }
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<YouTubeIframeApi>((resolve, reject) => {
    let settled = false;
    let script: HTMLScriptElement | null = null;
    let timeoutId: number | null = null;
    const previousReadyHandler = window.onYouTubeIframeAPIReady;
    const clearTimeoutId = () => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    };
    const restoreReadyHandler = () => {
      if (window.onYouTubeIframeAPIReady === readyHandler) {
        window.onYouTubeIframeAPIReady = previousReadyHandler;
      }
    };
    const fail = () => {
      if (settled) return;
      settled = true;
      clearTimeoutId();
      restoreReadyHandler();
      script?.remove();
      reject(new Error('Unable to load the YouTube IFrame Player API.'));
    };
    const ready = () => {
      if (settled) return;
      if (!window.YT?.Player) {
        fail();
        return;
      }
      settled = true;
      clearTimeoutId();
      restoreReadyHandler();
      resolve(window.YT);
    };
    const readyHandler = () => {
      try {
        previousReadyHandler?.();
      } finally {
        ready();
      }
    };

    window.onYouTubeIframeAPIReady = readyHandler;
    script = document.querySelector<HTMLScriptElement>(
      `script[src="${YOUTUBE_IFRAME_API_URL}"]`
    );
    if (!script) {
      script = document.createElement('script');
      script.src = YOUTUBE_IFRAME_API_URL;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('error', fail, { once: true });
    timeoutId = window.setTimeout(fail, 15000);
  }).catch((error: unknown) => {
    apiPromise = null;
    throw error;
  });

  return apiPromise;
}
