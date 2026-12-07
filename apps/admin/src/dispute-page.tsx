import {
  type AdminDisputeDetail,
  BOOKING_STATUS_LABELS,
  DISPUTE_CATEGORY_LABELS,
  DisputeResolveInput,
  formatRupees,
} from '@pbm/shared';
import { Button, Textarea } from '@pbm/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router';
import { fetchDispute, resolveDispute, saveDisputeNotes } from './api';
import { formatDate, formatDateTime } from './format';

function Party({
  title,
  person,
}: {
  title: string;
  person: AdminDisputeDetail['booking']['client'];
}) {
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <p>{person.name}</p>
      <p>
        <a href={`mailto:${person.email}`}>{person.email}</a>
      </p>
      {person.phone && (
        <p>
          <a href={`tel:${person.phone}`}>{person.phone}</a>
        </p>
      )}
    </div>
  );
}

export function DisputePage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const detail = useQuery({ queryKey: ['dispute', id], queryFn: () => fetchDispute(id) });
  const [invalid, setInvalid] = useState<string | null>(null);
  const store = (data: AdminDisputeDetail) => {
    queryClient.setQueryData(['dispute', id], data);
    return queryClient.invalidateQueries({ queryKey: ['disputes'] });
  };
  const notes = useMutation({
    mutationFn: (text: string) => saveDisputeNotes(id, text),
    onSuccess: store,
  });
  const resolve = useMutation({
    mutationFn: (input: DisputeResolveInput) => resolveDispute(id, input),
    onSuccess: store,
  });

  if (detail.isPending) return <p>Loading</p>;
  if (detail.isError) return <p role="alert">{detail.error.message}</p>;
  const { dispute, booking, events, deposits, messages } = detail.data;
  const open = dispute.status === 'OPEN';
  const side = (from: 'CLIENT' | 'VENDOR') =>
    from === 'CLIENT' ? booking.client.name : booking.vendor.name;

  function saveNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    notes.mutate(String(new FormData(event.currentTarget).get('notes') ?? ''));
  }

  function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = DisputeResolveInput.safeParse({
      resolution: form.get('resolution'),
      cancelBooking: form.get('cancelBooking') === 'on',
    });
    if (!input.success) {
      setInvalid(input.error.issues[0]?.message ?? 'Write the decision');
      return;
    }
    setInvalid(null);
    resolve.mutate(input.data);
  }

  return (
    <article className="space-y-8">
      <p>
        <Link to="/disputes">Back to disputes</Link>
      </p>
      <header className="space-y-2">
        <h1 className="text-5xl">{DISPUTE_CATEGORY_LABELS[dispute.category]}</h1>
        <p className="text-ink-soft">
          Booking {booking.reference}, reported by {side(dispute.openedBy)} on{' '}
          {formatDateTime(dispute.createdAt)}. {open ? 'Open.' : 'Resolved.'}
          {detail.data.otherDisputes > 0 &&
            ` ${detail.data.otherDisputes} other report${detail.data.otherDisputes === 1 ? '' : 's'} on this booking.`}
        </p>
        <blockquote className="max-w-prose border-l-4 border-accent pl-4 whitespace-pre-line">
          {dispute.reason}
        </blockquote>
      </header>

      <section className="panel grid gap-6 p-5 sm:grid-cols-3 sm:p-7">
        <div>
          <h2 className="font-semibold">Booking</h2>
          <p>
            {booking.packageTitle}, {formatDate(booking.eventDate)}
          </p>
          <p>
            {booking.venue}, {booking.district}
          </p>
          <p>
            {formatRupees(booking.totalCents)}, deposit {formatRupees(booking.depositCents)}
          </p>
          <p className="font-semibold">{BOOKING_STATUS_LABELS[booking.status]}</p>
        </div>
        <Party title="Client" person={booking.client} />
        <Party title="Vendor" person={booking.vendor} />
      </section>

      <section className="space-y-3">
        <h2 className="text-3xl">Messages, as written</h2>
        <p className="text-ink-soft">
          Nothing is hidden here. Opening this page is recorded in the audit log.
        </p>
        {messages.length === 0 ? (
          <p>No messages.</p>
        ) : (
          <ol className="space-y-3">
            {messages.map((message) => (
              <li key={message.at + message.from} className="rounded-control bg-surface p-3">
                <p className="text-sm text-ink-soft">
                  {side(message.from)}, {formatDateTime(message.at)}
                </p>
                <p className="whitespace-pre-line">{message.body}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="grid gap-8 md:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-3xl">History</h2>
          <ol className="space-y-2">
            {events.map((event) => (
              <li key={event.at + event.toStatus}>
                <span className="font-semibold">{BOOKING_STATUS_LABELS[event.toStatus]}</span>
                {event.by && ` by ${event.by.toLowerCase()}`}, {formatDateTime(event.at)}
                {event.note && <span className="block text-ink-soft">{event.note}</span>}
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-3">
          <h2 className="text-3xl">Deposit slips</h2>
          {deposits.length === 0 ? (
            <p>None sent.</p>
          ) : (
            <ul className="space-y-2">
              {deposits.map((deposit) => (
                <li key={deposit.id}>
                  {formatRupees(deposit.amountCents)} paid {formatDate(deposit.paidOn)},{' '}
                  {deposit.status.toLowerCase()}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="panel space-y-4 p-5 sm:p-7">
        <h2 className="text-2xl">Notes</h2>
        <form onSubmit={saveNotes} className="space-y-3">
          <label htmlFor="notes" className="block text-ink-soft">
            Only admins see these.
          </label>
          <Textarea id="notes" name="notes" rows={4} defaultValue={dispute.notes ?? ''} />
          <p role="alert" className="text-alert empty:hidden">
            {notes.error?.message}
          </p>
          <p role="status" className="empty:hidden">
            {notes.isSuccess && !notes.isPending ? 'Saved' : ''}
          </p>
          <Button type="submit" variant="quiet" disabled={notes.isPending}>
            Save notes
          </Button>
        </form>
      </section>

      {open ? (
        <section className="panel space-y-4 p-5 sm:p-7">
          <h2 className="text-2xl">Decision</h2>
          <form onSubmit={decide} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="resolution" className="block font-semibold">
                What was decided
              </label>
              <p id="resolution-hint" className="text-ink-soft">
                Both sides get this by email and see it on the booking.
              </p>
              <Textarea
                id="resolution"
                name="resolution"
                rows={4}
                aria-describedby="resolution-hint"
                required
              />
            </div>
            {detail.data.canCancel && (
              <label className="flex items-start gap-2">
                <input type="checkbox" name="cancelBooking" className="mt-1.5" />
                <span>Also cancel the booking. This frees the date and emails both sides.</span>
              </label>
            )}
            <p role="alert" className="text-alert empty:hidden">
              {invalid ?? resolve.error?.message}
            </p>
            <Button type="submit" disabled={resolve.isPending}>
              Resolve
            </Button>
          </form>
        </section>
      ) : (
        <section className="panel space-y-2 p-5 sm:p-7">
          <h2 className="text-2xl">Decision</h2>
          <p className="whitespace-pre-line">{dispute.resolution}</p>
          {dispute.resolvedAt && (
            <p className="text-ink-soft">Resolved {formatDateTime(dispute.resolvedAt)}</p>
          )}
        </section>
      )}
    </article>
  );
}
