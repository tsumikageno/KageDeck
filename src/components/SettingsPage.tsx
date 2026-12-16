import { useState } from 'react';
import { ArrowRight, Keyboard, RotateCcw, Scale, ShieldCheck, Trash2 } from 'lucide-react';
import type { AudioTrack, LocalMediaPlaceholder, VideoLoopItem } from '../types/media';
import { LibraryBackupControls } from './LibraryBackupControls';
import { PageHeader } from './PageHeader';

interface SettingsPageProps {
  onOpenShortcuts: () => void;
  tracks: AudioTrack[];
  favoriteIds: Set<string>;
  pinnedVideos: VideoLoopItem[];
  localPlaceholders: LocalMediaPlaceholder[];
  onImportLibraryBackup: (
    items: VideoLoopItem[],
    favoriteTracks: AudioTrack[],
    favoriteIds: string[],
    localPlaceholders?: LocalMediaPlaceholder[]
  ) => void;
  onResetPreferences: () => void;
  onDeleteLocalData: () => Promise<void>;
}

export function SettingsPage({
  onOpenShortcuts,
  tracks,
  favoriteIds,
  pinnedVideos,
  localPlaceholders,
  onImportLibraryBackup,
  onResetPreferences,
  onDeleteLocalData,
}: SettingsPageProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const handleResetPreferences = () => {
    if (window.confirm('Reset playback and stage preferences to their defaults? Your saved library will not be changed.')) {
      onResetPreferences();
    }
  };

  const handleDeleteLocalData = async () => {
    if (!window.confirm('Delete all saved Nook data in this browser, including your saved library, source lists, local video copies, and offline downloads? Original files and cloud account data will not be deleted.')) {
      return;
    }
    setDeleteError('');
    setIsDeleting(true);
    try {
      await onDeleteLocalData();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Could not delete local Nook data.');
      setIsDeleting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 pt-6 sm:px-6 sm:pt-8">
      <PageHeader eyebrow="Manage your Nook experience" title="Settings" />

      <section aria-labelledby="settings-data-title" className="mb-10">
        <h2 id="settings-data-title" className="mb-4 text-sm font-semibold text-[var(--muted)]">
          Local data
        </h2>
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h3 className="font-medium text-[var(--text)]">Back up or import your library</h3>
            <p className="mt-1 mb-4 text-sm leading-5 text-[var(--muted)]">
              Save or restore favorites, Watch Later pins, and local-file re-link details. Media files themselves are not included.
            </p>
            <LibraryBackupControls
              tracks={tracks}
              favoriteIds={favoriteIds}
              pinnedVideos={pinnedVideos}
              localPlaceholders={localPlaceholders}
              onImportLibraryBackup={onImportLibraryBackup}
              expanded
            />
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h3 className="font-medium text-[var(--text)]">Reset preferences</h3>
            <p className="mt-1 mb-4 text-sm leading-5 text-[var(--muted)]">
              Restore playback and stage controls to their default settings without changing your saved library.
            </p>
            <button
              type="button"
              onClick={handleResetPreferences}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--rose)]/60 hover:text-[var(--pink)] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Reset preferences
            </button>
          </div>

          <div className="rounded-xl border border-red-500/30 bg-[var(--surface)] p-5">
            <h3 className="font-medium text-[var(--text)]">Delete local Nook data</h3>
            <p className="mt-1 mb-4 text-sm leading-5 text-[var(--muted)]">
              Remove saved settings, library items, source lists, local video copies, and offline downloads from this browser. Nook will disconnect from Google Drive; original files and cloud account data are not deleted.
            </p>
            <button
              type="button"
              onClick={() => void handleDeleteLocalData()}
              disabled={isDeleting}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/20 disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              {isDeleting ? 'Deleting local data…' : 'Delete local data'}
            </button>
            {deleteError && (
              <p role="alert" className="mt-3 text-sm text-red-300">{deleteError}</p>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="settings-links-title">
        <h2 id="settings-links-title" className="mb-4 text-sm font-semibold text-[var(--muted)]">
          Help &amp; legal
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <a
            href="/privacy"
            className="group flex min-h-28 items-start gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--pink)]"
          >
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pink)]" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-[var(--text)]">Privacy Policy</span>
              <span className="mt-1 block text-sm leading-5 text-[var(--muted)]">
                Learn how Nook handles your data.
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--faint)] transition-colors group-hover:text-[var(--pink)]" />
          </a>

          <a
            href="/terms"
            className="group flex min-h-28 items-start gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--pink)]"
          >
            <Scale className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pink)]" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-[var(--text)]">Terms of Service</span>
              <span className="mt-1 block text-sm leading-5 text-[var(--muted)]">
                Review the terms for using Nook.
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--faint)] transition-colors group-hover:text-[var(--pink)]" />
          </a>

          <button
            type="button"
            onClick={onOpenShortcuts}
            className="group flex min-h-28 items-start gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 text-left transition-colors hover:border-[var(--pink)]"
          >
            <Keyboard className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pink)]" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-[var(--text)]">Keyboard shortcuts</span>
              <span className="mt-1 block text-sm leading-5 text-[var(--muted)]">
                View the available playback and stage shortcuts.
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--faint)] transition-colors group-hover:text-[var(--pink)]" />
          </button>
        </div>
      </section>
    </div>
  );
}
