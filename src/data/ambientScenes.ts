import type { VideoLoopItem } from '../types/media';

/**
 * Ambient Scenes are optional, decorative Stage visuals that sit alongside the
 * existing Default Visualizer in the Stage Visual Library. They are additive:
 * the Default Visualizer stays the default experience and nothing else changes.
 *
 * Media is discovered from the repo's local media folder
 * (`media/video/ambient/`) at build time, so no external URLs or licensing
 * config are required. Drop an image with the same name (any common image
 * extension) next to a clip to give that scene a poster thumbnail.
 */
export interface AmbientScene {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  posterUrl: string;
  format: string;
}

const videoModules = import.meta.glob<string>(
  '/media/video/ambient/**/*.{mp4,MP4,webm,WEBM,mov,MOV,m4v,M4V}',
  {
    eager: true,
    query: '?url',
    import: 'default',
  }
);

const posterModules = import.meta.glob<string>(
  '/media/video/ambient/**/*.{jpg,JPG,jpeg,JPEG,png,PNG,webp,WEBP,avif,AVIF}',
  {
    eager: true,
    query: '?url',
    import: 'default',
  }
);

function fileStem(path: string): string {
  const name = path.split('/').pop() || path;
  return name.replace(/\.[^.]+$/, '');
}

/** Resolve a discovered media module by its file name (e.g. `rainy_night.mp4`). */
function resolveByFileName(modules: Record<string, string>, fileName: string): string {
  return Object.entries(modules).find(([path]) => path.endsWith(`/${fileName}`))?.[1] ?? '';
}

/** Resolve a poster by matching the clip's base name with any image extension. */
function resolvePoster(stem: string): string {
  return Object.entries(posterModules).find(([path]) => fileStem(path) === stem)?.[1] ?? '';
}

/**
 * Scene catalog. Extend by adding another entry here and dropping a matching
 * clip into `media/video/ambient/`.
 */
export const AMBIENT_SCENES: AmbientScene[] = [
  {
    id: 'ambient:rainy-night',
    title: 'Rainy Night',
    description: 'Rain falling against a window with distant city lights.',
    videoUrl: resolveByFileName(videoModules, 'rainy_night.mp4'),
    posterUrl: resolvePoster('rainy_night'),
    format: 'MP4',
  },
  {
    id: 'ambient:cozy-fireplace',
    title: 'Cozy Fireplace',
    description: 'A warm, gently flickering fireplace.',
    videoUrl: resolveByFileName(videoModules, 'cozy_fireplace.mp4'),
    posterUrl: resolvePoster('cozy_fireplace'),
    format: 'MP4',
  },
  {
    id: 'ambient:ocean-escape',
    title: 'Ocean Escape',
    description: 'Gentle waves and a peaceful ocean horizon.',
    videoUrl: resolveByFileName(videoModules, 'ocean_escape.mp4'),
    posterUrl: resolvePoster('ocean_escape'),
    format: 'MP4',
  },
  {
    id: 'ambient:forest-rain',
    title: 'Forest Rain',
    description: 'Rain falling through a lush green forest.',
    videoUrl: resolveByFileName(videoModules, 'rainy_forest.mp4'),
    posterUrl: resolvePoster('rainy_forest'),
    format: 'MP4',
  },
];

/** Adapt an Ambient Scene to the Stage visual item shape. */
export function ambientSceneToLoopItem(scene: AmbientScene): VideoLoopItem {
  return {
    id: scene.id,
    title: scene.title,
    kind: 'video',
    url: scene.videoUrl,
    source: 'local',
    format: scene.format,
    posterUrl: scene.posterUrl || undefined,
    videoCategory: 'loop',
    isAmbient: true,
    description: scene.description,
  };
}

/**
 * Whether a Stage visual id is an Ambient Scene that is actually usable.
 * Scenes without a resolved clip only render a disabled card, so a saved id
 * pointing at one must not be restored (it would leave the Stage on an empty
 * source instead of falling back to the default visual).
 */
export function isConfiguredAmbientSceneId(id: string): boolean {
  return AMBIENT_SCENES.some((scene) => scene.id === id && scene.videoUrl.length > 0);
}
