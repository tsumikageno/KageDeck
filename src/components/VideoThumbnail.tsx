import { useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';

interface VideoThumbnailProps {
  src: string;
  posterUrl?: string;
  alt: string;
  allowFrameCapture?: boolean;
  isImage?: boolean;
}

/**
 * Lightweight poster fallback for saved video items.
 * Uses a supplied poster when available; otherwise it lazily seeks to an early
 * frame and attempts a local canvas capture. Cross-origin capture failures
 * gracefully fall back to a blurred video frame or the Film placeholder.
 */
export function VideoThumbnail({
  src,
  posterUrl,
  alt,
  allowFrameCapture = true,
  isImage = false,
}: VideoThumbnailProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isVisible, setIsVisible] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );
  const [capturedFrame, setCapturedFrame] = useState('');
  const [captureFailed, setCaptureFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);

  useEffect(() => {
    if (isVisible || typeof IntersectionObserver === 'undefined') return;
    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  const captureCurrentFrame = () => {
    const video = videoRef.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (!context || canvas.width === 0 || canvas.height === 0) {
        setCaptureFailed(true);
        return;
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      setCapturedFrame(canvas.toDataURL('image/jpeg', 0.72));
    } catch {
      // Cross-origin media may be playable while canvas export is blocked.
      // Keep the video element as a blurred visual fallback instead.
      setCaptureFailed(true);
    }
  };

  const seekToPreviewFrame = () => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
      captureCurrentFrame();
      return;
    }
    try {
      video.currentTime = Math.min(0.5, video.duration / 2);
    } catch {
      setCaptureFailed(true);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[var(--card)] via-[#21151c] to-black"
    >
      <div className="absolute inset-0 flex items-center justify-center text-[var(--muted)]/70">
        <Film className="h-5 w-5" />
      </div>

      {posterUrl && !posterFailed ? (
        <img
          src={posterUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setPosterFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : isImage && src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full scale-105 object-cover blur-[2px]"
        />
      ) : capturedFrame ? (
        <img
          src={capturedFrame}
          alt={alt}
          className="absolute inset-0 h-full w-full scale-105 object-cover blur-[2px]"
        />
      ) : allowFrameCapture && src && isVisible ? (
        <video
          ref={videoRef}
          src={src}
          muted
          aria-hidden="true"
          playsInline
          preload="metadata"
          onLoadedMetadata={seekToPreviewFrame}
          onLoadedData={captureCurrentFrame}
          onSeeked={captureCurrentFrame}
          onError={() => setCaptureFailed(true)}
          className="absolute inset-0 h-full w-full scale-110 object-cover blur-[7px]"
        />
      ) : null}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/20" />
      {captureFailed && !capturedFrame && (!posterUrl || posterFailed) && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Film className="h-5 w-5 text-[var(--muted)]/70" />
        </div>
      )}
    </div>
  );
}
