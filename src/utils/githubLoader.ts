import type { AudioTrack, VideoLoopItem } from '../types/media';

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'wav',
  'ogg',
  'flac',
  'm4a',
  'aac',
  'opus',
  'weba',
]);

const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v']);
const GIF_EXTENSIONS = new Set(['gif']);

export interface ParsedGitHubTarget {
  kind: 'repo' | 'raw-file';
  owner: string;
  repo: string;
  branch?: string;
  folder?: string;
  rawUrl?: string;
  filePath?: string;
}

export function getExtension(filename: string): string {
  const clean = filename.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  if (idx === -1) return '';
  return clean.slice(idx + 1).toLowerCase();
}

export function isAudioExtension(ext: string): boolean {
  return AUDIO_EXTENSIONS.has(ext.toLowerCase());
}

export function isVideoExtension(ext: string): boolean {
  return VIDEO_EXTENSIONS.has(ext.toLowerCase());
}

export function isGifExtension(ext: string): boolean {
  return GIF_EXTENSIONS.has(ext.toLowerCase());
}

export function formatTrackTitle(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt
    .replace(/[_]+/g, ' ')
    .replace(/\s+-\s+/g, ' — ')
    .replace(/^\d{1,3}[\s._-]+/, '')
    .trim();
  if (!cleaned) return withoutExt;
  return cleaned
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 2 && /^[A-Z0-9]+$/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function encodeRepoPath(filePath: string): string {
  return filePath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function buildRawGitHubUrl(
  owner: string,
  repo: string,
  branch: string,
  filePath: string
): string {
  return `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo
  )}/${encodeURIComponent(branch)}/${encodeRepoPath(filePath)}`;
}

export function parseGitHubInput(input: string): ParsedGitHubTarget | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.protocol !== 'https:' || url.username || url.password) return null;
      const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      const host = url.hostname.toLowerCase();

      if (host === 'raw.githubusercontent.com') {
        if (parts.length < 4) return null;
        const [owner, repo, branch, ...fileParts] = parts;
        if (!owner || !repo || !branch || fileParts.length === 0) return null;
        const filePath = fileParts.join('/');
        return { kind: 'raw-file', owner, repo, branch, filePath, rawUrl: buildRawGitHubUrl(owner, repo, branch, filePath) };
      }

      if ((host !== 'github.com' && host !== 'www.github.com') || url.port || parts.length < 2) return null;
      const owner = parts[0], repo = parts[1].replace(/\.git$/i, '');
      if (!owner || !repo) return null;
      if (parts[2] === 'blob' && parts.length >= 5) {
        const branch = parts[3], filePath = parts.slice(4).join('/');
        return { kind: 'raw-file', owner, repo, branch, filePath, rawUrl: buildRawGitHubUrl(owner, repo, branch, filePath) };
      }
      if (parts[2] === 'tree' && parts.length >= 4) {
        return { kind: 'repo', owner, repo, branch: parts[3], folder: parts.slice(4).join('/') };
      }
      return { kind: 'repo', owner, repo };
    } catch { return null; }
  }

  if (/[\s?#@]/.test(trimmed)) return null;
  const slugParts = trimmed.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (slugParts.length < 2 || !/^[A-Za-z0-9_.-]+$/.test(slugParts[0]) || !/^[A-Za-z0-9_.-]+(?:\.git)?$/.test(slugParts[1])) return null;
  return { kind: 'repo', owner: slugParts[0], repo: slugParts[1].replace(/\.git$/i, ''), folder: slugParts.length > 2 ? slugParts.slice(2).join('/') : '' };
}
interface GitHubTreeEntry {
  path: string;
  mode: string;
  type: 'blob' | 'tree';
  sha: string;
  size?: number;
  url: string;
}

interface GitHubContentItem {
  name: string;
  path: string;
  size: number;
  type: 'file' | 'dir';
  download_url: string | null;
}

function getHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token && token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

export interface FetchGitHubMediaParams {
  owner: string;
  repo: string;
  branch?: string;
  folder?: string;
  token?: string;
}

export interface FetchGitHubMediaResult {
  tracks: AudioTrack[];
  videos: VideoLoopItem[];
  resolvedBranch: string;
  isPrivate: boolean;
  rateLimitRemaining: string | null;
}

export async function fetchGitHubRepoMedia(
  params: FetchGitHubMediaParams
): Promise<FetchGitHubMediaResult> {
  const { owner, repo, token } = params;
  const cleanFolder = (params.folder || '').replace(/^\/+|\/+$/g, '');
  const headers = getHeaders(token);

  // 1. Inspect repo metadata for default branch and privacy status
  const repoResp = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    { headers }
  );

  const rateLimitRemaining = repoResp.headers.get('x-ratelimit-remaining');

  if (!repoResp.ok) {
    if (repoResp.status === 404) {
      throw new Error(
        `Repository "${owner}/${repo}" was not found. Check spelling or add a personal access token if it is private.`
      );
    }
    if (repoResp.status === 403 || repoResp.status === 429) {
      throw new Error(
        'GitHub API rate limit reached. Add an optional personal access token in the GitHub dialog or wait a few minutes.'
      );
    }
    if (repoResp.status === 401) {
      throw new Error('GitHub token was rejected. Please verify your personal access token.');
    }
    throw new Error(`GitHub request failed (${repoResp.status}).`);
  }

  const repoJson = (await repoResp.json()) as {
    default_branch?: string;
    private?: boolean;
  };

  const resolvedBranch =
    params.branch && params.branch.trim() && params.branch.trim() !== 'auto'
      ? params.branch.trim()
      : repoJson.default_branch || 'main';
  const isPrivate = Boolean(repoJson.private);

  // 2. Fetch full recursive git tree
  const treeResp = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
      repo
    )}/git/trees/${encodeURIComponent(resolvedBranch)}?recursive=1`,
    { headers }
  );

  let entries: { path: string; size?: number; downloadUrl?: string }[] = [];

  if (treeResp.ok) {
    const treeJson = (await treeResp.json()) as {
      tree?: GitHubTreeEntry[];
      truncated?: boolean;
    };

    if (!treeJson.truncated && Array.isArray(treeJson.tree)) {
      entries = treeJson.tree
        .filter((item) => item.type === 'blob')
        .map((item) => ({ path: item.path, size: item.size }));
    } else {
      entries = await walkContentsDirectory(owner, repo, resolvedBranch, cleanFolder, headers);
    }
  } else {
    if (treeResp.status === 404) {
      throw new Error(
        `Branch "${resolvedBranch}" was not found in ${owner}/${repo}. Leave branch blank to auto-detect.`
      );
    }
    entries = await walkContentsDirectory(owner, repo, resolvedBranch, cleanFolder, headers);
  }

  const folderPrefix = cleanFolder ? `${cleanFolder}/` : '';
  const repoSlug = `${owner}/${repo}`;
  const repoId = `${owner}/${repo}@${resolvedBranch}:${cleanFolder}`;

  const tracks: AudioTrack[] = [];
  const videos: VideoLoopItem[] = [];

  for (const entry of entries) {
    if (folderPrefix && !entry.path.startsWith(folderPrefix) && entry.path !== cleanFolder) {
      continue;
    }

    const filename = entry.path.split('/').pop() || entry.path;
    const ext = getExtension(filename);
    const parentSegments = entry.path.split('/').slice(0, -1);
    const albumName =
      parentSegments.length > 0 ? parentSegments[parentSegments.length - 1] : repo;
    const rawUrl =
      entry.downloadUrl || buildRawGitHubUrl(owner, repo, resolvedBranch, entry.path);

    if (isAudioExtension(ext)) {
      tracks.push({
        id: `gh:${repoId}:${entry.path}`,
        title: formatTrackTitle(filename),
        artist: owner,
        album: albumName,
        path: entry.path,
        url: rawUrl,
        source: 'github',
        format: ext.toUpperCase(),
        sizeBytes: entry.size,
        repoId,
        repoSlug,
        branch: resolvedBranch,
        isPrivateRepo: isPrivate,
      });
    } else if (isVideoExtension(ext) || isGifExtension(ext)) {
      videos.push({
        id: `gh-vid:${repoId}:${entry.path}`,
        title: formatTrackTitle(filename),
        kind: isGifExtension(ext) ? 'gif' : 'video',
        url: rawUrl,
        source: 'github',
        format: ext.toUpperCase(),
        repoId,
        repoSlug,
        branch: resolvedBranch,
        isPrivateRepo: isPrivate,
      });
    }
  }

  tracks.sort((a, b) => (a.path || a.title).localeCompare(b.path || b.title));
  videos.sort((a, b) => a.title.localeCompare(b.title));

  return {
    tracks,
    videos,
    resolvedBranch,
    isPrivate,
    rateLimitRemaining,
  };
}

async function walkContentsDirectory(
  owner: string,
  repo: string,
  branch: string,
  folderPath: string,
  headers: HeadersInit,
  depth = 0
): Promise<{ path: string; size?: number; downloadUrl?: string }[]> {
  if (depth > 4) return [];
  const cleanPath = encodeRepoPath(folderPath);
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo
  )}/contents/${cleanPath}?ref=${encodeURIComponent(branch)}`;

  const resp = await fetch(url, { headers });
  if (!resp.ok) {
    throw new Error(
      `Unable to list "${folderPath || '/'}" in ${owner}/${repo} (HTTP ${resp.status}).`
    );
  }

  const data = (await resp.json()) as GitHubContentItem[] | GitHubContentItem;
  const items = Array.isArray(data) ? data : [data];

  const collected: { path: string; size?: number; downloadUrl?: string }[] = [];
  for (const item of items) {
    if (item.type === 'file') {
      collected.push({
        path: item.path,
        size: item.size,
        downloadUrl: item.download_url || undefined,
      });
    } else if (item.type === 'dir' && collected.length < 400) {
      const nested = await walkContentsDirectory(
        owner,
        repo,
        branch,
        item.path,
        headers,
        depth + 1
      );
      collected.push(...nested);
    }
  }
  return collected;
}

export async function fetchPrivateMediaBlobUrl(
  owner: string,
  repo: string,
  branch: string,
  filePath: string,
  token: string
): Promise<string> {
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
    owner
  )}/${encodeURIComponent(repo)}/contents/${encodeRepoPath(
    filePath
  )}?ref=${encodeURIComponent(branch)}`;

  const resp = await fetch(apiUrl, {
    headers: {
      Authorization: `Bearer ${token.trim()}`,
      Accept: 'application/vnd.github.raw+json',
    },
  });

  if (!resp.ok) {
    throw new Error(`Unable to stream private file (${resp.status}).`);
  }

  const blob = await resp.blob();
  return URL.createObjectURL(blob);
}
