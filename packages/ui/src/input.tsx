import type { ComponentProps } from 'react';
import { cn } from './cn';

/** The look of every field, for elements that have no component of their own. */
export const controlClass =
  'min-h-11 w-full rounded-control border border-line bg-surface px-3 text-base text-ink shadow-[inset_0_1px_2px_rgb(14_21_70/0.06)] transition-colors hover:border-ink-soft';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(controlClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(controlClass, 'py-2', className)} {...props} />;
}
