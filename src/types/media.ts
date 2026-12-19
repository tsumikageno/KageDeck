export type TrackSource =
  | 'github'
  | 'gdrive'
  | 'folder'
  | 'radio'
  | 'cloud'
  | 'local'
  | 'url';

export type CloudProvider = 'dropbox' | 'r2' | 's3' | 'cloud';

export type VisualizerStyle = 'horizon' | 'orbital' | 'grid' | 'starfield' | 'off';

export type StageColorFilter = 'kage' | 'sakura' | 'noir' | 'matte' | 'raw';

export type LoopMode = 'all' | 'one' | 'off';

export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  path?: string;
  url: string;
  source: TrackSource;
  cloudProvider?: CloudProvider;
  format: string;
  sizeBytes?: number;
  repoId?: string;
  repoSlug?: string;
  branch?: string;
  isPrivateRepo?: boolean;
  driveFileId?: string;
  isLiveStream?: boolean;
  durationSec?: number;
}

export interface VideoLoopItem {
  id: string;
  title: string;
  kind: 'video' | 'gif' | 'backdrop';
  url: string;
  source: 'github' | 'gdrive' | 'folder' | 'cloud' | 'local' | 'url';
  cloudProvider?: CloudProvider;
  format: string;
  repoId?: string;
  repoSlug?: string;
  branch?: string;
  isPrivateRepo?: boolean;
  driveFileId?: string;
  localDbKey?: string;
  playbackRate?: number;
  isLiveStream?: boolean;
  posterUrl?: string;
  logo?: string;
  videoCategory?: 'loop' | 'tv' | 'movie';
  youtubeChannelId?: string;
  sizeBytes?: number;
  path?: string;
  /** Optional Ambient Scene: a decorative Stage visual that always plays muted. */
  isAmbient?: boolean;
  /** Short description shown on Ambient Scene cards. */
  description?: string;
}

export type QuickPreviewMedia =
  | { kind: 'audio'; track: AudioTrack }
  | { kind: 'visual'; item: VideoLoopItem };

export interface LocalMediaPlaceholder {
  id: string;
  mediaType: 'audio' | 'video';
  title: string;
  source: 'local' | 'folder';
  format: string;
  kind?: VideoLoopItem['kind'];
  artist?: string;
  album?: string;
  path?: string;
  sizeBytes?: number;
}

export interface SavedGitHubRepo {
  id: string;
  owner: string;
  repo: string;
  branch: string;
  folder: string;
  label: string;
  isPrivate: boolean;
  lastSyncedAt: string;
  trackCount: number;
  videoCount: number;
}
