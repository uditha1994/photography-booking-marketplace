import type { ReactNode } from 'react';
import { cn } from './cn';
import { Tilt } from './tilt';

/** Content on the front print of a small stack that fans out in depth. */
export function PrintStack({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('ui-prints', className)}>
      <Tilt className="rounded-hero">
        <span className="ui-print ui-print-back" aria-hidden="true" />
        <span className="ui-print ui-print-back" aria-hidden="true" />
        <span className="ui-print ui-print-back" aria-hidden="true" />
        <div className="ui-print ui-develop relative bg-surface text-ink">{children}</div>
      </Tilt>
    </div>
  );
}
