import {
  Cloud,
  FolderOpen,
  HardDrive,
  Link2,
  Radio,
  Sparkles,
} from 'lucide-react';
import type { CloudProvider, TrackSource, VideoLoopItem } from '../types/media';

interface SourceIconProps {
  source: TrackSource | VideoLoopItem['source'];
  cloudProvider?: CloudProvider;
  className?: string;
}

export function getSourceLabel(
  source: TrackSource | VideoLoopItem['source'],
  cloudProvider?: CloudProvider
): string {
  switch (source) {
    case 'github':
      return 'GitHub';
    case 'gdrive':
      return 'Google Drive';
    case 'folder':
      return 'Local Folder';
    case 'radio':
      return 'Internet Radio';
    case 'cloud':
      if (cloudProvider === 'dropbox') return 'Dropbox';
      if (cloudProvider === 'r2') return 'Cloudflare R2';
      if (cloudProvider === 's3') return 'Amazon S3';
      return 'Cloud Storage';
    case 'local':
      return 'Local File';
    case 'url':
      return 'Direct URL';
    case 'synth':
      return 'Built-in Synth';
    case 'preset':
      return 'Built-in Scene';
    default:
      return 'Media';
  }
}

export function SourceIcon({
  source,
  cloudProvider,
  className = 'h-3.5 w-3.5',
}: SourceIconProps) {
  const label = getSourceLabel(source, cloudProvider);

  if (source === 'github') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-label={label}
        role="img"
        className={`${className} shrink-0 text-[var(--text)]/85`}
      >
        <title>{label}</title>
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.95 10.95 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
      </svg>
    );
  }

  if (source === 'gdrive') {
    return (
      <svg
        viewBox="0 0 87.3 78"
        aria-label={label}
        role="img"
        className={`${className} shrink-0`}
      >
        <title>{label}</title>
        <path
          d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"
          fill="#0066DA"
        />
        <path
          d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z"
          fill="#00AC47"
        />
        <path
          d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"
          fill="#EA4335"
        />
        <path
          d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"
          fill="#00832D"
        />
        <path
          d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"
          fill="#2684FC"
        />
        <path
          d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
          fill="#FFBA00"
        />
      </svg>
    );
  }

  if (source === 'cloud' && cloudProvider === 'dropbox') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="#0061FF"
        aria-label={label}
        role="img"
        className={`${className} shrink-0`}
      >
        <title>{label}</title>
        <path d="M6 2L0 6l6 4 6-4-6-4zm12 0l-6 4 6 4 6-4-6-4zM0 14l6 4 6-4-6-4-6 4zm18-4l-6 4 6 4 6-4-6-4zM6 19.3l6 3.7 6-3.7-6-4-6 4z" />
      </svg>
    );
  }

  if (source === 'cloud') {
    return (
      <span title={label} className="inline-flex shrink-0 items-center text-[#F38020]">
        <Cloud className={className} aria-label={label} />
      </span>
    );
  }

  if (source === 'folder') {
    return (
      <span title={label} className="inline-flex shrink-0 items-center text-[var(--rose)]">
        <FolderOpen className={className} aria-label={label} />
      </span>
    );
  }

  if (source === 'radio') {
    return (
      <span title={label} className="inline-flex shrink-0 items-center text-[var(--pink)]">
        <Radio className={className} aria-label={label} />
      </span>
    );
  }

  if (source === 'local') {
    return (
      <span title={label} className="inline-flex shrink-0 items-center text-[var(--muted)]">
        <HardDrive className={className} aria-label={label} />
      </span>
    );
  }

  if (source === 'url') {
    return (
      <span title={label} className="inline-flex shrink-0 items-center text-[var(--rose)]">
        <Link2 className={className} aria-label={label} />
      </span>
    );
  }

  return (
    <span title={label} className="inline-flex shrink-0 items-center text-[var(--rose)]">
      <Sparkles className={className} aria-label={label} />
    </span>
  );
}
