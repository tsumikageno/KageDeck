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
  isVideoExtension,
} from './githubLoader';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.readonly'];

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
DRIVE_SCOPES.forEach((scope) => provider.addScope(scope));

let isSigningIn = false;
// Strictly in-memory OAuth access token (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
const driveBlobUrlCache = new Map<string, string>();

export interface DriveFolderItem {
  id: string;
  name: string;
}

export interface DriveBrowseResult {
  folders: DriveFolderItem[];
  tracks: AudioTrack[];
  videos: VideoLoopItem[];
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
  const parentClause = folderId ? `'${folderId.replace(/'/g, "\\'")}' in parents and ` : '';
  const query = `${parentClause}trashed = false and (mimeType = 'application/vnd.google-apps.folder' or mimeType contains 'audio/' or mimeType contains 'video/' or mimeType = 'application/octet-stream')`;

  const params = new URLSearchParams({
    q: query,
    pageSize: '200',
    fields: 'files(id,name,mimeType,size)',
    orderBy: 'folder,name',
    includeItemsFromAllDrives: 'true',
    supportsAllDrives: 'true',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('Google Drive session expired. Please sign in again.');
  }

  if (!res.ok) {
    throw new Error(`Google Drive request failed (${res.status}).`);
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
    const isVideo = file.mimeType.startsWith('video/') || isVideoExtension(ext);
    const isAudio =
      !isVideo && (file.mimeType.startsWith('audio/') || isAudioExtension(ext));

    if (isVideo) {
      videos.push({
        id: `gdrive-vid:${file.id}`,
        title: formatTrackTitle(file.name),
        kind: 'video',
        url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
        source: 'gdrive',
        format: ext ? ext.toUpperCase() : 'VIDEO',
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

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('Google Drive session expired. Please sign in again.');
  }

  if (!res.ok) {
    throw new Error(`Unable to stream Google Drive file (${res.status}).`);
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  driveBlobUrlCache.set(fileId, objectUrl);
  return objectUrl;
}
