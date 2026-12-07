import { addDays, BOOKING_MIN_DAYS_AHEAD, formatRupees, todayInSriLanka } from '@pbm/shared';
import { controlClass, Input, PrintStack, Textarea } from '@pbm/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requestBooking } from '@/app/bookings/actions';
import { ActionForm } from '@/components/action-form';
import { DateCheckForm } from '@/components/date-check';
import { Field } from '@/components/field';
import { PackageTicket } from '@/components/package-ticket';
import { fetchFlags, fetchPublicPackage, fetchPublicVendor } from '@/lib/api';
import { getCurrentUser } from '@/lib/session';
import { readDateCheck } from '../../read-date';

type Params = Promise<{ slug: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug, id } = await params;
  const detail = await fetchPublicPackage(slug, id);
  return detail
    ? {
        title: `${detail.package.title} by ${detail.vendor.displayName}`,
        description: `${detail.package.service.name} package for ${formatRupees(detail.package.priceCents)}, with every inclusion stated.`,
        alternates: { canonical: `/photographers/${slug}/packages/${id}` },
      }
    : {};
}

export default async function PackagePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug, id } = await params;
  const [detail, profile, dateCheck, user, flags] = await Promise.all([
    fetchPublicPackage(slug, id),
    fetchPublicVendor(slug),
    readDateCheck(slug, searchParams),
    getCurrentUser(),
    fetchFlags(),
  ]);
  if (!detail || !profile) notFound();
  const { vendor, package: item } = detail;
  const here = `/photographers/${vendor.slug}/packages/${item.id}`;
  const districts = [
    profile.baseDistrict,
    ...profile.serviceDistricts.filter((district) => district.code !== profile.baseDistrict.code),
  ];
  const today = todayInSriLanka();

  return (
    <div className="grid gap-12 pt-8 lg:grid-cols-[1fr_24rem] lg:items-start">
      <div className="space-y-8">
        <p>
          <Link href={`/photographers/${vendor.slug}`}>Back to {vendor.displayName}</Link>
        </p>
        <header className="space-y-3">
          <p className="font-semibold text-ink-soft">
            {item.category.name}: {item.service.name}, by {vendor.displayName} in{' '}
            {vendor.baseDistrict}
          </p>
          <h1 className="text-5xl sm:text-6xl">{item.title}</h1>
          {item.description && (
            <p className="max-w-prose whitespace-pre-line text-lg">{item.description}</p>
          )}
        </header>
        <section className="panel p-5 sm:p-7">
          <DateCheckForm result={dateCheck} />
        </section>
        <section aria-labelledby="request" className="panel space-y-4 p-5 sm:p-7">
          <h2 id="request" className="text-3xl">
            Request this package
          </h2>
          <p className="max-w-prose text-ink-soft">
            {vendor.displayName} answers within a day. If they accept, you pay the{' '}
            {formatRupees(item.depositCents)} deposit by bank transfer and send the slip. The date
            is yours once they receive it.
          </p>
          {!flags.clientBookingsOpen && (
            <p className="max-w-prose rounded-control bg-accent-soft px-4 py-3">
              <span className="font-semibold">Booking opens soon.</span> We are bringing
              photographers on board first. Save {vendor.displayName} to your shortlist from their
              profile, and send your request when booking opens.
            </p>
          )}
          {flags.clientBookingsOpen && user?.role === 'CLIENT' && (
            <ActionForm action={requestBooking} submitLabel="Send request" pendingLabel="Sending">
              <input type="hidden" name="packageId" value={item.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="eventDate" label="Date">
                  <Input
                    id="eventDate"
                    name="eventDate"
                    type="date"
                    min={addDays(today, BOOKING_MIN_DAYS_AHEAD)}
                    defaultValue={dateCheck?.available ? dateCheck.date : undefined}
                    required
                  />
                </Field>
                <Field id="district" label="District">
                  <select
                    id="district"
                    name="district"
                    className={controlClass}
                    defaultValue={profile.baseDistrict.code}
                    required
                  >
                    {districts.map((district) => (
                      <option key={district.code} value={district.code}>
                        {district.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field id="venue" label="Venue" hint="A home address, hall or hotel.">
                <Input
                  id="venue"
                  name="venue"
                  autoComplete="street-address"
                  minLength={2}
                  maxLength={200}
                  aria-describedby="venue-hint"
                  required
                />
              </Field>
              <Field id="clientNote" label="Anything they should know" hint="Optional.">
                <Textarea
                  id="clientNote"
                  name="clientNote"
                  rows={3}
                  maxLength={1000}
                  aria-describedby="clientNote-hint"
                />
              </Field>
            </ActionForm>
          )}
          {flags.clientBookingsOpen && !user && (
            <p>
              <Link href={`/sign-up?next=${encodeURIComponent(here)}`}>Create an account</Link> or{' '}
              <Link href={`/sign-in?next=${encodeURIComponent(here)}`}>sign in</Link> to send a
              request.
            </p>
          )}
          {flags.clientBookingsOpen && user && user.role !== 'CLIENT' && (
            <p className="text-ink-soft">Requests are sent from a client account.</p>
          )}
        </section>
      </div>
      <PrintStack className="mx-auto w-full max-w-sm">
        <PackageTicket
          label={vendor.displayName}
          title={item.title}
          priceCents={item.priceCents}
          depositCents={item.depositCents}
          attributes={item.attributes}
        />
      </PrintStack>
    </div>
  );
}
