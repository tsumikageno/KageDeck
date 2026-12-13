import type { AudioTrack, VideoLoopItem } from '../types/media';
import { formatTrackTitle, getExtension } from './githubLoader';

const audioModules = import.meta.glob<string>(
  '/media/audio/**/*.{mp3,MP3,wav,WAV,ogg,OGG,flac,FLAC,m4a,M4A,aac,AAC,opus,OPUS,weba,WEBA}',
  {
    eager: true,
    query: '?url',
    import: 'default',
  }
);

const videoModules = import.meta.glob<string>(
  '/media/video/**/*.{mp4,MP4,webm,WEBM,mov,MOV,m4v,M4V,gif,GIF}',
  {
    eager: true,
    query: '?url',
    import: 'default',
  }
);

/** Reject empty / placeholder files that Vite inlined as tiny data URLs. */
function isUsableMediaUrl(url: string): boolean {
  if (!url) return false;
  // Valid hashed asset or remote URL
  if (url.startsWith('/assets/') || url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return true;
  }
  // data: URLs are only OK if they look like real media (not a few bytes of padding)
  if (url.startsWith('data:')) {
    const comma = url.indexOf(',');
    if (comma === -1) return false;
    const payload = url.slice(comma + 1);
    // Real MP4/WebM base64 is thousands of chars; empty placeholders are ~4 chars (e.g. DQo=)
    return payload.length > 500;
  }
  // Bare /media/... paths only work in dev if files exist on disk; keep them for local dev
  if (url.startsWith('/media/')) return true;
  return false;
}

export function getDirectoryAudioTracks(): AudioTrack[] {
  return Object.entries(audioModules)
    .filter(([, url]) => isUsableMediaUrl(url))
    .map(([filePath, url]) => {
      const filename = filePath.split('/').pop() || filePath;
      const ext = getExtension(filename) || 'AUDIO';
      return {
        id: `dir-audio:${filePath}`,
        title: formatTrackTitle(filename),
        artist: 'Directory Upload',
        album: 'media/audio',
        path: filePath.replace(/^\//, ''),
        url,
        source: 'local' as const,
        format: ext.toUpperCase(),
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function getDirectoryVideoLoops(): VideoLoopItem[] {
  return Object.entries(videoModules)
    // Ambient clips are surfaced through the dedicated Ambient Scenes
    // collection; keep them out of the generic visuals list to avoid duplicates.
    .filter(([filePath]) => !filePath.startsWith('/media/video/ambient/'))
    .filter(([, url]) => isUsableMediaUrl(url))
    .map(([filePath, url]) => {
      const filename = filePath.split('/').pop() || filePath;
      const ext = getExtension(filename) || 'MP4';
      return {
        id: `dir-vid:${filePath}`,
        title: formatTrackTitle(filename),
        kind: ext === 'gif' ? ('gif' as const) : ('video' as const),
        url,
        source: 'local' as const,
        format: ext.toUpperCase(),
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}
