import { BOOKING_REFERENCE, bookingsApi } from '@/lib/bookings-api';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Passes a deposit slip through from the API for either side of the booking. The
 * access token stays on the server, and the API decides who may see it.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reference: string; id: string }> },
) {
  const { reference, id } = await params;
  if (!BOOKING_REFERENCE.test(reference) || !UUID.test(id)) {
    return new Response('Not found', { status: 404 });
  }
  const response = await bookingsApi(`/${reference}/deposits/${id}/slip`);
  if (!response.ok || !response.body) {
    return new Response('Not found', { status: response.status === 404 ? 404 : 502 });
  }
  return new Response(response.body, {
    headers: {
      'Content-Type': response.headers.get('Content-Type') ?? 'application/octet-stream',
      'Cache-Control': 'private, no-store',
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
