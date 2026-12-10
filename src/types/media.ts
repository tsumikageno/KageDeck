export type TrackSource =
  | 'github'
  | 'gdrive'
  | 'folder'
  | 'radio'
  | 'cloud'
  | 'local'
  | 'url'
  | 'synth';

export type CloudProvider = 'dropbox' | 'r2' | 's3' | 'cloud';

export type VisualizerStyle = 'horizon' | 'orbital' | 'grid' | 'starfield' | 'off';

export type LoopMode = 'all' | 'one' | 'off';

export type SynthPresetId = 'obsidian-citadel' | 'suborbital-drift' | 'safehouse-rain';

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
  synthPreset?: SynthPresetId;
}

export interface VideoLoopItem {
  id: string;
  title: string;
  kind: 'video' | 'backdrop';
  url: string;
  source: 'github' | 'gdrive' | 'folder' | 'cloud' | 'local' | 'url' | 'preset';
  cloudProvider?: CloudProvider;
  format: string;
  repoSlug?: string;
  branch?: string;
  isPrivateRepo?: boolean;
  driveFileId?: string;
  localDbKey?: string;
  playbackRate?: number;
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
