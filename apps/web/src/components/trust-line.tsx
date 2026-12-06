import type { RatingBrief } from '@pbm/shared';
import { Stars } from './stars';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** What past clients said, in one line: stars, how many reviews, and work completed. */
export function TrustLine({
  rating,
  completedBookings,
}: {
  rating: RatingBrief;
  completedBookings: number;
}) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {rating.average !== null ? (
        <span className="inline-flex items-center gap-1.5">
          <Stars rating={rating.average} />
          <span>
            <span className="font-semibold">{rating.average.toFixed(1)}</span>
            <span className="sr-only"> out of 5</span> from{' '}
            {plural(rating.count, 'review', 'reviews')}
          </span>
        </span>
      ) : (
        <span className="text-ink-soft">No reviews yet</span>
      )}
      {completedBookings > 0 && (
        <span className="text-ink-soft">
          {plural(completedBookings, 'booking', 'bookings')} completed here
        </span>
      )}
    </p>
  );
}
