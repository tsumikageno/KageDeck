import { useRef } from 'react';
import { X } from 'lucide-react';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'Space', desc: 'Play or pause current track' },
  { key: 'N / →', desc: 'Skip to next track in queue' },
  { key: 'P / ←', desc: 'Return to previous track' },
  { key: 'T', desc: 'Toggle Theater mode (wide stage)' },
  { key: 'F', desc: 'Toggle Fullscreen stage' },
  { key: 'M', desc: 'Mute or unmute audio' },
  { key: 'S', desc: 'Toggle shuffle playback' },
  { key: 'L', desc: 'Cycle loop mode (All / One / Off)' },
  { key: 'B', desc: 'Toggle warm bass boost' },
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocusTrap(isOpen, dialogRef, onClose);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="shortcuts-modal-title" className="font-display text-base font-semibold text-[var(--text)]">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-black/50 hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-[var(--border)]">
          {SHORTCUTS.map((item) => (
            <div key={item.key} className="flex items-center justify-between py-2.5 text-xs">
              <span className="text-[var(--text)]/90">{item.desc}</span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--pink)]">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>

        <p className="mt-4 text-[11px] text-[var(--muted)]">
          Tip: Push your MP3, FLAC, OGG, or looping MP4 files to any GitHub repository and connect
          it via <span className="text-[var(--text)]">All Sources</span> or{' '}
          <span className="text-[var(--text)]">Integrations</span>. Your tracks and video
          preferences stay saved in this browser.
        </p>
      </div>
    </div>
  );
}
