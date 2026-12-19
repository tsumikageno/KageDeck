import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  DEFAULT_BROWSE_RADIO_TITLES,
  DEFAULT_BROWSE_TV_TITLES,
  rankBrowseRecommendations,
} from '../src/utils/browseDefaults';
import { PRESET_RADIO_STATIONS } from '../src/utils/mediaSources';
import type { MediaActivity } from '../src/utils/mediaRecommendations';

const meta = (item: { title: string }) => ({ id: item.title, kind: 'tv' as const });
const title = (item: { title: string }) => item.title;

test('initial Browse TV and radio selections exist in the catalogs and follow the requested order', () => {
  const catalog: Array<{ name: string }> = JSON.parse(
    readFileSync(new URL('../public/nook-english.json', import.meta.url), 'utf8')
  );
  const tv = catalog.map((entry) => ({ title: entry.name }));
  assert.deepEqual(
    rankBrowseRecommendations(tv, [], meta, title, DEFAULT_BROWSE_TV_TITLES, false).map(title),
    [...DEFAULT_BROWSE_TV_TITLES]
  );
  assert.deepEqual(
    rankBrowseRecommendations(
      PRESET_RADIO_STATIONS, [], meta, title, DEFAULT_BROWSE_RADIO_TITLES, false
    ).map(title),
    [...DEFAULT_BROWSE_RADIO_TITLES]
  );
});

test('Browse uses activity ranking after playback and searches beyond the defaults', () => {
  const items = [{ title: 'Other' }, { title: 'Default' }];
  const activity: MediaActivity[] = [{
    id: 'Other', kind: 'tv', playCount: 1, lastPlayedAt: Date.now(), totalSeconds: 0,
  }];
  assert.deepEqual(
    rankBrowseRecommendations(items, activity, meta, title, ['Default'], false).map(title),
    ['Other', 'Default']
  );
  assert.deepEqual(
    rankBrowseRecommendations(items, [], meta, title, ['Default'], true).map(title),
    ['Other', 'Default']
  );
  assert.deepEqual(
    rankBrowseRecommendations(items, [], meta, title, [' default ', 'Missing'], false).map(title),
    ['Default']
  );
});
