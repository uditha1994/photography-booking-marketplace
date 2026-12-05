import type { Metadata } from 'next';
import { BookingList } from '@/components/booking-list';
import { PageHeading } from '@/components/page-heading';
import { fetchBookings } from '@/lib/bookings-api';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Bookings', robots: { index: false } };

const open = new Set(['REQUESTED', 'ACCEPTED', 'CONFIRMED']);

export default async function VendorBookingsPage() {
  await requireRole('VENDOR');
  const { items } = await fetchBookings();
  const requests = items.filter((item) => item.status === 'REQUESTED');
  const slips = items.filter((item) => item.status === 'ACCEPTED' && item.depositSubmitted);
  const upcoming = items.filter(
    (item) => open.has(item.status) && item.status !== 'REQUESTED' && !slips.includes(item),
  );
  const past = items.filter((item) => !open.has(item.status));

  return (
    <div className="space-y-10">
      <PageHeading title="Bookings">
        Answer each request within a day. A booking is confirmed when you receive the deposit.
      </PageHeading>
      {items.length === 0 && (
        <p className="text-ink-soft">
          No requests yet. They appear here as soon as clients send them.
        </p>
      )}
      {[
        { id: 'requests', title: 'New requests', list: requests },
        { id: 'slips', title: 'Deposit slips to check', list: slips },
        { id: 'upcoming', title: 'Accepted and confirmed', list: upcoming },
        { id: 'past', title: 'Closed', list: past },
      ]
        .filter((group) => group.list.length > 0)
        .map((group) => (
          <section key={group.id} aria-labelledby={group.id} className="space-y-4">
            <h2 id={group.id} className="text-4xl">
              {group.title}
            </h2>
            <BookingList items={group.list} hrefBase="/vendor/bookings" side="VENDOR" />
          </section>
        ))}
    </div>
  );
}
