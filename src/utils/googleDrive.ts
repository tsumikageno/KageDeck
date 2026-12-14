import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AudioTrack, VideoLoopItem } from '../types/media';
import { publishDriveStreamStatus } from './driveStreamStatus';
import {
  formatTrackTitle,
  getExtension,
  isAudioExtension,
  isGifExtension,
  isVideoExtension,
} from './githubLoader';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

// Public browser key dedicated to Google Picker; configure it in the deployment environment.
const googlePickerApiKey = import.meta.env?.VITE_GOOGLE_PICKER_API_KEY as string | undefined;

const PRODUCTION_AUTH_HOST = 'kagedeck.vercel.app';
const resolvedAuthDomain =
  typeof window !== 'undefined' && window.location?.hostname === PRODUCTION_AUTH_HOST
    ? PRODUCTION_AUTH_HOST
    : firebaseConfig.authDomain;

const app =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        ...firebaseConfig,
        authDomain: resolvedAuthDomain,
      });
const auth = getAuth(app);

function createDriveAuthProvider(options?: {
  forceConsent?: boolean;
  loginHint?: string | null;
}): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  DRIVE_SCOPES.forEach((scope) => provider.addScope(scope));
  const params: Record<string, string> = {
    include_granted_scopes: 'false',
  };
  if (options?.forceConsent) {
    params.prompt = 'consent select_account';
  } else if (options?.loginHint) {
    params.login_hint = options.loginHint;
  } else {
    params.prompt = 'select_account';
  }
  provider.setCustomParameters(params);
  return provider;
}

let isSigningIn = false;
// Strictly in-memory OAuth access token (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
// Credential/session generation. Advanced whenever the Drive credential is
// replaced (sign-in, reconnect, sign-out, stale-token invalidation) so a download
// that started under an older credential is discarded instead of repopulating the
// private blob cache or clobbering a fresher URL.
let driveSessionGeneration = 0;

function setCachedAccessToken(next: string | null, options?: { forceAdvance?: boolean }): void {
  if (next === cachedAccessToken && !options?.forceAdvance) return;
  cachedAccessToken = next;
  driveSessionGeneration += 1;
}

const MAX_DRIVE_BLOB_CACHE = 20;
const driveBlobUrlCache = new Map<string, string>();
// In-flight downloads keyed by file id, so concurrent requests for the same
// uncached file share one object URL instead of racing to revoke each other.
const driveBlobUrlInflight = new Map<string, Promise<string>>();

export function clearDriveBlobUrlCache(): void {
  for (const url of driveBlobUrlCache.values()) {
    if (url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }
  driveBlobUrlCache.clear();
}

function setCachedDriveBlobUrl(fileId: string, objectUrl: string): void {
  if (driveBlobUrlCache.has(fileId)) {
    const prev = driveBlobUrlCache.get(fileId);
    if (prev && prev !== objectUrl && prev.startsWith('blob:')) {
      URL.revokeObjectURL(prev);
    }
    driveBlobUrlCache.delete(fileId);
  }
  while (driveBlobUrlCache.size >= MAX_DRIVE_BLOB_CACHE) {
    const oldestKey = driveBlobUrlCache.keys().next().value;
    if (!oldestKey) break;
    const oldestUrl = driveBlobUrlCache.get(oldestKey);
    driveBlobUrlCache.delete(oldestKey);
    if (oldestUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(oldestUrl);
    }
  }
  driveBlobUrlCache.set(fileId, objectUrl);
}

const DRIVE_STREAM_SW_URL = '/drive-stream-sw.js';
const DRIVE_STREAM_PREFIX = '/__kagedeck_drive_stream/';
let swRegistrationPromise: Promise<boolean> | null = null;
let swMessageListenerBound = false;

function bindSwMessageListener() {
  if (
    swMessageListenerBound ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !navigator.serviceWorker
  ) {
    return;
  }
  swMessageListenerBound = true;
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    if (event.data?.type === 'REQUEST_DRIVE_TOKEN' && event.ports?.[0]) {
      event.ports[0].postMessage({ token: cachedAccessToken });
    }
  });
}

