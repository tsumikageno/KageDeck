import type { VideoLoopItem } from '../types/media';

/**
 * Ambient Scenes are optional, decorative Stage visuals that sit alongside the
 * existing Default Visualizer in the Stage Visual Library. They are additive:
 * the Default Visualizer stays the default experience and nothing else changes.
 *
 * Media references are intentionally configurable through environment variables
 * so no unlicensed or temporary stock-library URLs are committed to the repo.
 * A scene with no configured video URL still renders a card and reports that its
 * media is pending; Stage playback falls back gracefully for unusable assets.
 */
export interface AmbientScene {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  posterUrl: string;
  format: string;
}

function readEnv(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Scene catalog. Extend by adding another entry here (and, optionally, the
 * matching `VITE_AMBIENT_*` environment variables in the deployment).
 *
 * Each variable is read through a direct `import.meta.env.VITE_*` reference so
 * Vite can statically inline it in production builds. Dynamic key lookups
 * (e.g. `import.meta.env[key]`) are NOT replaced and would resolve to empty.
 */
export const AMBIENT_SCENES: AmbientScene[] = [
  {
    id: 'ambient:rainy-night',
    title: 'Rainy Night',
    description: 'Rain falling against a window with distant city lights.',
    videoUrl: readEnv(import.meta.env.VITE_AMBIENT_RAINY_NIGHT_URL),
    posterUrl: readEnv(import.meta.env.VITE_AMBIENT_RAINY_NIGHT_POSTER),
    format: 'MP4',
  },
  {
    id: 'ambient:cozy-fireplace',
    title: 'Cozy Fireplace',
    description: 'A warm, gently flickering fireplace.',
    videoUrl: readEnv(import.meta.env.VITE_AMBIENT_COZY_FIREPLACE_URL),
    posterUrl: readEnv(import.meta.env.VITE_AMBIENT_COZY_FIREPLACE_POSTER),
    format: 'MP4',
  },
  {
    id: 'ambient:ocean-escape',
    title: 'Ocean Escape',
    description: 'Gentle waves and a peaceful ocean horizon.',
    videoUrl: readEnv(import.meta.env.VITE_AMBIENT_OCEAN_ESCAPE_URL),
    posterUrl: readEnv(import.meta.env.VITE_AMBIENT_OCEAN_ESCAPE_POSTER),
    format: 'MP4',
  },
  {
    id: 'ambient:forest-rain',
    title: 'Forest Rain',
    description: 'Rain falling through a lush green forest.',
    videoUrl: readEnv(import.meta.env.VITE_AMBIENT_FOREST_RAIN_URL),
    posterUrl: readEnv(import.meta.env.VITE_AMBIENT_FOREST_RAIN_POSTER),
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
    source: 'url',
    format: scene.format,
    posterUrl: scene.posterUrl || undefined,
    videoCategory: 'loop',
    isAmbient: true,
    description: scene.description,
  };
}

/**
 * Whether a Stage visual id is an Ambient Scene that is actually usable.
 * Scenes without a configured URL only render a disabled card, so a saved id
 * pointing at one must not be restored (it would leave the Stage on an empty
 * source instead of falling back to the default visual).
 */
export function isConfiguredAmbientSceneId(id: string): boolean {
  return AMBIENT_SCENES.some((scene) => scene.id === id && scene.videoUrl.length > 0);
}
