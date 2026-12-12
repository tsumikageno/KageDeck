import type { AudioTrack, CloudProvider, VideoLoopItem } from '../types/media';
import { validateHttpUrl } from './securityValidation';
import {
  formatTrackTitle,
  getExtension,
  isAudioExtension,
  isGifExtension,
  isVideoExtension,
} from './githubLoader';

export interface PresetRadioStation {
  id: string;
  title: string;
  genre: string;
  region: 'ph' | 'en' | 'sleep';
  url: string;
  format: string;
}

export const PRESET_RADIO_STATIONS: PresetRadioStation[] = [
  {
    id: 'radio:sleep-nature-rain',
    title: 'Nature Radio Rain',
    genre: 'Rain Sounds · Deep Sleep',
    region: 'sleep',
    url: 'https://maggie.torontocast.com:2020/stream/natureradiorain',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:sleep-nature-sleep',
    title: 'Nature Radio Sleep',
    genre: 'Rain & Night Ambience · Sleep',
    region: 'sleep',
    url: 'https://az1.mediacp.eu/listen/natureradiosleep/radio.mp3',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:sleep-radio-nature',
    title: 'Radio Nature',
    genre: 'Rain, Forest & Ocean · Relax',
    region: 'sleep',
    url: 'https://stream.zeno.fm/3ac97ysh6f0uv.aac',
    format: 'LIVE RADIO',
  },
  {
    id: 'radio:sleep-asp',
    title: 'Ambient Sleeping Pill',
    genre: 'Beatless Sleep Ambient',
    region: 'sleep',
    url: 'https://radio.stereoscenic.com/asp-s',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:spa-positively-calm',
    title: 'Positively Calm',
    genre: 'Spa / Massage · Soft Ambient',
    region: 'sleep',
    url: 'https://streaming.positivity.radio/pr/calm/icecast.audio',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:spa-positively-stressrelief',
    title: 'Positively Stress Relief',
    genre: 'Spa / Massage · Relaxation',
    region: 'sleep',
    url: 'https://streaming.positivity.radio/pr/stressrelief/icecast.audio',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:spa-positively-calming',
    title: 'Positively Calming 396Hz',
    genre: 'Meditation / Healing · Ambient',
    region: 'sleep',
    url: 'https://streaming.positivity.radio/pr/calming/icecast.audio',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:sleep-max-richter',
    title: 'Positively Sleep — Max Richter',
    genre: 'Neo-Classical · Deep Sleep',
    region: 'sleep',
    url: 'https://streaming.positivity.radio/pr/maxrichter/icecast.audio',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:ph-monsterrx',
    title: 'Monster RX 93.1 Manila',
    genre: 'PH · Pop / Top 40',
    region: 'ph',
    url: 'https://in-icecast.eradioportal.com:8443/monsterrrx',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:ph-90s-pinoy-alt',
    title: '90s Pinoy Alternative',
    genre: 'PH · OPM Rock & Alt',
    region: 'ph',
    url: 'https://cast3.my-control-panel.com/proxy/ronald/stream',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:ph-pinoy-rap',
    title: 'Pinoy Rap Radio',
    genre: 'PH · OPM Hip-Hop',
    region: 'ph',
    url: 'https://stream.zeno.fm/0cdp55nqam0uv',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:ph-loveradio-dagupan',
    title: '98.3 Love Radio Dagupan',
    genre: 'PH · OPM & Pop',
    region: 'ph',
    url: 'https://loveradiodagupan.radioca.st/',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:ph-clubmix',
    title: 'Clubmix PH',
    genre: 'PH · Dance / Electronic',
    region: 'ph',
    url: 'https://stream.zeno.fm/vztn8ux96zhvv',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:en-nightride',
    title: 'Nightride FM',
    genre: 'Synthwave / Retrowave',
    region: 'en',
    url: 'https://stream.nightride.fm/nightride.mp3',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:en-plaza-one',
    title: 'Nightwave Plaza',
    genre: 'Vaporwave / Future Funk',
    region: 'en',
    url: 'https://radio.plaza.one/mp3',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:en-radioparadise',
    title: 'Radio Paradise — Main Mix',
    genre: 'US · Eclectic / Indie / Rock',
    region: 'en',
    url: 'https://stream.radioparadise.com/mp3-192',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:en-kexp',
    title: 'KEXP 90.3 Seattle',
    genre: 'US · Indie / Alternative',
    region: 'en',
    url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:en-nts-1',
    title: 'NTS Radio 1',
    genre: 'UK · Underground / Electronic',
    region: 'en',
    url: 'https://stream-relay-geo.ntslive.net/stream',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:somafm-groovesalad',
    title: 'SomaFM — Groove Salad',
    genre: 'US · Ambient Chill / Beats',
    region: 'en',
    url: 'https://ice1.somafm.com/groovesalad-128-mp3',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:somafm-spacestation',
    title: 'SomaFM — Space Station Soma',
    genre: 'US · Mid-tempo Electronic / Sci-Fi',
    region: 'en',
    url: 'https://ice1.somafm.com/spacestation-128-mp3',
    format: 'MP3 LIVE',
  },
  {
    id: 'radio:somafm-defcon',
    title: 'SomaFM — DEF CON Radio',
    genre: 'US · Cyber / Synth / Gaming Focus',
    region: 'en',
    url: 'https://ice1.somafm.com/defcon-128-mp3',
    format: 'MP3 LIVE',
  },
];

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== 'undefined' &&
    'showDirectoryPicker' in window &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
  );
}

