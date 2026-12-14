export type DriveStreamStatus =
  | 'unsupported'
  | 'registering'
  | 'connected'
  | 'authorizationRequired'
  | 'streamError';

export interface DriveStreamSnapshot {
  status: DriveStreamStatus;
  message: string;
  updatedAt: number;
}

const messages: Record<DriveStreamStatus, string> = {
  unsupported: 'Range streaming is unavailable in this browser.',
  registering: 'Preparing Google Drive streaming.',
  connected: 'Google Drive streaming is ready.',
  authorizationRequired: 'Google Drive authorization is required.',
  streamError: 'Google Drive streaming needs attention.',
};

let snapshot: DriveStreamSnapshot = {
  status: 'registering',
  message: messages.registering,
  updatedAt: 0,
};

const subscribers = new Set<() => void>();

export function getDriveStreamSnapshot(): DriveStreamSnapshot {
  return snapshot;
}

export function subscribeDriveStream(listener: () => void): () => void {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

export function publishDriveStreamStatus(
  status: DriveStreamStatus,
  message = messages[status]
): void {
  snapshot = { status, message, updatedAt: Date.now() };
  subscribers.forEach((listener) => listener());
}
