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
import {
  formatTrackTitle,
  getExtension,
  isAudioExtension,
  isGifExtension,
  isVideoExtension,
} from './githubLoader';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
DRIVE_SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({
  prompt: 'consent select_account',
  include_granted_scopes: 'false',
});

let isSigningIn = false;
// Strictly in-memory OAuth access token (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
const driveBlobUrlCache = new Map<string, string>();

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

export interface DriveFolderItem {
  id: string;
  name: string;
}

export interface DriveBrowseResult {
  folders: DriveFolderItem[];
  tracks: AudioTrack[];
  videos: VideoLoopItem[];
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

async function parseDriveHttpError(res: Response, fallbackMessage: string): Promise<DriveApiError> {
  if (res.status === 401) {
    cachedAccessToken = null;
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
    cachedAccessToken = null;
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
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Drive access permission.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleDrive(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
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

export async function listDriveFolderMedia(
  accessToken: string,
  folderId?: string,
  folderName = 'Google Drive'
): Promise<DriveBrowseResult> {
  const safeParent = (folderId || 'root').replace(/'/g, "\\'");
  const query = `'${safeParent}' in parents and trashed = false and (mimeType = 'application/vnd.google-apps.folder' or mimeType contains 'audio/' or mimeType contains 'video/' or mimeType = 'image/gif' or mimeType = 'application/octet-stream')`;

  const params = new URLSearchParams({
    q: query,
    pageSize: '200',
    fields: 'files(id,name,mimeType,size)',
    orderBy: 'folder,name',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw await parseDriveHttpError(res, 'Google Drive request failed');
  }

  const data = (await res.json()) as { files?: DriveApiFile[] };
  const files = data.files || [];

  const folders: DriveFolderItem[] = [];
  const tracks: AudioTrack[] = [];
  const videos: VideoLoopItem[] = [];

  for (const file of files) {
    if (file.mimeType === 'application/vnd.google-apps.folder') {
      folders.push({ id: file.id, name: file.name });
      continue;
    }

    const ext = getExtension(file.name);
    const isGif = file.mimeType === 'image/gif' || isGifExtension(ext);
    const isVideo = file.mimeType.startsWith('video/') || isVideoExtension(ext);
    const isAudio =
      !isVideo && !isGif && (file.mimeType.startsWith('audio/') || isAudioExtension(ext));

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
        album: folderName,
        path: file.name,
        url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
        source: 'gdrive',
        format: ext ? ext.toUpperCase() : 'AUDIO',
        sizeBytes: file.size ? Number(file.size) : undefined,
        driveFileId: file.id,
      });
    }
  }

  return { folders, tracks, videos };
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
        script.addEventListener('load', loadPickerModule, { once: true });
        script.addEventListener(
          'error',
          () => reject(new Error('Google API client could not be downloaded.')),
          { once: true }
        );
      }
      return;
    }

    script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.defer = true;
    script.dataset.kagedeckGoogleApi = 'true';
    script.onload = loadPickerModule;
    script.onerror = () => reject(new Error('Google API client could not be downloaded.'));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    googlePickerApiPromise = null;
    throw error;
  });

  return googlePickerApiPromise;
}

/**
 * Opens Google Picker so users explicitly grant KageDeck access to selected media.
 * The drive.file scope does not grant blanket access to the user's Drive.
 */
export async function pickDriveMedia(accessToken: string): Promise<DriveBrowseResult> {
  if (!accessToken) throw new Error('Sign in with Google Drive before choosing files.');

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
        .setMimeTypes('audio/*,video/*,image/gif,application/octet-stream')
        .setIncludeFolders(false)
        .setSelectFolderEnabled(false);

      const picker = new pickerApi.PickerBuilder()
        .addView(mediaView)
        .setOAuthToken(accessToken)
        .setDeveloperKey(firebaseConfig.apiKey)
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

  if (selectedFiles.length === 0) return { folders: [], tracks: [], videos: [] };

  const files = await Promise.all(
    selectedFiles.map(async ({ id }) => {
      const response = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=id,name,mimeType,size`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!response.ok) {
        throw await parseDriveHttpError(response, 'Unable to read a selected Google Drive file');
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

  return { folders: [], tracks, videos };
}

export async function fetchDriveMediaBlobUrl(
  fileId: string,
  accessToken?: string | null
): Promise<string> {
  const cached = driveBlobUrlCache.get(fileId);
  if (cached) return cached;

  const token = accessToken || cachedAccessToken;
  if (!token) {
    throw new Error('Sign in with Google Drive to stream this file.');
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
    throw await parseDriveHttpError(res, 'Unable to stream Google Drive file');
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  driveBlobUrlCache.set(fileId, objectUrl);
  return objectUrl;
}