interface FileSystemHandleLike {
  kind: 'file' | 'directory';
  name: string;
}

interface FileSystemFileHandleLike extends FileSystemHandleLike {
  kind: 'file';
  getFile: () => Promise<File>;
}

interface FileSystemDirectoryHandleLike extends FileSystemHandleLike {
  kind: 'directory';
  values: () => AsyncIterable<FileSystemHandleLike>;
}

export async function pickLocalFolderMedia(): Promise<{
  folderName: string;
  tracks: AudioTrack[];
  videos: VideoLoopItem[];
}> {
  const picker = (
    window as unknown as {
      showDirectoryPicker: (opts?: { mode?: 'read' }) => Promise<FileSystemDirectoryHandleLike>;
    }
  ).showDirectoryPicker;

  const rootHandle = await picker({ mode: 'read' });
  const tracks: AudioTrack[] = [];
  const videos: VideoLoopItem[] = [];
  const maxFiles = 250;
  let scanned = 0;

  async function walk(dir: FileSystemDirectoryHandleLike, prefix: string, depth: number) {
    if (depth > 4 || scanned >= maxFiles) return;
    for await (const entry of dir.values()) {
      if (scanned >= maxFiles) break;
      if (entry.kind === 'directory') {
        await walk(
          entry as FileSystemDirectoryHandleLike,
          prefix ? `${prefix}/${entry.name}` : entry.name,
          depth + 1
        );
      } else {
        const file = await (entry as FileSystemFileHandleLike).getFile();
        const ext = getExtension(file.name);
        const relPath = prefix ? `${prefix}/${file.name}` : file.name;
        const isGif = isGifExtension(ext) || file.type === 'image/gif';
        if (isVideoExtension(ext) || file.type.startsWith('video/') || isGif) {
          scanned++;
          videos.push({
            id: `folder-vid:${rootHandle.name}:${relPath}:${file.size}`,
            title: formatTrackTitle(file.name),
            kind: isGif ? 'gif' : 'video',
            url: URL.createObjectURL(file),
            source: 'folder',
            format: ext ? ext.toUpperCase() : isGif ? 'GIF' : 'VIDEO',
            path: relPath,
            sizeBytes: file.size,
          });
        } else if (isAudioExtension(ext) || file.type.startsWith('audio/')) {
          scanned++;
          tracks.push({
            id: `folder:${rootHandle.name}:${relPath}:${file.size}`,
            title: formatTrackTitle(file.name),
            artist: 'Local Folder',
            album: prefix || rootHandle.name,
            path: relPath,
            url: URL.createObjectURL(file),
            source: 'folder',
            format: ext ? ext.toUpperCase() : 'AUDIO',
            sizeBytes: file.size,
          });
        }
      }
    }
  }

  await walk(rootHandle, '', 0);
  tracks.sort((a, b) => a.title.localeCompare(b.title));
  videos.sort((a, b) => a.title.localeCompare(b.title));

  return { folderName: rootHandle.name, tracks, videos };
}

