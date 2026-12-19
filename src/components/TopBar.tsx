import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  ArrowUpRight,
  Archive,
  AudioLines,
  ChevronDown,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Radio,
  Settings,
  Tv,
  Menu,
  X,
} from 'lucide-react';
import { SourceIcon } from './SourceIcon';

export type NavTarget =
  | 'stage'
  | 'library'
  | 'radio'
  | 'tv'
  | 'archive'
  | 'integrations'
  | 'settings';

interface TopBarProps {
  onNavigate: (target: NavTarget) => void;
  activeTarget?: NavTarget | null;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  driveReconnectNeeded?: boolean;
  driveReconnecting?: boolean;
  onReconnectDrive?: () => void;
}

const sections = [
  {
    label: 'Workspace',
    links: [
      { id: 'stage', label: 'Stage', icon: AudioLines },
      { id: 'library', label: 'Library', icon: Library },
    ],
  },
  {
    label: 'Discover',
    links: [
      { id: 'radio', label: 'Live Radio', icon: Radio },
      { id: 'tv', label: 'Live TV', icon: Tv },
      { id: 'archive', label: 'Archive', icon: Archive },
    ],
  },
  {
    label: 'Manage',
    links: [
      { id: 'integrations', label: 'Integrations', icon: Plug },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
] as const;

export function TopBar({
  onNavigate,
  activeTarget = null,
  sidebarCollapsed,
  onToggleSidebar,
  driveReconnectNeeded = false,
  driveReconnecting = false,
  onReconnectDrive,
}: TopBarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const go = (target: NavTarget) => {
    setMoreOpen(false);
    onNavigate(target);
  };
  const navigateLink = (event: MouseEvent<HTMLAnchorElement>, target: NavTarget) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    go(target);
  };
  const hrefFor = (target: NavTarget) => (target === 'stage' ? '/' : `/${target}`);
  const moreActive =
    activeTarget === 'archive' ||
    activeTarget === 'integrations' ||
    activeTarget === 'settings';

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node)) return;
      if (headerRef.current?.contains(e.target) || mobileNavRef.current?.contains(e.target)) return;
      setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [moreOpen]);

  return (
    <>
      <aside
        id="desktop-sidebar"
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-[var(--border)] bg-[var(--bg)] py-5 transition-[width] duration-200 lg:flex ${
          sidebarCollapsed ? 'w-20 px-2' : 'w-64 px-3'
        }`}
      >
        <div
          className={`group/sidebar-header relative flex shrink-0 items-center ${
            sidebarCollapsed ? 'justify-center gap-1' : 'justify-between gap-2'
          }`}
        >
          <a
            href="/"
            onClick={(e) => navigateLink(e, 'stage')}
            className={`group flex shrink-0 items-center whitespace-nowrap ${
              sidebarCollapsed ? '' : 'gap-2.5 px-2'
            }`}
          >
            <span className="text-2xl leading-none text-[var(--pink)]">影</span>
            <span className={sidebarCollapsed ? 'sr-only' : 'leading-tight'}>
              <span className="block font-display text-lg font-medium tracking-tight text-[var(--text)] group-hover:text-[var(--pink)]">
                NOOK
              </span>
              <span className="block nook-type-caption uppercase tracking-[0.2em] text-[var(--muted)]">
                NO CAP. JUST CARRY.
              </span>
            </span>
          </a>
          <button
            type="button"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
            aria-controls="desktop-sidebar"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={onToggleSidebar}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--card)] hover:text-[var(--pink)] cursor-pointer ${
              sidebarCollapsed
                ? 'absolute inset-0 z-10 h-full w-full rounded-md bg-[var(--bg)]/90 opacity-0 group-hover/sidebar-header:opacity-100 focus-visible:opacity-100'
                : ''
            }`}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {driveReconnectNeeded && onReconnectDrive && (
          <button
            type="button"
            onClick={onReconnectDrive}
            disabled={driveReconnecting}
            title={sidebarCollapsed ? (driveReconnecting ? 'Reconnecting Drive...' : 'Reconnect Drive') : undefined}
            className={`mt-5 flex min-h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs text-[var(--pink)] disabled:opacity-60 cursor-pointer ${
              sidebarCollapsed ? 'justify-center px-0' : 'px-3 text-left'
            }`}
          >
            <SourceIcon source="gdrive" className="h-3.5 w-3.5" />
            <span className={sidebarCollapsed ? 'sr-only' : ''}>
              {driveReconnecting ? 'Reconnecting Drive...' : 'Reconnect Drive'}
            </span>
          </button>
        )}

        <nav
          id="primary-desktop-navigation"
          aria-label="Primary navigation"
          className="mt-8 min-h-0 flex-1 space-y-6 overflow-y-auto"
        >
          {sections.map((section) => (
            <div key={section.label}>
              <p className={sidebarCollapsed ? 'sr-only' : 'px-3 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--faint)]'}>
                {section.label}
              </p>
              <div className="mt-2 space-y-1">
                {section.links.map(({ id, label, icon: Icon }) => {
                  const isActive = activeTarget === id;
                  return (
                    <a
                      key={id}
                      href={hrefFor(id)}
                      onClick={(event) => navigateLink(event, id)}
                      aria-current={isActive ? 'page' : undefined}
                      title={sidebarCollapsed ? label : undefined}
                      className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors cursor-pointer ${
                        sidebarCollapsed ? 'justify-center' : 'text-left'
                      } ${
                        isActive
                          ? 'bg-[var(--card)] text-[var(--pink)]'
                          : 'text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--text)]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className={sidebarCollapsed ? 'sr-only' : ''}>{label}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-5 space-y-1 border-t border-[var(--border)] pt-4">
          <a
            href="https://kagenotsumi.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Kage no Tsumi"
            title={sidebarCollapsed ? 'Kage no Tsumi' : undefined}
            className={`flex min-h-10 items-center rounded-lg text-sm text-[var(--muted)] transition-colors hover:bg-[var(--card)] hover:text-[var(--text)] ${
              sidebarCollapsed ? 'justify-center px-0' : 'px-3'
            }`}
          >
            {sidebarCollapsed ? <ArrowUpRight className="h-4 w-4" /> : 'Kage no Tsumi ↗'}
          </a>
        </div>
      </aside>

      <header
        ref={headerRef}
        className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--bg)]/90 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex items-center justify-between gap-3 px-3 py-2.5 sm:px-5 sm:py-3">
          <a
            href="/"
            onClick={(e) => navigateLink(e, 'stage')}
            className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          >
            <span className="text-2xl leading-none text-[var(--pink)]">影</span>
            <span className="leading-tight">
              <span className="block font-display text-lg font-medium tracking-tight text-[var(--text)] group-hover:text-[var(--pink)]">
                NOOK
              </span>
              <span className="hidden nook-type-caption uppercase tracking-[0.2em] text-[var(--muted)] sm:block">
                NO CAP. JUST CARRY.
              </span>
            </span>
          </a>
          <button
            type="button"
            aria-label={moreOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
            className="nook-control-icon flex items-center justify-center border border-[var(--border)] text-[var(--muted)] hover:text-[var(--pink)] cursor-pointer"
          >
            {moreOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
        {moreOpen && (
          <div className="absolute inset-x-0 top-full z-40 border-b border-[var(--border)] bg-[var(--bg)] p-3 shadow-xl">
            <div className="grid grid-cols-2 gap-2">
              <a
                href={hrefFor('archive')}
                onClick={(event) => navigateLink(event, 'archive')}
                aria-current={activeTarget === 'archive' ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-lg border p-3 text-left text-sm cursor-pointer ${
                  activeTarget === 'archive'
                    ? 'border-[var(--pink)] bg-[var(--card)] text-[var(--pink)]'
                    : 'border-[var(--border)]'
                }`}
              >
                <Archive className="h-4 w-4 text-[var(--pink)]" />
                Archive
              </a>
              <a
                href={hrefFor('integrations')}
                onClick={(event) => navigateLink(event, 'integrations')}
                aria-current={activeTarget === 'integrations' ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-lg border p-3 text-left text-sm cursor-pointer ${
                  activeTarget === 'integrations'
                    ? 'border-[var(--pink)] bg-[var(--card)] text-[var(--pink)]'
                    : 'border-[var(--border)]'
                }`}
              >
                <Plug className="h-4 w-4 text-[var(--pink)]" />
                Integrations
              </a>
              <a
                href={hrefFor('settings')}
                onClick={(event) => navigateLink(event, 'settings')}
                aria-current={activeTarget === 'settings' ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-lg border p-3 text-left text-sm cursor-pointer ${
                  activeTarget === 'settings'
                    ? 'border-[var(--pink)] bg-[var(--card)] text-[var(--pink)]'
                    : 'border-[var(--border)]'
                }`}
              >
                <Settings className="h-4 w-4 text-[var(--pink)]" />
                Settings
              </a>
              <a
                href="https://kagenotsumi.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 rounded-lg border border-[var(--border)] p-3 text-sm text-[var(--muted)]"
              >
                Kage no Tsumi ↗
              </a>
            </div>
          </div>
        )}
      </header>

      <nav
        ref={mobileNavRef}
        aria-label="Mobile navigation"
        className="nook-mobile-navigation fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--bg)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1 px-2 pt-1.5">
          {[
            { id: 'stage' as const, label: 'Stage', icon: AudioLines },
            { id: 'library' as const, label: 'Library', icon: Library },
            { id: 'radio' as const, label: 'Radio', icon: Radio },
            { id: 'tv' as const, label: 'Live TV', icon: Tv },
          ].map(({ id, label, icon: Icon }) => {
            const isActive = activeTarget === id;
            return (
              <a
                key={id}
                href={hrefFor(id)}
                onClick={(event) => navigateLink(event, id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex nook-control-touch flex-col items-center justify-center gap-0.5 rounded-lg px-1 nook-type-caption font-medium cursor-pointer ${
                  isActive
                    ? 'text-[var(--pink)]'
                    : 'text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--pink)]'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                {label}
              </a>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
            aria-current={moreActive ? 'page' : undefined}
            className={`flex nook-control-touch flex-col items-center justify-center gap-0.5 rounded-lg px-1 nook-type-caption font-medium cursor-pointer ${
              moreActive
                ? 'text-[var(--pink)]'
                : 'text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--pink)]'
            }`}
          >
            <ChevronDown className="h-[18px] w-[18px]" />
            More
          </button>
        </div>
      </nav>
    </>
  );
}
