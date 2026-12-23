import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildNookEnglishCatalog,
  mergeNookChannelMetadata,
  normalizeNookStreamUrl,
} from '../scripts/build-iptv.mjs';

test('buildNookEnglishCatalog emits one stream per channel from a matching English feed', () => {
  const catalog = buildNookEnglishCatalog({
    channels: [
      { id: 'alpha.us', name: 'Alpha TV', country: 'US' },
      { id: 'beta.us', name: 'Beta TV' },
      { id: 'no-stream.us', name: 'No Stream TV' },
    ],
    countries: [{ code: 'US', name: 'United States' }],
    feeds: [
      { channel: 'alpha.us', id: 'Main', is_main: true, languages: ['eng'] },
      { channel: 'alpha.us', id: 'Secondary', is_main: false, languages: ['eng'] },
      { channel: 'beta.us', id: 'Main', is_main: true, languages: ['spa'] },
      { channel: 'no-stream.us', id: 'Main', is_main: true, languages: ['eng'] },
    ],
    logos: [
      { channel: 'alpha.us', feed: null, in_use: true, url: 'https://img.example/alpha.png' },
    ],
    streams: [
      {
        channel: 'alpha.us',
        feed: 'Main',
        labels: ['Geo-blocked'],
        url: 'https://streams.example/alpha-main.m3u8',
      },
      {
        channel: 'alpha.us',
        feed: 'Secondary',
        labels: [],
        url: 'https://streams.example/alpha-secondary.m3u8',
      },
      {
        channel: 'beta.us',
        feed: 'Main',
        labels: [],
        url: 'https://streams.example/beta.m3u8',
      },
      {
        channel: 'no-stream.us',
        feed: 'Other',
        labels: [],
        url: 'https://streams.example/unmatched.m3u8',
      },
    ],
  });

  assert.deepEqual(catalog, [
    {
      name: 'Alpha TV',
      logo: 'https://img.example/alpha.png',
      country: 'United States',
      url: 'https://streams.example/alpha-secondary.m3u8',
    },
  ]);
});

test('buildNookEnglishCatalog rejects unsafe stream and logo URLs', () => {
  const catalog = buildNookEnglishCatalog({
    channels: [{ id: 'unsafe.us', name: 'Unsafe TV', country: 'US' }],
    countries: [{ code: 'US', name: 'United States' }],
    feeds: [{ channel: 'unsafe.us', id: 'Main', languages: ['eng'] }],
    logos: [
      { channel: 'unsafe.us', feed: null, in_use: true, url: 'http://img.example/logo.png' },
    ],
    streams: [
      { channel: 'unsafe.us', feed: 'Main', url: 'http://localhost/live.m3u8' },
      { channel: 'unsafe.us', feed: 'Main', url: 'https://[::ffff:7f00:1]/live.m3u8' },
    ],
  });

  assert.deepEqual(catalog, []);
});

test('buildNookEnglishCatalog includes English-speaking countries and excludes other countries', () => {
  const catalog = buildNookEnglishCatalog({
    channels: [
      { id: 'alpha.us', name: 'Alpha TV', country: 'US' },
      { id: 'bravo.br', name: 'Bravo TV', country: 'BR' },
    ],
    countries: [
      { code: 'US', name: 'United States' },
      { code: 'BR', name: 'Brazil' },
    ],
    feeds: [
      { channel: 'alpha.us', id: 'Main', languages: ['eng'] },
      { channel: 'bravo.br', id: 'Main', languages: ['eng'] },
    ],
    logos: [],
    streams: [
      { channel: 'alpha.us', feed: 'Main', url: 'https://streams.example/alpha.m3u8' },
      { channel: 'bravo.br', feed: 'Main', url: 'https://streams.example/bravo.m3u8' },
    ],
  });

  assert.deepEqual(catalog.map((channel) => channel.name), ['Alpha TV']);
});


test('normalizeNookStreamUrl removes fragments and normalizes URL hosts without changing queries', () => {
  assert.equal(
    normalizeNookStreamUrl('HTTPS://Streams.Example/live.m3u8?token=abc#player'),
    'https://streams.example/live.m3u8?token=abc'
  );
});

test('mergeNookChannelMetadata restores curated fields by normalized stream URL', () => {
  const catalog = [{
    name: 'Alpha TV',
    logo: '',
    country: 'United States',
    url: 'https://STREAMS.example/alpha.m3u8#player',
  }];
  const metadata = {
    schemaVersion: 1,
    channels: {
      'https://streams.example/alpha.m3u8': {
        category: 'sports',
        genre: 'Live Sports',
        format: 'HLS LIVE',
        requiresVpn: true,
      },
    },
  };

  assert.deepEqual(mergeNookChannelMetadata(catalog, metadata), [{
    ...catalog[0],
    category: 'sports',
    genre: 'Live Sports',
    format: 'HLS LIVE',
    requiresVpn: true,
  }]);
});

test('mergeNookChannelMetadata leaves channels without curated metadata unchanged', () => {
  const catalog = [{
    name: 'New TV',
    logo: '',
    country: 'United States',
    url: 'https://streams.example/new.m3u8',
  }];

  assert.deepEqual(
    mergeNookChannelMetadata(catalog, { schemaVersion: 1, channels: {} }),
    catalog
  );
});

test('mergeNookChannelMetadata retains metadata for temporarily absent channels', () => {
  const metadata = {
    schemaVersion: 1,
    channels: {
      'https://streams.example/returning.m3u8': { category: 'docs', genre: 'Documentary' },
    },
  };

  assert.deepEqual(mergeNookChannelMetadata([], metadata), []);
  assert.deepEqual(
    mergeNookChannelMetadata([{
      name: 'Returning TV',
      logo: '',
      country: 'United States',
      url: 'https://streams.example/returning.m3u8',
    }], metadata)[0],
    {
      name: 'Returning TV',
      logo: '',
      country: 'United States',
      url: 'https://streams.example/returning.m3u8',
      category: 'docs',
      genre: 'Documentary',
    }
  );
  assert.equal(metadata.channels['https://streams.example/returning.m3u8'].category, 'docs');
});

test('mergeNookChannelMetadata rejects invalid schemas and malformed curated fields', () => {
  assert.throws(
    () => mergeNookChannelMetadata([], { schemaVersion: 2, channels: {} }),
    /unsupported or invalid schema/
  );
  assert.throws(
    () => mergeNookChannelMetadata([], {
      schemaVersion: 1,
      channels: { 'https://streams.example/bad.m3u8': { category: 'unknown' } },
    }),
    /Unknown NOOK TV category/
  );
  assert.throws(
    () => mergeNookChannelMetadata([], {
      schemaVersion: 1,
      channels: { 'https://streams.example/bad.m3u8': { requiresVpn: 'yes' } },
    }),
    /must be a boolean/
  );
});