export function scanDirectoryFileList(files: FileList): {
  folderName: string;
  tracks: AudioTrack[];
  videos: VideoLoopItem[];
} {
  const tracks: AudioTrack[] = [];
  const videos: VideoLoopItem[] = [];
  let folderName = 'Local Folder';

  for (const file of Array.from(files)) {
    const rel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const parts = rel.split('/').filter(Boolean);
    if (parts.length > 1 && folderName === 'Local Folder') {
      folderName = parts[0];
    }
    const subAlbum = parts.length > 2 ? parts.slice(1, -1).join('/') : parts[0] || folderName;
    const ext = getExtension(file.name);

    const isGif = isGifExtension(ext) || file.type === 'image/gif';
    if (isVideoExtension(ext) || file.type.startsWith('video/') || isGif) {
      videos.push({
        id: `folder-vid:${rel}:${file.size}`,
        title: formatTrackTitle(file.name),
        kind: isGif ? 'gif' : 'video',
        url: URL.createObjectURL(file),
        source: 'folder',
        format: ext ? ext.toUpperCase() : isGif ? 'GIF' : 'VIDEO',
        path: rel,
        sizeBytes: file.size,
      });
    } else if (isAudioExtension(ext) || file.type.startsWith('audio/')) {
      tracks.push({
        id: `folder:${rel}:${file.size}`,
        title: formatTrackTitle(file.name),
        artist: 'Local Folder',
        album: subAlbum,
        path: rel,
        url: URL.createObjectURL(file),
        source: 'folder',
        format: ext ? ext.toUpperCase() : 'AUDIO',
        sizeBytes: file.size,
      });
    }
  }

  return { folderName, tracks, videos };
}

export function detectCloudProvider(rawUrl: string): CloudProvider {
  let hostname = rawUrl.trim().toLowerCase();
  try {
    hostname = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    // Accept a hostname as well as a full URL for internal callers.
  }
  if (hostname === 'dropbox.com' || hostname.endsWith('.dropbox.com') ||
      hostname === 'dropboxusercontent.com' || hostname.endsWith('.dropboxusercontent.com')) {
    return 'dropbox';
  }
  if (hostname.endsWith('.r2.dev') || hostname === 'r2.cloudflarestorage.com' ||
      hostname.endsWith('.r2.cloudflarestorage.com')) {
    return 'r2';
  }
  if (hostname === 'amazonaws.com' || hostname.endsWith('.amazonaws.com')) {
    return 's3';
  }
  return 'cloud';
}

