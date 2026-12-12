import { SourceIcon } from './SourceIcon';

interface TopBarProps {
  onNavigate: (target: 'stage' | 'library' | 'loops' | 'shortcuts') => void;
  onOpenConnect: () => void;
  driveReconnectNeeded?: boolean;
  driveReconnecting?: boolean;
  onReconnectDrive?: () => void;
}

export function TopBar({
  onNavigate,
  onOpenConnect,
  driveReconnectNeeded = false,
  driveReconnecting = false,
  onReconnectDrive,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-3 py-2.5 sm:px-6 sm:py-3.5">
        {/* Brand mark */}
        <a
          href="#stage"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('stage');
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
        >
          <span className="text-2xl leading-none text-[var(--pink)]">影</span>
          <div className="leading-tight">
            <div className="font-display text-lg font-medium tracking-tight text-[var(--text)] group-hover:text-[var(--pink)] transition-colors">
              KageDeck
            </div>
            <div className="text-[10px] tracking-[0.2em] text-[var(--muted)] uppercase">
              Shadow Audio
            </div>
          </div>
        </a>

        {/* Primary nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-[11px] font-medium tracking-wide text-[var(--muted)]"
        >
          <button
            type="button"
            onClick={() => onNavigate('stage')}
            className="hover:text-[var(--text)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Stage
          </button>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="hover:text-[var(--text)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Library
          </button>
          <button
            type="button"
            onClick={() => onNavigate('loops')}
            className="hover:text-[var(--text)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Visual Loops
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shortcuts')}
            className="hover:text-[var(--text)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Shortcuts
          </button>
          <a
            href="https://kagenotsumi.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Visit Kage no Tsumi story site"
            className="hover:text-[var(--pink)] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Kage no Tsumi ↗
          </a>
        </nav>

        {/* Primary actions */}
        <div className="flex items-center gap-2 shrink-0">
          {driveReconnectNeeded && onReconnectDrive && (
            <button
              type="button"
              onClick={onReconnectDrive}
              disabled={driveReconnecting}
              title="Reconnect Google Drive after page reload"
              className="flex items-center gap-1.5 rounded-none border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--pink)] transition-colors duration-150 hover:border-[var(--pink)] hover:text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SourceIcon source="gdrive" className="h-3.5 w-3.5" />
              <span>{driveReconnecting ? 'Reconnecting...' : 'Reconnect Drive'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenConnect}
            className="rounded-none bg-[var(--pink)] px-4 py-2 text-xs font-bold tracking-wide text-black transition-colors duration-150 hover:bg-white active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Add Sources
          </button>
        </div>
      </div>
    </header>
  );
}
