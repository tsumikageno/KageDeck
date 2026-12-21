import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const API_BASE_URL = 'https://iptv-org.github.io/api';
const OUTPUT_PATH = new URL('../public/nook-english.json', import.meta.url);
const METADATA_PATH = new URL('../public/nook-channel-metadata.json', import.meta.url);
// Keep the generated catalog focused on English-speaking countries.
const ENGLISH_SPEAKING_COUNTRY_CODES = new Set([
  'AG', 'AU', 'BB', 'BS', 'BW', 'BZ', 'CA', 'CM', 'FJ', 'FM', 'GB', 'GH', 'GM',
  'GD', 'GY', 'IE', 'IN', 'JM', 'KE', 'KI', 'KN', 'LC', 'LR', 'LS', 'MH', 'MT',
  'MU', 'MW', 'NA', 'NG', 'NR', 'NZ', 'PG', 'PH', 'PK', 'PW', 'RW', 'SB', 'SC',
  'SD', 'SG', 'SL', 'SS', 'SZ', 'TO', 'TT', 'TV', 'TZ', 'UG', 'US', 'VC', 'VU',
  'WS', 'ZA', 'ZM', 'ZW',
]);

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}


const NOOK_TV_CATEGORIES = new Set([
  'anime', 'animation', 'docs', 'movies', 'ph', 'news', 'sports', 'chill',
  'kids', 'music', 'lifestyle', 'faith', 'shopping', 'community', 'general',
  'iptv', 'curated',
]);

