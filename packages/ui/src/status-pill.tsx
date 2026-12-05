import { cn } from './cn';

const tones = {
  neutral: 'bg-sunk text-ink',
  waiting: 'bg-accent-soft text-ink',
  done: 'bg-tea text-canvas',
  stopped: 'bg-alert text-canvas',
} as const;

export type StatusTone = keyof typeof tones;

export function StatusPill({ tone, children }: { tone: StatusTone; children: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-3 py-0.5 text-sm font-semibold',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}
