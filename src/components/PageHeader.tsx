import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  titleId?: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  titleId,
  description,
  eyebrow,
  actions,
}: PageHeaderProps) {
  return (
    <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="nook-type-caption font-semibold uppercase tracking-[0.18em] text-[var(--pink)]">
            {eyebrow}
          </p>
        )}
        <h1
          id={titleId}
          className={`${eyebrow ? 'mt-2' : ''} font-display text-3xl font-light tracking-tight sm:text-4xl`}
        >
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--muted)] sm:text-base">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}
