import { z } from 'zod';

/** Days after a booking is completed that its client can review it. */
export const REVIEW_WINDOW_DAYS = 60;
/** Stands where a review had contact details. A review never reveals them. */
export const REVIEW_CONTACT_PLACEHOLDER = '[contact details removed]';

export const REVIEW_TEXT_MAX = 1000;

export const ReviewInput = z.object({
  rating: z.coerce
    .number('Choose from one to five stars')
    .int('Choose from one to five stars')
    .min(1, 'Choose from one to five stars')
    .max(5, 'Choose from one to five stars'),
  comment: z
    .string()
    .trim()
    .max(REVIEW_TEXT_MAX, `Keep it under ${REVIEW_TEXT_MAX} characters`)
    .optional(),
});
export type ReviewInput = z.infer<typeof ReviewInput>;

export const ReviewReplyInput = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Write a reply')
    .max(REVIEW_TEXT_MAX, `Keep it under ${REVIEW_TEXT_MAX} characters`),
});
export type ReviewReplyInput = z.infer<typeof ReviewReplyInput>;

/** A review as anyone may read it. Contact details in the text are always hidden. */
export const ReviewView = z.object({
  id: z.uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().nullable(),
  /** First name and the initial of the last, such as "Nadee P." */
  author: z.string(),
  packageTitle: z.string(),
  /** YYYY-MM of the event, so a review is dated without the exact day. */
  eventMonth: z.string().regex(/^\d{4}-\d{2}$/),
  createdAt: z.iso.datetime(),
  reply: z.object({ body: z.string(), at: z.iso.datetime() }).nullable(),
});
export type ReviewView = z.infer<typeof ReviewView>;

/** How a vendor is rated, for a card. */
export const RatingBrief = z.object({
  /** Mean of the visible ratings, to one decimal place. Null with none yet. */
  average: z.number().nullable(),
  count: z.number().int(),
});
export type RatingBrief = z.infer<typeof RatingBrief>;

export const RatingSummary = RatingBrief.extend({
  /** How many reviews gave one star, two stars and so on to five. */
  counts: z.array(z.number().int()).length(5),
});
export type RatingSummary = z.infer<typeof RatingSummary>;

export const VendorReviews = z.object({
  summary: RatingSummary,
  items: z.array(ReviewView),
});
export type VendorReviews = z.infer<typeof VendorReviews>;

/** The review on one booking, for the two people in it. */
export const BookingReview = z.object({
  review: ReviewView.nullable(),
  /** Whether the reader is the client and can still write it. */
  canWrite: z.boolean(),
  /** The last day it can be written, once the booking is completed. */
  writeUntil: z.iso.date().nullable(),
  /** Whether the reader is the vendor and has not answered yet. */
  canReply: z.boolean(),
  /** Hidden by an admin: the people in the booking still see it, with the reason. */
  hiddenReason: z.string().nullable(),
});
export type BookingReview = z.infer<typeof BookingReview>;

// ------------------------------------------------------------------- admin

export const AdminReview = z.object({
  id: z.uuid(),
  bookingReference: z.string(),
  vendor: z.object({ slug: z.string(), displayName: z.string() }),
  clientName: z.string(),
  rating: z.number().int(),
  comment: z.string().nullable(),
  reply: z.string().nullable(),
  isHidden: z.boolean(),
  hiddenReason: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type AdminReview = z.infer<typeof AdminReview>;

export const AdminReviewQuery = z.object({
  hidden: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});
export type AdminReviewQuery = z.infer<typeof AdminReviewQuery>;

export const AdminReviewList = z.object({ items: z.array(AdminReview) });
export type AdminReviewList = z.infer<typeof AdminReviewList>;

export const ReviewModeration = z.discriminatedUnion('hidden', [
  z.object({
    hidden: z.literal(true),
    reason: z.string().trim().min(10, 'Give a reason the vendor and client can read').max(500),
  }),
  z.object({ hidden: z.literal(false) }),
]);
export type ReviewModeration = z.infer<typeof ReviewModeration>;

/** "Nadee Perera" becomes "Nadee P.", so a public review names nobody in full. */
export function reviewerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'A client';
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]} ${parts.at(-1)![0]!.toUpperCase()}.`;
}

/** The mean to one decimal place, and how many of each star. */
export function summariseRatings(ratings: number[]): RatingSummary {
  const counts = [0, 0, 0, 0, 0];
  for (const rating of ratings) counts[rating - 1]! += 1;
  const total = ratings.reduce((sum, rating) => sum + rating, 0);
  return {
    average: ratings.length === 0 ? null : Math.round((total / ratings.length) * 10) / 10,
    count: ratings.length,
    counts,
  };
}
