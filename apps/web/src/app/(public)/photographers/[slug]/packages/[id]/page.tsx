import { formatRupees } from '@pbm/shared';
import { PrintStack } from '@pbm/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DateCheckForm } from '@/components/date-check';
import { PackageTicket } from '@/components/package-ticket';
import { fetchPublicPackage } from '@/lib/api';
import { readDateCheck } from '../../read-date';

type Params = Promise<{ slug: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug, id } = await params;
  const detail = await fetchPublicPackage(slug, id);
  return detail
    ? {
        title: `${detail.package.title} by ${detail.vendor.displayName}`,
        description: `${detail.package.service.name} package for ${formatRupees(detail.package.priceCents)}, with every inclusion stated.`,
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
  const [detail, dateCheck] = await Promise.all([
    fetchPublicPackage(slug, id),
    readDateCheck(slug, searchParams),
  ]);
  if (!detail) notFound();
  const { vendor, package: item } = detail;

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
        <section className="space-y-2 rounded-panel bg-sapphire-soft p-5">
          <h2 className="text-2xl">How booking works</h2>
          <p>
            You send a request for a date. The photographer answers within a day. The date is yours
            once they receive the {formatRupees(item.depositCents)} deposit. Booking requests open
            soon.
          </p>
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
