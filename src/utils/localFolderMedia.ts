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

export function getDirectoryAudioTracks(): AudioTrack[] {
  return Object.entries(audioModules)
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
