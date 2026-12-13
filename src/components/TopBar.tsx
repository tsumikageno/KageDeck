import { useEffect, useRef, useState } from 'react';
import { Archive, AudioLines, ChevronDown, Film, Library, Plug, Radio, Tv, Keyboard, Menu, X } from 'lucide-react';
import { SourceIcon } from './SourceIcon';

export type NavTarget = 'stage' | 'library' | 'loops' | 'shortcuts' | 'radio' | 'tv' | 'archive' | 'integrations';
interface TopBarProps {
  onNavigate: (target: NavTarget) => void;
  activeTarget?: NavTarget | null;
  driveReconnectNeeded?: boolean;
  driveReconnecting?: boolean;
  onReconnectDrive?: () => void;
}
const links = [
  { id: 'stage' as const, label: 'Stage', icon: AudioLines },
  { id: 'library' as const, label: 'Library', icon: Library },
  { id: 'radio' as const, label: 'Live Radio', icon: Radio },
  { id: 'tv' as const, label: 'Live TV', icon: Tv },
  { id: 'archive' as const, label: 'Archive', icon: Archive },
  { id: 'loops' as const, label: 'Visual Loops', icon: Film },
];
export function TopBar({ onNavigate, activeTarget = null, driveReconnectNeeded = false, driveReconnecting = false, onReconnectDrive }: TopBarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const go = (target: NavTarget) => { setMoreOpen(false); onNavigate(target); };
  const moreActive = activeTarget === 'archive' || activeTarget === 'loops' || activeTarget === 'integrations';

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && e.target instanceof Node && !headerRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [moreOpen]);

  return <>
    <header ref={headerRef} className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-3 py-2.5 sm:px-5 sm:py-3">
        <a href="#stage" onClick={e => { e.preventDefault(); go('stage'); }} className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap">
          <span className="text-2xl leading-none text-[var(--pink)]">影</span>
          <span className="leading-tight"><span className="block font-display text-lg font-medium tracking-tight text-[var(--text)] group-hover:text-[var(--pink)]">NOOK</span><span className="block text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">NO CAP. JUST CARRY.</span></span>
        </a>
        <nav aria-label="Primary navigation" className="hidden items-center gap-4 text-[11px] font-medium tracking-wide text-[var(--muted)] xl:flex 2xl:gap-5">
          {links.map(({id,label}) => {
            const isActive = activeTarget === id;
            return <button key={id} type="button" onClick={() => go(id)} aria-current={isActive ? 'page' : undefined} className={`relative whitespace-nowrap pb-0.5 transition-colors cursor-pointer ${isActive ? 'text-[var(--pink)]' : 'hover:text-[var(--pink)]'}`}>{label}{isActive && <span aria-hidden className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[var(--pink)]" />}</button>;
          })}
          <button type="button" onClick={() => go('integrations')} aria-current={activeTarget === 'integrations' ? 'page' : undefined} className={`relative whitespace-nowrap pb-0.5 cursor-pointer ${activeTarget === 'integrations' ? 'text-[var(--pink)]' : 'hover:text-[var(--pink)]'}`}>Integrations{activeTarget === 'integrations' && <span aria-hidden className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[var(--pink)]" />}</button>
          <button type="button" onClick={() => go('shortcuts')} className="whitespace-nowrap hover:text-[var(--pink)] cursor-pointer">Shortcuts</button>
          <a href="https://kagenotsumi.vercel.app/" target="_blank" rel="noopener noreferrer" className="whitespace-nowrap hover:text-[var(--pink)]">Kage no Tsumi ↗</a>
        </nav>
        <nav aria-label="Tablet navigation" className="hidden min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto px-1 text-[11px] font-medium text-[var(--muted)] md:flex xl:hidden">
          {links.map(({id,label,icon:Icon}) => {
            const isActive = activeTarget === id;
            return <button key={id} type="button" onClick={() => go(id)} aria-current={isActive ? 'page' : undefined} className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 cursor-pointer ${isActive ? 'bg-[var(--card)] text-[var(--pink)]' : 'hover:bg-[var(--card)] hover:text-[var(--pink)]'}`}><Icon className="h-4 w-4"/><span>{label}</span></button>;
          })}
          <button type="button" onClick={() => go('integrations')} aria-current={activeTarget === 'integrations' ? 'page' : undefined} className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 cursor-pointer ${activeTarget === 'integrations' ? 'bg-[var(--card)] text-[var(--pink)]' : 'hover:bg-[var(--card)] hover:text-[var(--pink)]'}`}><Plug className="h-4 w-4"/>Integrations</button>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {driveReconnectNeeded && onReconnectDrive && <button type="button" onClick={onReconnectDrive} disabled={driveReconnecting} title="Reconnect Google Drive after page reload" className="hidden items-center gap-1.5 border border-[var(--border)] bg-[var(--card)] px-2.5 py-2 text-xs text-[var(--pink)] disabled:opacity-60 sm:flex cursor-pointer"><SourceIcon source="gdrive" className="h-3.5 w-3.5"/><span>{driveReconnecting ? 'Reconnecting...' : 'Reconnect Drive'}</span></button>}
          <button type="button" aria-label={moreOpen ? 'Close menu' : 'Open menu'} aria-expanded={moreOpen} onClick={() => setMoreOpen(v => !v)} className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted)] hover:text-[var(--pink)] md:hidden cursor-pointer">{moreOpen ? <X className="h-4 w-4"/> : <Menu className="h-4 w-4"/>}</button>
        </div>
      </div>
      {moreOpen && <div className="absolute inset-x-0 top-full z-40 border-b border-[var(--border)] bg-[var(--bg)] p-3 shadow-xl md:hidden"><div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => go('archive')} aria-current={activeTarget === 'archive' ? 'page' : undefined} className={`flex items-center gap-2 rounded-lg border p-3 text-left text-sm cursor-pointer ${activeTarget === 'archive' ? 'border-[var(--pink)] bg-[var(--card)] text-[var(--pink)]' : 'border-[var(--border)]'}`}><Archive className="h-4 w-4 text-[var(--pink)]"/>Archive</button>
        <button type="button" onClick={() => go('loops')} aria-current={activeTarget === 'loops' ? 'page' : undefined} className={`flex items-center gap-2 rounded-lg border p-3 text-left text-sm cursor-pointer ${activeTarget === 'loops' ? 'border-[var(--pink)] bg-[var(--card)] text-[var(--pink)]' : 'border-[var(--border)]'}`}><Film className="h-4 w-4 text-[var(--pink)]"/>Visual Loops</button>
        <button type="button" onClick={() => go('integrations')} aria-current={activeTarget === 'integrations' ? 'page' : undefined} className={`flex items-center gap-2 rounded-lg border p-3 text-left text-sm cursor-pointer ${activeTarget === 'integrations' ? 'border-[var(--pink)] bg-[var(--card)] text-[var(--pink)]' : 'border-[var(--border)]'}`}><Plug className="h-4 w-4 text-[var(--pink)]"/>Integrations</button>
        <button type="button" onClick={() => go('shortcuts')} className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-3 text-left text-sm cursor-pointer"><Keyboard className="h-4 w-4 text-[var(--pink)]"/>Shortcuts</button>
        <a href="https://kagenotsumi.vercel.app/" target="_blank" rel="noopener noreferrer" className="col-span-2 rounded-lg border border-[var(--border)] p-3 text-sm text-[var(--muted)]">Kage no Tsumi ↗</a>
      </div></div>}
    </header>
    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--bg)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 gap-1 px-2 pt-1.5">
        {[{id:'stage' as const,label:'Stage',icon:AudioLines},{id:'library' as const,label:'Library',icon:Library},{id:'radio' as const,label:'Radio',icon:Radio},{id:'tv' as const,label:'Live TV',icon:Tv}].map(({id,label,icon:Icon}) => {
          const isActive = activeTarget === id;
          return <button key={id} type="button" onClick={() => go(id)} aria-current={isActive ? 'page' : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[10px] font-medium cursor-pointer ${isActive ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--pink)]'}`}><Icon className="h-[18px] w-[18px]"/>{label}</button>;
        })}
        <button type="button" onClick={() => setMoreOpen(v => !v)} aria-expanded={moreOpen} aria-current={moreActive ? 'page' : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[10px] font-medium cursor-pointer ${moreActive ? 'text-[var(--pink)]' : 'text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--pink)]'}`}><ChevronDown className="h-[18px] w-[18px]"/>More</button>
      </div>
    </nav>
  </>;
}
