import { formatRupees } from '@pbm/shared';
import { Input } from '@pbm/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { changeBooking, rejectDepositSlip } from '@/app/bookings/actions';
import { ActionButton } from '@/components/action-button';
import { ActionForm } from '@/components/action-form';
import { BookingView } from '@/components/booking-view';
import { Field } from '@/components/field';
import { fetchBooking, fetchReview, fetchThread } from '@/lib/bookings-api';
import { moment } from '@/lib/dates';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Booking', robots: { index: false } };

export default async function VendorBookingPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  await requireRole('VENDOR');
  const booking = await fetchBooking((await params).reference);
  if (!booking) notFound();
  const [thread, review] = await Promise.all([
    fetchThread(booking.reference),
    fetchReview(booking.reference),
  ]);
  const { reference, status, clientName, actions } = booking;
  const change = (action: 'accept' | 'decline' | 'cancel' | 'confirm' | 'complete') =>
    changeBooking.bind(null, reference, action, status);
  const pending = booking.deposits.find((deposit) => deposit.status === 'SUBMITTED');

  return (
    <>
      <p className="pt-8">
        <Link href="/vendor/bookings">Back to bookings</Link>
      </p>
      <BookingView
        booking={booking}
        thread={thread}
        review={review}
        next={
          <>
            {status === 'REQUESTED' && (
              <>
                <p>
                  {clientName} asks for this package. Answer by {moment(booking.expiresAt)}, or the
                  request expires. Accepting does not hold the date yet: it is held when the deposit
                  arrives.
                </p>
                <div className="flex flex-wrap items-start gap-3">
                  <ActionButton
                    action={change('accept')}
                    label="Accept"
                    pendingLabel="Accepting"
                    variant="primary"
                  />
                </div>
                <details>
                  <summary className="cursor-pointer font-semibold">Decline</summary>
                  <div className="mt-4">
                    <ActionForm
                      action={change('decline')}
                      submitLabel="Decline request"
                      pendingLabel="Declining"
                      submitVariant="danger"
                    >
                      <Field id="note" label="A word for the client" hint="Optional.">
                        <Input id="note" name="note" maxLength={500} aria-describedby="note-hint" />
                      </Field>
                    </ActionForm>
                  </div>
                </details>
              </>
            )}
            {status === 'ACCEPTED' && !pending && (
              <p>
                Waiting for {clientName} to pay the {formatRupees(booking.depositCents)} deposit and
                send the slip.
              </p>
            )}
            {status === 'ACCEPTED' && pending && (
              <>
                <p>
                  {clientName} says they paid {formatRupees(pending.amountCents)}.{' '}
                  <a
                    href={`/bookings/${reference}/deposits/${pending.id}/slip`}
                    target="_blank"
                    rel="noopener"
                  >
                    See the slip
                  </a>
                  . Check your account, then confirm. Confirming holds the date in your calendar and
                  shares contact details with the client.
                </p>
                <div className="flex flex-wrap items-start gap-3">
                  <ActionButton
                    action={change('confirm')}
                    label="Deposit received, confirm"
                    pendingLabel="Confirming"
                    variant="primary"
                  />
                  <ActionButton
                    action={rejectDepositSlip.bind(null, reference, pending.id)}
                    label="Not received"
                    pendingLabel="Saving"
                  />
                </div>
              </>
            )}
            {status === 'CONFIRMED' && (
              <p>The date is held in your calendar. Contact details are below.</p>
            )}
            {actions.includes('complete') && (
              <ActionButton
                action={change('complete')}
                label="Mark as completed"
                pendingLabel="Saving"
                variant="primary"
              />
            )}
            {status === 'DECLINED' && <p>You declined this request.</p>}
            {status === 'EXPIRED' && <p>This request expired before an answer.</p>}
            {status === 'COMPLETED' && <p>This booking is complete.</p>}
            {status === 'CANCELLED' && <p>This booking was cancelled.</p>}
            {actions.includes('cancel') && (
              <details className="border-t border-line pt-4">
                <summary className="cursor-pointer font-semibold">Cancel this booking</summary>
                <div className="mt-4">
                  <ActionForm
                    action={change('cancel')}
                    submitLabel="Cancel booking"
                    pendingLabel="Cancelling"
                    submitVariant="danger"
                  >
                    <Field id="cancel-note" label="Reason, for the client" hint="Optional.">
                      <Input
                        id="cancel-note"
                        name="note"
                        maxLength={500}
                        aria-describedby="cancel-note-hint"
                      />
                    </Field>
                  </ActionForm>
                </div>
              </details>
            )}
          </>
        }
      />
    </>
  );
}
