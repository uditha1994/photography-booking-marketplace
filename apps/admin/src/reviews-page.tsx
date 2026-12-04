import { type AdminReview, ReviewModeration } from '@pbm/shared';
import { Button, Textarea } from '@pbm/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router';
import { fetchReviews, moderateReview } from './api';
import { formatDateTime } from './format';
import { Tabs } from './tabs';

function ReviewItem({ review }: { review: AdminReview }) {
  const queryClient = useQueryClient();
  const [invalid, setInvalid] = useState<string | null>(null);
  const moderate = useMutation({
    mutationFn: (input: ReviewModeration) => moderateReview(review.id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reviews'] }),
  });

  function hide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = ReviewModeration.safeParse({
      hidden: true,
      reason: new FormData(event.currentTarget).get('reason'),
    });
    if (!input.success) {
      setInvalid(input.error.issues[0]?.message ?? 'Give a reason');
      return;
    }
    setInvalid(null);
    moderate.mutate(input.data);
  }

  return (
    <li className="space-y-3 py-5">
      <p className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="text-lg font-semibold">
          {review.rating} of 5 for {review.vendor.displayName}
        </span>
        <span className="text-sm text-ink-soft">
          {review.clientName}, booking {review.bookingReference}, {formatDateTime(review.createdAt)}
        </span>
      </p>
      {review.comment ? (
        <p className="max-w-prose whitespace-pre-line">{review.comment}</p>
      ) : (
        <p className="text-ink-soft">Stars only.</p>
      )}
      {review.reply && (
        <p className="max-w-prose border-l-4 border-line pl-3 whitespace-pre-line text-ink-soft">
          {review.reply}
        </p>
      )}
      <p role="alert" className="text-alert empty:hidden">
        {invalid ?? moderate.error?.message}
      </p>
      {review.isHidden ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="rounded-control bg-alert-soft px-3 py-1">Hidden: {review.hiddenReason}</p>
          <Button
            variant="quiet"
            disabled={moderate.isPending}
            onClick={() => moderate.mutate({ hidden: false })}
          >
            Show again
          </Button>
        </div>
      ) : (
        <details>
          <summary className="cursor-pointer font-semibold">Hide from the profile</summary>
          <form onSubmit={hide} className="mt-3 max-w-xl space-y-3">
            <label htmlFor={`reason-${review.id}`} className="block font-semibold">
              Reason
            </label>
            <p id={`reason-${review.id}-hint`} className="text-ink-soft">
              The client and the vendor both read this on the booking.
            </p>
            <Textarea
              id={`reason-${review.id}`}
              name="reason"
              rows={2}
              aria-describedby={`reason-${review.id}-hint`}
              required
            />
            <Button type="submit" variant="danger" disabled={moderate.isPending}>
              Hide review
            </Button>
          </form>
        </details>
      )}
    </li>
  );
}

export function ReviewsPage() {
  const [params] = useSearchParams();
  const filter = params.get('hidden');
  const hidden = filter === 'true' ? true : filter === 'false' ? false : null;
  const list = useQuery({ queryKey: ['reviews', hidden], queryFn: () => fetchReviews(hidden) });

  return (
    <section className="space-y-4">
      <h1 className="text-5xl">Reviews</h1>
      <p className="max-w-prose text-ink-soft">
        Hide a review only for abuse, personal details or content unrelated to the booking. A
        critical review stays.
      </p>
      <Tabs
        label="Which reviews"
        items={[
          { to: '/reviews', text: 'All', active: hidden === null },
          { to: '/reviews?hidden=false', text: 'Shown', active: hidden === false },
          { to: '/reviews?hidden=true', text: 'Hidden', active: hidden === true },
        ]}
      />
      {list.isPending && <p>Loading</p>}
      {list.isError && <p role="alert">{list.error.message}</p>}
      {list.data?.items.length === 0 && <p>No reviews here.</p>}
      {list.data && list.data.items.length > 0 && (
        <ul className="panel divide-y divide-line px-5">
          {list.data.items.map((review) => (
            <ReviewItem key={review.id} review={review} />
          ))}
        </ul>
      )}
    </section>
  );
}
