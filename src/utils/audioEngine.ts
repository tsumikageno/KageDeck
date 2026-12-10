import Hls from 'hls.js';
import type { AudioTrack, SynthPresetId } from '../types/media';
import { fetchPrivateMediaBlobUrl, parseGitHubInput } from './githubLoader';
import { fetchDriveMediaBlobUrl } from './googleDrive';

export type EngineListener = {
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onEnded?: () => void;
  onError?: (message: string) => void;
  onPlayStateChange?: (isPlaying: boolean) => void;
};

interface ActiveSynthNodes {
  stop: () => void;
}

class KuroAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private mediaSourceConnected = false;

  private activeSynth: ActiveSynthNodes | null = null;
  private synthTimer: number | null = null;
  private synthElapsed = 0;
  private synthDuration = 240;
  private currentSynthPreset: SynthPresetId | null = null;

  private currentMode: 'html' | 'synth' = 'html';
  private isPlayingState = false;
  private volume = 0.78;
  private muted = false;
  private bassBoost = false;
  private listeners: EngineListener = {};
  private blobUrlCache = new Map<string, string>();
  private hlsInstance: Hls | null = null;
  private currentLoadId = 0;
  private corsDisabledForCurrent = false;

  private destroyHls() {
    if (this.hlsInstance) {
      this.hlsInstance.destroy();
      this.hlsInstance = null;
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
        if (this.currentMode === 'html') {
          const duration = Number.isFinite(el.duration) ? el.duration : 0;
          this.listeners.onTimeUpdate?.(el.currentTime, duration);
        }
      });

      el.addEventListener('loadedmetadata', () => {
        if (this.currentMode === 'html') {
          const duration = Number.isFinite(el.duration) ? el.duration : 0;
          this.listeners.onTimeUpdate?.(el.currentTime, duration);
        }
      });

      el.addEventListener('ended', () => {
        if (this.currentMode === 'html') {
          this.isPlayingState = false;
          this.listeners.onPlayStateChange?.(false);
          this.listeners.onEnded?.();
        }
      });

      el.addEventListener('play', () => {
        if (this.currentMode === 'html') {
          this.isPlayingState = true;
          this.listeners.onPlayStateChange?.(true);
        }
      });

      el.addEventListener('pause', () => {
        if (this.currentMode === 'html' && !el.ended) {
          this.isPlayingState = false;
          this.listeners.onPlayStateChange?.(false);
        }
      });

      el.addEventListener('error', () => {
        if (this.currentMode !== 'html') return;
        // Fallback if CORS anonymous blocked an arbitrary third-party audio host
        if (!this.corsDisabledForCurrent && el.crossOrigin) {
          this.corsDisabledForCurrent = true;
          const savedSrc = el.src;
          el.crossOrigin = null;
          el.src = savedSrc;
          void el.play().catch(() => {
            this.isPlayingState = false;
            this.listeners.onPlayStateChange?.(false);
            this.listeners.onError?.('Unable to stream this audio file. Check URL or format support.');
          });
          return;
        }
        this.isPlayingState = false;
        this.listeners.onPlayStateChange?.(false);
        this.listeners.onError?.('Audio failed to load. Verify the repository file URL or browser codec.');
      });

      this.audioEl = el;
    }

    return this.audioEl;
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
    this.stopSynth();
    this.destroyHls();

    if (track.source === 'synth' && track.synthPreset) {
      if (this.audioEl) {
        this.audioEl.pause();
      }
      this.currentMode = 'synth';
      this.currentSynthPreset = track.synthPreset;
      this.synthElapsed = 0;
      this.synthDuration = track.durationSec || 240;
      this.isPlayingState = true;
      this.startSynth(track.synthPreset);
      this.listeners.onPlayStateChange?.(true);
      this.listeners.onTimeUpdate?.(0, this.synthDuration);
      return;
    }

    this.currentMode = 'html';
    this.currentSynthPreset = null;
    this.corsDisabledForCurrent = false;
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const el = this.ensureAudioElement();
    el.pause();
    el.crossOrigin = 'anonymous';
    this.connectMediaElementToGraph();

    let resolvedUrl = track.url;

    if (track.source === 'gdrive' && track.driveFileId) {
      const cached = this.blobUrlCache.get(track.id);
      if (cached) {
        resolvedUrl = cached;
      } else {
        resolvedUrl = await fetchDriveMediaBlobUrl(track.driveFileId, driveToken);
        if (loadId !== this.currentLoadId) return;
        this.blobUrlCache.set(track.id, resolvedUrl);
      }
    } else if (track.isPrivateRepo && githubToken && track.repoSlug && track.path) {
      const cached = this.blobUrlCache.get(track.id);
      if (cached) {
        resolvedUrl = cached;
      } else {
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
          this.blobUrlCache.set(track.id, resolvedUrl);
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
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          el.play().then(resolve).catch(reject);
        });
        hls.on(Hls.Events.ERROR, (_ev, data) => {
          if (data.fatal) {
            reject(new Error('Unable to connect to HLS live audio stream.'));
          }
        });
      }).catch((err) => {
        if (loadId !== this.currentLoadId) return;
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
  }

  public async togglePlayPause(): Promise<boolean> {
    if (this.currentMode === 'synth') {
      if (this.isPlayingState) {
        this.pause();
        return false;
      } else if (this.currentSynthPreset) {
        if (this.ctx && this.ctx.state === 'suspended') {
          await this.ctx.resume();
        }
        this.isPlayingState = true;
        this.startSynth(this.currentSynthPreset);
        this.listeners.onPlayStateChange?.(true);
        return true;
      }
    }

    const el = this.audioEl;
    if (!el || !el.src) return false;
    if (el.paused) {
      this.ensureContext();
      await el.play();
      return true;
    } else {
      el.pause();
      return false;
    }
  }

  public pause() {
    if (this.currentMode === 'synth') {
      this.stopSynth();
      this.isPlayingState = false;
      this.listeners.onPlayStateChange?.(false);
      return;
    }
    this.audioEl?.pause();
  }

  public seek(seconds: number) {
    if (this.currentMode === 'synth') {
      this.synthElapsed = Math.max(0, Math.min(seconds, this.synthDuration));
      this.listeners.onTimeUpdate?.(this.synthElapsed, this.synthDuration);
      return;
    }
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
    if (sum === 0 && this.currentMode === 'html' && this.corsDisabledForCurrent) {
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

  private stopSynth() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.activeSynth) {
      this.activeSynth.stop();
      this.activeSynth = null;
    }
  }

  private startSynth(preset: SynthPresetId) {
    const ctx = this.ensureContext();
    const target = this.bassFilter || this.masterGain || ctx.destination;

    const synthGain = ctx.createGain();
    synthGain.gain.setValueAtTime(0.001, ctx.currentTime);
    synthGain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + 1.4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = preset === 'obsidian-citadel' ? 2.8 : 1.4;
    filter.frequency.value =
      preset === 'obsidian-citadel' ? 480 : preset === 'suborbital-drift' ? 760 : 620;

    // Feedback delay for spacious gaming ambience
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = preset === 'suborbital-drift' ? 0.38 : 0.29;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.38;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 1400;

    filter.connect(synthGain);
    filter.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delay);
    delayFilter.connect(synthGain);
    synthGain.connect(target);

    // Chords per preset (frequencies in Hz)
    const chordsByPreset: Record<SynthPresetId, number[][]> = {
      'obsidian-citadel': [
        [55, 110, 164.81, 220, 261.63], // Am
        [49, 98, 146.83, 196, 246.94], // G6
        [43.65, 87.31, 130.81, 174.61, 220], // Fmaj7
        [41.2, 82.41, 123.47, 164.81, 246.94], // Em
      ],
      'suborbital-drift': [
        [65.41, 130.81, 196, 246.94, 329.63], // Cmaj7
        [55, 110, 164.81, 246.94, 293.66], // Am9
        [43.65, 174.61, 220, 261.63, 329.63], // Fmaj7
        [49, 146.83, 196, 246.94, 329.63], // G6
      ],
      'safehouse-rain': [
        [73.42, 146.83, 220, 261.63, 329.63], // Dm9
        [49, 123.47, 174.61, 220, 293.66], // G13
        [65.41, 130.81, 196, 246.94, 293.66], // Cmaj9
        [55, 130.81, 164.81, 220, 261.63], // Am7
      ],
    };

    const chords = chordsByPreset[preset];
    let step = 0;

    // Slow LFO breathing on filter cutoff
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = preset === 'obsidian-citadel' ? 0.11 : 0.16;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const activeOscs: OscillatorNode[] = [];

    const playChord = (notes: number[]) => {
      const now = ctx.currentTime;
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const voiceGain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : idx % 2 === 0 ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime((idx - 2) * 4.5, now);

        const peak = idx === 0 ? 0.24 : 0.085;
        voiceGain.gain.setValueAtTime(0.0001, now);
        voiceGain.gain.linearRampToValueAtTime(peak, now + 1.1);
        voiceGain.gain.exponentialRampToValueAtTime(0.0008, now + 4.4);

        osc.connect(voiceGain);
        voiceGain.connect(filter);
        osc.start(now);
        osc.stop(now + 4.5);
        activeOscs.push(osc);
      });
    };

    const triggerArpPulse = (notes: number[], beat: number) => {
      const now = ctx.currentTime;
      const note = notes[(beat % (notes.length - 1)) + 1] * 2;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + 0.7);
    };

    playChord(chords[0]);

    let tickCount = 0;
    this.synthTimer = window.setInterval(() => {
      if (!this.isPlayingState) return;
      this.synthElapsed += 0.5;
      tickCount += 1;

      if (tickCount % 8 === 0) {
        step = (step + 1) % chords.length;
        playChord(chords[step]);
      }

      if (preset !== 'safehouse-rain' || tickCount % 2 === 0) {
        triggerArpPulse(chords[step], tickCount);
      }

      if (this.synthElapsed >= this.synthDuration) {
        this.stopSynth();
        this.isPlayingState = false;
        this.listeners.onPlayStateChange?.(false);
        this.listeners.onEnded?.();
        return;
      }

      this.listeners.onTimeUpdate?.(this.synthElapsed, this.synthDuration);
    }, 500);

    this.activeSynth = {
      stop: () => {
        try {
          lfo.stop();
          synthGain.disconnect();
          filter.disconnect();
          delay.disconnect();
          delayFeedback.disconnect();
        } catch {
          // ignore
        }
        activeOscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
      },
    };
  }
}

export const audioEngine = new KuroAudioEngine();
