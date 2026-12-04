import type { ReactNode } from 'react';

/** The title of a signed-in page, with an optional state and a line under it. */
export function PageHeading({
  title,
  status,
  children,
}: {
  title: string;
  status?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-5xl sm:text-6xl">{title}</h1>
        {status}
      </div>
      {children && <div className="max-w-prose text-lg text-ink-soft">{children}</div>}
    </header>
  );
}
