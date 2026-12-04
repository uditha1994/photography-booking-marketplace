import { type BookingSummary, formatRupees } from '@pbm/shared';
import Link from 'next/link';
import { longDate, moment } from '@/lib/dates';
import { BookingStatusPill } from './booking-status';

/** Bookings as rows of a contact sheet: the date, who, the package and where it stands. */
export function BookingList({
  items,
  hrefBase,
  side,
}: {
  items: BookingSummary[];
  hrefBase: string;
  side: 'CLIENT' | 'VENDOR';
}) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
      {items.map((item) => (
        <li
          key={item.reference}
          className="relative grid gap-2 p-4 hover:bg-sunk sm:grid-cols-[10rem_1fr_auto] sm:items-center sm:gap-5 sm:p-5"
        >
          <p className="font-display text-2xl font-bold leading-tight">
            {longDate(item.eventDate)}
          </p>
          <div className="min-w-0">
            <p className="text-lg font-semibold">
              <Link
                href={`${hrefBase}/${item.reference}`}
                className="no-underline after:absolute after:inset-0"
              >
                {side === 'CLIENT' ? item.vendor.displayName : item.clientName}
              </Link>
            </p>
            <p className="text-ink-soft">
              {item.packageTitle}, {formatRupees(item.totalCents)}. {item.reference}
            </p>
            {item.status === 'REQUESTED' && (
              <p className="text-sm text-ink-soft">Answer due by {moment(item.expiresAt)}</p>
            )}
            {item.status === 'ACCEPTED' && item.depositSubmitted && (
              <p className="text-sm text-ink-soft">
                {side === 'VENDOR' ? 'Deposit slip to check' : 'Slip sent, waiting for a check'}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            <BookingStatusPill status={item.status} />
            {item.unreadMessages > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-signal px-3 py-0.5 text-sm font-semibold text-canvas">
                {item.unreadMessages === 1
                  ? '1 new message'
                  : `${item.unreadMessages} new messages`}
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
