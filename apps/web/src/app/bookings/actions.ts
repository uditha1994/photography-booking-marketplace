'use server';

import {
  BookingAction,
  BookingRequestInput,
  BookingStatus,
  type BookingDetail,
  DisputeInput,
  IsoDate,
  MessageInput,
  ReviewInput,
  ReviewReplyInput,
} from '@pbm/shared';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { type ActionResult, invalid, toResult } from '@/lib/action-result';
import { BOOKING_REFERENCE, bookingsApi } from '@/lib/bookings-api';

const Reference = z.string().regex(BOOKING_REFERENCE);

function refresh(reference: string) {
  revalidatePath(`/account/bookings/${reference}`);
  revalidatePath(`/vendor/bookings/${reference}`);
  revalidatePath('/account');
  revalidatePath('/vendor/bookings');
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/** Sends a request for a package and opens the new booking. */
export async function requestBooking(form: FormData): Promise<ActionResult> {
  const input = BookingRequestInput.safeParse(Object.fromEntries(form));
  if (!input.success) return invalid(input.error);
  const response = await bookingsApi('', json(input.data));
  if (!response.ok) return toResult(response);
  const booking = (await response.json()) as BookingDetail;
  refresh(booking.reference);
  redirect(`/account/bookings/${booking.reference}`);
}

/** Accept, decline, cancel, confirm or complete, from the status the screen showed. */
export async function changeBooking(
  reference: string,
  action: BookingAction,
  from: BookingStatus,
  form?: FormData,
): Promise<ActionResult> {
  const note = form?.get('note');
  const response = await bookingsApi(
    `/${Reference.parse(reference)}/${BookingAction.parse(action)}`,
    json({ from: BookingStatus.parse(from), note: typeof note === 'string' ? note : undefined }),
  );
  const result = await toResult(response);
  if (result.ok) refresh(reference);
  return result;
}

const SlipForm = z.object({
  amount: z.coerce
    .number('Enter the amount you paid, in rupees')
    .positive('Enter the amount you paid, in rupees')
    .max(100_000_000),
  paidOn: IsoDate,
});

/** The client's bank slip. The amount is typed in rupees and sent in cents. */
export async function sendDepositSlip(reference: string, form: FormData): Promise<ActionResult> {
  const input = SlipForm.safeParse(Object.fromEntries(form));
  if (!input.success) return invalid(input.error);
  const slip = form.get('slip');
  if (!(slip instanceof File) || slip.size === 0) {
    return { ok: false, message: 'Choose a photo of the bank slip', details: [] };
  }
  const body = new FormData();
  body.set('amountCents', String(Math.round(input.data.amount * 100)));
  body.set('paidOn', input.data.paidOn);
  body.set('slip', slip);
  const result = await toResult(
    await bookingsApi(`/${Reference.parse(reference)}/deposits`, { method: 'POST', body }),
  );
  if (result.ok) refresh(reference);
  return result;
}

/** The vendor did not receive the money the slip shows. */
export async function rejectDepositSlip(reference: string, id: string): Promise<ActionResult> {
  const result = await toResult(
    await bookingsApi(`/${Reference.parse(reference)}/deposits/${z.uuid().parse(id)}/reject`, {
      method: 'POST',
    }),
  );
  if (result.ok) refresh(reference);
  return result;
}

/** A message to the other side of the booking. */
export async function sendMessage(reference: string, form: FormData): Promise<ActionResult> {
  const input = MessageInput.safeParse({ body: form.get('body') });
  if (!input.success) return invalid(input.error);
  const result = await toResult(
    await bookingsApi(`/${Reference.parse(reference)}/messages`, json(input.data)),
  );
  if (result.ok) refresh(reference);
  return result;
}

/** The client's stars and words on a completed booking. */
export async function writeReview(reference: string, form: FormData): Promise<ActionResult> {
  const comment = form.get('comment');
  const input = ReviewInput.safeParse({
    rating: form.get('rating') ?? undefined,
    comment: typeof comment === 'string' && comment.trim() ? comment : undefined,
  });
  if (!input.success) return invalid(input.error);
  const result = await toResult(
    await bookingsApi(`/${Reference.parse(reference)}/review`, json(input.data)),
  );
  if (result.ok) refresh(reference);
  return result;
}

/** The vendor's one public answer to a review. */
export async function replyToReview(reference: string, form: FormData): Promise<ActionResult> {
  const input = ReviewReplyInput.safeParse({ body: form.get('body') });
  if (!input.success) return invalid(input.error);
  const result = await toResult(
    await bookingsApi(`/${Reference.parse(reference)}/review/reply`, json(input.data)),
  );
  if (result.ok) refresh(reference);
  return result;
}

/** A report to the marketplace about something wrong with the booking. */
export async function reportProblem(reference: string, form: FormData): Promise<ActionResult> {
  const input = DisputeInput.safeParse(Object.fromEntries(form));
  if (!input.success) return invalid(input.error);
  const result = await toResult(
    await bookingsApi(`/${Reference.parse(reference)}/disputes`, json(input.data)),
  );
  if (result.ok) refresh(reference);
  return result;
}
