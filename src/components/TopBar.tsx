interface TopBarProps {
  onNavigate: (target: 'stage' | 'library' | 'loops' | 'shortcuts') => void;
  onOpenConnect: () => void;
}

export function TopBar({ onNavigate, onOpenConnect }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-3 py-2.5 sm:px-6 sm:py-3.5">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#stage"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('stage');
          }}
          className="font-display text-lg font-bold tracking-tight text-[var(--text)] whitespace-nowrap shrink-0"
        >
          KageDeck
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--muted)]"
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
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenConnect}
            className="rounded-lg bg-[var(--pink)] px-4 py-2 text-xs font-semibold text-black transition-colors duration-150 hover:bg-[var(--rose)] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Connect GitHub
          </button>
        </div>
      </div>
    </header>
  );
}
