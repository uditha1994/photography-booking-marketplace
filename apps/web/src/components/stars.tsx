import { cn } from '@pbm/ui';

/** Stars as a picture. The number is always written beside it or read out instead. */
export function Stars({ rating, className }: { rating: number; className?: string }) {
  const filled = Math.round(rating);
  return (
    <span className={cn('inline-flex tracking-tight', className)} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((step) => (
        <span key={step} className={step <= filled ? 'text-accent-deep' : 'text-line'}>
          ★
        </span>
      ))}
    </span>
  );
}
