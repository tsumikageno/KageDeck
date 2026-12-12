import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESET_TV_CHANNELS,
  parseIptvM3u,
  validateCustomVideoStreamUrl,
} from '../src/utils/tvAndMovies';
import { convertSrtToVtt } from '../src/utils/subtitles';

test('PRESET_TV_CHANNELS only includes HTTPS HLS m3u8 URLs', () => {
  assert.ok(PRESET_TV_CHANNELS.length >= 10);
  for (const ch of PRESET_TV_CHANNELS) {
    assert.ok(ch.url.startsWith('https://'), `${ch.id} must be HTTPS`);
    assert.ok(ch.url.toLowerCase().includes('.m3u8'), `${ch.id} must be HLS m3u8`);
  }
});

test('validateCustomVideoStreamUrl classifies HLS vs MP4 streams safely', () => {
  const hls = validateCustomVideoStreamUrl('https://example.com/live/master.m3u8');
  assert.equal(hls.isLiveStream, true);
  assert.equal(hls.format, 'HLS LIVE');

  const mp4 = validateCustomVideoStreamUrl('https://archive.org/download/sample/movie.mp4');
  assert.equal(mp4.isLiveStream, false);
  assert.equal(mp4.format, 'MP4 STREAM');

  assert.throws(() => validateCustomVideoStreamUrl('http://localhost:8080/live.m3u8'));
});

test('parseIptvM3u extracts only HTTPS m3u8 streams and ignores HTTP/non-HLS entries', () => {
  const sampleM3u = `#EXTM3U
#EXTINF:-1 group-title="Movies",Sample Movie TV
https://cdn.example.com/movies/playlist.m3u8
#EXTINF:-1 group-title="Insecure",Plain HTTP Channel
http://insecure.example.com/live.m3u8
#EXTINF:-1 group-title="DASH",MPD Channel
https://cdn.example.com/live/manifest.mpd
`;
  const channels = parseIptvM3u(sampleM3u);
  assert.equal(channels.length, 1);
  assert.equal(channels[0]?.title, 'Sample Movie TV');
  assert.equal(channels[0]?.genre, 'Movies');
  assert.equal(channels[0]?.url, 'https://cdn.example.com/movies/playlist.m3u8');
});

test('convertSrtToVtt converts SRT timestamps to WebVTT and preserves valid VTT', () => {
  const srt = `\uFEFF1\r\n00:00:01,500 --> 00:00:04,000\r\nHello world!\r\n`;
  const vtt = convertSrtToVtt(srt);
  assert.ok(vtt.startsWith('WEBVTT\n\n'));
  assert.ok(vtt.includes('00:00:01.500 --> 00:00:04.000'));

  const alreadyVtt = `WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHi`;
  assert.equal(convertSrtToVtt(alreadyVtt), `${alreadyVtt}\n`);
});
