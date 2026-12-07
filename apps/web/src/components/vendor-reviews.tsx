import type { VendorReviews as Reviews } from '@pbm/shared';
import { ReviewCard } from './review-card';
import { Stars } from './stars';

/** The reviews section of a profile: how the stars fall, then the latest reviews. */
export function VendorReviews({
  reviews,
  vendorName,
  completedBookings,
}: {
  reviews: Reviews;
  vendorName: string;
  completedBookings: number;
}) {
  const { summary, items } = reviews;
  const most = Math.max(...summary.counts, 1);

  return (
    <section aria-labelledby="reviews" className="space-y-6">
      <h2 id="reviews" className="text-5xl">
        Reviews
      </h2>
      {summary.average === null ? (
        <p className="max-w-prose text-ink-soft">
          No reviews yet. Only clients whose booking with {vendorName} was completed here can write
          one.
        </p>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[18rem_1fr] lg:items-start">
          <div className="panel space-y-4 p-5">
            <p className="flex items-baseline gap-3">
              <span className="font-display text-6xl leading-none">
                {summary.average.toFixed(1)}
              </span>
              <span>
                <Stars rating={summary.average} className="text-xl" />
                <span className="sr-only"> out of 5</span>
                <span className="block text-sm text-ink-soft">
                  from {summary.count} {summary.count === 1 ? 'review' : 'reviews'}
                </span>
              </span>
            </p>
            <table className="w-full text-sm">
              <caption className="sr-only">Reviews by number of stars</caption>
              <tbody>
                {[5, 4, 3, 2, 1].map((stars) => {
                  const count = summary.counts[stars - 1] ?? 0;
                  return (
                    <tr key={stars}>
                      <th scope="row" className="w-16 py-1 pr-2 text-left font-normal">
                        {stars} {stars === 1 ? 'star' : 'stars'}
                      </th>
                      <td className="py-1">
                        <span className="block h-2 rounded-full bg-sunk">
                          <span
                            className="block h-2 rounded-full bg-accent-deep"
                            style={{ width: `${(count / most) * 100}%` }}
                          />
                        </span>
                      </td>
                      <td className="w-8 py-1 pl-2 text-right tabular-nums">{count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="text-sm text-ink-soft">
              {completedBookings} {completedBookings === 1 ? 'booking' : 'bookings'} completed here.
              Every review comes from one of them.
            </p>
          </div>
          <ul className="space-y-8">
            {items.map((review) => (
              <li key={review.id} className="border-b border-line pb-8 last:border-0">
                <ReviewCard review={review} vendorName={vendorName} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
