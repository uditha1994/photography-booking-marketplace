import type { CSSProperties } from 'react';
import { cn } from './cn';

/** Each corner of the frame and the way it moves when focus locks. */
const corners = [
  { d: 'M4 13V4h9', lock: '2px 2px' },
  { d: 'M27 4h9v9', lock: '-2px 2px' },
  { d: 'M36 27v9h-9', lock: '-2px -2px' },
  { d: 'M13 36H4v-9', lock: '2px -2px' },
];

/** A camera viewfinder: four corner brackets around a safelight-red dot. */
export function ViewfinderMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      {corners.map((corner) => (
        <path
          key={corner.d}
          d={corner.d}
          className="ui-viewfinder-corner"
          style={{ '--lock': corner.lock } as CSSProperties}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="square"
        />
      ))}
      <circle cx="20" cy="20" r="5" fill="var(--signal)" />
    </svg>
  );
}

export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <ViewfinderMark className="size-8" />
      <span className="font-display text-3xl font-bold leading-none tracking-tight">{name}</span>
    </span>
  );
}
