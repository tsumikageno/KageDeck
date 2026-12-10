import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Folder,
  FolderGit2,
  FolderSync,
  LogOut,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AudioTrack, SavedGitHubRepo, VideoLoopItem } from '../types/media';
import {
  DriveApiError,
  listDriveFolderMedia,
  type DriveFolderItem,
} from '../utils/googleDrive';
import {
  PRESET_RADIO_STATIONS,
  supportsDirectoryPicker,
} from '../utils/mediaSources';
import { SourceIcon } from './SourceIcon';

export type SourceModalTab = 'github' | 'gdrive' | 'folder' | 'radio' | 'cloud' | 'direct';

interface GitHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnectRepo: (params: {
    repoInput: string;
    branch: string;
    folder: string;
    token: string;
  }) => Promise<void>;
  onAddDirectAudioUrl: (url: string, title?: string) => void;
  onUploadLocalAudioFiles: (files: FileList) => void;
  savedRepos: SavedGitHubRepo[];
  onRefreshRepo: (repo: SavedGitHubRepo) => Promise<void>;
  onRemoveRepo: (repoId: string) => void;
  initialToken: string;
  isSyncing: boolean;
  errorMessage: string | null;
  // Google Drive props
  driveUser: User | null;
  driveToken: string | null;
  onDriveSignIn: () => Promise<string | null>;
  onDriveSignOut: () => Promise<void>;
  onImportDriveMedia: (tracks: AudioTrack[], videos: VideoLoopItem[]) => void;
  // Local Folder props
  onPickDirectory: () => Promise<{ folderName: string; trackCount: number; videoCount: number }>;
  onPickDirectoryFallback: (files: FileList) => { folderName: string; trackCount: number; videoCount: number };
  // Radio props
  onAddRadioStream: (url: string, title?: string) => Promise<void>;
  // Cloud storage (Dropbox / R2 / S3) props
  onAddCloudStorageUrl: (url: string, title?: string) => Promise<{ tracks: number; videos: number }>;
}

