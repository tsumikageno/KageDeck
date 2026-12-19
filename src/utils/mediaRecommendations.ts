export type MediaActivityKind = 'tv' | 'movie' | 'music' | 'radio';

export interface MediaActivity {
  id: string;
  kind: MediaActivityKind;
  category?: string;
  playCount: number;
  lastPlayedAt: number;
  totalSeconds: number;
  unavailableUntil?: number;
}

export const MEDIA_ACTIVITY_STORAGE_KEY = 'kagedeck.mediaActivity.v1';
const MAX_ACTIVITY_ITEMS = 200;

export function readMediaActivity(): MediaActivity[] {
  try {
    const raw = localStorage.getItem(MEDIA_ACTIVITY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isMediaActivity).slice(0, MAX_ACTIVITY_ITEMS);
  } catch {
    return [];
  }
}

export function recordMediaActivity(
  previous: MediaActivity[],
  activity: Pick<MediaActivity, 'id' | 'kind' | 'category'>,
  now = Date.now()
): MediaActivity[] {
  const existing = previous.find((item) => item.id === activity.id);
  const nextItem: MediaActivity = {
    id: activity.id,
    kind: activity.kind,
    category: activity.category,
    playCount: (existing?.playCount || 0) + 1,
    lastPlayedAt: now,
    totalSeconds: existing?.totalSeconds || 0,
    unavailableUntil: existing?.unavailableUntil,
  };
  return [nextItem, ...previous.filter((item) => item.id !== activity.id)].slice(0, MAX_ACTIVITY_ITEMS);
}

export function markMediaUnavailable(
  previous: MediaActivity[],
  id: string,
  now = Date.now(),
  retryAfterMs = 10 * 60 * 1000
): MediaActivity[] {
  const existing = previous.find((item) => item.id === id);
  const nextItem: MediaActivity = {
    id,
    kind: existing?.kind || 'music',
    category: existing?.category,
    playCount: existing?.playCount || 0,
    lastPlayedAt: existing?.lastPlayedAt || now,
    totalSeconds: existing?.totalSeconds || 0,
    unavailableUntil: now + retryAfterMs,
  };
  return [nextItem, ...previous.filter((item) => item.id !== id)].slice(0, MAX_ACTIVITY_ITEMS);
}

export function isMediaUnavailable(item: MediaActivity | undefined, now = Date.now()) {
  return Boolean(item?.unavailableUntil && item.unavailableUntil > now);
}

export function recommendationScore(
  item: Pick<MediaActivity, 'id' | 'kind' | 'category'>,
  activity: MediaActivity[],
  now = Date.now()
) {
  const matching = activity.find((entry) => entry.id === item.id);
  if (isMediaUnavailable(matching, now)) return Number.NEGATIVE_INFINITY;
  const sameKind = activity.filter((entry) => entry.kind === item.kind);
  const categoryPlays = item.category
    ? activity
        .filter((entry) => entry.kind === item.kind && entry.category === item.category)
        .reduce((total, entry) => total + entry.playCount, 0)
    : 0;
  const recentness = matching ? Math.max(0, 1 - (now - matching.lastPlayedAt) / (30 * 24 * 60 * 60 * 1000)) : 0;
  const frequency = matching ? Math.min(matching.playCount / 5, 1) : 0;
  const categoryAffinity = Math.min(categoryPlays / 10, 1);
  const kindAffinity = Math.min(sameKind.reduce((total, entry) => total + entry.playCount, 0) / 20, 1);
  return recentness * 0.45 + frequency * 0.3 + categoryAffinity * 0.2 + kindAffinity * 0.05;
}

export function rankRecommendations<T>(
  items: T[],
  activity: MediaActivity[],
  getMeta: (item: T) => Pick<MediaActivity, 'id' | 'kind' | 'category'>,
  limit = items.length
) {
  return items
    .map((item, index) => ({ item, index, score: recommendationScore(getMeta(item), activity) }))
    .filter((entry) => entry.score !== Number.NEGATIVE_INFINITY)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.item);
}

function isMediaActivity(value: unknown): value is MediaActivity {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<MediaActivity>;
  return (
    typeof item.id === 'string' &&
    (item.kind === 'tv' || item.kind === 'movie' || item.kind === 'music' || item.kind === 'radio') &&
    typeof item.playCount === 'number' &&
    typeof item.lastPlayedAt === 'number' &&
    typeof item.totalSeconds === 'number'
  );
}
