import type { Metadata } from 'next';
import Link from 'next/link';
import { BookingList } from '@/components/booking-list';
import { VendorFacts } from '@/components/vendor-facts';
import { ShortlistButton } from '@/components/shortlist-button';
import { fetchBookings } from '@/lib/bookings-api';
import { fetchShortlist } from '@/lib/client-api';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Your bookings', robots: { index: false } };

export default async function AccountPage() {
  await requireRole('CLIENT');
  const [{ items }, bookings] = await Promise.all([fetchShortlist(), fetchBookings()]);
  return (
    <div className="space-y-12 py-10">
      <section className="space-y-3">
        <h1 className="text-5xl sm:text-6xl">Your bookings</h1>
        {bookings.items.length === 0 ? (
          <p className="text-ink-soft">
            You have no bookings yet. Choose a package on a photographer&apos;s profile to send a
            request.
          </p>
        ) : (
          <BookingList items={bookings.items} hrefBase="/account/bookings" side="CLIENT" />
        )}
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
