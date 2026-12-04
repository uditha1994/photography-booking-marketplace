import { cn } from './cn';

const tones = {
  neutral: 'bg-sapphire-soft text-night',
  waiting: 'bg-lotus text-night',
  done: 'bg-tea text-white',
  stopped: 'bg-alert text-white',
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
