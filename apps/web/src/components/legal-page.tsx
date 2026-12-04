import type { ReactNode } from 'react';

/** A policy page: its title, a notice while the wording is a draft, then the text. */
export function LegalPage({
  title,
  updated,
  draft = true,
  children,
}: {
  title: string;
  /** YYYY-MM-DD the wording last changed. */
  updated: string;
  draft?: boolean;
  children: ReactNode;
}) {
  const on = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${updated}T00:00:00Z`));
  return (
    <article className="max-w-prose space-y-6 py-10">
      <header className="space-y-2">
        <h1 className="text-5xl sm:text-6xl">{title}</h1>
        <p className="text-ink-soft">Last changed {on}.</p>
      </header>
      {draft && (
        <p className="rounded-control bg-accent-soft px-4 py-3">
          This is a working draft. It describes how the site works today and is being reviewed by a
          lawyer before clients can book. The final wording may change.
        </p>
      )}
      <div className="legal space-y-4 [&_h2]:pt-4 [&_h2]:text-3xl [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
    </article>
  );
}
