import type { ReactNode } from 'react';
import { cn } from './cn';

export interface Step {
  key: string;
  title: ReactNode;
  detail?: ReactNode;
  done: boolean;
}

/** A sequence a person works through. The number turns into a tick when a step is done. */
export function Steps({ steps, className }: { steps: Step[]; className?: string }) {
  return (
    <ol className={cn('space-y-3', className)}>
      {steps.map((step, index) => (
        <li key={step.key} className="panel flex items-start gap-4 p-4">
          <span
            aria-hidden="true"
            className={cn(
              'grid size-10 shrink-0 place-items-center rounded-full font-display text-xl font-bold',
              step.done ? 'bg-tea text-white' : 'bg-sapphire-soft text-sapphire-deep',
            )}
          >
            {step.done ? '✓' : index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <div className="text-lg font-semibold">{step.title}</div>
              <span
                className={cn('text-sm font-semibold', step.done ? 'text-tea' : 'text-ink-soft')}
              >
                {step.done ? 'Done' : 'To do'}
              </span>
            </div>
            {step.detail && <div className="text-ink-soft">{step.detail}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
