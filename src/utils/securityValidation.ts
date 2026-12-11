const PRIVATE_IPV4_RANGES = [
  /^10\./, /^127\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2[0-9]|3[0-1])\./, /^0\./,
];

export function validateHttpUrl(raw: string, options: { allowHttp?: boolean } = {}): URL {
  const value = raw.trim();
  if (!value || value.length > 4096) throw new Error('Enter a valid media URL (maximum 4096 characters).');
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('Enter a complete URL beginning with https://.'); }
  const protocols = options.allowHttp ? ['https:', 'http:'] : ['https:'];
  if (!protocols.includes(url.protocol)) throw new Error(options.allowHttp ? 'Only HTTP and HTTPS media URLs are supported.' : 'For cloud media, use a secure HTTPS URL.');
  if (url.username || url.password) throw new Error('URLs containing embedded usernames or passwords are not supported.');
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname === '::1' || hostname === '::' || hostname.startsWith('fc') || hostname.startsWith('fd') || hostname.startsWith('fe80:')) {
    throw new Error('Local and private network URLs are not supported.');
  }
  if (PRIVATE_IPV4_RANGES.some((range) => range.test(hostname))) throw new Error('Local and private network URLs are not supported.');
  return url;
}

export function isValidHttpUrl(raw: string, options: { allowHttp?: boolean } = {}): boolean {
  try { validateHttpUrl(raw, options); return true; } catch { return false; }
}
