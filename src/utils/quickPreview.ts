import type { AudioTrack, VideoLoopItem } from '../types/media';

export function canQuickPreviewTrack(track: AudioTrack): boolean {
  return Boolean(track.url) &&
    !track.isLiveStream &&
    !track.url.toLowerCase().includes('.m3u8') &&
    track.source !== 'radio' &&
    track.source !== 'gdrive' &&
    !track.isPrivateRepo;
}

export function canQuickPreviewVisual(item: VideoLoopItem): boolean {
  return Boolean(item.url) &&
    !item.isLiveStream &&
    !item.url.toLowerCase().includes('.m3u8') &&
    item.source !== 'gdrive' &&
    !item.isPrivateRepo;
}