export function normalizeCloudMediaUrl(rawUrl: string): {
  url: string;
  provider: CloudProvider;
} {
  const parsed = validateHttpUrl(rawUrl);
  const provider = detectCloudProvider(parsed.hostname);
  if (provider === 'dropbox') {
    parsed.searchParams.delete('dl');
    parsed.searchParams.set('raw', '1');
    if (parsed.hostname === 'www.dropbox.com') parsed.hostname = 'dl.dropboxusercontent.com';
  }
  return { url: parsed.toString(), provider };
}
export async function loadCloudStorageUrl(
  rawInput: string,
  customTitle?: string
): Promise<{
  tracks: AudioTrack[];
  videos: VideoLoopItem[];
}> {
  const { url: normalizedUrl, provider } = normalizeCloudMediaUrl(rawInput);
  const cleanPath = normalizedUrl.split('?')[0].split('#')[0];
  const lastSegment = cleanPath.split('/').pop() || '';
  const ext = getExtension(lastSegment);
  const providerLabel =
    provider === 'dropbox'
      ? 'Dropbox'
      : provider === 'r2'
      ? 'Cloudflare R2'
      : provider === 's3'
      ? 'Amazon S3'
      : 'Public URL';

  // Single direct file link (Dropbox file, R2 object, S3 object)
  if (isVideoExtension(ext) || isGifExtension(ext)) {
    const isGif = isGifExtension(ext);
    return {
      tracks: [],
      videos: [
        {
          id: `cloud-vid:${normalizedUrl}`,
          title: customTitle || formatTrackTitle(lastSegment || 'Cloud Visual Loop'),
          kind: isGif ? 'gif' : 'video',
          url: normalizedUrl,
          source: 'cloud',
          cloudProvider: provider,
          format: ext.toUpperCase(),
        },
      ],
    };
  }

  if (isAudioExtension(ext)) {
    return {
      tracks: [
        {
          id: `cloud:${normalizedUrl}`,
          title: customTitle || formatTrackTitle(lastSegment || 'Cloud Audio'),
          artist: providerLabel,
          album: providerLabel,
          url: normalizedUrl,
          source: 'cloud',
          cloudProvider: provider,
          format: ext.toUpperCase(),
        },
      ],
      videos: [],
    };
  }

  // Only known S3-compatible endpoints can be treated as bucket listings.
  // Other hosts are accepted for direct media files, but arbitrary pages are not crawled.
  if (provider !== 's3' && provider !== 'r2') {
    throw new Error('This link is not a direct supported media file. Paste a direct HTTPS audio, video, or GIF URL. Website page links must expose a direct media URL to play here.');
  }

  // Otherwise try public S3 / R2 XML bucket listing
  const bucketUrl = new URL(normalizedUrl);
  if (!bucketUrl.searchParams.has('list-type')) {
    bucketUrl.searchParams.set('list-type', '2');
  }

  const res = await fetch(bucketUrl.toString());
  if (!res.ok) {
    throw new Error(
      `Could not list this public bucket (${res.status}). Paste a direct media file URL, or enable public bucket listing and CORS.`
    );
  }

  const xmlText = await res.text();
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const contents = Array.from(doc.querySelectorAll('Contents'));

  if (contents.length === 0) {
    throw new Error(
      'No supported media files found. Paste a direct public audio, video, or GIF URL, or a listable public S3/R2 bucket URL.'
    );
  }

  const baseOrigin = `${bucketUrl.protocol}//${bucketUrl.host}${
    bucketUrl.pathname.endsWith('/') && bucketUrl.pathname !== '/'
      ? bucketUrl.pathname
      : '/'
  }`;

  const tracks: AudioTrack[] = [];
  const videos: VideoLoopItem[] = [];

  for (const node of contents) {
    const key = node.querySelector('Key')?.textContent?.trim();
    if (!key) continue;
    const sizeText = node.querySelector('Size')?.textContent?.trim();
    const sizeBytes = sizeText ? Number(sizeText) : undefined;
    const keyExt = getExtension(key);
    const filename = key.split('/').pop() || key;
    const encodedKey = key
      .split('/')
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const objectUrl = `${baseOrigin}${encodedKey}`;

    if (isVideoExtension(keyExt) || isGifExtension(keyExt)) {
      videos.push({
        id: `cloud-vid:${objectUrl}`,
        title: formatTrackTitle(filename),
        kind: isGifExtension(keyExt) ? 'gif' : 'video',
        url: objectUrl,
        source: 'cloud',
        cloudProvider: provider,
        format: keyExt.toUpperCase(),
      });
    } else if (isAudioExtension(keyExt)) {
      const folderPart = key.includes('/') ? key.split('/').slice(0, -1).join('/') : providerLabel;
      tracks.push({
        id: `cloud:${objectUrl}`,
        title: formatTrackTitle(filename),
        artist: providerLabel,
        album: folderPart,
        path: key,
        url: objectUrl,
        source: 'cloud',
        cloudProvider: provider,
        format: keyExt.toUpperCase(),
        sizeBytes,
      });
    }
  }

  if (tracks.length === 0 && videos.length === 0) {
    throw new Error('The public bucket is reachable, but it contains no supported audio, video, or GIF files.');
  }

  return { tracks, videos };
}

export async function resolveRadioStreamUrl(rawUrl: string): Promise<{
  streamUrl: string;
  format: string;
}> {
  const trimmed = validateHttpUrl(rawUrl, { allowHttp: true }).toString();
  const ext = getExtension(trimmed);

  // Parse .pls or .m3u radio playlists into their first direct stream URL
  if (ext === 'pls' || ext === 'm3u') {
    try {
      const res = await fetch(trimmed);
      if (res.ok) {
        const text = await res.text();
        if (ext === 'pls') {
          const match = text.match(/^File\d+=(.+)$/m);
          if (match?.[1]) {
            const streamUrl = validateHttpUrl(match[1].trim(), { allowHttp: true }).toString();
            return { streamUrl, format: 'RADIO LIVE' };
          }
        } else {
          const line = text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .find((l) => l && !l.startsWith('#') && /^https?:\/\//i.test(l));
          if (line) {
            const streamUrl = validateHttpUrl(line, { allowHttp: true }).toString();
            return {
              streamUrl,
              format: line.toLowerCase().includes('.m3u8') ? 'HLS LIVE' : 'RADIO LIVE',
            };
          }
        }
      }
    } catch {
      // Fall back to direct URL if playlist fetch is blocked by CORS
    }
  }

  if (ext === 'm3u8' || trimmed.toLowerCase().includes('.m3u8')) {
    return { streamUrl: trimmed, format: 'HLS LIVE' };
  }

  return {
    streamUrl: trimmed,
    format: ext ? `${ext.toUpperCase()} LIVE` : 'LIVE RADIO',
  };
}
