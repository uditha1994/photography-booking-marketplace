import { cn } from './cn';

/** Six blades of a lens aperture, drawn as one path each around the centre. */
export function ApertureMark({ className }: { className?: string }) {
  const blades = Array.from({ length: 6 }, (_, index) => index * 60);
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true" className={cn('chaya-aperture', className)}>
      <circle r="48" fill="currentColor" opacity="0.12" />
      {blades.map((angle, index) => (
        <path
          key={angle}
          d="M0 -44 L32 -18 L10 -6 Z"
          transform={`rotate(${angle})`}
          fill={index % 2 === 0 ? 'var(--color-sapphire)' : 'var(--color-padparadscha)'}
        />
      ))}
      <circle r="9" fill="currentColor" />
    </svg>
  );
}

export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <ApertureMark className="size-8" />
      <span className="font-display text-3xl font-bold leading-none tracking-tight">{name}</span>
    </span>
  );
}