export function GitHubModal({
  isOpen,
  onClose,
  onConnectRepo,
  onAddDirectAudioUrl,
  onUploadLocalAudioFiles,
  savedRepos,
  onRefreshRepo,
  onRemoveRepo,
  initialToken,
  isSyncing,
  errorMessage,
  driveUser,
  driveToken,
  onDriveSignIn,
  onDriveSignOut,
  onImportDriveMedia,
  onPickDirectory,
  onPickDirectoryFallback,
  onAddRadioStream,
  onAddCloudStorageUrl,
}: GitHubModalProps) {
  const [activeTab, setActiveTab] = useState<SourceModalTab>('github');

  // GitHub state
  const [repoInput, setRepoInput] = useState('');
  const [branch, setBranch] = useState('');
  const [folder, setFolder] = useState('');
  const [token, setToken] = useState(initialToken);

  // Direct URL state
  const [directUrl, setDirectUrl] = useState('');
  const [directTitle, setDirectTitle] = useState('');

  // Google Drive browser state
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveActivationUrl, setDriveActivationUrl] = useState<string | null>(null);
  const [driveNeedsReauth, setDriveNeedsReauth] = useState(false);
  const [driveStack, setDriveStack] = useState<Array<{ id?: string; name: string }>>([
    { name: 'My Drive' },
  ]);
  const [driveFolders, setDriveFolders] = useState<DriveFolderItem[]>([]);
  const [driveTracks, setDriveTracks] = useState<AudioTrack[]>([]);
  const [driveVideos, setDriveVideos] = useState<VideoLoopItem[]>([]);

  // Local folder state
  const [folderStatus, setFolderStatus] = useState<string | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const dirFallbackRef = useRef<HTMLInputElement | null>(null);

  // Radio state
  const [radioUrl, setRadioUrl] = useState('');
  const [radioTitle, setRadioTitle] = useState('');
  const [radioLoading, setRadioLoading] = useState(false);
  const [radioError, setRadioError] = useState<string | null>(null);

  // Cloud storage (Dropbox / R2 / S3) state
  const [cloudUrl, setCloudUrl] = useState('');
  const [cloudTitle, setCloudTitle] = useState('');
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);

  const currentDriveFolder = driveStack[driveStack.length - 1];

  const loadDriveFolder = async (
    activeToken: string,
    folderId?: string,
    folderName = 'My Drive'
  ) => {
    setDriveLoading(true);
    setDriveError(null);
    setDriveActivationUrl(null);
    setDriveNeedsReauth(false);
    try {
      const res = await listDriveFolderMedia(activeToken, folderId, folderName);
      setDriveFolders(res.folders);
      setDriveTracks(res.tracks);
      setDriveVideos(res.videos);
    } catch (err) {
      if (err instanceof DriveApiError) {
        setDriveError(err.message);
        setDriveActivationUrl(err.activationUrl || null);
        setDriveNeedsReauth(
          err.reason === 'insufficientPermissions' || err.reason === 'unauthorized'
        );
      } else {
        setDriveError(err instanceof Error ? err.message : 'Unable to read Google Drive.');
      }
    } finally {
      setDriveLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'gdrive' && driveToken) {
      void loadDriveFolder(driveToken, currentDriveFolder?.id, currentDriveFolder?.name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeTab, driveToken]);

  if (!isOpen) return null;

  const handleSubmitRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoInput.trim()) return;
    await onConnectRepo({
      repoInput: repoInput.trim(),
      branch: branch.trim(),
      folder: folder.trim(),
      token: token.trim(),
    });
  };

  const handleDirectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directUrl.trim()) return;
    onAddDirectAudioUrl(directUrl.trim(), directTitle.trim() || undefined);
    setDirectUrl('');
    setDirectTitle('');
    onClose();
  };

  const handleGoogleLoginClick = async () => {
    setDriveError(null);
    setDriveActivationUrl(null);
    setDriveNeedsReauth(false);
    setDriveLoading(true);
    try {
      setDriveStack([{ name: 'My Drive' }]);
      await onDriveSignIn();
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setDriveLoading(false);
    }
  };

  const handleOpenDriveSubfolder = async (sub: DriveFolderItem) => {
    if (!driveToken) return;
    setDriveStack((prev) => [...prev, { id: sub.id, name: sub.name }]);
    await loadDriveFolder(driveToken, sub.id, sub.name);
  };

  const handleDriveBack = async () => {
    if (!driveToken || driveStack.length <= 1) return;
    const nextStack = driveStack.slice(0, -1);
    const parent = nextStack[nextStack.length - 1];
    setDriveStack(nextStack);
    await loadDriveFolder(driveToken, parent.id, parent.name);
  };

  const handlePickLocalFolderClick = async () => {
    setFolderError(null);
    setFolderStatus(null);
    if (supportsDirectoryPicker()) {
      try {
        const res = await onPickDirectory();
        setFolderStatus(
          `Synced "${res.folderName}" — ${res.trackCount} audio tracks & ${res.videoCount} video loops.`
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFolderError(err instanceof Error ? err.message : 'Could not open folder.');
      }
    } else {
      dirFallbackRef.current?.click();
    }
  };

  const handleRadioSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!radioUrl.trim()) return;
    setRadioLoading(true);
    setRadioError(null);
    try {
      await onAddRadioStream(radioUrl.trim(), radioTitle.trim() || undefined);
      setRadioUrl('');
      setRadioTitle('');
      onClose();
    } catch (err) {
      setRadioError(err instanceof Error ? err.message : 'Failed to load radio stream.');
    } finally {
      setRadioLoading(false);
    }
  };

  const handleCloudSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudUrl.trim()) return;
    setCloudLoading(true);
    setCloudError(null);
    setCloudStatus(null);
    try {
      const res = await onAddCloudStorageUrl(cloudUrl.trim(), cloudTitle.trim() || undefined);
      setCloudStatus(`Added ${res.tracks} track(s) and ${res.videos} video loop(s).`);
      setCloudUrl('');
      setCloudTitle('');
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Unable to load cloud media URL.');
    } finally {
      setCloudLoading(false);
    }
  };

  const tabItems: Array<{
    id: SourceModalTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'github', label: 'GitHub', icon: <SourceIcon source="github" className="h-3.5 w-3.5" /> },
    { id: 'gdrive', label: 'Google Drive', icon: <SourceIcon source="gdrive" className="h-3.5 w-3.5" /> },
    { id: 'folder', label: 'Local Folder', icon: <SourceIcon source="folder" className="h-3.5 w-3.5" /> },
    { id: 'radio', label: 'Radio Live', icon: <SourceIcon source="radio" className="h-3.5 w-3.5" /> },
    {
      id: 'cloud',
      label: 'Dropbox / R2 / S3',
      icon: (
        <span className="inline-flex items-center gap-1">
          <SourceIcon source="cloud" cloudProvider="dropbox" className="h-3.5 w-3.5" />
          <SourceIcon source="cloud" cloudProvider="r2" className="h-3.5 w-3.5" />
        </span>
      ),
    },
    { id: 'direct', label: 'Files & URL', icon: <SourceIcon source="local" className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sources-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="sources-modal-title" className="font-display text-lg font-semibold text-[var(--text)]">
              Music &amp; Video Sources
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Connect GitHub, Google Drive, a local folder, live internet radio, or Dropbox / R2 / S3 links.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close source dialog"
            className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:bg-black/50 hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Icon-Badged Source Tabs */}
        <div
          role="tablist"
          aria-label="Media source integrations"
          className="mt-5 grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1.5 sm:grid-cols-3"
        >
          {tabItems.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--card)] text-[var(--pink)] border border-[var(--border)]'
                    : 'border border-transparent text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. GitHub Repository */}
        {activeTab === 'github' && (
          <div className="mt-5 space-y-6">
            <form onSubmit={handleSubmitRepo} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[var(--text)]/90">
                  GitHub Repository or Folder URL
                </label>
                <input
                  type="text"
                  required
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="username/my-gaming-ost  or  https://github.com/username/repo/tree/main/music"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--text)]/90">
                    Branch (optional)
                  </label>
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="Auto-detect default"
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text)]/90">
                    Subfolder Path (optional)
                  </label>
                  <input
                    type="text"
                    value={folder}
                    onChange={(e) => setFolder(e.target.value)}
                    placeholder="e.g. tracks/boss-themes"
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text)]/90">
                  Personal Access Token (optional, stored only in your browser)
                </label>
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Required only for private repos or higher API limits"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>

              {errorMessage && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {errorMessage}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="flex items-center gap-2 rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                >
                  <FolderGit2 className="h-3.5 w-3.5" />
                  <span>{isSyncing ? 'Scanning Repo...' : 'Load Tracks & Videos'}</span>
                </button>
              </div>
            </form>

            {savedRepos.length > 0 && (
              <div className="border-t border-[var(--border)] pt-4">
                <h3 className="text-xs font-semibold text-[var(--text)]">Connected Repositories</h3>
                <div className="mt-2.5 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                  {savedRepos.map((repo) => (
                    <div
                      key={repo.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <SourceIcon source="github" className="h-4 w-4" />
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs font-medium text-[var(--text)]">
                            {repo.owner}/{repo.repo}
                            {repo.folder ? `/${repo.folder}` : ''}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--muted)] tabular-nums">
                            {repo.branch} · {repo.trackCount} tracks · {repo.videoCount} videos
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRefreshRepo(repo)}
                          disabled={isSyncing}
                          aria-label={`Sync ${repo.label}`}
                          className="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--pink)] cursor-pointer"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveRepo(repo.id)}
                          aria-label={`Remove ${repo.label}`}
                          className="rounded-md p-1.5 text-[var(--muted)] hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. Google Drive Integration */}
        {activeTab === 'gdrive' && (
          <div className="mt-5 space-y-4">
            {!driveToken ? (
              <div className="flex flex-col items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 py-8 text-center">
                <SourceIcon source="gdrive" className="mb-3 h-9 w-9" />
                <h3 className="text-sm font-semibold text-[var(--text)]">
                  Stream Music &amp; Loops from Google Drive
                </h3>
                <p className="mt-1 max-w-md text-xs text-[var(--muted)]">
                  Sign in with Google to browse your Drive folders and stream MP3, FLAC, WAV, or looping MP4/WebM videos directly into KageDeck.
                </p>

                <button
                  type="button"
                  onClick={() => void handleGoogleLoginClick()}
                  disabled={driveLoading}
                  className="mt-5 inline-flex items-center gap-3 rounded-lg border border-[#747775] bg-white px-4 py-2.5 text-sm font-medium text-[#1F1F1F] transition-colors hover:bg-[#F8F9FA] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                >
                  <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  <span>{driveLoading ? 'Connecting...' : 'Sign in with Google'}</span>
                </button>

                {driveError && (
                  <p className="mt-3 text-xs text-red-400">{driveError}</p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SourceIcon source="gdrive" className="h-4 w-4" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[var(--text)]">
                        {driveUser?.displayName || driveUser?.email || 'Google Drive Connected'}
                      </p>
                      <p className="truncate text-[11px] text-[var(--muted)]">
                        Folder: {driveStack.map((s) => s.name).join(' / ')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void loadDriveFolder(driveToken, currentDriveFolder?.id, currentDriveFolder?.name)
                      }
                      disabled={driveLoading}
                      className="rounded-md border border-[var(--border)] p-1.5 text-[var(--muted)] hover:text-[var(--pink)] cursor-pointer"
                      title="Refresh Google Drive folder"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${driveLoading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDriveSignOut()}
                      className="flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      <LogOut className="h-3 w-3" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>

                {driveError && (
                  <div className="space-y-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs text-red-200">
                    <p>{driveError}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {driveNeedsReauth && (
                        <button
                          type="button"
                          onClick={() => void handleGoogleLoginClick()}
                          className="rounded-md bg-[var(--pink)] px-2.5 py-1 text-[11px] font-semibold text-black hover:bg-[var(--rose)] cursor-pointer"
                        >
                          Re-authorize Google Drive
                        </button>
                      )}
                      {driveActivationUrl && (
                        <a
                          href={driveActivationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-md border border-red-300/40 bg-black/40 px-2.5 py-1 text-[11px] font-medium text-white hover:border-white"
                        >
                          Enable Drive API in Google Cloud
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void loadDriveFolder(
                            driveToken,
                            currentDriveFolder?.id,
                            currentDriveFolder?.name
                          )
                        }
                        className="rounded-md border border-[var(--border)] bg-black/40 px-2.5 py-1 text-[11px] font-medium text-[var(--text)] hover:border-[var(--rose)] cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {driveStack.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void handleDriveBack()}
                        className="flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--text)] hover:border-[var(--rose)] cursor-pointer"
                      >
                        <ArrowLeft className="h-3 w-3" />
                        <span>Back</span>
                      </button>
                    )}
                    <span className="text-xs text-[var(--muted)] tabular-nums">
                      {driveFolders.length} folders · {driveTracks.length} audio · {driveVideos.length} video
                    </span>
                  </div>

                  {(driveTracks.length > 0 || driveVideos.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        onImportDriveMedia(driveTracks, driveVideos);
                        onClose();
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-[var(--pink)] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[var(--rose)] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add All in Folder</span>
                    </button>
                  )}
                </div>

                <div className="max-h-64 divide-y divide-[var(--border)] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                  {driveLoading ? (
                    <div className="p-6 text-center text-xs text-[var(--muted)]">
                      Loading Google Drive files...
                    </div>
                  ) : driveFolders.length === 0 && driveTracks.length === 0 && driveVideos.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--muted)]">
                      No subfolders, audio files, or video loops found here.
                    </div>
                  ) : (
                    <>
                      {driveFolders.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => void handleOpenDriveSubfolder(f)}
                          className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs hover:bg-[var(--card)] cursor-pointer"
                        >
                          <span className="flex min-w-0 items-center gap-2.5 text-[var(--text)]">
                            <Folder className="h-4 w-4 shrink-0 text-[var(--rose)]" />
                            <span className="truncate font-medium">{f.name}</span>
                          </span>
                          <span className="text-[11px] text-[var(--muted)]">Open</span>
                        </button>
                      ))}

                      {driveTracks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <SourceIcon source="gdrive" className="h-3.5 w-3.5" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[var(--text)]">{t.title}</p>
                              <p className="font-mono text-[10px] text-[var(--muted)]">Audio · {t.format}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onImportDriveMedia([t], [])}
                            className="rounded-md border border-[var(--border)] px-2.5 py-1 text-[11px] font-medium text-[var(--pink)] hover:border-[var(--rose)] cursor-pointer"
                          >
                            Queue
                          </button>
                        </div>
                      ))}

                      {driveVideos.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <SourceIcon source="gdrive" className="h-3.5 w-3.5" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[var(--text)]">{v.title}</p>
                              <p className="font-mono text-[10px] text-[var(--rose)]">Video Loop · {v.format}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onImportDriveMedia([], [v])}
                            className="rounded-md border border-[var(--border)] px-2.5 py-1 text-[11px] font-medium text-[var(--pink)] hover:border-[var(--rose)] cursor-pointer"
                          >
                            Use Loop
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. Local Folder Sync */}
        {activeTab === 'folder' && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-col items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 py-8 text-center">
              <SourceIcon source="folder" className="mb-3 h-9 w-9" />
              <h3 className="text-sm font-semibold text-[var(--text)]">
                Sync a Local Music &amp; Video Folder
              </h3>
              <p className="mt-1 max-w-md text-xs text-[var(--muted)]">
                Pick any folder on your computer or phone to load all nested audio tracks and looping MP4/WebM clips instantly without uploading them anywhere.
              </p>

              <button
                type="button"
                onClick={() => void handlePickLocalFolderClick()}
                className="mt-5 flex items-center gap-2 rounded-lg bg-[var(--pink)] px-4 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-[var(--rose)] cursor-pointer"
              >
                <FolderSync className="h-4 w-4" />
                <span>Choose Local Folder</span>
              </button>

              <input
                ref={dirFallbackRef}
                type="file"
                multiple
                webkitdirectory=""
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    const res = onPickDirectoryFallback(e.target.files);
                    setFolderStatus(
                      `Synced "${res.folderName}" — ${res.trackCount} audio tracks & ${res.videoCount} video loops.`
                    );
                  }
                  e.target.value = '';
                }}
              />

              {folderStatus && (
                <p className="mt-3 text-xs text-[var(--pink)]">{folderStatus}</p>
              )}
              {folderError && (
                <p className="mt-3 text-xs text-red-400">{folderError}</p>
              )}
            </div>
          </div>
        )}

        {/* 4. Internet Radio / Live Streams */}
        {activeTab === 'radio' && (
          <div className="mt-5 space-y-5">
            <div>
              <h3 className="text-xs font-semibold text-[var(--text)]">
                Live Focus &amp; Gaming Radio Stations
              </h3>
              <div className="mt-2.5 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                {PRESET_RADIO_STATIONS.map((station) => (
                  <div
                    key={station.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <SourceIcon source="radio" className="h-4 w-4" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--text)]">
                          {station.title}
                        </p>
                        <p className="truncate text-[11px] text-[var(--muted)]">
                          {station.genre} · {station.format}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void onAddRadioStream(station.url, station.title).then(() => onClose());
                      }}
                      className="rounded-lg bg-[var(--pink)] px-3 py-1.5 text-xs font-semibold text-black hover:bg-[var(--rose)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Tune In
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleRadioSubmit} className="space-y-3 border-t border-[var(--border)] pt-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text)]/90">
                  Custom Stream URL (MP3, AAC, OGG, M3U, PLS, or HLS .m3u8)
                </label>
                <input
                  type="url"
                  required
                  value={radioUrl}
                  onChange={(e) => setRadioUrl(e.target.value)}
                  placeholder="https://stream.example.com/lofi.m3u8  or  https://icecast.example.com/live.mp3"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text)]/90">
                  Station Name (optional)
                </label>
                <input
                  type="text"
                  value={radioTitle}
                  onChange={(e) => setRadioTitle(e.target.value)}
                  placeholder="Nightride Synth FM"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              {radioError && <p className="text-xs text-red-400">{radioError}</p>}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={radioLoading}
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>{radioLoading ? 'Connecting...' : 'Add & Play Stream'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 5. Dropbox & Cloud Object Storage (R2 / S3) */}
        {activeTab === 'cloud' && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs text-[var(--muted)]">
              <SourceIcon source="cloud" cloudProvider="dropbox" className="h-4 w-4" />
              <SourceIcon source="cloud" cloudProvider="r2" className="h-4 w-4" />
              <span>
                Supports shared <strong className="text-[var(--text)]">Dropbox</strong> links (auto-converted for streaming) and public <strong className="text-[var(--text)]">Cloudflare R2 / Amazon S3</strong> file or bucket URLs.
              </span>
            </div>

            <form onSubmit={handleCloudSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text)]/90">
                  Dropbox Share Link, R2/S3 File URL, or Public S3/R2 Bucket URL
                </label>
                <input
                  type="url"
                  required
                  value={cloudUrl}
                  onChange={(e) => setCloudUrl(e.target.value)}
                  placeholder="https://www.dropbox.com/s/.../theme.mp3?dl=0  or  https://pub-xxx.r2.dev/loop.mp4"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text)]/90">
                  Label (optional, for single files)
                </label>
                <input
                  type="text"
                  value={cloudTitle}
                  onChange={(e) => setCloudTitle(e.target.value)}
                  placeholder="Arcade Rain Loop / Boss OST"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>

              {cloudError && <p className="text-xs text-red-400">{cloudError}</p>}
              {cloudStatus && <p className="text-xs text-[var(--pink)]">{cloudStatus}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={cloudLoading}
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] disabled:opacity-60 cursor-pointer"
                >
                  <SourceIcon source="cloud" cloudProvider="r2" className="h-3.5 w-3.5" />
                  <span>{cloudLoading ? 'Loading...' : 'Add Cloud Media'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 6. Direct URL or Local Files */}
        {activeTab === 'direct' && (
          <div className="mt-5 space-y-5">
            <form onSubmit={handleDirectSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text)]/90">
                  Direct Raw GitHub Audio Link or MP3/OGG/FLAC URL
                </label>
                <input
                  type="url"
                  required
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  placeholder="https://raw.githubusercontent.com/user/repo/main/boss_theme.mp3"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text)]/90">
                  Track Title (optional)
                </label>
                <input
                  type="text"
                  value={directTitle}
                  onChange={(e) => setDirectTitle(e.target.value)}
                  placeholder="My Boss Theme"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--rose)] focus:outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black hover:bg-[var(--rose)] cursor-pointer"
                >
                  Add Audio Track
                </button>
              </div>
            </form>

            <div className="border-t border-[var(--border)] pt-4">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg)] px-4 py-6 text-center transition-colors hover:border-[var(--rose)]">
                <Upload className="mb-2 h-5 w-5 text-[var(--rose)]" />
                <span className="text-xs font-medium text-[var(--text)]">
                  Select local audio, video, or GIF files to add
                </span>
                <span className="mt-1 text-[11px] text-[var(--muted)]">
                  MP3, WAV, OGG, FLAC, M4A, MP4, WebM, and animated GIF supported directly in browser
                </span>
                <input
                  type="file"
                  multiple
                  accept="audio/*,video/*,image/gif,.gif"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onUploadLocalAudioFiles(e.target.files);
                      onClose();
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
