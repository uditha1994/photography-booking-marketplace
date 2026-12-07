import { Tilt } from '@pbm/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DateCheckForm } from '@/components/date-check';
import { PackageTicket } from '@/components/package-ticket';
import { ShortlistButton } from '@/components/shortlist-button';
import { TrustLine } from '@/components/trust-line';
import { VendorFacts } from '@/components/vendor-facts';
import { VendorReviews } from '@/components/vendor-reviews';
import { fetchPublicVendor } from '@/lib/api';
import { fetchShortlist } from '@/lib/client-api';
import { getCurrentUser } from '@/lib/session';
import { readDateCheck } from './read-date';

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const vendor = await fetchPublicVendor((await params).slug);
  return vendor
    ? {
        title: `${vendor.displayName}, ${vendor.vendorType.labelSingular.toLowerCase()} in ${vendor.baseDistrict.name}`,
        description: vendor.bio.slice(0, 160),
        alternates: { canonical: `/photographers/${vendor.slug}` },
        openGraph: {
          type: 'profile',
          images: vendor.portfolio
            .slice(0, 1)
            .map((photo) => ({ url: photo.url, alt: photo.altText })),
        },
      }
    : {};
}

export default async function VendorProfilePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const [vendor, user, dateCheck] = await Promise.all([
    fetchPublicVendor(slug),
    getCurrentUser(),
    readDateCheck(slug, searchParams),
  ]);
  if (!vendor) notFound();
  const saved =
    user?.role === 'CLIENT'
      ? (await fetchShortlist()).items.some((item) => item.slug === vendor.slug)
      : false;
  const areas = [
    vendor.baseDistrict,
    ...vendor.serviceDistricts.filter((d) => d.code !== vendor.baseDistrict.code),
  ];

  return (
    <div className="space-y-14 pt-8">
      <header className="on-stage film-edge grid gap-8 rounded-hero px-6 py-10 sm:px-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div className="space-y-4">
          <p className="text-ink-soft">
            {vendor.vendorType.labelSingular} based in {vendor.baseDistrict.name}
          </p>
          <h1 className="text-6xl sm:text-7xl">{vendor.displayName}</h1>
          <p className="max-w-prose whitespace-pre-line text-ink-soft">{vendor.bio}</p>
          <TrustLine rating={vendor.reviews.summary} completedBookings={vendor.completedBookings} />
          <VendorFacts {...vendor} />
        </div>
        <div className="space-y-4">
          {user?.role === 'CLIENT' ? (
            <ShortlistButton slug={vendor.slug} saved={saved} />
          ) : !user ? (
            <p>
              <Link href="/sign-in">Sign in to save to your shortlist</Link>
            </p>
          ) : null}
          <p className="text-sm text-ink-soft">
            Works in {areas.map((area) => area.name).join(', ')}
            {vendor.travelRadiusKm > 0 ? `, and up to ${vendor.travelRadiusKm} km away` : ''}.
          </p>
        </div>
      </header>

      <section aria-labelledby="date" className="panel p-5 sm:p-7">
        <h2 id="date" className="sr-only">
          Check a date
        </h2>
        <DateCheckForm result={dateCheck} />
      </section>

      <section aria-labelledby="packages" className="space-y-6">
        <h2 id="packages" className="text-5xl">
          Packages
        </h2>
        {vendor.packages.length === 0 ? (
          <p className="text-ink-soft">No packages are open for booking at the moment.</p>
        ) : (
          <ul
            className="grid gap-8 md:grid-cols-2 lg:grid-cols-3"
            style={{ perspective: '1400px' }}
          >
            {vendor.packages.map((item) => (
              <li key={item.id} className="reveal">
                <Tilt className="ui-print relative h-full bg-surface">
                  <PackageTicket
                    label={`${item.category.name}: ${item.service.name}`}
                    title={item.title}
                    priceCents={item.priceCents}
                    depositCents={item.depositCents}
                    attributes={item.attributes}
                  />
                  <p className="px-6 pb-6 sm:px-7">
                    <Link
                      href={`/photographers/${vendor.slug}/packages/${item.id}`}
                      className="font-semibold after:absolute after:inset-0"
                    >
                      See this package
                    </Link>
                  </p>
                </Tilt>
              </li>
            ))}
          </ul>
        )}
      </section>

      <VendorReviews
        reviews={vendor.reviews}
        vendorName={vendor.displayName}
        completedBookings={vendor.completedBookings}
      />

      {vendor.portfolio.length > 0 && (
        <section aria-labelledby="work" className="space-y-6">
          <h2 id="work" className="text-5xl">
            Work
          </h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {vendor.portfolio.map((photo) => (
              <li key={photo.url} className="rounded-control bg-surface p-1.5 shadow-panel">
                <img
                  src={photo.url}
                  alt={photo.altText}
                  loading="lazy"
                  className="aspect-square w-full rounded-[8px] object-cover"
                />
                <p className="px-1 pt-1 text-xs text-ink-soft">{photo.category}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
