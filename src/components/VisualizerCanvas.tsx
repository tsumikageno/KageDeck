import { useEffect, useRef, useState } from 'react';
import type { VisualizerStyle } from '../types/media';
import { audioEngine } from '../utils/audioEngine';

interface VisualizerCanvasProps {
  styleMode: VisualizerStyle;
  isPlaying: boolean;
  opacity: number;
  lowPowerFps?: boolean;
}

interface StarParticle {
  x: number;
  y: number;
  z: number;
  size: number;
  warm: boolean;
}

export function VisualizerCanvas({
  styleMode,
  isPlaying,
  opacity,
  lowPowerFps = false,
}: VisualizerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const opacityRef = useRef(opacity);
  isPlayingRef.current = isPlaying;
  opacityRef.current = opacity;
  const [prefersReduced, setPrefersReduced] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setPrefersReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || styleMode === 'off') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastFrameTime = 0;
    let isInViewport = true;
    const minFrameMs = prefersReduced ? 120 : lowPowerFps ? 33 : 16;

    // Cache unit vertical gradients once per effect so horizon mode allocates 0 gradients per frame.
    const unitBarGrad = ctx.createLinearGradient(0, 0, 0, 1);
    unitBarGrad.addColorStop(0, 'rgba(255, 234, 242, 0.96)');
    unitBarGrad.addColorStop(0.55, 'rgba(232, 184, 196, 0.65)');
    unitBarGrad.addColorStop(1, 'rgba(245, 242, 240, 0.16)');

    const unitReflGrad = ctx.createLinearGradient(0, 0, 0, 1);
    unitReflGrad.addColorStop(0, 'rgba(232, 184, 196, 0.24)');
    unitReflGrad.addColorStop(1, 'rgba(232, 184, 196, 0)');

    // Keep the animation loop dormant when the tab is backgrounded or the Stage
    // is scrolled out of view. This avoids spending CPU/GPU time on invisible work.
    const canAnimate = () => !document.hidden && isInViewport;
    const scheduleFrame = () => {
      if (canAnimate() && rafId === 0) {
        rafId = window.requestAnimationFrame(draw);
      }
    };
    const syncVisibility = () => {
      if (canAnimate()) {
        lastFrameTime = 0;
        scheduleFrame();
      } else if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const binCount = 128;
    const freqBuffer = new Uint8Array(new ArrayBuffer(binCount));
    const timeBuffer = new Uint8Array(new ArrayBuffer(binCount));
    const smoothedBars = new Float32Array(64);
    const peakHold = new Float32Array(64);

    // Pre-seed particles for starfield
    const stars: StarParticle[] = Array.from({ length: 85 }, (_, i) => ({
      x: (Math.random() - 0.5) * 2,
      y: (Math.random() - 0.5) * 2,
      z: Math.random() * 0.9 + 0.1,
      size: Math.random() * 1.6 + 0.6,
      warm: i % 3 === 0,
    }));

    let gridOffset = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      scheduleFrame();
    };

    const draw = (now: number) => {
      rafId = 0;
      if (!canAnimate()) return;

      if (now - lastFrameTime < minFrameMs) {
        scheduleFrame();
        return;
      }
      const dt = Math.min(0.05, (now - lastFrameTime) / 1000 || 0.016);
      lastFrameTime = now;

      const w = canvas.width;
      const h = canvas.height;
      if (w === 0 || h === 0) {
        scheduleFrame();
        return;
      }

      ctx.clearRect(0, 0, w, h);

      if (isPlayingRef.current) {
        audioEngine.getFrequencyData(freqBuffer);
        audioEngine.getTimeDomainData(timeBuffer);
      } else {
        freqBuffer.fill(0);
        timeBuffer.fill(128);
      }

      // Calculate bass/mid energy
      let bassSum = 0;
      for (let i = 0; i < 8; i++) bassSum += freqBuffer[i];
      const bassEnergy = bassSum / (8 * 255);

      let midSum = 0;
      for (let i = 8; i < 36; i++) midSum += freqBuffer[i];
      const midEnergy = midSum / (28 * 255);

      ctx.save();
      ctx.globalAlpha = opacityRef.current;

      if (styleMode === 'horizon') {
        const isPortraitCanvas = w < h * 0.85;
        const barCount = isPortraitCanvas ? 32 : 64;
        const horizontalPad = w * 0.06;
        const usableW = w - horizontalPad * 2;
        const step = usableW / barCount;
        const barW = Math.max(2, step * 0.56);
        const baselineY = isPortraitCanvas ? h * 0.78 : h * 0.82;
        const maxBarH = isPortraitCanvas ? h * 0.34 : h * 0.42;

        for (let i = 0; i < barCount; i++) {
          const binIdx = Math.min(
            binCount - 1,
            Math.floor((i / barCount) * 86)
          );
          const raw = freqBuffer[binIdx] / 255;
          const idleRipple = isPlayingRef.current ? 0 : 0.02 + Math.sin(now * 0.0014 + i * 0.25) * 0.01;
          const target = Math.max(idleRipple, raw);

          smoothedBars[i] += (target - smoothedBars[i]) * (target > smoothedBars[i] ? 0.42 : 0.16);
          if (smoothedBars[i] > peakHold[i]) {
            peakHold[i] = smoothedBars[i];
          } else {
            peakHold[i] = Math.max(0, peakHold[i] - dt * 0.28);
          }

          const barH = Math.max(2, smoothedBars[i] * maxBarH);
          const x = horizontalPad + i * step + (step - barW) * 0.5;
          const y = baselineY - barH;

          ctx.save();
          ctx.translate(x, y);
          ctx.scale(1, barH);
          ctx.fillStyle = unitBarGrad;
          ctx.fillRect(0, 0, barW, 1);
          ctx.restore();

          // Mirror reflection below horizon
          const reflH = barH * 0.28;
          ctx.save();
          ctx.translate(x, baselineY + 2);
          ctx.scale(1, reflH);
          ctx.fillStyle = unitReflGrad;
          ctx.fillRect(0, 0, barW, 1);
          ctx.restore();

          // Peak cap
          const capY = baselineY - peakHold[i] * maxBarH - 3;
          ctx.fillStyle = 'rgba(255, 234, 242, 0.92)';
          ctx.fillRect(x, capY, barW, 2);
        }

        // Subtle baseline hairline
        ctx.strokeStyle = 'rgba(245, 242, 240, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(horizontalPad, baselineY + 0.5);
        ctx.lineTo(w - horizontalPad, baselineY + 0.5);
        ctx.stroke();
      } else if (styleMode === 'orbital') {
        const isPortraitCanvas = w < h * 0.85;
        const cx = w * 0.5;
        const cy = isPortraitCanvas ? h * 0.44 : h * 0.46;
        const baseR = Math.min(w, h) * (isPortraitCanvas ? 0.24 : 0.19);
        const pulseR = baseR * (1 + bassEnergy * 0.22);

        // Ambient outer glow ring
        ctx.beginPath();
        ctx.arc(cx, cy, pulseR * 1.24, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(232, 184, 196, ${0.16 + bassEnergy * 0.38})`;
        ctx.lineWidth = Math.max(1.5, Math.min(w, h) * 0.0024);
        ctx.stroke();

        // Radial frequency spokes
        const spokes = isPortraitCanvas ? 56 : 72;
        for (let i = 0; i < spokes; i++) {
          const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2;
          const bin = Math.floor((i / spokes) * 76);
          const raw = freqBuffer[bin] / 255;
          smoothedBars[i % 64] += (raw - smoothedBars[i % 64]) * 0.28;
          const amp = smoothedBars[i % 64] * baseR * 0.72;

          const x1 = cx + Math.cos(angle) * (pulseR + 4);
          const y1 = cy + Math.sin(angle) * (pulseR + 4);
          const x2 = cx + Math.cos(angle) * (pulseR + 6 + amp);
          const y2 = cy + Math.sin(angle) * (pulseR + 6 + amp);

          ctx.strokeStyle =
            raw > 0.52 ? 'rgba(255, 234, 242, 0.94)' : 'rgba(232, 184, 196, 0.52)';
          ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.0028);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }

        // Inner time-domain waveform circle
        ctx.beginPath();
        for (let i = 0; i <= 96; i++) {
          const tIdx = Math.floor((i / 96) * (binCount - 1));
          const v = (timeBuffer[tIdx] - 128) / 128;
          const angle = (i / 96) * Math.PI * 2;
          const r = pulseR * 0.76 + v * baseR * 0.24;
          const px = cx + Math.cos(angle) * r;
          const py = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(255, 234, 242, 0.78)';
        ctx.lineWidth = Math.max(1.5, Math.min(w, h) * 0.002);
        ctx.stroke();
      } else if (styleMode === 'grid') {
        const horizonY = h * 0.48;
        const bottomY = h;
        const speed = prefersReduced ? 0.2 : 0.65 + bassEnergy * 2.1;
        gridOffset = (gridOffset + dt * speed) % 1;

        ctx.strokeStyle = `rgba(232, 184, 196, ${0.22 + bassEnergy * 0.35})`;
        ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.0016);

        // Perspective radiating lines
        const cols = w < h ? 12 : 18;
        for (let c = -cols; c <= cols; c++) {
          const topX = w * 0.5 + c * (w * 0.028);
          const botX = w * 0.5 + c * (w * 0.135);
          ctx.beginPath();
          ctx.moveTo(topX, horizonY);
          ctx.lineTo(botX, bottomY);
          ctx.stroke();
        }

        // Horizontal audio-modulated terrain waves
        const rows = 14;
        for (let r = 0; r < rows; r++) {
          const progress = ((r + gridOffset) / rows) ** 1.75;
          const baseRowY = horizonY + progress * (bottomY - horizonY);
          const bin = Math.min(60, r * 3);
          const rowAmp = (freqBuffer[bin] / 255) * (h * 0.08) * (0.3 + progress);

          ctx.strokeStyle =
            r > rows - 4
              ? `rgba(255, 234, 242, ${0.38 + midEnergy * 0.48})`
              : `rgba(245, 242, 240, ${0.14 + progress * 0.32})`;
          ctx.beginPath();
          const segments = 32;
          for (let s = 0; s <= segments; s++) {
            const sx = (s / segments) * w;
            const normCenter = Math.abs(s / segments - 0.5) * 2;
            const wave =
              Math.sin(s * 0.45 + now * 0.003 + r * 0.6) *
              rowAmp *
              (0.35 + normCenter * 0.8);
            const sy = baseRowY - wave;
            if (s === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }

        // Horizon glow line
        ctx.strokeStyle = `rgba(232, 184, 196, ${0.48 + bassEnergy * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        ctx.lineTo(w, horizonY);
        ctx.stroke();
      } else if (styleMode === 'starfield') {
        const cx = w * 0.5;
        const cy = h * 0.48;
        const spread = Math.max(w, h) * 0.44;
        const travelSpeed = prefersReduced ? 0.06 : 0.16 + bassEnergy * 1.45 + midEnergy * 0.65;

        for (const star of stars) {
          star.z -= dt * travelSpeed;
          if (star.z <= 0.04) {
            star.x = (Math.random() - 0.5) * 2;
            star.y = (Math.random() - 0.5) * 2;
            star.z = 1;
          }

          const px = cx + (star.x / star.z) * spread;
          const py = cy + (star.y / star.z) * spread;
          if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;

          const depthAlpha = Math.min(1, (1 - star.z) * 1.25);
          const radius = star.size * (1.8 - star.z) * (1 + bassEnergy * 0.65);

          ctx.fillStyle = star.warm
            ? `rgba(232, 184, 196, ${depthAlpha * 0.92})`
            : `rgba(255, 234, 242, ${depthAlpha * 0.78})`;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(0.8, radius), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      scheduleFrame();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const io = new IntersectionObserver(
      ([entry]) => {
        isInViewport = entry.isIntersecting;
        syncVisibility();
      },
      { threshold: 0 }
    );
    io.observe(canvas);
    document.addEventListener('visibilitychange', syncVisibility);
    syncVisibility();

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', syncVisibility);
      io.disconnect();
      ro.disconnect();
    };
  }, [styleMode, lowPowerFps, prefersReduced]);

  if (styleMode === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
