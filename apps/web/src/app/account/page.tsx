import { todayInSriLanka } from '@pbm/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BookingList } from '@/components/booking-list';
import { NextBooking } from '@/components/next-booking';
import { TrustLine } from '@/components/trust-line';
import { VendorFacts } from '@/components/vendor-facts';
import { ShortlistButton } from '@/components/shortlist-button';
import { fetchBookings } from '@/lib/bookings-api';
import { fetchShortlist } from '@/lib/client-api';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Your bookings', robots: { index: false } };

const OPEN = new Set(['REQUESTED', 'ACCEPTED', 'CONFIRMED']);

export default async function AccountPage() {
  await requireRole('CLIENT');
  const [{ items }, bookings] = await Promise.all([fetchShortlist(), fetchBookings()]);
  const today = todayInSriLanka();
  const open = bookings.items.filter((item) => OPEN.has(item.status) && item.eventDate >= today);
  const groups = [
    {
      id: 'your-turn',
      title: 'Your turn',
      list: open.filter((item) => item.status === 'ACCEPTED' && !item.depositSubmitted),
    },
    {
      id: 'waiting',
      title: 'Waiting for an answer',
      list: open.filter(
        (item) =>
          item.status === 'REQUESTED' || (item.status === 'ACCEPTED' && item.depositSubmitted),
      ),
    },
    {
      id: 'confirmed',
      title: 'Confirmed',
      list: open.filter((item) => item.status === 'CONFIRMED'),
    },
    {
      id: 'past',
      title: 'Past and closed',
      list: bookings.items.filter((item) => !open.includes(item)).reverse(),
    },
  ].filter((group) => group.list.length > 0);

  return (
    <div className="space-y-12 py-10">
      <section className="space-y-6">
        <h1 className="text-5xl sm:text-6xl">Your bookings</h1>
        {bookings.items.length === 0 && (
          <p className="text-ink-soft">
            You have no bookings yet. Choose a package on a photographer&apos;s profile to send a
            request.
          </p>
        )}
        {open[0] && <NextBooking item={open[0]} />}
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={group.id} className="space-y-3">
            <h2 id={group.id} className="text-3xl">
              {group.title}
            </h2>
            <BookingList items={group.list} hrefBase="/account/bookings" side="CLIENT" />
          </section>
        ))}
      </section>
      <section aria-labelledby="shortlist" className="space-y-5">
        <h2 id="shortlist" className="text-4xl">
          Your shortlist
        </h2>
        {items.length === 0 ? (
          <p className="text-ink-soft">
            Save photographers from their profile to compare them here.{' '}
            <Link href="/#categories">See what you can book</Link>
          </p>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2">
            {items.map((item) => (
              <li key={item.slug} className="on-stage film-edge space-y-3 rounded-hero p-6">
                <h3 className="text-3xl">
                  <Link href={`/photographers/${item.slug}`}>{item.displayName}</Link>
                </h3>
                <p className="text-ink-soft">
                  {item.baseDistrict}.{' '}
                  {item.packageCount === 1 ? '1 package' : `${item.packageCount} packages`}:{' '}
                  {item.services.join(', ')}
                </p>
                <TrustLine rating={item.rating} completedBookings={item.completedBookings} />
                <VendorFacts {...item} />
                <ShortlistButton slug={item.slug} saved />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