export function normalizeNookStreamUrl(value) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error('A stream URL must be a non-empty string.');
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid stream URL in curated metadata: ${value}`);
  }

  url.hash = '';
  url.hostname = url.hostname.toLowerCase();
  return url.toString();
}

export function mergeNookChannelMetadata(catalog, metadata) {
  if (
    !Array.isArray(catalog) ||
    !isRecord(metadata) ||
    metadata.schemaVersion !== 1 ||
    !isRecord(metadata.channels)
  ) {
    throw new Error('The NOOK channel metadata file has an unsupported or invalid schema.');
  }

  const metadataByUrl = new Map();
  for (const [streamUrl, entry] of Object.entries(metadata.channels)) {
    const key = normalizeNookStreamUrl(streamUrl);
    if (metadataByUrl.has(key)) {
      throw new Error(`Duplicate normalized stream URL in curated metadata: ${key}`);
    }
    if (!isRecord(entry)) {
      throw new Error(`Curated metadata for ${key} must be an object.`);
    }

    const curated = {};
    for (const field of ['category', 'genre', 'format']) {
      if (Object.hasOwn(entry, field)) {
        if (typeof entry[field] !== 'string' || !entry[field].trim()) {
          throw new Error(`Curated metadata field "${field}" for ${key} must be a non-empty string.`);
        }
        if (field === 'category' && !NOOK_TV_CATEGORIES.has(entry[field])) {
          throw new Error(`Unknown NOOK TV category "${entry[field]}" for ${key}.`);
        }
        curated[field] = entry[field].trim();
      }
    }

    if (Object.hasOwn(entry, 'requiresVpn')) {
      if (typeof entry.requiresVpn !== 'boolean') {
        throw new Error(`Curated metadata field "requiresVpn" for ${key} must be a boolean.`);
      }
      if (entry.requiresVpn) curated.requiresVpn = true;
    }

    if (Object.keys(curated).length === 0) {
      throw new Error(`Curated metadata for ${key} does not contain any supported fields.`);
    }
    metadataByUrl.set(key, curated);
  }

  return catalog.map((channel) => {
    const curated = metadataByUrl.get(normalizeNookStreamUrl(channel.url));
    return curated ? { ...channel, ...curated } : channel;
  });
}

function isPrivateIpv4(hostname) {
  return (
    /^10\./.test(hostname) ||
    /^127\./.test(hostname) ||
    /^169\.254\./.test(hostname) ||
    /^192\.168\./.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
    /^0\./.test(hostname)
  );
}

function isPrivateIpv6(hostname) {
  if (
    hostname === '::' ||
    hostname === '::1' ||
    /^f[cd][0-9a-f]{2}:/i.test(hostname) ||
    /^fe[89ab][0-9a-f]:/i.test(hostname)
  ) {
    return true;
  }

  const mappedDotted = hostname.match(/^(?:::|(?:0{1,4}:){5})ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mappedDotted) return isPrivateIpv4(mappedDotted[1]);

  const mappedHex = hostname.match(/^(?:::|(?:0{1,4}:){5})ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (!mappedHex) return false;

  const high = Number.parseInt(mappedHex[1], 16);
  const low = Number.parseInt(mappedHex[2], 16);
  return isPrivateIpv4(
    `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`
  );
}

function isPublicWebUrl(value, { httpsOnly = false } = {}) {
  if (typeof value !== 'string' || value.length > 4096) return false;

  try {
    const url = new URL(value);
    if (
      !(httpsOnly ? url.protocol === 'https:' : ['https:', 'http:'].includes(url.protocol)) ||
      url.username ||
      url.password
    ) {
      return false;
    }

    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    return !(
      !hostname ||
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      isPrivateIpv4(hostname) ||
      isPrivateIpv6(hostname)
    );
  } catch {
    return false;
  }
}

async function fetchJson(fileName) {
  const url = `${API_BASE_URL}/${fileName}.json`;
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) {
    throw new Error(`Could not fetch ${url}: HTTP ${response.status}.`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error(`Expected ${url} to return a JSON array.`);
  }
  return data;
}

export function buildNookEnglishCatalog({ channels, countries, feeds, logos, streams }) {
  const countryNamesByCode = new Map(
    countries
      .filter(
        (country) =>
          isRecord(country) &&
          typeof country.code === 'string' &&
          typeof country.name === 'string'
      )
      .map((country) => [country.code.toUpperCase(), country.name])
  );
  const englishFeedsByChannel = new Map();
  for (const feed of feeds) {
    if (
      !isRecord(feed) ||
      typeof feed.channel !== 'string' ||
      typeof feed.id !== 'string' ||
      !Array.isArray(feed.languages) ||
      !feed.languages.includes('eng')
    ) {
      continue;
    }
    const channelFeeds = englishFeedsByChannel.get(feed.channel) ?? [];
    channelFeeds.push(feed);
    englishFeedsByChannel.set(feed.channel, channelFeeds);
  }

  const streamsByFeed = new Map();
  for (const stream of streams) {
    if (
      !isRecord(stream) ||
      typeof stream.channel !== 'string' ||
      typeof stream.feed !== 'string' ||
      !isPublicWebUrl(stream.url)
    ) {
      continue;
    }
    const key = `${stream.channel}\u0000${stream.feed}`;
    const feedStreams = streamsByFeed.get(key) ?? [];
    feedStreams.push(stream);
    streamsByFeed.set(key, feedStreams);
  }

  const logosByChannel = new Map();
  for (const logo of logos) {
    if (
      !isRecord(logo) ||
      typeof logo.channel !== 'string' ||
      logo.in_use !== true ||
      !isPublicWebUrl(logo.url, { httpsOnly: true })
    ) {
      continue;
    }
    const channelLogos = logosByChannel.get(logo.channel) ?? [];
    channelLogos.push(logo);
    logosByChannel.set(logo.channel, channelLogos);
  }

  const result = [];
  const seenChannelIds = new Set();
  for (const channel of channels) {
    if (
      !isRecord(channel) ||
      typeof channel.id !== 'string' ||
      typeof channel.name !== 'string' ||
      !channel.name.trim() ||
      typeof channel.country !== 'string' ||
      !ENGLISH_SPEAKING_COUNTRY_CODES.has(channel.country.toUpperCase()) ||
      seenChannelIds.has(channel.id)
    ) {
      continue;
    }

    const candidates = [];
    for (const feed of englishFeedsByChannel.get(channel.id) ?? []) {
      const feedStreams = streamsByFeed.get(`${channel.id}\u0000${feed.id}`) ?? [];
      for (let index = 0; index < feedStreams.length; index += 1) {
        const stream = feedStreams[index];
        candidates.push({ feed, stream, index });
      }
    }
    candidates.sort((a, b) =>
      (a.stream.labels?.length ?? 0) - (b.stream.labels?.length ?? 0) ||
      Number(b.feed.is_main === true) - Number(a.feed.is_main === true) ||
      Number(new URL(b.stream.url).protocol === 'https:') -
        Number(new URL(a.stream.url).protocol === 'https:') ||
      a.index - b.index ||
      a.feed.id.localeCompare(b.feed.id)
    );

    const selected = candidates[0];
    if (!selected) continue;

    const channelLogos = logosByChannel.get(channel.id) ?? [];
    const logo =
      channelLogos.find((item) => item.feed === selected.feed.id) ??
      channelLogos.find((item) => item.feed == null);

    result.push({
      name: channel.name.trim(),
      logo: logo?.url ?? '',
      country:
        typeof channel.country === 'string'
          ? countryNamesByCode.get(channel.country.toUpperCase()) ?? channel.country
          : 'Unknown',
      url: new URL(selected.stream.url).toString(),
    });
    seenChannelIds.add(channel.id);
  }

  return result.sort(
    (a, b) => a.name.localeCompare(b.name) || a.url.localeCompare(b.url)
  );
}

async function main() {
  const [channels, countries, feeds, logos, streams] = await Promise.all([
    fetchJson('channels'),
    fetchJson('countries'),
    fetchJson('feeds'),
    fetchJson('logos'),
    fetchJson('streams'),
  ]);
  const generatedCatalog = buildNookEnglishCatalog({ channels, countries, feeds, logos, streams });
  const metadata = JSON.parse(await readFile(METADATA_PATH, 'utf8'));
  const catalog = mergeNookChannelMetadata(generatedCatalog, metadata);
  const metadataMatches = catalog.filter((channel) =>
    channel.category || channel.genre || channel.format || channel.requiresVpn === true
  ).length;
  if (metadataMatches === 0) {
    throw new Error('No curated channel metadata matched the generated catalog; refusing to overwrite the catalog.');
  }
  console.log(`Applied curated metadata to ${metadataMatches} of ${catalog.length} channels.`);
  const unmatchedMetadata = Object.keys(metadata.channels).length - metadataMatches;
  if (unmatchedMetadata > 0) {
    console.warn(`${unmatchedMetadata} curated metadata entries did not match the current catalog; they remain stored for possible channel reappearance.`);
  }
  if (catalog.length === 0) {
    throw new Error('No English channels with matching feeds and streams were found.');
  }

  await writeFile(OUTPUT_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${catalog.length} English IPTV channels to public/nook-english.json.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
