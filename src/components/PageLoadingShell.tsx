interface PageLoadingShellProps {
  label: string;
  description?: string;
  variant?: 'page' | 'content' | 'modal';
}

const shimmer = 'animate-pulse rounded-lg border border-[var(--border)] bg-[var(--bg)]/70';

export function PageLoadingShell({
  label,
  description,
  variant = 'page',
}: PageLoadingShellProps) {
  if (variant === 'modal') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="nook-modal-surface flex w-full max-w-md items-center gap-3 rounded-xl border p-5"
      >
        <div aria-hidden="true" className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-[var(--pink)]/20" />
        <div className="min-w-0">
          <p className="font-medium text-[var(--text)]">{label}</p>
          {description && <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>}
        </div>
      </div>
    );
  }

  const isPage = variant === 'page';

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        isPage
          ? 'mx-auto w-full max-w-[1440px] px-3 pt-6 sm:px-6 sm:pt-8'
          : 'w-full'
      }
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <p className="nook-type-caption font-semibold uppercase tracking-[0.18em] text-[var(--pink)]">
            Nook
          </p>
          <p className="mt-1 font-display text-2xl font-medium tracking-tight text-[var(--text)]">{label}</p>
          {description && <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>}
        </div>
        <div aria-hidden="true" className={`${shimmer} hidden h-9 w-24 sm:block`} />
      </div>

      <div aria-hidden="true" className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className={`${shimmer} h-24`} />
          <div className={`${shimmer} h-24`} />
          <div className={`${shimmer} h-24`} />
        </div>
        <div className={`${shimmer} h-12 w-full`} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className={`${shimmer} h-36`} />
          <div className={`${shimmer} h-36`} />
          <div className={`${shimmer} h-36`} />
          <div className={`${shimmer} h-36`} />
        </div>
      </div>
    </div>
  );
}
