const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_CHANNEL_ID_PATTERN = /^UC[A-Za-z0-9_-]{22}$/;

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
]);

export function getYouTubeVideoId(rawUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
  if (hostname === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    return id && YOUTUBE_VIDEO_ID_PATTERN.test(id) ? id : null;
  }
  if (!YOUTUBE_HOSTS.has(hostname)) return null;

  const pathParts = url.pathname.split('/').filter(Boolean);
  const id =
    pathParts[0] === 'watch'
      ? url.searchParams.get('v')
      : ['embed', 'live', 'shorts'].includes(pathParts[0] || '')
        ? pathParts[1]
        : null;

  return id && YOUTUBE_VIDEO_ID_PATTERN.test(id) ? id : null;
}

export function isValidYouTubeChannelId(channelId: string): boolean {
  return YOUTUBE_CHANNEL_ID_PATTERN.test(channelId);
}
