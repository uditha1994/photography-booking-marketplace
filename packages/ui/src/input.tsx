import type { ComponentProps } from 'react';
import { cn } from './cn';

/** The look of every field, for elements that have no component of their own. */
export const controlClass =
  'min-h-11 w-full rounded-md border border-ink-soft bg-paper px-3 text-base';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(controlClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(controlClass, 'py-2', className)} {...props} />;
}
