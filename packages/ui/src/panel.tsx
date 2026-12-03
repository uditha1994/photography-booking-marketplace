import type { ComponentProps, ReactNode } from 'react';
import { cn } from './cn';

type PanelProps = Omit<ComponentProps<'section'>, 'title'> & { title?: ReactNode };

/** A raised surface. With a title it becomes a labelled region. */
export function Panel({ title, className, children, ...props }: PanelProps) {
  return (
    <section className={cn('panel p-5 sm:p-7', className)} {...props}>
      {title && <h2 className="mb-4 text-2xl">{title}</h2>}
      {children}
    </section>
  );
}
