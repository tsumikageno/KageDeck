import type { AudioTrack } from '../types/media';
import { BACKUP_TV_CHANNELS } from './backupTvChannels';
import { formatTrackTitle } from './githubLoader';
import { validateHttpUrl } from './securityValidation';

export type TvCategory =
  | 'anime'
  | 'animation'
  | 'docs'
  | 'movies'
  | 'ph'
  | 'news'
  | 'sports'
  | 'chill'
  | 'kids'
  | 'music'
  | 'lifestyle'
  | 'faith'
  | 'shopping'
  | 'community'
  | 'general'
  | 'iptv'
  | 'curated';

export const IPTV_CHANNELS_STORAGE_KEY = 'kagedeck.iptvChannels.v1';
export const CURATED_TV_CHANNELS_STORAGE_KEY = 'kagedeck.curatedTvChannels.v1';

export interface PresetTvChannel {
  id: string;
  title: string;
  genre: string;
  category: TvCategory;
  url: string;
  format: string;
  logo?: string;
  country?: string;
  requiresVpn?: boolean;
  vpnSuspected?: boolean;
  platform?: 'youtube';
  youtubeChannelId?: string;
}

const TV_CATEGORIES: TvCategory[] = [
  'anime',
  'animation',
  'docs',
  'movies',
  'ph',
  'news',
  'sports',
  'chill',
  'kids',
  'music',
  'lifestyle',
  'faith',
  'shopping',
  'community',
  'general',
  'iptv',
  'curated',
];

