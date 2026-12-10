import { useState } from 'react';
import { FolderGit2, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import type { SavedGitHubRepo } from '../types/media';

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
}: GitHubModalProps) {
  const [activeTab, setActiveTab] = useState<'github' | 'direct'>('github');
  const [repoInput, setRepoInput] = useState('');
  const [branch, setBranch] = useState('');
  const [folder, setFolder] = useState('');
  const [token, setToken] = useState(initialToken);

  const [directUrl, setDirectUrl] = useState('');
  const [directTitle, setDirectTitle] = useState('');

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--card)] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="github-modal-title" className="font-display text-lg font-semibold text-[var(--text)]">
              Music &amp; Video Sources
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Scan any GitHub repository for MP3, FLAC, OGG, WAV, or looping MP4/WebM files.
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

        {/* Mode Switcher */}
        <div className="mt-5 flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('github')}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'github'
                ? 'bg-[var(--card)] text-[var(--pink)]'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            GitHub Repository
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('direct')}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'direct'
                ? 'bg-[var(--card)] text-[var(--pink)]'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            Direct URL or Local Files
          </button>
        </div>

        {activeTab === 'github' ? (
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

            {/* Connected Repositories List */}
            {savedRepos.length > 0 && (
              <div className="border-t border-[var(--border)] pt-4">
                <h3 className="text-xs font-semibold text-[var(--text)]">Connected Repositories</h3>
                <div className="mt-2.5 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                  {savedRepos.map((repo) => (
                    <div
                      key={repo.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs font-medium text-[var(--text)]">
                          {repo.owner}/{repo.repo}
                          {repo.folder ? `/${repo.folder}` : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--muted)] tabular-nums">
                          {repo.branch} · {repo.trackCount} tracks · {repo.videoCount} videos
                        </p>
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
        ) : (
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
                  Select local audio files to queue
                </span>
                <span className="mt-1 text-[11px] text-[var(--muted)]">
                  MP3, WAV, OGG, FLAC, M4A supported directly in browser
                </span>
                <input
                  type="file"
                  multiple
                  accept="audio/*"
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
