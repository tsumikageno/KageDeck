import { validateHttpUrl } from './securityValidation';

export type TvCategory = 'anime' | 'docs' | 'movies' | 'ph' | 'news' | 'chill';

export interface PresetTvChannel {
  id: string;
  title: string;
  genre: string;
  category: TvCategory;
  url: string;
  format: string;
}

export type ArchiveCategory = 'all' | 'anime' | 'docs' | 'scifi' | 'cartoons' | 'comedy' | 'noir';

export interface ArchiveMovieItem {
  identifier: string;
  title: string;
  year?: string;
  downloads?: number;
  description?: string;
  posterUrl: string;
}

export const PRESET_TV_CHANNELS: PresetTvChannel[] = [
  // Official 24/7 Anime & Animation FAST Channels
  {
    id: 'tv:anime-retrocrush',
    title: 'RetroCrush Anime',
    genre: 'Classic & Retro Anime · 1080p',
    category: 'anime',
    url: 'https://linear-899.frequency.stream/dist/cineverse/899/hls/master/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:anime-naruto',
    title: 'Naruto TV',
    genre: 'Anime Series · Official FAST · 1080p',
    category: 'anime',
    url: 'https://d21vn5eki5qsdi.cloudfront.net/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:anime-yugioh',
    title: 'Yu-Gi-Oh!',
    genre: 'Anime Series · Official FAST · 1080p',
    category: 'anime',
    url: 'https://amg01796-amg01796c19-rakuten-gb-7486.playouts.now.amagi.tv/playlist/amg01796-fastmediafast-yugioh2en-rakutengb/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:anime-adn',
    title: 'ADN TV+',
    genre: 'Animation Digital Network · 720p',
    category: 'anime',
    url: 'https://d3b73b34o7cvkq.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-gz2sgqzp076kf/adn.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:anime-max',
    title: 'MAX Anime',
    genre: '24/7 Anime Stream · 1080p',
    category: 'anime',
    url: 'https://cdnlive.klicgo.net/maxanime/live/playlist.m3u8',
    format: 'HLS LIVE',
  },
  // Documentary, Science, History & Nature FAST Channels
  {
    id: 'tv:doc-curiosity-now',
    title: 'Curiosity NOW',
    genre: 'Science, Tech & Space Docs · 1080p',
    category: 'docs',
    url: 'https://eafbca58.wurl.com/master/319dc4325e352117ff2ba16d22f2fb8968990c39/U2VsZWN0VFZfQ3VyaW9zaXR5Tk9XVVNfSExT/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:doc-documentary-plus',
    title: 'Documentary+',
    genre: 'Feature Documentaries · CC · 1080p',
    category: 'docs',
    url: 'https://ef79b15c8c7c46c7a9de9d33001dbd07.mediatailor.us-west-2.amazonaws.com/v1/master/ba62fe743df0fe93366eba3a257d792884136c7f/LINEAR-859-DOCUMENTARYPLUS-DOCUMENTARYPLUS/mt/documentaryplus/859/hls/master/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:doc-cna-originals',
    title: 'CNA Originals',
    genre: 'Asia & World Documentaries · CC · 1080p',
    category: 'docs',
    url: 'https://amg01082-cna-amg01082c1-rlaxx-us-11304.playouts.now.amagi.tv/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:doc-docubay',
    title: 'DocuBay TV',
    genre: 'Global Non-Fiction Films · 1080p',
    category: 'docs',
    url: 'https://cc-mgr91yrk4pehy.akamaized.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-mgr91yrk4pehy/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:doc-adventure-earth',
    title: 'Adventure Earth',
    genre: 'Wildlife, Nature & Expeditions · 1080p',
    category: 'docs',
    url: 'https://a57e9c69976649b582a8d7604c00e69a.mediatailor.us-east-1.amazonaws.com/v1/master/44f73ba4d03e9607dcd9bebdcb8494d86964f1d8/RlaxxTV-eu_AdventureEarth/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:doc-autentic-history',
    title: 'Autentic History',
    genre: 'History & Civilizations · 1080p',
    category: 'docs',
    url: 'https://9e754fa707344ccca6d84955c8fcaf36.mediatailor.us-east-1.amazonaws.com/v1/master/44f73ba4d03e9607dcd9bebdcb8494d86964f1d8/RlaxxTV-eu_AutenticHistory/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:doc-get-factual',
    title: 'Get.factual',
    genre: 'Science, History & Culture · CC · 720p',
    category: 'docs',
    url: 'https://d1nhni5l2n8hjt.cloudfront.net/gf.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:doc-docubox',
    title: 'DocuBox',
    genre: 'Nature, Space & Society · 720p',
    category: 'docs',
    url: 'https://dash3.antik.sk/live/test_docubox_medium_atk/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:doc-crime-360',
    title: 'Crime 360',
    genre: 'True Crime & Forensics · 1080p',
    category: 'docs',
    url: 'https://f82e592c.wurl.com/master/f36d25e7e52f1ba8d7e56eb859c636563214f541/Vml6aW9fQ3JpbWUzNjBfSExT/playlist.m3u8',
    format: 'HLS LIVE',
  },
  // Movies & Entertainment
  {
    id: 'tv:24h-free-movies',
    title: '24 Hour Free Movies',
    genre: 'Classic & Feature Movies · 720p',
    category: 'movies',
    url: 'https://d1j2u714xk898n.cloudfront.net/scheduler/scheduleMaster/145.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:amc-thrillers',
    title: 'AMC Thrillers',
    genre: 'Thriller & Suspense Movies · 1080p',
    category: 'movies',
    url: 'https://amc-rushbyamc-1-us.vizio.wurl.tv/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:dust-scifi',
    title: 'DUST Sci-Fi',
    genre: 'Sci-Fi Short Films & Movies · 1080p',
    category: 'movies',
    url: 'https://dqi7ayt2o24fn.cloudfront.net/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:cindie-movies',
    title: 'CINDIE TV',
    genre: 'Independent Cinema · 1080p',
    category: 'movies',
    url: 'https://cc-hqw8u5r1nshjc.akamaized.net/scheduler/scheduleMaster/352.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:charge-action',
    title: 'Charge!',
    genre: 'Action Movies & Series · 1080p',
    category: 'movies',
    url: 'https://fast-channels.sinclairstoryline.com/CHARGE/index.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:30a-classic-movies',
    title: '30A Classic Movies',
    genre: 'Golden Age Classics · 720p',
    category: 'movies',
    url: 'https://30a-tv.com/feeds/pzaz/30atvmovies.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:30a-ridiculous-comedy',
    title: '30A Ridiculous TV',
    genre: 'Comedy & Variety · 720p',
    category: 'movies',
    url: 'https://30a-tv.com/feeds/720p/63.m3u8',
    format: 'HLS LIVE',
  },
  // Philippines (PH)
  {
    id: 'tv:ph-abante',
    title: 'Abante TV',
    genre: 'PH · News & Talk · 1080p',
    category: 'ph',
    url: 'https://amg19223-amg19223c12-amgplt0352.playout.now3.amagi.tv/playlist/amg19223-amg19223c12-amgplt0352/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:ph-cltv36',
    title: 'CLTV 36 Central Luzon',
    genre: 'PH · Regional News & Lifestyle · 720p',
    category: 'ph',
    url: 'https://live.cltv36.tv:5443/LiveApp/streams/cltvlive.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:ph-intravel',
    title: 'INTRAVEL',
    genre: 'Travel & Culture · 1080p',
    category: 'ph',
    url: 'https://amg00861-amg00861c10-rakuten-uk-3152.playouts.now.amagi.tv/playlist.m3u8',
    format: 'HLS LIVE',
  },
  // Global News (English)
  {
    id: 'tv:aljazeera-en',
    title: 'Al Jazeera English',
    genre: 'Global News · 1080p',
    category: 'news',
    url: 'https://live-hls-apps-aje-fa.getaj.net/AJE/index.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:bloomberg-asia',
    title: 'Bloomberg TV Asia',
    genre: 'Business & Tech News · 720p',
    category: 'news',
    url: 'https://bloomberg.com/media-manifest/streams/asia.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:abc-news-live',
    title: 'ABC News Live',
    genre: 'US & World News · 1080p',
    category: 'news',
    url: 'https://abcnews-livestreams.akamaized.net/out/v1/42a9b78d0a1f4b6599bbdfb1ae512bc4/abcn-live-01-cmaf-manifest/abcn-live-01-index.m3u8',
    format: 'HLS LIVE',
  },
  // Chill, Music & Nature TV
  {
    id: 'tv:360tunebox',
    title: '360TuneBox',
    genre: 'Non-Stop Music Videos · 1080p',
    category: 'chill',
    url: 'https://dash3.antik.sk/live/test_360_tunebox_medium_atk/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:dronetv',
    title: 'DroneTV',
    genre: 'Aerial Landscapes & Ambient · 1080p',
    category: 'chill',
    url: 'https://airvuz-dronetv-1-us.ohlscdn.wurl.tv/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:better-life-nature',
    title: 'Better Life Nature',
    genre: 'Scenic Nature & Relaxation · 480p',
    category: 'chill',
    url: 'https://tgn.bozztv.com/betterlife/betternature/betternature/index.m3u8',
    format: 'HLS LIVE',
  },
];

