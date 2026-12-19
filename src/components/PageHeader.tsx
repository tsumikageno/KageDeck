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
    <header className="mb-5 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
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
      {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div>}
    </header>
  );
}