async function ensureDriveStreamServiceWorker(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !navigator.serviceWorker
  ) {
    publishDriveStreamStatus('unsupported');
    return false;
  }

  bindSwMessageListener();

  if (navigator.serviceWorker.controller) {
    publishDriveStreamStatus('connected');
    return true;
  }

  if (!swRegistrationPromise) {
    publishDriveStreamStatus('registering');
    swRegistrationPromise = (async () => {
      try {
        await navigator.serviceWorker.register(DRIVE_STREAM_SW_URL, { scope: '/' });
        await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((resolve) => setTimeout(resolve, 2500)),
        ]);

        if (navigator.serviceWorker.controller) {
          return true;
        }

        // Wait briefly for clients.claim() on first activation
        return await new Promise<boolean>((resolve) => {
          const timer = setTimeout(() => {
            navigator.serviceWorker.removeEventListener('controllerchange', onChange);
            resolve(Boolean(navigator.serviceWorker.controller));
          }, 1500);
          const onChange = () => {
            clearTimeout(timer);
            navigator.serviceWorker.removeEventListener('controllerchange', onChange);
            resolve(true);
          };
          navigator.serviceWorker.addEventListener('controllerchange', onChange);
        });
      } catch {
        publishDriveStreamStatus('streamError');
        return false;
      }
    })().finally(() => {
      swRegistrationPromise = null;
    });
  }

  return swRegistrationPromise;
}

async function syncTokenToServiceWorker(token: string | null): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !navigator.serviceWorker
  ) {
    return false;
  }

  const target =
    navigator.serviceWorker.controller ||
    (await navigator.serviceWorker.getRegistration('/'))?.active ||
    null;
  if (!target) return false;

  const synced = await new Promise<boolean>((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(false), 1200);
    channel.port1.onmessage = () => {
      clearTimeout(timer);
      resolve(true);
    };
    try {
      target.postMessage(
        token ? { type: 'SET_DRIVE_TOKEN', token } : { type: 'CLEAR_DRIVE_TOKEN' },
        [channel.port2]
      );
    } catch {
      clearTimeout(timer);
      resolve(false);
    }
  });
  publishDriveStreamStatus(
    synced ? (token ? 'connected' : 'authorizationRequired') : 'streamError'
  );
  return synced;
}

export class DriveApiError extends Error {
  public readonly reason:
    | 'insufficientPermissions'
    | 'accessNotConfigured'
    | 'unauthorized'
    | 'other';
  public readonly activationUrl?: string;

  constructor(
    message: string,
    reason: 'insufficientPermissions' | 'accessNotConfigured' | 'unauthorized' | 'other' = 'other',
    activationUrl?: string
  ) {
    super(message);
    this.name = 'DriveApiError';
    this.reason = reason;
    this.activationUrl = activationUrl;
  }
}

export interface DriveBrowseResult {
  tracks: AudioTrack[];
  videos: VideoLoopItem[];
}

export interface DriveDownloadProgress {
  loadedBytes: number;
  totalBytes: number | null;
}

interface GoogleErrorPayload {
  error?: {
    code?: number;
    message?: string;
    errors?: Array<{ reason?: string; message?: string }>;
    details?: Array<{
      reason?: string;
      metadata?: { activationUrl?: string; service?: string };
    }>;
  };
}

async function parseDriveHttpError(
  res: Response,
  fallbackMessage: string,
  requestToken?: string | null
): Promise<DriveApiError> {
  // Only invalidate the cached token when the failed request actually used the
  // current one; a stale request (its token rotated by a re-authorization) must
  // not clear a newer session.
  const invalidateCurrentToken = () => {
    if (requestToken && cachedAccessToken === requestToken) {
      setCachedAccessToken(null);
    }
  };

  if (res.status === 401) {
    invalidateCurrentToken();
    publishDriveStreamStatus('authorizationRequired');
    return new DriveApiError(
      'Google Drive session expired. Please sign in again.',
      'unauthorized'
    );
  }

  let payload: GoogleErrorPayload | null = null;
  try {
    payload = (await res.json()) as GoogleErrorPayload;
  } catch {
    // Ignore non-JSON body
  }

  const errObj = payload?.error;
  const apiMessage = errObj?.message || '';
  const primaryReason =
    errObj?.errors?.[0]?.reason ||
    errObj?.details?.find((d) => d.reason)?.reason ||
    '';

  if (
    primaryReason === 'insufficientPermissions' ||
    primaryReason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' ||
    /insufficient authentication scopes/i.test(apiMessage)
  ) {
    invalidateCurrentToken();
    return new DriveApiError(
      'Google Drive read access was not granted on sign-in. Click Re-authorize below and check the Google Drive permission box.',
      'insufficientPermissions'
    );
  }

  if (
    primaryReason === 'accessNotConfigured' ||
    primaryReason === 'SERVICE_DISABLED' ||
    /has not been used in project|is disabled/i.test(apiMessage)
  ) {
    const detailUrl = errObj?.details?.find((d) => d.metadata?.activationUrl)?.metadata
      ?.activationUrl;
    const msgUrlMatch = apiMessage.match(/https:\/\/console\.[^\s]+/);
    const activationUrl =
      detailUrl ||
      msgUrlMatch?.[0] ||
      `https://console.cloud.google.com/apis/library/drive.googleapis.com?project=${firebaseConfig.projectId}`;

    return new DriveApiError(
      'Google Drive API is not enabled on this Google Cloud project yet. Enable it in Cloud Console, wait a few seconds, and click Retry.',
      'accessNotConfigured',
      activationUrl
    );
  }

  return new DriveApiError(
    apiMessage ? `Google Drive (${res.status}): ${apiMessage}` : `${fallbackMessage} (${res.status}).`,
    'other'
  );
}

