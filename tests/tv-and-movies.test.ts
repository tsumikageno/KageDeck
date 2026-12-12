import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESET_TV_CHANNELS,
  extractArchiveMp3Tracks,
  parseArchiveDurationSec,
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

test('parseIptvM3u extracts only safe HTTPS m3u8 streams and ignores HTTP, non-HLS, and private entries', () => {
  const sampleM3u = `#EXTM3U
#EXTINF:-1 group-title="Movies",Sample Movie TV
https://cdn.example.com/movies/playlist.m3u8
#EXTINF:-1 group-title="Insecure",Plain HTTP Channel
http://insecure.example.com/live.m3u8
#EXTINF:-1 group-title="DASH",MPD Channel
https://cdn.example.com/live/manifest.mpd
#EXTINF:-1 group-title="Local",Localhost Channel
https://localhost/live.m3u8
#EXTINF:-1 group-title="LAN",Private LAN Channel
https://192.168.1.1/live.m3u8
#EXTINF:-1 group-title="Creds",Credentialed Channel
https://user:pass@cdn.example.com/live.m3u8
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

test('parseArchiveDurationSec handles mm:ss, hh:mm:ss, and numeric strings', () => {
  assert.equal(parseArchiveDurationSec('04:29'), 269);
  assert.equal(parseArchiveDurationSec('1:02:03'), 3723);
  assert.equal(parseArchiveDurationSec('95.4'), 95);
  assert.equal(parseArchiveDurationSec('invalid'), undefined);
});

test('extractArchiveMp3Tracks deduplicates stems preferring VBR MP3 and sorts tracks numerically', () => {
  const tracks = extractArchiveMp3Tracks(
    'gd1977-05-08',
    [
      { name: '01_minglewood_64kb.mp3', format: '64Kbps MP3', track: '1', title: 'New Minglewood Blues' },
      { name: '10_scarlet_begonias.mp3', format: 'VBR MP3', track: '10', title: 'Scarlet Begonias', length: '09:15' },
      { name: '02_loser.mp3', format: 'VBR MP3', track: '2', title: 'Loser', length: '07:05' },
      { name: '01_minglewood.mp3', format: 'VBR MP3', track: '1', title: 'New Minglewood Blues', length: '04:50' },
      { name: 'info.txt', format: 'Text' },
    ],
    { title: 'Cornell 1977', artist: 'Grateful Dead' }
  );

  assert.equal(tracks.length, 3);
  assert.deepEqual(
    tracks.map((t) => t.title),
    ['New Minglewood Blues', 'Loser', 'Scarlet Begonias']
  );
  assert.equal(tracks[0]?.url, 'https://archive.org/download/gd1977-05-08/01_minglewood.mp3');
  assert.equal(tracks[0]?.source, 'url');
  assert.equal(tracks[0]?.durationSec, 290);
});
