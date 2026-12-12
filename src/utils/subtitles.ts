export function convertSrtToVtt(raw: string): string {
  const normalized = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim();

  if (!normalized) return 'WEBVTT\n\n';
  if (/^WEBVTT\b/i.test(normalized)) {
    return `${normalized}\n`;
  }

  const converted = normalized.replace(
    /(\d{2}:\d{2}:\d{2}),(\d{3})(\s*-->\s*)(\d{2}:\d{2}:\d{2}),(\d{3})/g,
    '$1.$2$3$4.$5'
  );

  return `WEBVTT\n\n${converted}\n`;
}

export async function loadSubtitleFileAsVttUrl(
  file: File
): Promise<{ vttUrl: string; label: string }> {
  const text = await file.text();
  const vttContent = convertSrtToVtt(text);
  const blob = new Blob([vttContent], { type: 'text/vtt;charset=utf-8' });
  const vttUrl = URL.createObjectURL(blob);
  const label = file.name.replace(/\.(srt|vtt)$/i, '') || 'Subtitles';
  return { vttUrl, label };
}
