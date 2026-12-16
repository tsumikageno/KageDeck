import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNookEnglishCatalog } from '../scripts/build-iptv.mjs';

test('buildNookEnglishCatalog emits one stream per channel from a matching English feed', () => {
  const catalog = buildNookEnglishCatalog({
    channels: [
      { id: 'alpha.us', name: 'Alpha TV' },
      { id: 'beta.us', name: 'Beta TV' },
      { id: 'no-stream.us', name: 'No Stream TV' },
    ],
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
      url: 'https://streams.example/alpha-secondary.m3u8',
    },
  ]);
});

test('buildNookEnglishCatalog rejects unsafe stream and logo URLs', () => {
  const catalog = buildNookEnglishCatalog({
    channels: [{ id: 'unsafe.us', name: 'Unsafe TV' }],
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
