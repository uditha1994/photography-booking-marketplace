import {
  BRAND,
  type BookingDetail,
  type BookingEventView,
  type BookingReview,
  type BookingStatus,
  formatRupees,
  type MessageThread as Thread,
} from '@pbm/shared';
import { PrintStack } from '@pbm/ui';
import type { ReactNode } from 'react';
import { longDate, moment } from '@/lib/dates';
import { BookingStatusPill } from './booking-status';
import { DisputePanel } from './dispute-panel';
import { MessageThread } from './message-thread';
import { PackageTicket } from './package-ticket';
import { ReviewPanel } from './review-panel';

const happened: Record<BookingStatus, string> = {
  REQUESTED: 'Request sent',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
  EXPIRED: 'No answer within a day, so the request expired',
  CONFIRMED: 'Deposit received, booking confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

const depositState = {
  SUBMITTED: 'Waiting for the photographer to check',
  CONFIRMED: 'Received',
  REJECTED: 'Not received',
} as const;

function who(event: BookingEventView, booking: BookingDetail): string {
  if (!event.by) return '';
  if (event.by === booking.viewer) return ' by you';
  if (event.by === 'ADMIN') return ` by ${BRAND.name}`;
  return event.by === 'CLIENT' ? ` by ${booking.clientName}` : ` by ${booking.vendor.displayName}`;
}

/**
 * One booking for either side: the package as it was booked, what happens next, the
 * review, the messages, the deposit, any reported problem, and every change in order. `next` holds the controls for the
 * reader's side.
 */
export function BookingView({
  booking,
  thread,
  review,
  next,
}: {
  booking: BookingDetail;
  thread: Thread;
  review: BookingReview;
  next: ReactNode;
}) {
  const other = booking.viewer === 'CLIENT' ? booking.vendor.displayName : booking.clientName;
  return (
    <div className="grid gap-10 py-8 lg:grid-cols-[1fr_22rem] lg:items-start">
      <div className="min-w-0 space-y-8">
        <header className="space-y-3">
          <p className="font-semibold text-ink-soft">Booking {booking.reference}</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-5xl sm:text-6xl">{longDate(booking.eventDate)}</h1>
            <BookingStatusPill status={booking.status} />
          </div>
          <p className="max-w-prose text-lg">
            {booking.package.title} with {other}, at {booking.venue}, {booking.district.name}.
          </p>
          {booking.clientNote && (
            <blockquote className="max-w-prose border-l-4 border-accent pl-4 whitespace-pre-line text-ink-soft">
              {booking.clientNote}
            </blockquote>
          )}
        </header>

        <section aria-labelledby="next" className="panel space-y-4 p-5 sm:p-7">
          <h2 id="next" className="text-3xl">
            What happens now
          </h2>
          {next}
        </section>

        <ReviewPanel booking={booking} review={review} />

        <MessageThread reference={booking.reference} thread={thread} otherName={other} />

        <section aria-labelledby="contact" className="space-y-2">
          <h2 id="contact" className="text-3xl">
            Contact
          </h2>
          {booking.contact ? (
            <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
              <dt className="text-ink-soft">Name</dt>
              <dd className="font-semibold">{booking.contact.name}</dd>
              <dt className="text-ink-soft">Email</dt>
              <dd>
                <a href={`mailto:${booking.contact.email}`}>{booking.contact.email}</a>
              </dd>
              {booking.contact.phone && (
                <>
                  <dt className="text-ink-soft">Phone</dt>
                  <dd>
                    <a href={`tel:${booking.contact.phone}`}>{booking.contact.phone}</a>
                  </dd>
                </>
              )}
            </dl>
          ) : (
            <p className="max-w-prose text-ink-soft">
              Email and phone numbers are shared on both sides once the deposit is received and the
              booking is confirmed.
            </p>
          )}
        </section>

        {booking.deposits.length > 0 && (
          <section aria-labelledby="deposits" className="space-y-3">
            <h2 id="deposits" className="text-3xl">
              Deposit slips
            </h2>
            <ul className="space-y-2">
              {booking.deposits.map((deposit) => (
                <li
                  key={deposit.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-control border border-line bg-surface px-4 py-3"
                >
                  <span>
                    <span className="font-semibold">{formatRupees(deposit.amountCents)}</span> paid
                    on {longDate(deposit.paidOn)}.{' '}
                    <a
                      href={`/bookings/${booking.reference}/deposits/${deposit.id}/slip`}
                      target="_blank"
                      rel="noopener"
                    >
                      See the slip
                    </a>
                  </span>
                  <span className="text-sm text-ink-soft">{depositState[deposit.status]}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <DisputePanel booking={booking} />

        <section aria-labelledby="history" className="space-y-3">
          <h2 id="history" className="text-3xl">
            History
          </h2>
          <ol className="space-y-3 border-l-2 border-line pl-5">
            {booking.events.map((event) => (
              <li key={event.at + event.toStatus} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute top-2 -left-[1.6rem] size-3 rounded-full border-2 border-canvas bg-ink"
                />
                <p className="font-semibold">
                  {happened[event.toStatus]}
                  {who(event, booking)}
                </p>
                <p className="text-sm text-ink-soft">{moment(event.at)}</p>
                {event.note && <p className="whitespace-pre-line">{event.note}</p>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <aside className="space-y-3 lg:sticky lg:top-24">
        <PrintStack className="mx-auto w-full max-w-sm">
          <PackageTicket
            label="As booked"
            title={booking.package.title}
            priceCents={booking.totalCents}
            depositCents={booking.depositCents}
            attributes={booking.package.attributes}
          />
        </PrintStack>
        <p className="text-center text-sm text-ink-soft">
          The package as it was when the request was sent. Later edits do not change it.
        </p>
      </aside>
    </div>
  );
}