export function initDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) {
  bindSwMessageListener();
  void ensureDriveStreamServiceWorker();

  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        void syncTokenToServiceWorker(cachedAccessToken);
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        setCachedAccessToken(null);
        void syncTokenToServiceWorker(null);
        onAuthFailure?.(user);
      }
    } else {
      setCachedAccessToken(null);
      void syncTokenToServiceWorker(null);
      onAuthFailure?.(null);
    }
  });
}

export async function signInWithGoogleDrive(options?: {
  forceConsent?: boolean;
}): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const loginHint = options?.forceConsent ? null : auth.currentUser?.email ?? null;
    const provider = createDriveAuthProvider({
      forceConsent: options?.forceConsent,
      loginHint,
    });
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Drive access permission.');
    }
    setCachedAccessToken(credential.accessToken);
    void ensureDriveStreamServiceWorker().then((ready) => {
      if (ready) void syncTokenToServiceWorker(cachedAccessToken);
    });
    return { user: result.user, accessToken: cachedAccessToken ?? credential.accessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleDrive(): Promise<void> {
  await auth.signOut();
  // Advance unconditionally: a prior 401/scope error may have already cleared the
  // token, and pending downloads started with it must still be invalidated.
  setCachedAccessToken(null, { forceAdvance: true });
  clearDriveBlobUrlCache();
  await syncTokenToServiceWorker(null);
}

export function getDriveAccessToken(): string | null {
  return cachedAccessToken;
}

interface DriveApiFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
}

interface GooglePickerDocument {
  id: string;
}

let googlePickerApiPromise: Promise<void> | null = null;

function loadGooglePickerApi(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Drive Picker is only available in a browser.'));
  }

  const browserWindow = window as unknown as {
    gapi?: { load: (name: string, options: Record<string, unknown>) => void };
    google?: { picker?: unknown };
  };

  if (browserWindow.google?.picker) return Promise.resolve();
  if (googlePickerApiPromise) return googlePickerApiPromise;

  googlePickerApiPromise = new Promise<void>((resolve, reject) => {
    const loadPickerModule = () => {
      if (!browserWindow.gapi?.load) {
        reject(new Error('Google API client did not initialize. Please reload and try again.'));
        return;
      }

      browserWindow.gapi.load('picker', {
        callback: resolve,
        onerror: () => reject(new Error('Google Drive Picker could not be loaded.')),
        timeout: 10000,
        ontimeout: () => reject(new Error('Google Drive Picker timed out while loading.')),
      });
    };

    let script = document.querySelector<HTMLScriptElement>('script[data-kagedeck-google-api]');
    if (script) {
      if (browserWindow.gapi?.load) {
        loadPickerModule();
      } else {
        const existingScript = script;
        existingScript.addEventListener('load', loadPickerModule, { once: true });
        existingScript.addEventListener(
          'error',
          () => {
            existingScript.remove();
            reject(new Error('Google API client could not be downloaded.'));
          },
          { once: true }
        );
      }
      return;
    }

    const newScript = document.createElement('script');
    newScript.src = 'https://apis.google.com/js/api.js';
    newScript.async = true;
    newScript.defer = true;
    newScript.dataset.kagedeckGoogleApi = 'true';
    newScript.onload = loadPickerModule;
    // Remove a failed script so a retry creates a fresh element instead of
    // waiting for a second load/error event that will never fire.
    newScript.onerror = () => {
      newScript.remove();
      reject(new Error('Google API client could not be downloaded.'));
    };
    document.head.appendChild(newScript);
  }).catch((error: unknown) => {
    googlePickerApiPromise = null;
    throw error;
  });

  return googlePickerApiPromise;
}

/**
 * Opens Google Picker so users explicitly grant Nook access to selected media.
 * The drive.file scope does not grant blanket access to the user's Drive.
 */
