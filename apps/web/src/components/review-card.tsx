import type { ReviewView } from '@pbm/shared';
import { day } from '@/lib/dates';
import { Stars } from './stars';

const monthName = (yearMonth: string) =>
  new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${yearMonth}-01T00:00:00Z`),
  );

/** One review with the vendor's answer under it. */
export function ReviewCard({ review, vendorName }: { review: ReviewView; vendorName: string }) {
  return (
    <article className="space-y-3">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-lg">
          <Stars rating={review.rating} />
          <span className="sr-only">{review.rating} out of 5</span>
        </span>
        <span className="font-semibold">{review.author}</span>
        <span className="text-sm text-ink-soft">
          {review.packageTitle}, {monthName(review.eventMonth)}
        </span>
      </header>
      {review.comment && <p className="max-w-prose whitespace-pre-line">{review.comment}</p>}
      {review.reply && (
        <div className="ml-4 max-w-prose border-l-4 border-line pl-4">
          <p className="text-sm font-semibold">
            {vendorName} answered on {day(review.reply.at)}
          </p>
          <p className="whitespace-pre-line text-ink-soft">{review.reply.body}</p>
        </div>
      )}
    </article>
  );
}
