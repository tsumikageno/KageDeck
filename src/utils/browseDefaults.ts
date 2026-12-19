import {
  rankRecommendations,
  type MediaActivity,
} from './mediaRecommendations';

export const DEFAULT_BROWSE_TV_TITLES = [
  'DocuBay TV',
  'History Asia',
  'Court TV',
  'Undercover Boss Global',
  'MovieSphere UK',
  'Just for Laughs Gags',
  'Cartoon Network Asia',
  'Vevo Pop',
] as const;

export const DEFAULT_BROWSE_RADIO_TITLES = [
  'Monster RX 93.1 Manila',
  'Pinoy Rap Radio',
  'Clubmix PH',
  'SomaFM — DEF CON Radio',
  'Nightride FM',
  'Positively Sleep — Max Richter',
  'Nature Radio Rain',
] as const;

export function rankBrowseRecommendations<T>(
  items: T[],
  activity: MediaActivity[],
  getMeta: (item: T) => Pick<MediaActivity, 'id' | 'kind' | 'category'>,
  getTitle: (item: T) => string,
  defaultTitles: readonly string[],
  isSearching: boolean,
  limit = 8
): T[] {
  if (activity.length > 0 || isSearching) {
    return rankRecommendations(items, activity, getMeta, limit);
  }

  const normalize = (title: string) => title.trim().toLowerCase();
  const byTitle = new Map<string, T>();
  for (const item of items) {
    const title = normalize(getTitle(item));
    if (!byTitle.has(title)) byTitle.set(title, item);
  }
  return defaultTitles
    .map((title) => byTitle.get(normalize(title)))
    .filter((item): item is T => item !== undefined)
    .slice(0, limit);
}