export async function pickDriveMedia(accessToken: string): Promise<DriveBrowseResult> {
  if (!accessToken) throw new Error('Sign in with Google Drive before choosing files.');
  if (!googlePickerApiKey?.trim()) {
    throw new Error('Google Picker API key is not configured. Add VITE_GOOGLE_PICKER_API_KEY to the deployment environment and redeploy.');
  }

  await loadGooglePickerApi();

  const browserWindow = window as unknown as {
    google?: { picker?: any };
  };
  const pickerApi = browserWindow.google?.picker;
  if (!pickerApi) {
    throw new Error('Google Drive Picker is unavailable. Please reload and try again.');
  }

  const selectedFiles = await new Promise<GooglePickerDocument[]>((resolve, reject) => {
    try {
      const mediaView = new pickerApi.DocsView(pickerApi.ViewId.DOCS)
        .setMimeTypes('audio/mpeg,audio/wav,audio/x-wav,audio/ogg,audio/flac,audio/mp4,audio/aac,audio/aacp,audio/opus,audio/webm,video/mp4,video/webm,video/quicktime,image/gif,application/octet-stream')
        .setIncludeFolders(false)
        .setSelectFolderEnabled(false);

      const picker = new pickerApi.PickerBuilder()
        .addView(mediaView)
        .setOAuthToken(accessToken)
        .setDeveloperKey(googlePickerApiKey)
        .setAppId(firebaseConfig.messagingSenderId)
        .setOrigin(window.location.protocol + '//' + window.location.host)
        .enableFeature(pickerApi.Feature.MULTISELECT_ENABLED)
        .setCallback((data: { action?: string; docs?: GooglePickerDocument[] }) => {
          if (data.action === pickerApi.Action.PICKED) {
            resolve(data.docs || []);
          } else if (data.action === pickerApi.Action.CANCEL) {
            resolve([]);
          }
        })
        .build();

      picker.setVisible(true);
    } catch (error) {
      reject(error instanceof Error ? error : new Error('Unable to open Google Drive Picker.'));
    }
  });

  if (selectedFiles.length === 0) return { tracks: [], videos: [] };

  const files = await Promise.all(
    selectedFiles.map(async ({ id }) => {
      const response = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=id,name,mimeType,size`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!response.ok) {
        throw await parseDriveHttpError(
          response,
          'Unable to read a selected Google Drive file',
          accessToken
        );
      }
      return (await response.json()) as DriveApiFile;
    })
  );

  const tracks: AudioTrack[] = [];
  const videos: VideoLoopItem[] = [];

  for (const file of files) {
    const ext = getExtension(file.name);
    const mimeType = file.mimeType || '';
    const isGif = mimeType === 'image/gif' || isGifExtension(ext);
    const isVideo = mimeType.startsWith('video/') || isVideoExtension(ext);
    const isAudio = !isVideo && !isGif && (mimeType.startsWith('audio/') || isAudioExtension(ext));

    if (isVideo || isGif) {
      videos.push({
        id: `gdrive-vid:${file.id}`,
        title: formatTrackTitle(file.name),
        kind: isGif ? 'gif' : 'video',
        url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
        source: 'gdrive',
        format: ext ? ext.toUpperCase() : isGif ? 'GIF' : 'VIDEO',
        driveFileId: file.id,
      });
    } else if (isAudio) {
      tracks.push({
        id: `gdrive:${file.id}`,
        title: formatTrackTitle(file.name),
        artist: 'Google Drive',
        album: 'Selected Drive files',
        path: file.name,
        url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
        source: 'gdrive',
        format: ext ? ext.toUpperCase() : 'AUDIO',
        sizeBytes: file.size ? Number(file.size) : undefined,
        driveFileId: file.id,
      });
    }
  }

  return { tracks, videos };
}

export async function fetchDriveMediaBlobUrl(
  fileId: string,
  accessToken?: string | null,
  onProgress?: (progress: DriveDownloadProgress) => void,
  expectedSizeBytes?: number
): Promise<string> {
  const cached = driveBlobUrlCache.get(fileId);
  if (cached) return cached;

  // Share a single in-flight download per file. Without this, two concurrent
  // requests for the same uncached file each mint their own object URL, and the
  // second would revoke the first out from under a consumer still using it. The
  // key includes the credential generation: sign-out and reconnect both swap the
  // token, so a request with fresh credentials must not inherit a download that
  // started under the stale one.
  const inflightKey = `${driveSessionGeneration}:${fileId}`;
  const existing = driveBlobUrlInflight.get(inflightKey);
  if (existing) return existing;

  const download = downloadDriveMediaBlobUrl(
    fileId,
    accessToken,
    onProgress,
    expectedSizeBytes
  );
  driveBlobUrlInflight.set(inflightKey, download);
  try {
    return await download;
  } finally {
    if (driveBlobUrlInflight.get(inflightKey) === download) {
      driveBlobUrlInflight.delete(inflightKey);
    }
  }
}

async function downloadDriveMediaBlobUrl(
  fileId: string,
  accessToken?: string | null,
  onProgress?: (progress: DriveDownloadProgress) => void,
  expectedSizeBytes?: number
): Promise<string> {
  const generation = driveSessionGeneration;
  const token = accessToken || cachedAccessToken;
  if (!token) {
    throw new DriveApiError(
      'Sign in with Google Drive to stream this file.',
      'unauthorized'
    );
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!res.ok) {
    throw await parseDriveHttpError(res, 'Unable to stream Google Drive file', token);
  }

  const contentLengthHeader = res.headers.get('content-length');
  const parsedLength = contentLengthHeader ? Number(contentLengthHeader) : NaN;
  const totalBytes =
    Number.isFinite(parsedLength) && parsedLength > 0
      ? parsedLength
      : expectedSizeBytes && expectedSizeBytes > 0
      ? expectedSizeBytes
      : null;

  let blob: Blob;
  if (res.body && onProgress) {
    const reader = res.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let loadedBytes = 0;
    let lastEmit = 0;
    onProgress({ loadedBytes: 0, totalBytes });

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        const copy = new Uint8Array(value.byteLength);
        copy.set(value);
        chunks.push(copy);
        loadedBytes += value.byteLength;
        const now = Date.now();
        if (now - lastEmit >= 120) {
          lastEmit = now;
          onProgress({ loadedBytes, totalBytes });
        }
      }
    }

    onProgress({ loadedBytes, totalBytes: totalBytes ?? loadedBytes });
    const mimeType = res.headers.get('content-type') || '';
    blob = new Blob(chunks, mimeType ? { type: mimeType } : undefined);
  } else {
    blob = await res.blob();
  }

  const objectUrl = URL.createObjectURL(blob);
  // If the credential changed while this download was in flight (sign-out,
  // reconnect, or a rotated token), discard the result instead of caching a
  // private URL for the wrong session or clobbering a fresher one.
  if (generation !== driveSessionGeneration) {
    URL.revokeObjectURL(objectUrl);
    throw new DriveApiError('Google Drive session changed during download.', 'unauthorized');
  }
  setCachedDriveBlobUrl(fileId, objectUrl);
  return objectUrl;
}

export interface DrivePlayableResult {
  url: string;
  isStream: boolean;
}

export function isDriveStreamUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith(DRIVE_STREAM_PREFIX)) return true;
  try {
    return new URL(url).pathname.startsWith(DRIVE_STREAM_PREFIX);
  } catch {
    return false;
  }
}

/**
 * Prefers progressive Service Worker HTTP Range streaming so large MP3/MP4 files
 * start playing right away, with automatic fallback to full blob download.
 */
export async function resolveDrivePlayableUrl(
  fileId: string,
  accessToken?: string | null,
  onProgress?: (progress: DriveDownloadProgress) => void,
  expectedSizeBytes?: number,
  options?: { preferStream?: boolean }
): Promise<DrivePlayableResult> {
  const cached = driveBlobUrlCache.get(fileId);
  if (cached) {
    return { url: cached, isStream: false };
  }

  const token = accessToken || cachedAccessToken;
  if (!token) {
    throw new DriveApiError(
      'Sign in with Google Drive to stream this file.',
      'unauthorized'
    );
  }

  if (options?.preferStream !== false) {
    const swReady = await ensureDriveStreamServiceWorker();
    if (swReady) {
      const synced = await syncTokenToServiceWorker(token);
      if (synced) {
        // 1-byte range preflight verifies token validity & Drive access before <audio>/<video> loads
        const probeRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Range: 'bytes=0-0',
            },
          }
        );

        if (!probeRes.ok) {
          throw await parseDriveHttpError(probeRes, 'Unable to stream Google Drive file', token);
        }

        void probeRes.body?.cancel().catch(() => {});
        return {
          url: `${DRIVE_STREAM_PREFIX}${encodeURIComponent(fileId)}`,
          isStream: true,
        };
      }
    }
  }

  const blobUrl = await fetchDriveMediaBlobUrl(
    fileId,
    token,
    onProgress,
    expectedSizeBytes
  );
  return { url: blobUrl, isStream: false };
}
