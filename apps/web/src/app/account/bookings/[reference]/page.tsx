import { formatRupees, todayInSriLanka } from '@pbm/shared';
import { Input } from '@pbm/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { changeBooking, sendDepositSlip } from '@/app/bookings/actions';
import { ActionForm } from '@/components/action-form';
import { BookingView } from '@/components/booking-view';
import { Field } from '@/components/field';
import { fetchBooking, fetchReview, fetchThread } from '@/lib/bookings-api';
import { moment } from '@/lib/dates';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Your booking', robots: { index: false } };

export default async function ClientBookingPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  await requireRole('CLIENT');
  const booking = await fetchBooking((await params).reference);
  if (!booking) notFound();
  const [thread, review] = await Promise.all([
    fetchThread(booking.reference),
    fetchReview(booking.reference),
  ]);
  const { reference, status, vendor } = booking;
  const cancel = changeBooking.bind(null, reference, 'cancel', status);

  return (
    <>
      <p className="pt-8">
        <Link href="/account">Back to your bookings</Link>
      </p>
      <BookingView
        booking={booking}
        thread={thread}
        review={review}
        next={
          <>
            {status === 'REQUESTED' && (
              <p>
                {vendor.displayName} has until {moment(booking.expiresAt)} to accept. If they do not
                answer by then, the request expires and you can ask someone else.
              </p>
            )}
            {booking.canSubmitDeposit && (
              <p>
                {vendor.displayName} accepted. Pay the {formatRupees(booking.depositCents)} deposit
                by bank transfer, then send a photo of the slip here. The booking is confirmed when
                they receive it.
              </p>
            )}
            {booking.canSubmitDeposit && (
              <ActionForm
                action={sendDepositSlip.bind(null, reference)}
                submitLabel="Send the slip"
                pendingLabel="Sending"
                resetOnSuccess
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="amount" label="Amount paid, in rupees">
                    <Input
                      id="amount"
                      name="amount"
                      inputMode="decimal"
                      defaultValue={booking.depositCents / 100}
                      required
                    />
                  </Field>
                  <Field id="paidOn" label="Paid on">
                    <Input
                      id="paidOn"
                      name="paidOn"
                      type="date"
                      max={todayInSriLanka()}
                      defaultValue={todayInSriLanka()}
                      required
                    />
                  </Field>
                </div>
                <Field
                  id="slip"
                  label="Photo of the bank slip"
                  hint="JPEG, PNG or WebP, up to 10 MB. Only you and the photographer can see it."
                >
                  <Input
                    id="slip"
                    name="slip"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-describedby="slip-hint"
                    required
                  />
                </Field>
              </ActionForm>
            )}
            {status === 'ACCEPTED' && !booking.canSubmitDeposit && (
              <p className="font-semibold">
                Your slip is with {vendor.displayName}. They confirm once the money arrives.
              </p>
            )}
            {status === 'CONFIRMED' && (
              <p>
                The date is yours. Contact details are below. The rest of the price is paid on the
                day.
              </p>
            )}
            {status === 'DECLINED' && (
              <p>
                {vendor.displayName} cannot take this booking.{' '}
                <Link href={`/photographers/${vendor.slug}`}>See their other dates</Link>, or find
                another photographer.
              </p>
            )}
            {status === 'EXPIRED' && (
              <p>
                No answer came in time. <Link href="/#categories">Find another photographer</Link>.
              </p>
            )}
            {status === 'COMPLETED' && (
              <p>
                This booking is complete.{' '}
                {review.canWrite && <a href="#review">Write a review of {vendor.displayName}</a>}
              </p>
            )}
            {status === 'CANCELLED' && <p>This booking was cancelled.</p>}
            {booking.actions.includes('cancel') && (
              <details className="border-t border-line pt-4">
                <summary className="cursor-pointer font-semibold">Cancel this booking</summary>
                <div className="mt-4">
                  <ActionForm
                    action={cancel}
                    submitLabel="Cancel booking"
                    pendingLabel="Cancelling"
                    submitVariant="danger"
                  >
                    <Field id="note" label="Reason, for the photographer" hint="Optional.">
                      <Input id="note" name="note" maxLength={500} aria-describedby="note-hint" />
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