export function parseNookIptvCatalog(value: unknown): PresetTvChannel[] {
  if (!Array.isArray(value)) {
    throw new Error('The English IPTV catalog must be a JSON array.');
  }

  return value.map((entry, index) => {
    if (
      typeof entry !== 'object' ||
      entry === null ||
      !('name' in entry) ||
      typeof entry.name !== 'string' ||
      !entry.name.trim() ||
      !('logo' in entry) ||
      typeof entry.logo !== 'string' ||
      !('country' in entry) ||
      typeof entry.country !== 'string' ||
      !entry.country.trim() ||
      !('url' in entry) ||
      typeof entry.url !== 'string'
    ) {
      throw new Error(`English IPTV catalog entry ${index + 1} is invalid.`);
    }

    const url = validateHttpUrl(entry.url, { allowHttp: true }).toString();
    const logo = entry.logo ? validateHttpUrl(entry.logo).toString() : undefined;
    const category = typeof entry.category === 'string' && TV_CATEGORIES.includes(entry.category as TvCategory)
      ? entry.category as TvCategory
      : 'iptv';
    const genre = typeof entry.genre === 'string' && entry.genre.trim()
      ? entry.genre.trim()
      : 'English IPTV';
    const format = typeof entry.format === 'string' && entry.format.trim()
      ? entry.format.trim()
      : url.toLowerCase().includes('.m3u8')
      ? 'HLS LIVE'
      : 'MP4 STREAM';

    return {
      id: `iptv:${url}`,
      title: entry.name.trim(),
      genre,
      category,
      url,
      format,
      country: entry.country.trim(),
      ...(logo ? { logo } : {}),
      ...(entry.requiresVpn === true ? { requiresVpn: true } : {}),
      ...(entry.vpnSuspected === true ? { vpnSuspected: true } : {}),
    };
  });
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
  ...BACKUP_TV_CHANNELS,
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
    requiresVpn: true,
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
    id: 'tv:bloomberg-originals',
    title: 'Bloomberg Originals',
    genre: 'Business & Documentary · 1080p',
    category: 'news',
    url: 'https://www.bloomberg.com/media-manifest/streams/originals-global.m3u8',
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
  // Anime & Animation
  {
    id: 'tv:mr-bean-animated',
    title: 'Mr. Bean Animated',
    genre: 'Animated Comedy',
    category: 'animation',
    url: 'https://amg00627-amg00627c31-rakuten-fr-3991.playouts.now.amagi.tv/playlist/amg00627-banijayfast-mrbeanfrcc-rakutenfr/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:cartoon-network-asia',
    title: 'Cartoon Network Asia',
    genre: 'Cartoons · 720p',
    category: 'animation',
    url: 'https://cdn4.skygo.mn/live/disk1/Cartoon_Network/HLSv3-FTA/Cartoon_Network.m3u8',
    format: 'HLS LIVE',
  },
  // Documentary, History & True Crime
  {
    id: 'tv:bbc-earth',
    title: 'BBC Earth',
    genre: 'Nature & Wildlife · 720p',
    category: 'docs',
    url: 'https://amg00793-amg00793c6-xumo-us-2669.playouts.now.amagi.tv/BBCStudios-BBCEarthA-hls/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:history-hit',
    title: 'History Hit',
    genre: 'History & Documentaries · 720p',
    category: 'docs',
    url: 'https://cdn-apse1-prod.tsv2.amagi.tv/linear/amg00426-littledotstudio-timelinenz-samsungnz/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:atlas',
    title: 'Atlas',
    genre: 'Travel & Exploration · 480p',
    category: 'docs',
    url: 'https://cdn.whiplash.cc/whiplash-atlas/index.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:living-asia',
    title: 'Living Asia Channel',
    genre: 'Asian Travel & Culture · 1080p',
    category: 'docs',
    url: 'https://cdn.vegasplus.us/vegas/lac/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:history-asia',
    title: 'History Asia',
    genre: 'History & Documentaries · 720p',
    category: 'docs',
    url: 'https://freem3u.xyz/api/live/play.m3u8?vid=9856',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:unidentified',
    title: 'Unidentified',
    genre: 'Paranormal & Unexplained · 1080p',
    category: 'docs',
    url: 'https://d3ify425qsio2d.cloudfront.net/playlist.m3u8',
    format: 'HLS LIVE',
  },
  // Movies & Mystery
  {
    id: 'tv:the-nest',
    title: 'The Nest',
    genre: 'Drama · 1080p',
    category: 'movies',
    url: 'https://fast-channels.sinclairstoryline.com/THENEST/index.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:zylo-cine-western',
    title: 'Zylo Ciné Western',
    genre: 'Western Movies · 1080p',
    category: 'movies',
    url: 'https://amg00711-zylo-amg00711c8-rakuten-uk-2686.playouts.now.amagi.tv/playlist/amg00711-zylofast-cinewestern-rakutenuk/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:moviesphere-uk',
    title: 'MovieSphere UK',
    genre: 'Movies · 1080p',
    category: 'movies',
    url: 'https://moviesphereuk-samsunguk.amagi.tv/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:movies-kpvm',
    title: 'Movies! KPVM-LD',
    genre: 'Classic Movies · 480p',
    category: 'movies',
    url: 'https://2-fss-2.streamhoster.com/pl_120/206858-4412962-1/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:ion-mystery',
    title: 'Ion Mystery',
    genre: 'Mystery & Crime Drama · 1080p',
    category: 'movies',
    url: 'https://cdn-uw2-prod.tsv2.amagi.tv/linear/amg01438-ewscrippscompan-ionmystery-tablo/playlist.m3u8',
    format: 'HLS LIVE',
  },
  // Philippines
  {
    id: 'tv:ph-bilyonaryo',
    title: 'Bilyonaryo News Channel',
    genre: 'PH · Business News · 1080p',
    category: 'ph',
    url: 'https://amg19223-amg19223c11-amgplt0352.playout.now3.amagi.tv/playlist/amg19223-amg19223c11-amgplt0352/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:ph-hope-channel',
    title: 'Hope Channel Philippines',
    genre: 'PH · Faith & Lifestyle · 1080p',
    category: 'ph',
    url: 'https://jstre.am/live/jsl:nX5eC7gQvZb.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:ph-smni',
    title: 'SMNI',
    genre: 'PH · News & Public Affairs · 720p',
    category: 'ph',
    url: 'https://stream.kdlc.click/hls/0/stream.m3u8',
    format: 'HLS LIVE',
  },
  // Sports
  {
    id: 'tv:premier-sports',
    title: 'Premier Sports',
    genre: 'Sports · 1080p',
    category: 'sports',
    url: 'https://amg19223-amg19223c3-amgplt0351.playout.now3.amagi.tv/playlist/amg19223-amg19223c3-amgplt0351/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:danger-tv',
    title: 'DangerTV',
    genre: 'Adventure & Extreme Sports · 1080p',
    category: 'sports',
    url: 'https://wurldangertv.global.transmit.live/hls/6862ae41cebca70ae8b8c068/v1/dangertv/vizio_us/latest/main/hls/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:tap-sports',
    title: 'TAP Sports',
    genre: 'PH · Sports · 1080p',
    category: 'sports',
    url: 'https://amg19223-amg19223c2-amgplt0351.playout.now3.amagi.tv/playlist/amg19223-amg19223c2-amgplt0351/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:fox-sports-news',
    title: 'Fox Sports News',
    genre: 'Sports News · 1080p',
    category: 'sports',
    url: 'https://skynewsau-live-premium.akamaized.net/hls/live/2105307/foxsportsnews/live_1080p.m3u8',
    format: 'HLS LIVE',
  },
  // Music & Chill
  {
    id: 'tv:stingray-pop-adult',
    title: 'Stingray Pop Adult',
    genre: 'Adult Contemporary Music · 1080p',
    category: 'chill',
    url: 'https://lotus.stingray.com/manifest/ose-104ads-montreal/samsungtvplus/master.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:retroclub',
    title: 'Retroclub',
    genre: 'Retro Music · 720p',
    category: 'chill',
    url: 'https://video03.logicahost.com.br/retroclub02/retroclub02/playlist.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:stingray-cozy-cafe',
    title: 'Stingray Cozy Cafe',
    genre: 'Cafe & Lounge Music · 1080p',
    category: 'chill',
    url: 'https://aka-live1050.delivery.roku.com/372c813e-1fb9-41d4-a4d0-5fbd803659c5/t2-origin/out/v1/live.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:stingray-the-spa',
    title: 'Stingray The Spa',
    genre: 'Spa & Relaxation · 1080p',
    category: 'chill',
    url: 'https://lotus.stingray.com/manifest/ose-122ads-montreal/samsungtvplus/master.m3u8',
    format: 'HLS LIVE',
  },
  {
    id: 'tv:stingray-tiktok-radio',
    title: 'Stingray TikTok Radio',
    genre: 'Pop Music · 1080p',
    category: 'chill',
    url: 'https://d3f4oii5n0oeqi.cloudfront.net/11701/88814594/hls/master.m3u8?ads.xumo_channelId=88814594',
    format: 'HLS LIVE',
  },
  // User-vetted IPTV channels from the December 2026 library backup
  {
    id: 'tv:iptv-mangas',
    title: 'Mangas',
    genre: 'Anime · 720p',
    category: 'anime',
    url: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/mangas/live.livx/playlist.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-lamil35',
    title: 'LAMIL35 TV',
    genre: 'Entertainment · 720p',
    category: 'movies',
    url: 'https://vtm2.msinteractiva.com/lamil35/lamil35/playlist.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-free-stuff',
    title: 'Free Stuff',
    genre: 'Entertainment · 576p · Not 24/7',
    category: 'movies',
    url: 'https://31u.duckdns.org/hls/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-esports-max',
    title: 'eSports Max TV',
    genre: 'Esports · 1080p',
    category: 'sports',
    url: 'https://cdnlive.klicgo.net/esportsmax/live/playlist_dvr.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-dreiko',
    title: 'Dreiko TV',
    genre: 'Entertainment · 720p · Not 24/7',
    category: 'movies',
    url: 'https://cloudvideo.servers10.com:8081/8020/index.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-cartoon-cartoons',
    title: 'Cartoon Cartoons',
    genre: 'Classic Animation · 720p',
    category: 'animation',
    url: 'https://cartooncartoons.thatsoretro.com/hls/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-botflix-tv',
    title: 'Botflix TV',
    genre: 'Movies & Entertainment · 1080p',
    category: 'movies',
    url: 'https://hls.botflix.tv/tv/index.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-botflix-kids',
    title: 'Botflix Kids',
    genre: 'Kids & Animation · 1080p',
    category: 'animation',
    url: 'https://hls.botflix.tv/kids/index.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-aniplus-asia',
    title: 'Aniplus Asia',
    genre: 'Anime · 720p · Geo-restricted',
    category: 'anime',
    url: 'https://amg18481-amg18481c1-amgplt0352.playout.now3.amagi.tv/playlist/amg18481-amg18481c1-amgplt0352/playlist.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-3abn-kids',
    title: '3ABN Kids',
    genre: 'Kids & Family · 720p',
    category: 'animation',
    url: 'https://3abn.bozztv.com/3abn2/Kids_live/smil:Kids_live.smil/playlist.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-kuriakos-kids',
    title: 'Kuriakos Kids',
    genre: 'Kids & Family · 1080p',
    category: 'animation',
    url: 'https://w2.manasat.com/kkids/smil:kkids.smil/playlist.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-hasbro-legends',
    title: 'Hasbro Legends',
    genre: 'Kids & Animation · 1080p · Geo-restricted',
    category: 'animation',
    url: 'https://amg02713-amg02713c11-amgplt0852.playout.now3.amagi.tv/ts-us-e2-n2/playlist/amg02713-amg02713c11-amgplt0852/playlist.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-gong',
    title: 'Gong',
    genre: 'Combat Sports · 1080p',
    category: 'sports',
    url: 'https://amg01596-gongnetworks-gong-ono-vh5f2.amagi.tv/1080p-vtt/index.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-extrema-kids',
    title: 'Extrema Kids TV',
    genre: 'Kids & Animation · 1080p · Not 24/7',
    category: 'animation',
    url: 'https://627bb251f23c7.streamlock.net:444/ExtremaKids/ExtremaKids/playlist.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-antenna-cartoons',
    title: 'ANTENNA Cartoons',
    genre: 'Cartoons & Animation',
    category: 'animation',
    url: 'https://live.antenna-tv.com/multfilmy/index.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-antenna-anime',
    title: 'ANTENNA Anime',
    genre: 'Anime',
    category: 'anime',
    url: 'https://live.antenna-tv.com/anime/index.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-animation-plus',
    title: 'Animation+',
    genre: 'Animation · 1080p · Geo-restricted',
    category: 'animation',
    url: 'https://pb-ioe9d0fpkd6pp.akamaized.net/playlist.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-venture-bros',
    title: 'Adult Swim The Venture Bros',
    genre: 'Adult Animation · 1080p · Geo-restricted',
    category: 'animation',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/venture-bros/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-samurai-jack',
    title: 'Adult Swim Samurai Jack',
    genre: 'Adult Animation · 1080p · Geo-restricted',
    category: 'animation',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/samurai-jack/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-robot-chicken',
    title: 'Adult Swim Robot Chicken',
    genre: 'Adult Animation · 1080p · Geo-restricted',
    category: 'animation',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/robot-chicken/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-rick-and-morty',
    title: 'Adult Swim Rick and Morty',
    genre: 'Adult Animation · 1080p · Geo-restricted',
    category: 'animation',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/rick-and-morty/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-primal',
    title: 'Adult Swim Primal',
    genre: 'Adult Animation · 1080p · Not 24/7',
    category: 'animation',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/primal/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-aqua-teen',
    title: 'Adult Swim Aqua Teen Hunger Force',
    genre: 'Adult Animation · 1080p · Geo-restricted',
    category: 'animation',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/aqua-teen/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-pretty-face',
    title: 'Adult Swim Your Pretty Face Is Going To Hell',
    genre: 'Adult Animation · 1080p',
    category: 'animation',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/ypf/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-west',
    title: 'Adult Swim West',
    genre: 'Adult Animation · West Coast Feed',
    category: 'animation',
    url: 'https://turnerlive.warnermediacdn.com/hls/live/2023185/aswest/noslate/VIDEO_1_5128000.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-eric-andre',
    title: 'Adult Swim The Eric Andre Show',
    genre: 'Comedy · 1080p',
    category: 'movies',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/eric-andre/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-off-the-air',
    title: 'Adult Swim Off The Air',
    genre: 'Experimental Animation · 1080p',
    category: 'animation',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/off-the-air/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-metalocalypse',
    title: 'Adult Swim Metalocalypse',
    genre: 'Adult Animation · 1080p',
    category: 'animation',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/metalocalypse/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-last-stream-left',
    title: 'Adult Swim Last Stream On The Left',
    genre: 'Comedy & Talk · 1080p',
    category: 'movies',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/lsotl/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-infomercials',
    title: 'Adult Swim Infomercials',
    genre: 'Comedy Specials · 1080p',
    category: 'movies',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/infomercials/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-dream-corp',
    title: 'Adult Swim Dream Corp LLC',
    genre: 'Comedy · 1080p',
    category: 'movies',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/DREAM-CORP-LLC/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-channel-5',
    title: 'Adult Swim Channel 5',
    genre: 'News & Comedy · 1080p',
    category: 'news',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/channel-5/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-black-jesus',
    title: 'Adult Swim Black Jesus',
    genre: 'Comedy · 1080p',
    category: 'movies',
    url: 'https://adultswim-vodlive.cdn.turner.com/live/black-jesus/stream.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
  {
    id: 'tv:iptv-adult-swim-live',
    title: 'Adult Swim',
    genre: 'Adult Animation & Comedy · 1080p',
    category: 'animation',
    url: 'https://turnerlive.warnermediacdn.com/hls/live/2023183/aseast/noslate/VIDEO_1_5128000.m3u8',
    format: 'HLS LIVE',
    requiresVpn: true,
  },
];

const ARCHIVE_CATEGORY_QUERY: Record<ArchiveCategory, string> = {
  all: '',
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
    ...(collectionFilter ? [collectionFilter] : []),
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
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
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
    const rawStreamUrl = lines[j]?.trim();
    const formatMatch = rawStreamUrl?.toLowerCase().match(/\.(m3u8|mp4|webm)(?:[?#]|$)/);
    if (!rawStreamUrl || !/^https?:\/\//i.test(rawStreamUrl) || !formatMatch) {
      continue;
    }
    let validatedUrl: string;
    try {
      validatedUrl = validateHttpUrl(rawStreamUrl, { allowHttp: true }).toString();
    } catch {
      continue;
    }
    channels.push({
      id: `iptv:${validatedUrl}`,
      title: rawName || 'Live TV Channel',
      genre: groupMatch?.[1] || 'Live TV',
      category: 'iptv',
      url: validatedUrl,
      format: formatMatch[1] === 'm3u8' ? 'HLS LIVE' : formatMatch[1] === 'webm' ? 'WEBM' : 'MP4 STREAM',
    });
  }
  return channels;
}

export type ArchiveMusicCategory = 'all' | 'etree' | 'netlabels' | 'fma' | 'jazz';

export interface ArchiveMusicAlbum {
  identifier: string;
  title: string;
  artist: string;
  year?: string;
  downloads?: number;
  posterUrl: string;
}

const ARCHIVE_MUSIC_QUERY: Record<ArchiveMusicCategory, string> = {
  all: 'mediatype:audio AND format:"VBR MP3"',
  etree: 'mediatype:etree AND format:"VBR MP3"',
  netlabels: 'collection:netlabels AND mediatype:audio AND format:"VBR MP3"',
  fma: 'collection:freemusicarchive AND mediatype:audio AND format:"VBR MP3"',
  jazz:
    'collection:audio_music AND mediatype:audio AND format:"VBR MP3" AND (licenseurl:*creativecommons* OR licenseurl:*publicdomain*)',
};

export async function searchArchiveMusic(
  rawQuery: string,
  category: ArchiveMusicCategory = 'etree'
): Promise<ArchiveMusicAlbum[]> {
  const baseQuery = ARCHIVE_MUSIC_QUERY[category] || ARCHIVE_MUSIC_QUERY.etree;
  const cleanSearch = sanitizeArchiveQueryText(rawQuery);
  const parts = [baseQuery, '-title:sex', '-subject:adult'];
  if (cleanSearch) {
    parts.unshift(`(${cleanSearch})`);
  }

  const params = new URLSearchParams();
  params.set('q', parts.join(' AND '));
  params.append('fl[]', 'identifier');
  params.append('fl[]', 'title');
  params.append('fl[]', 'creator');
  params.append('fl[]', 'year');
  params.append('fl[]', 'downloads');
  params.append('sort[]', 'downloads desc');
  params.set('output', 'json');
  params.set('rows', '24');

  const res = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Archive.org music search failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    response?: {
      docs?: Array<{
        identifier?: string;
        title?: string | string[];
        creator?: string | string[];
        year?: string | number;
        downloads?: number;
      }>;
    };
  };

  const docs = data?.response?.docs || [];
  return docs
    .filter((doc): doc is typeof doc & { identifier: string } => Boolean(doc.identifier))
    .map((doc) => {
      const titleRaw = Array.isArray(doc.title) ? doc.title[0] : doc.title;
      const creatorRaw = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator;
      return {
        identifier: doc.identifier,
        title: titleRaw?.trim() || doc.identifier,
        artist: creatorRaw?.trim() || 'Archive.org Artist',
        year: doc.year ? String(doc.year) : undefined,
        downloads: typeof doc.downloads === 'number' ? doc.downloads : undefined,
        posterUrl: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
      };
    });
}

export interface ArchiveAudioFileEntry extends ArchiveFileEntry {
  title?: string;
  creator?: string;
  artist?: string;
  album?: string;
  track?: string;
  length?: string;
}

export function parseArchiveDurationSec(lengthRaw?: string): number | undefined {
  if (!lengthRaw) return undefined;
  const trimmed = lengthRaw.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const num = Math.round(Number(trimmed));
    return Number.isFinite(num) && num > 0 ? num : undefined;
  }
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.some((p) => !Number.isFinite(p) || p < 0)) return undefined;
  if (parts.length === 2) {
    return Math.round(parts[0] * 60 + parts[1]);
  }
  if (parts.length === 3) {
    return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
  }
  return undefined;
}

