import { type BookingSummary, formatRupees, todayInSriLanka } from '@pbm/shared';
import { buttonVariants } from '@pbm/ui';
import Link from 'next/link';
import { longDate, moment } from '@/lib/dates';

const DAY_MS = 24 * 60 * 60 * 1000;

function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);
}

/** What the client does next for a booking, or what they are waiting for. */
export function clientNextStep(item: BookingSummary): string {
  const vendor = item.vendor.displayName;
  switch (item.status) {
    case 'REQUESTED':
      return `Waiting for ${vendor} to answer, by ${moment(item.expiresAt)}.`;
    case 'ACCEPTED':
      return item.depositSubmitted
        ? `Your slip is with ${vendor}. They confirm when the money arrives.`
        : `Your turn: pay the ${formatRupees(item.depositCents)} deposit for ${item.packageTitle} and send the slip.`;
    case 'CONFIRMED':
      return 'Confirmed. Contact details are on the booking.';
    default:
      return '';
  }
}

/** The soonest open booking, counted down in days like frames left on a roll. */
export function NextBooking({ item }: { item: BookingSummary }) {
  const days = daysUntil(item.eventDate, todayInSriLanka());
  const countdown = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
  return (
    <section
      aria-labelledby="next-booking"
      className="on-stage film-edge grid gap-6 rounded-hero p-6 shadow-lift sm:grid-cols-[auto_1fr] sm:items-center sm:p-8"
    >
      <p className="font-display text-6xl leading-none font-bold text-accent sm:text-7xl">
        {countdown}
      </p>
      <div className="min-w-0 space-y-2">
        <h2 id="next-booking" className="text-3xl">
          {item.vendor.displayName}, {longDate(item.eventDate)}
        </h2>
        <p className="text-ink-soft">
          {item.packageTitle}, {formatRupees(item.totalCents)}. {item.reference}
        </p>
        <p className="text-lg font-semibold">{clientNextStep(item)}</p>
        <p className="pt-2">
          <Link
            href={`/account/bookings/${item.reference}`}
            className={buttonVariants({ variant: 'primary' })}
          >
            {item.unreadMessages > 0 ? 'Open the booking and messages' : 'Open the booking'}
          </Link>
        </p>
      </div>
    </section>
  );
}
