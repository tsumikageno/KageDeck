import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESET_TV_CHANNELS,
  extractArchiveMp3Tracks,
  parseArchiveDurationSec,
  parseIptvM3u,
  parseNookIptvCatalog,
  validateCustomVideoStreamUrl,
} from '../src/utils/tvAndMovies';
import { getYouTubeVideoId, isValidYouTubeChannelId } from '../src/utils/youtube';
import { convertSrtToVtt } from '../src/utils/subtitles';

test('PRESET_TV_CHANNELS contains HTTPS HLS streams or official YouTube live pages', () => {
  assert.ok(PRESET_TV_CHANNELS.length >= 10);
  assert.ok(PRESET_TV_CHANNELS.every((ch) => !ch.id.startsWith('tv:pluto-')));
  assert.ok(PRESET_TV_CHANNELS.every((ch) => !ch.url.includes('jmp2.uk/plu-')));
  for (const ch of PRESET_TV_CHANNELS) {
    assert.ok(ch.url.startsWith('https://'), `${ch.id} must be HTTPS`);
    if (ch.platform === 'youtube') {
      assert.match(ch.url, /^https:\/\/www\.youtube\.com\/@[^/]+\/live$/);
      assert.ok(ch.youtubeChannelId && isValidYouTubeChannelId(ch.youtubeChannelId));
    } else {
      assert.ok(ch.url.toLowerCase().includes('.m3u8'), `${ch.id} must be HLS m3u8`);
    }
  }
});

test('getYouTubeVideoId accepts supported YouTube video URLs but not channel pages or lookalike hosts', () => {
  assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=bHQqvYy5KYo'), 'bHQqvYy5KYo');
  assert.equal(getYouTubeVideoId('https://youtu.be/bHQqvYy5KYo?t=12'), 'bHQqvYy5KYo');
  assert.equal(getYouTubeVideoId('https://youtube.com/live/bHQqvYy5KYo'), 'bHQqvYy5KYo');
  assert.equal(getYouTubeVideoId('https://www.youtube.com/@MuseAsia/live'), null);
  assert.equal(getYouTubeVideoId('https://youtube.com.example.org/watch?v=bHQqvYy5KYo'), null);
  assert.equal(getYouTubeVideoId('http://youtube.com/watch?v=bHQqvYy5KYo'), null);
  assert.equal(getYouTubeVideoId('https://user:pass@youtube.com/watch?v=bHQqvYy5KYo'), null);
  assert.equal(getYouTubeVideoId('javascript:alert(1)'), null);
});

test('PRESET_TV_CHANNELS keeps channels categorized and excludes broken YouTube anime feeds', () => {
  const categoryFor = (id: string) =>
    PRESET_TV_CHANNELS.find((channel) => channel.id === id)?.category;

  assert.equal(categoryFor('tv:anime-muse-asia'), undefined);
  assert.equal(categoryFor('tv:anime-anione-asia'), undefined);
  assert.equal(categoryFor('tv:anime-adn'), 'anime');
  assert.equal(categoryFor('tv:iptv-aniplus-asia'), 'anime');
  assert.equal(categoryFor('tv:mr-bean-animated'), 'animation');
  assert.equal(categoryFor('tv:cartoon-network-asia'), 'animation');
  assert.equal(categoryFor('tv:iptv-kuriakos-kids'), 'animation');
  assert.equal(categoryFor('tv:premier-sports'), 'sports');
  assert.equal(categoryFor('tv:iptv-gong'), 'sports');
  assert.equal(categoryFor('tv:danger-tv'), 'sports');
  assert.equal(categoryFor('tv:ph-bilyonaryo'), 'ph');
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

test('parseIptvM3u accepts supported public HTTP streams and ignores unsupported or unsafe entries', () => {
  const sampleM3u = `\uFEFF#EXTM3U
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
  assert.equal(channels.length, 2);
  assert.equal(channels[0]?.title, 'Sample Movie TV');
  assert.equal(channels[0]?.genre, 'Movies');
  assert.equal(channels[0]?.url, 'https://cdn.example.com/movies/playlist.m3u8');
  assert.equal(channels[0]?.category, 'general');
  assert.equal(channels[0]?.format, 'HLS LIVE');
  assert.equal(channels[1]?.title, 'Plain HTTP Channel');
  assert.equal(channels[1]?.url, 'http://insecure.example.com/live.m3u8');
  assert.equal(channels[1]?.format, 'HLS LIVE');
  assert.ok(channels.every((channel) => channel.id.startsWith('iptv:')));
});

test('parseNookIptvCatalog maps generated entries and rejects unsafe stream or logo URLs', () => {
  const [channel] = parseNookIptvCatalog([
    {
      name: 'Example News',
      logo: 'https://images.example.com/news.png',
      country: 'United States',
      url: 'https://streams.example.com/news.m3u8',
    },
  ]);
  assert.equal(channel?.title, 'Example News');
  assert.equal(channel?.logo, 'https://images.example.com/news.png');
  assert.equal(channel?.country, 'United States');
  assert.equal(channel?.category, 'general');
  assert.equal(channel?.format, 'HLS LIVE');

  assert.throws(() =>
    parseNookIptvCatalog([
      { name: 'Local stream', logo: '', country: 'US', url: 'http://localhost/live.m3u8' },
    ])
  );
  assert.throws(() =>
    parseNookIptvCatalog([
      {
        name: 'Unsafe logo',
        logo: 'http://images.example.com/logo.png',
        country: 'US',
        url: 'https://streams.example.com/live.m3u8',
      },
    ])
  );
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
