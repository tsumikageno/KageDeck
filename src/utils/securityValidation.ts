const PRIVATE_IPV4_RANGES = [
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
  /^0\./,
];

function isPrivateOrLocalIpv4(host: string): boolean {
  return PRIVATE_IPV4_RANGES.some((range) => range.test(host));
}

function isPrivateOrLocalIpv6(hostname: string): boolean {
  if (!hostname.includes(':')) return false;
  const host = hostname.toLowerCase();

  if (
    host === '::' ||
    host === '::1' ||
    /^(0{1,4}:){7}0{0,3}[01]$/.test(host)
  ) {
    return true;
  }

  // Unique Local Addresses (fc00::/7 -> fc00–fdff) and Link-Local (fe80::/10 -> fe80–febf)
  if (/^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host)) {
    return true;
  }

  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1, ::ffff:7f00:1, 0:0:0:0:0:ffff:127.0.0.1)
  const v4MappedDotted = host.match(/^(?:::|(?:0{1,4}:){5})ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4MappedDotted) {
    return isPrivateOrLocalIpv4(v4MappedDotted[1]);
  }

  const v4MappedHex = host.match(/^(?:::|(?:0{1,4}:){5})ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (v4MappedHex) {
    const hi = parseInt(v4MappedHex[1], 16);
    const lo = parseInt(v4MappedHex[2], 16);
    const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
    return isPrivateOrLocalIpv4(ipv4);
  }

  return false;
}

export function validateHttpUrl(raw: string, options: { allowHttp?: boolean } = {}): URL {
  const value = raw.trim();
  if (!value || value.length > 4096) {
    throw new Error('Enter a valid media URL (maximum 4096 characters).');
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Enter a complete URL beginning with https://.');
  }
  const protocols = options.allowHttp ? ['https:', 'http:'] : ['https:'];
  if (!protocols.includes(url.protocol)) {
    throw new Error(
      options.allowHttp
        ? 'Only HTTP and HTTPS media URLs are supported.'
        : 'For cloud media, use a secure HTTPS URL.'
    );
  }
  if (url.username || url.password) {
    throw new Error('URLs containing embedded usernames or passwords are not supported.');
  }
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    isPrivateOrLocalIpv6(hostname) ||
    isPrivateOrLocalIpv4(hostname)
  ) {
    throw new Error('Local and private network URLs are not supported.');
  }
  return url;
}

export function isValidHttpUrl(raw: string, options: { allowHttp?: boolean } = {}): boolean {
  try {
    validateHttpUrl(raw, options);
    return true;
  } catch {
    return false;
  }
}

export function isSafeBackupMediaUrl(
  raw: string,
  options: { allowHttp?: boolean } = {}
): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:') || trimmed.startsWith('//')) {
    return false;
  }
  if (
    (trimmed.startsWith('/media/') || trimmed.startsWith('/assets/')) &&
    !trimmed.includes('..') &&
    !trimmed.includes('\\')
  ) {
    return true;
  }
  return isValidHttpUrl(trimmed, options);
}
