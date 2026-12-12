import { useEffect, useRef, useState, type CSSProperties } from 'react';

interface WebCodecsImageDecoder {
  tracks: {
    ready: Promise<void>;
    selectedTrack: {
      frameCount: number;
    } | null;
  };
  decode: (options: { frameIndex: number }) => Promise<{
    image: CanvasImageSource & {
      displayWidth?: number;
      displayHeight?: number;
      duration?: number | null;
      close: () => void;
    };
  }>;
  close: () => void;
}

interface WebCodecsImageDecoderConstructor {
  new (init: { data: BufferSource | ReadableStream<Uint8Array>; type: string }): WebCodecsImageDecoder;
  isTypeSupported?: (type: string) => Promise<boolean>;
}

interface GifLoopPlayerProps {
  src: string;
  alt: string;
  speed: number;
  className?: string;
  style?: CSSProperties;
  ariaHidden?: boolean;
  onDimensions?: (dims: { width: number; height: number }) => void;
  onError?: () => void;
}

export function GifLoopPlayer({
  src,
  alt,
  speed,
  className = '',
  style,
  ariaHidden = false,
  onDimensions,
  onError,
}: GifLoopPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const speedRef = useRef(speed);
  const onDimensionsRef = useRef(onDimensions);
  const [useCanvas, setUseCanvas] = useState(false);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    onDimensionsRef.current = onDimensions;
  }, [onDimensions]);

  useEffect(() => {
    let cancelled = false;
    let timerId: number | null = null;
    let rafId = 0;
    let decoder: WebCodecsImageDecoder | null = null;
    let cachedCtx: CanvasRenderingContext2D | null = null;
    let isInViewport = true;
    let isLoopScheduled = false;
    let frameIndex = 0;
    let frameCount = 1;
    let dimsReported = false;
    const abortController = new AbortController();

    setUseCanvas(false);

    const canAnimate = () => !cancelled && !document.hidden && isInViewport;

    const clearPendingTimers = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      isLoopScheduled = false;
    };

    const renderNextFrame = async () => {
      isLoopScheduled = false;
      if (!canAnimate() || !decoder) return;

      try {
        const result = await decoder.decode({ frameIndex });
        const frame = result.image;

        try {
          if (cancelled) return;
          const canvas = canvasRef.current;
          if (canvas) {
            const fw = frame.displayWidth || canvas.width || 1;
            const fh = frame.displayHeight || canvas.height || 1;
            if (canvas.width !== fw || canvas.height !== fh) {
              canvas.width = fw;
              canvas.height = fh;
              cachedCtx = canvas.getContext('2d');
            } else if (!cachedCtx) {
              cachedCtx = canvas.getContext('2d');
            }
            if (!dimsReported && fw > 0 && fh > 0) {
              dimsReported = true;
              onDimensionsRef.current?.({ width: fw, height: fh });
            }
            if (cachedCtx) {
              cachedCtx.clearRect(0, 0, fw, fh);
              cachedCtx.drawImage(frame, 0, 0, fw, fh);
            }
          }

          const rawDelayMs = (frame.duration ?? 100_000) / 1000;
          // Match browser GIF clamping for sub-20ms frame delays
          const baseDelayMs = rawDelayMs < 20 ? 100 : rawDelayMs;
          const rate = Math.max(0.25, speedRef.current || 1);
          const delayMs = Math.max(16, baseDelayMs / rate);

          frameIndex = (frameIndex + 1) % frameCount;
          if (canAnimate()) {
            isLoopScheduled = true;
            timerId = window.setTimeout(() => {
              timerId = null;
              if (canAnimate()) {
                rafId = window.requestAnimationFrame(() => {
                  rafId = 0;
                  void renderNextFrame();
                });
              } else {
                isLoopScheduled = false;
              }
            }, delayMs);
          }
        } finally {
          frame.close();
        }
      } catch {
        if (!cancelled) {
          setUseCanvas(false);
        }
      }
    };

    const syncVisibility = () => {
      if (canAnimate()) {
        if (decoder && !isLoopScheduled) {
          isLoopScheduled = true;
          rafId = window.requestAnimationFrame(() => {
            rafId = 0;
            void renderNextFrame();
          });
        }
      } else {
        clearPendingTimers();
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        isInViewport = entry.isIntersecting;
        syncVisibility();
      },
      { threshold: 0 }
    );
    if (canvasRef.current) {
      io.observe(canvasRef.current);
    }
    document.addEventListener('visibilitychange', syncVisibility);

    const startImageDecoder = async () => {
      const ImageDecoderCtor = (
        window as unknown as { ImageDecoder?: WebCodecsImageDecoderConstructor }
      ).ImageDecoder;

      if (!ImageDecoderCtor) return;

      if (ImageDecoderCtor.isTypeSupported) {
        const supported = await ImageDecoderCtor.isTypeSupported('image/gif').catch(() => false);
        if (!supported || cancelled) return;
      }

      const response = await fetch(src, { signal: abortController.signal });
      if (!response.ok || cancelled) return;

      const buffer = await response.arrayBuffer();
      if (cancelled) return;

      decoder = new ImageDecoderCtor({
        data: buffer,
        type: 'image/gif',
      });

      await decoder.tracks.ready;
      if (cancelled) {
        decoder.close();
        decoder = null;
        return;
      }

      frameCount = decoder.tracks.selectedTrack?.frameCount ?? 1;
      if (frameCount <= 1) {
        decoder.close();
        decoder = null;
        return;
      }

      setUseCanvas(true);
      if (canvasRef.current) {
        cachedCtx = canvasRef.current.getContext('2d');
      }

      if (canAnimate()) {
        void renderNextFrame();
      }
    };

    void startImageDecoder().catch(() => {
      // Gracefully keep native <img> fallback (e.g. if CORS blocks fetch or ImageDecoder unavailable)
      if (!cancelled) {
        setUseCanvas(false);
      }
    });

    return () => {
      cancelled = true;
      abortController.abort();
      clearPendingTimers();
      document.removeEventListener('visibilitychange', syncVisibility);
      io.disconnect();
      if (decoder) {
        try {
          decoder.close();
        } catch {
          // Ignore close errors
        }
      }
    };
  }, [src]);

  return (
    <>
      <canvas
        ref={canvasRef}
        data-stage-surface="true"
        aria-label={ariaHidden ? undefined : alt}
        aria-hidden={ariaHidden}
        style={style}
        className={`${className} ${useCanvas ? 'block' : 'hidden'}`}
      />
      {!useCanvas && (
        <img
          data-stage-surface="true"
          src={src}
          alt={ariaHidden ? '' : alt}
          aria-hidden={ariaHidden}
          referrerPolicy="no-referrer"
          style={style}
          onLoad={(e) => {
            const el = e.currentTarget;
            if (el.naturalWidth > 0 && el.naturalHeight > 0) {
              onDimensions?.({ width: el.naturalWidth, height: el.naturalHeight });
            }
          }}
          onError={() => onError?.()}
          className={className}
        />
      )}
    </>
  );
}
