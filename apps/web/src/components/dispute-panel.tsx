import { BRAND, type BookingDetail, DISPUTE_CATEGORY_LABELS, DisputeCategory } from '@pbm/shared';
import { controlClass, Textarea } from '@pbm/ui';
import { reportProblem } from '@/app/bookings/actions';
import { day } from '@/lib/dates';
import { ActionForm } from './action-form';
import { Field } from './field';

/** Reports to the marketplace on this booking, and the form to make one. */
export function DisputePanel({ booking }: { booking: BookingDetail }) {
  if (booking.disputes.length === 0 && !booking.canDispute) return null;
  const other = booking.viewer === 'CLIENT' ? booking.vendor.displayName : booking.clientName;

  return (
    <section aria-labelledby="problems" className="space-y-4">
      <h2 id="problems" className="text-3xl">
        Problems reported
      </h2>
      {booking.disputes.length > 0 && (
        <ul className="space-y-3">
          {booking.disputes.map((dispute) => (
            <li
              key={dispute.id}
              className="space-y-2 rounded-control border border-line bg-surface p-4"
            >
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-semibold">{DISPUTE_CATEGORY_LABELS[dispute.category]}</span>
                <span className="text-sm text-ink-soft">
                  {dispute.status === 'OPEN' ? 'Being looked into' : 'Resolved'}, reported by{' '}
                  {dispute.openedBy === booking.viewer ? 'you' : other} on {day(dispute.createdAt)}
                </span>
              </p>
              <p className="whitespace-pre-line">{dispute.reason}</p>
              {dispute.resolution && (
                <p className="border-l-4 border-accent pl-3 whitespace-pre-line">
                  <span className="font-semibold">{BRAND.name} decided: </span>
                  {dispute.resolution}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {booking.canDispute && (
        <details>
          <summary className="cursor-pointer font-semibold">Report a problem</summary>
          <div className="mt-4 space-y-4">
            <p className="max-w-prose text-ink-soft">
              Talk to {other} in the messages first if you can. A report goes to the {BRAND.name}{' '}
              team, who read the booking and its messages and write to you both. {other} is told
              that a report was made.
            </p>
            <ActionForm
              action={reportProblem.bind(null, booking.reference)}
              submitLabel="Send report"
              pendingLabel="Sending"
            >
              <Field id="category" label="What went wrong">
                <select id="category" name="category" className={controlClass} required>
                  {DisputeCategory.options.map((category) => (
                    <option key={category} value={category}>
                      {DISPUTE_CATEGORY_LABELS[category]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                id="reason"
                label="What happened"
                hint="At least 20 characters. Dates and amounts help."
              >
                <Textarea
                  id="reason"
                  name="reason"
                  rows={4}
                  minLength={20}
                  maxLength={2000}
                  aria-describedby="reason-hint"
                  required
                />
              </Field>
            </ActionForm>
          </div>
        </details>
      )}
    </section>
  );
}
