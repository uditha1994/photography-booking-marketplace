import { ViewfinderMark } from '@pbm/ui';
import type { ReactNode } from 'react';

/** Sign-in and sign-up share a layout: the form on a panel beside a dark stage. */
export function AuthFrame({
  title,
  intro,
  children,
}: {
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-8 py-10 lg:grid-cols-[1fr_1fr] lg:items-start">
      <div className="on-stage film-edge hidden min-h-full flex-col justify-between gap-10 rounded-hero p-10 lg:flex">
        <ViewfinderMark className="size-24" />
        <div className="space-y-3">
          <h1 className="text-6xl">{title}</h1>
          <div className="text-ink-soft">{intro}</div>
        </div>
      </div>
      <div className="panel space-y-6 p-6 sm:p-8">
        <div className="space-y-2 lg:hidden">
          <h1 className="text-5xl">{title}</h1>
          <div className="text-ink-soft">{intro}</div>
        </div>
        {children}
      </div>
    </div>
  );
}
