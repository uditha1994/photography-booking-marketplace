import 'server-only';
import type { BookingDetail, BookingList, BookingReview, MessageThread } from '@pbm/shared';
import { redirect } from 'next/navigation';
import { apiUrl } from './api';
import { readAccessToken } from './session';

/** A booking reference as the API writes it. Anything else is never sent on. */
export const BOOKING_REFERENCE = /^SB-[2-9A-Z]{6}$/;

/** Calls /v1/bookings as the signed-in client or vendor. */
export async function bookingsApi(path: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = await readAccessToken();
  if (!accessToken) redirect('/sign-in');
  const response = await fetch(apiUrl(`/v1/bookings${path}`), {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (response.status === 401) redirect('/sign-in');
  return response;
}

export async function fetchBookings(): Promise<BookingList> {
  const response = await bookingsApi('');
  if (!response.ok) throw new Error(`Bookings request failed with ${response.status}`);
  return (await response.json()) as BookingList;
}

/** One booking, or null when it does not exist or is not the reader's. */
export async function fetchBooking(reference: string): Promise<BookingDetail | null> {
  if (!BOOKING_REFERENCE.test(reference)) return null;
  const response = await bookingsApi(`/${reference}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Booking request failed with ${response.status}`);
  return (await response.json()) as BookingDetail;
}

/** The messages on a booking the reader is in. Opening them marks them read. */
export async function fetchThread(reference: string): Promise<MessageThread> {
  if (!BOOKING_REFERENCE.test(reference)) throw new Error('Not a booking reference');
  const response = await bookingsApi(`/${reference}/messages`);
  if (!response.ok) throw new Error(`Messages request failed with ${response.status}`);
  return (await response.json()) as MessageThread;
}

/** The review on a booking, and whether the reader can write or answer it. */
export async function fetchReview(reference: string): Promise<BookingReview> {
  if (!BOOKING_REFERENCE.test(reference)) throw new Error('Not a booking reference');
  const response = await bookingsApi(`/${reference}/review`);
  if (!response.ok) throw new Error(`Review request failed with ${response.status}`);
  return (await response.json()) as BookingReview;
}
