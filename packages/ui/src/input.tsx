import type { ComponentProps } from 'react';
import { cn } from './cn';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'min-h-11 w-full rounded-md border border-ink-soft bg-paper px-3 text-base',
        className,
      )}
      {...props}
    />
  );
}