export function extractArchiveMp3Tracks(
  identifier: string,
  files: ArchiveAudioFileEntry[],
  albumFallback?: { title?: string; artist?: string }
): AudioTrack[] {
  const safeId = encodeURIComponent(identifier);
  const mp3Files = files.filter((f) => f.name && f.name.toLowerCase().endsWith('.mp3'));
  if (mp3Files.length === 0) return [];

  // Prefer VBR MP3 or original over 64Kbps/sample derivatives when both exist for same stem
  const byStem = new Map<string, ArchiveAudioFileEntry>();
  const rank = (f: ArchiveAudioFileEntry): number => {
    const fmt = (f.format || '').toLowerCase();
    const name = (f.name || '').toLowerCase();
    if (name.includes('_64kb') || fmt.includes('64kbps')) return 1;
    if (fmt === 'vbr mp3') return 3;
    return 2;
  };

  for (const f of mp3Files) {
    const name = f.name || '';
    const stem = name.replace(/_(64kb|vbr)\.mp3$/i, '.mp3').toLowerCase();
    const existing = byStem.get(stem);
    if (!existing || rank(f) > rank(existing)) {
      byStem.set(stem, f);
    }
  }

  const parseTrackNum = (val?: string): number => {
    if (!val) return Number.MAX_SAFE_INTEGER;
    const match = val.match(/\d+/);
    return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER;
  };

  const sorted = Array.from(byStem.values()).sort((a, b) => {
    const diff = parseTrackNum(a.track) - parseTrackNum(b.track);
    if (diff !== 0) return diff;
    return (a.name || '').localeCompare(b.name || '');
  });

  return sorted.map((file) => {
    const rawName = file.name || 'track.mp3';
    const filename = rawName.split('/').pop() || rawName;
    const encodedPath = rawName
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const url = validateHttpUrl(
      `https://archive.org/download/${safeId}/${encodedPath}`
    ).toString();
    const sizeNum = file.size ? Number(file.size) : undefined;

    return {
      id: `archive-audio:${identifier}:${rawName}`,
      title: file.title?.trim() || formatTrackTitle(filename),
      artist:
        file.artist?.trim() ||
        file.creator?.trim() ||
        albumFallback?.artist ||
        'Archive.org Artist',
      album: file.album?.trim() || albumFallback?.title || identifier,
      path: rawName,
      url,
      source: 'url',
      format: 'MP3',
      sizeBytes: sizeNum && Number.isFinite(sizeNum) ? sizeNum : undefined,
      durationSec: parseArchiveDurationSec(file.length),
    };
  });
}

export async function resolveArchiveMusicAlbum(
  identifier: string,
  albumFallback?: { title?: string; artist?: string }
): Promise<AudioTrack[]> {
  const safeId = identifier.trim();
  if (!safeId) throw new Error('Invalid Archive.org audio identifier.');

  const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(safeId)}`);
  if (!res.ok) {
    throw new Error(`Could not load album metadata (${res.status}).`);
  }

  const data = (await res.json()) as {
    files?: ArchiveAudioFileEntry[];
    metadata?: { title?: string | string[]; creator?: string | string[] };
  };

  const metaTitle = Array.isArray(data.metadata?.title)
    ? data.metadata?.title[0]
    : data.metadata?.title;
  const metaArtist = Array.isArray(data.metadata?.creator)
    ? data.metadata?.creator[0]
    : data.metadata?.creator;

  const tracks = extractArchiveMp3Tracks(safeId, data.files || [], {
    title: metaTitle?.trim() || albumFallback?.title,
    artist: metaArtist?.trim() || albumFallback?.artist,
  });

  if (tracks.length === 0) {
    throw new Error('This Archive.org release does not have browser-playable MP3 tracks.');
  }

  return tracks;
}