const ARCHIVE_CATEGORY_QUERY: Record<ArchiveCategory, string> = {
  all: 'collection:(feature_films OR classic_cartoons OR sci_fi_horror OR comedy_films)',
  anime:
    '(licenseurl:*creativecommons* OR licenseurl:*publicdomain*) AND (identifier:(hanawa-hekonai-meito-no-maki-1917 OR namakura-gatana-1917 OR Sintel OR CosmosLaundromatFirstCycle OR ElephantsDream OR BigBuckBunnyFULLHD60FPS OR tearsofsteelblendervfxopenmovie800p) OR creator:"Blender Foundation" OR collection:classic_cartoons)',
  docs:
    '(collection:prelinger OR collection:nasa OR subject:documentary) AND (licenseurl:*publicdomain* OR licenseurl:*creativecommons*)',
  scifi: 'collection:sci_fi_horror',
  cartoons: 'collection:classic_cartoons',
  comedy: 'collection:comedy_films',
  noir: 'collection:(film_noir OR mystery_suspense)',
};

function sanitizeArchiveQueryText(raw: string): string {
  return raw
    .replace(/[():"~*^\\{}[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function searchArchiveMovies(
  rawQuery: string,
  category: ArchiveCategory = 'all'
): Promise<ArchiveMovieItem[]> {
  const collectionFilter = ARCHIVE_CATEGORY_QUERY[category] || ARCHIVE_CATEGORY_QUERY.all;
  const cleanSearch = sanitizeArchiveQueryText(rawQuery);
  const parts = [
    collectionFilter,
    'mediatype:movies',
    'format:"MPEG4"',
    '-title:sex',
    '-subject:adult',
    '-subject:erotica',
  ];
  if (cleanSearch) {
    parts.unshift(`(${cleanSearch})`);
  }

  const params = new URLSearchParams();
  params.set('q', parts.join(' AND '));
  params.append('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('fl[]', 'year');
  params.append('fl[]', 'downloads');
  params.append('fl[]', 'description');
  params.append('sort[]', 'downloads desc');
  params.set('output', 'json');
  params.set('rows', '24');

  const res = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Archive.org search failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    response?: {
      docs?: Array<{
        identifier?: string;
        title?: string | string[];
        year?: string | number;
        downloads?: number;
        description?: string | string[];
      }>;
    };
  };

  const docs = data?.response?.docs || [];
  return docs
    .filter((doc): doc is typeof doc & { identifier: string } => Boolean(doc.identifier))
    .map((doc) => {
      const titleRaw = Array.isArray(doc.title) ? doc.title[0] : doc.title;
      const descRaw = Array.isArray(doc.description) ? doc.description[0] : doc.description;
      return {
        identifier: doc.identifier,
        title: titleRaw?.trim() || doc.identifier,
        year: doc.year ? String(doc.year) : undefined,
        downloads: typeof doc.downloads === 'number' ? doc.downloads : undefined,
        description: descRaw ? descRaw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140) : undefined,
        posterUrl: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
      };
    });
}

interface ArchiveFileEntry {
  name?: string;
  format?: string;
  size?: string;
}

export async function resolveArchiveMovieMp4(identifier: string): Promise<{
  url: string;
  format: string;
  posterUrl: string;
}> {
  const safeId = identifier.trim();
  if (!safeId) throw new Error('Invalid Archive.org item identifier.');

  const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(safeId)}`);
  if (!res.ok) {
    throw new Error(`Could not load movie metadata (${res.status}).`);
  }

  const data = (await res.json()) as { files?: ArchiveFileEntry[] };
  const files = data?.files || [];
  const mp4Candidates = files.filter(
    (f) => f.name && f.name.toLowerCase().endsWith('.mp4')
  );

  if (mp4Candidates.length === 0) {
    throw new Error('This Archive.org title does not have a browser-playable MP4 stream.');
  }

  const scoreFormat = (fmt?: string): number => {
    const f = (fmt || '').toLowerCase();
    if (f === 'mpeg4') return 4;
    if (f === 'h.264' || f === 'h.264 ia') return 3;
    if (f === '512kb mpeg4') return 2;
    return 1;
  };

  mp4Candidates.sort((a, b) => scoreFormat(b.format) - scoreFormat(a.format));
  const best = mp4Candidates[0];
  const encodedFilePath = (best.name || '')
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');

  const url = validateHttpUrl(
    `https://archive.org/download/${encodeURIComponent(safeId)}/${encodedFilePath}`
  ).toString();

  return {
    url,
    format: 'ARCHIVE MP4',
    posterUrl: `https://archive.org/services/img/${encodeURIComponent(safeId)}`,
  };
}

