import { type BookingDetail, type BookingReview, REVIEW_TEXT_MAX } from '@pbm/shared';
import { Textarea } from '@pbm/ui';
import { replyToReview, writeReview } from '@/app/bookings/actions';
import { longDate } from '@/lib/dates';
import { ActionForm } from './action-form';
import { Field } from './field';
import { ReviewCard } from './review-card';

const ratingWords = ['Poor', 'Below what was agreed', 'Fine', 'Good', 'Excellent'];

/** The review on a completed booking: the client writes it, the vendor answers it once. */
export function ReviewPanel({
  booking,
  review,
}: {
  booking: BookingDetail;
  review: BookingReview;
}) {
  if (booking.status !== 'COMPLETED' && !review.review) return null;
  const vendorName = booking.vendor.displayName;
  const isClient = booking.viewer === 'CLIENT';

  return (
    <section aria-labelledby="review" className="space-y-4">
      <h2 id="review" className="text-3xl">
        Review
      </h2>
      {review.review && <ReviewCard review={review.review} vendorName={vendorName} />}
      {review.hiddenReason && (
        <p className="max-w-prose rounded-control bg-alert-soft px-4 py-3">
          This review is not shown on the public profile. {review.hiddenReason}
        </p>
      )}

      {review.canWrite && (
        <>
          <p className="max-w-prose text-ink-soft">
            How was {vendorName}? Your review appears on their profile with your first name and the
            first letter of your last name. Phone numbers and email addresses in it are hidden.
            {review.writeUntil && ` You can write it until ${longDate(review.writeUntil)}.`}
          </p>
          <ActionForm
            action={writeReview.bind(null, booking.reference)}
            submitLabel="Post review"
            pendingLabel="Posting"
          >
            <fieldset className="space-y-2">
              <legend className="font-semibold">Stars</legend>
              <div className="flex flex-wrap gap-2">
                {ratingWords.map((word, index) => (
                  <label
                    key={word}
                    className="cursor-pointer rounded-control border border-line bg-surface px-3 py-2 has-checked:border-ink has-checked:bg-accent has-checked:text-accent-ink has-focus-visible:outline-2 has-focus-visible:outline-ink"
                  >
                    <input
                      type="radio"
                      name="rating"
                      value={index + 1}
                      required
                      className="sr-only"
                    />
                    <span aria-hidden="true">{'★'.repeat(index + 1)} </span>
                    <span>
                      {index + 1}
                      <span className="sr-only"> out of 5,</span> {word}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Field id="comment" label="What should the next client know" hint="Optional.">
              <Textarea
                id="comment"
                name="comment"
                rows={4}
                maxLength={REVIEW_TEXT_MAX}
                aria-describedby="comment-hint"
              />
            </Field>
          </ActionForm>
        </>
      )}

      {review.canReply && (
        <details>
          <summary className="cursor-pointer font-semibold">Answer this review</summary>
          <div className="mt-4">
            <ActionForm
              action={replyToReview.bind(null, booking.reference)}
              submitLabel="Post answer"
              pendingLabel="Posting"
            >
              <Field
                id="reply"
                label="Your answer"
                hint="Shown under the review on your profile. You can answer once."
              >
                <Textarea
                  id="reply"
                  name="body"
                  rows={3}
                  maxLength={REVIEW_TEXT_MAX}
                  aria-describedby="reply-hint"
                  required
                />
              </Field>
            </ActionForm>
          </div>
        </details>
      )}

      {!review.review && !review.canWrite && (
        <p className="text-ink-soft">
          {isClient
            ? 'The time to review this booking has passed.'
            : `${booking.clientName} has not written a review.`}
        </p>
      )}
    </section>
  );
}
