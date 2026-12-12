import Hls from 'hls.js';
import type { AudioTrack } from '../types/media';
import { fetchPrivateMediaBlobUrl, parseGitHubInput } from './githubLoader';
import {
  fetchDriveMediaBlobUrl,
  isDriveStreamUrl,
  resolveDrivePlayableUrl,
  type DriveDownloadProgress,
} from './googleDrive';

export interface AudioLoadingStatus {
  loading: boolean;
  progress?: DriveDownloadProgress;
}

export type EngineListener = {
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onEnded?: () => void;
  onError?: (message: string) => void;
  onPlayStateChange?: (isPlaying: boolean) => void;
  onLoadingChange?: (status: AudioLoadingStatus | null) => void;
};

class KuroAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private mediaSourceConnected = false;

  private isPlayingState = false;
  private volume = 0.78;
  private muted = false;
  private bassBoost = false;
  private listeners: EngineListener = {};
  private blobUrlCache = new Map<string, string>();
  private hlsInstance: Hls | null = null;
  private cancelHlsLoad: (() => void) | null = null;
  private currentLoadId = 0;
  private corsDisabledForCurrent = false;
  private activeDriveContext: {
    track: AudioTrack;
    driveToken?: string | null;
    loadId: number;
    fallbackAttempted: boolean;
  } | null = null;

  private destroyHls() {
    const cancelLoad = this.cancelHlsLoad;
    this.cancelHlsLoad = null;
    cancelLoad?.();
    if (this.hlsInstance) {
      this.hlsInstance.destroy();
      this.hlsInstance = null;
    }
  }

  private cacheBlobUrl(trackId: string, url: string) {
    if (this.blobUrlCache.has(trackId)) {
      const prev = this.blobUrlCache.get(trackId);
      if (prev && prev !== url && prev.startsWith('blob:')) {
        URL.revokeObjectURL(prev);
      }
      this.blobUrlCache.delete(trackId);
    }
    while (this.blobUrlCache.size >= 20) {
      const oldestKey = this.blobUrlCache.keys().next().value;
      if (!oldestKey) break;
      const oldestUrl = this.blobUrlCache.get(oldestKey);
      this.blobUrlCache.delete(oldestKey);
      if (oldestUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(oldestUrl);
      }
    }
    this.blobUrlCache.set(trackId, url);
  }

  public revokeTrackBlobUrl(trackId: string) {
    const url = this.blobUrlCache.get(trackId);
    if (url) {
      this.blobUrlCache.delete(trackId);
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    }
  }

  public setListeners(listeners: EngineListener) {
    this.listeners = listeners;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;

      this.bassFilter = this.ctx.createBiquadFilter();
      this.bassFilter.type = 'lowshelf';
      this.bassFilter.frequency.value = 110;
      this.bassFilter.gain.value = this.bassBoost ? 6.5 : 0;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.bassFilter.connect(this.analyser);
      this.analyser.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  private ensureAudioElement(): HTMLAudioElement {
    if (!this.audioEl) {
      const el = new Audio();
      el.preload = 'metadata';
      el.crossOrigin = 'anonymous';

      el.addEventListener('timeupdate', () => {
        const duration = Number.isFinite(el.duration) ? el.duration : 0;
        this.listeners.onTimeUpdate?.(el.currentTime, duration);
      });

      el.addEventListener('loadedmetadata', () => {
        const duration = Number.isFinite(el.duration) ? el.duration : 0;
        this.listeners.onTimeUpdate?.(el.currentTime, duration);
      });

      el.addEventListener('ended', () => {
        // Ignore a delayed ended event after a newer source has replaced this one.
        if (!el.ended) return;
        this.isPlayingState = false;
        this.listeners.onPlayStateChange?.(false);
        this.listeners.onEnded?.();
      });

      el.addEventListener('play', () => {
        this.isPlayingState = true;
        this.listeners.onPlayStateChange?.(true);
      });

      el.addEventListener('pause', () => {
        if (!el.ended) {
          this.isPlayingState = false;
          this.listeners.onPlayStateChange?.(false);
        }
      });

      el.addEventListener('error', () => {
        const driveCtx = this.activeDriveContext;
        if (
          driveCtx &&
          driveCtx.loadId === this.currentLoadId &&
          !driveCtx.fallbackAttempted &&
          isDriveStreamUrl(el.src) &&
          driveCtx.track.driveFileId
        ) {
          driveCtx.fallbackAttempted = true;
          const fileId = driveCtx.track.driveFileId;
          const trackId = driveCtx.track.id;
          const sizeBytes = driveCtx.track.sizeBytes;
          const loadId = driveCtx.loadId;
          this.listeners.onLoadingChange?.({
            loading: true,
            progress: sizeBytes ? { loadedBytes: 0, totalBytes: sizeBytes } : undefined,
          });
          void fetchDriveMediaBlobUrl(
            fileId,
            driveCtx.driveToken,
            (progress) => {
              if (loadId === this.currentLoadId) {
                this.listeners.onLoadingChange?.({ loading: true, progress });
              }
            },
            sizeBytes
          )
            .then((blobUrl) => {
              if (loadId !== this.currentLoadId) return;
              el.src = blobUrl;
              return el.play();
            })
            .catch((err) => {
              if (loadId !== this.currentLoadId) return;
              this.reportPlaybackStopped();
              this.listeners.onError?.(
                err instanceof Error ? err.message : 'Unable to stream Google Drive audio.'
              );
            })
            .finally(() => {
              if (loadId === this.currentLoadId) {
                this.listeners.onLoadingChange?.(null);
              }
            });
          return;
        }

        // Fallback if CORS anonymous blocked an arbitrary third-party audio host
        if (!this.corsDisabledForCurrent && el.crossOrigin) {
          this.corsDisabledForCurrent = true;
          const savedSrc = el.src;
          el.crossOrigin = null;
          el.src = savedSrc;
          const loadId = this.currentLoadId;
          void el.play().catch(() => {
            if (loadId !== this.currentLoadId) return;
            this.reportPlaybackStopped();
            this.listeners.onError?.('Unable to stream this audio file. Check URL or format support.');
          });
          return;
        }
        this.reportPlaybackStopped();
        this.listeners.onError?.('Audio failed to load. Verify the repository file URL or browser codec.');
      });

      this.audioEl = el;
    }

    return this.audioEl;
  }

  private reportPlaybackStopped() {
    this.isPlayingState = false;
    this.listeners.onPlayStateChange?.(false);
  }

  private connectMediaElementToGraph() {
    if (this.mediaSourceConnected || !this.audioEl || this.corsDisabledForCurrent) return;
    const ctx = this.ensureContext();
    if (!this.bassFilter) return;
    try {
      this.mediaSource = ctx.createMediaElementSource(this.audioEl);
      this.mediaSource.connect(this.bassFilter);
      this.mediaSourceConnected = true;
    } catch {
      // Element already connected or tainted
    }
  }

  public async playTrack(
    track: AudioTrack,
    githubToken?: string,
    driveToken?: string | null
  ): Promise<void> {
    const loadId = ++this.currentLoadId;
    this.destroyHls();

    this.corsDisabledForCurrent = false;
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const el = this.ensureAudioElement();
    el.pause();
    el.crossOrigin = 'anonymous';
    this.connectMediaElementToGraph();

    this.activeDriveContext =
      track.source === 'gdrive' && track.driveFileId
        ? { track, driveToken, loadId, fallbackAttempted: false }
        : null;

    let resolvedUrl = track.url;

    try {
      if (track.source === 'gdrive' && track.driveFileId) {
        this.listeners.onLoadingChange?.({ loading: true });
        const resolved = await resolveDrivePlayableUrl(
          track.driveFileId,
          driveToken,
          (progress) => {
            if (loadId === this.currentLoadId) {
              this.listeners.onLoadingChange?.({ loading: true, progress });
            }
          },
          track.sizeBytes
        );
        if (loadId !== this.currentLoadId) return;
        resolvedUrl = resolved.url;
      } else if (track.isPrivateRepo && githubToken && track.repoSlug && track.path) {
        const cached = this.blobUrlCache.get(track.id);
        if (cached) {
          resolvedUrl = cached;
        } else {
          this.listeners.onLoadingChange?.({ loading: true });
          const parsed = parseGitHubInput(track.repoSlug);
          if (parsed) {
            resolvedUrl = await fetchPrivateMediaBlobUrl(
              parsed.owner,
              parsed.repo,
              track.branch || 'main',
              track.path,
              githubToken
            );
            if (loadId !== this.currentLoadId) return;
            this.cacheBlobUrl(track.id, resolvedUrl);
          }
        }
      }

      if (loadId !== this.currentLoadId) return;

      const isHls = resolvedUrl.toLowerCase().includes('.m3u8');
      if (isHls && Hls.isSupported()) {
        el.volume = this.mediaSourceConnected ? 1 : this.muted ? 0 : this.volume;
        const hls = new Hls({ enableWorker: true });
        this.hlsInstance = hls;
        hls.loadSource(resolvedUrl);
        hls.attachMedia(el);
        await new Promise<void>((resolve, reject) => {
          let settled = false;
          const settle = (complete: () => void) => {
            if (settled) return;
            settled = true;
            if (this.cancelHlsLoad === cancelLoad) this.cancelHlsLoad = null;
            complete();
          };
          const cancelLoad = () => settle(() => reject(new DOMException('HLS load superseded.', 'AbortError')));
          this.cancelHlsLoad = cancelLoad;

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (loadId !== this.currentLoadId) {
              settle(() => reject(new DOMException('HLS load superseded.', 'AbortError')));
              return;
            }
            el.play().then(
              () => settle(resolve),
              (err) => settle(() => reject(err))
            );
          });
          hls.on(Hls.Events.ERROR, (_ev, data) => {
            if (data.fatal) {
              settle(() => reject(new Error('Unable to connect to HLS live audio stream.')));
            }
          });
        }).catch((err) => {
          if (loadId !== this.currentLoadId) return;
          this.destroyHls();
          if (err instanceof DOMException && err.name === 'AbortError') return;
          throw err;
        });
        return;
      }

      el.src = resolvedUrl;
      el.volume = this.mediaSourceConnected ? 1 : this.muted ? 0 : this.volume;

      try {
        await el.play();
      } catch (err) {
        if (loadId !== this.currentLoadId) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        throw err;
      }
    } catch (err) {
      if (loadId === this.currentLoadId) {
        this.destroyHls();
        this.reportPlaybackStopped();
      }
      throw err;
    } finally {
      if (loadId === this.currentLoadId) {
        this.listeners.onLoadingChange?.(null);
      }
    }
  }

  public async togglePlayPause(): Promise<boolean> {
    const el = this.audioEl;
    if (!el || !el.src) return false;
    if (el.paused) {
      this.ensureContext();
      try {
        await el.play();
        return true;
      } catch (err) {
        this.reportPlaybackStopped();
        throw err;
      }
    } else {
      el.pause();
      return false;
    }
  }

  public pause() {
    this.audioEl?.pause();
    this.reportPlaybackStopped();
  }

  public seek(seconds: number) {
    if (this.audioEl && Number.isFinite(this.audioEl.duration)) {
      this.audioEl.currentTime = Math.max(0, Math.min(seconds, this.audioEl.duration));
    }
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
    if (this.audioEl && !this.mediaSourceConnected) {
      this.audioEl.volume = this.muted ? 0 : this.volume;
    }
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    this.setVolume(this.volume);
  }

  public setBassBoost(enabled: boolean) {
    this.bassBoost = enabled;
    if (this.bassFilter && this.ctx) {
      this.bassFilter.gain.setTargetAtTime(enabled ? 6.5 : 0, this.ctx.currentTime, 0.04);
    }
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isPlayingState) {
      target.fill(0);
      return false;
    }
    this.analyser.getByteFrequencyData(target);
    // Check if audio is CORS-fallback (all zeros even while playing)
    let sum = 0;
    for (let i = 0; i < target.length; i++) sum += target[i];
    if (sum === 0 && this.corsDisabledForCurrent) {
      // Gentle rhythmic fallback wave when external third-party audio lacks CORS headers
      const t = performance.now() * 0.0025;
      for (let i = 0; i < target.length; i++) {
        const wave =
          Math.sin(t + i * 0.24) * 0.5 +
          Math.cos(t * 1.7 - i * 0.13) * 0.35 +
          0.45;
        const falloff = Math.max(0.12, 1 - i / target.length);
        target[i] = Math.min(220, Math.max(12, Math.floor(wave * falloff * 145)));
      }
    }
    return true;
  }

  public getTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isPlayingState) {
      target.fill(128);
      return false;
    }
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  public getAnalyserBinCount(): number {
    return this.analyser ? this.analyser.frequencyBinCount : 128;
  }
}

export const audioEngine = new KuroAudioEngine();