export function validateCustomVideoStreamUrl(rawUrl: string): {
  url: string;
  format: string;
  isLiveStream: boolean;
} {
  const urlObj = validateHttpUrl(rawUrl);
  const url = urlObj.toString();
  const lower = url.toLowerCase();
  const isHls = lower.includes('.m3u8');
  return {
    url,
    format: isHls ? 'HLS LIVE' : lower.includes('.webm') ? 'WEBM' : 'MP4 STREAM',
    isLiveStream: isHls,
  };
}

export function parseIptvM3u(text: string): PresetTvChannel[] {
  const lines = text.split(/\r?\n/);
  const channels: PresetTvChannel[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('#EXTINF')) continue;
    const rawName = line.split(',').slice(1).join(',').trim();
    const groupMatch = line.match(/group-title="([^"]*)"/i);
    let j = i + 1;
    while (j < lines.length && lines[j].trim().startsWith('#')) {
      j++;
    }
    const streamUrl = lines[j]?.trim();
    if (!streamUrl || !streamUrl.startsWith('https://') || !streamUrl.toLowerCase().includes('.m3u8')) {
      continue;
    }
    channels.push({
      id: `tv:${streamUrl}`,
      title: rawName || 'Live TV Channel',
      genre: groupMatch?.[1] || 'Live TV',
      category: 'movies',
      url: streamUrl,
      format: 'HLS LIVE',
    });
  }
  return channels;
}
