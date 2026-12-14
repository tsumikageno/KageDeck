import { ArrowRight, Keyboard, Scale, ShieldCheck } from 'lucide-react';
import { PageHeader } from './PageHeader';

interface SettingsPageProps {
  onOpenShortcuts: () => void;
}

export function SettingsPage({ onOpenShortcuts }: SettingsPageProps) {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 pt-6 sm:px-6 sm:pt-8">
      <PageHeader eyebrow="Manage your Nook experience" title="Settings" />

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
