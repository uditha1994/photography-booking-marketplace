import { formatRupees, type PackageStatus } from '@pbm/shared';
import { buttonVariants, type StatusTone, StatusPill } from '@pbm/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionButton } from '@/components/action-button';
import { BackToApplication } from '@/components/back-to-application';
import { PageHeading } from '@/components/page-heading';
import { requireRole } from '@/lib/session';
import { fetchApplication, fetchPackages } from '@/lib/vendor-api';
import { archivePackage, publishPackage } from './actions';
import { NotApprovedYet } from '../not-approved-yet';

export const metadata: Metadata = { title: 'Packages' };

const statusPill: Record<PackageStatus, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  PUBLISHED: { label: 'Published', tone: 'done' },
  ARCHIVED: { label: 'Archived', tone: 'waiting' },
};

export default async function PackagesPage() {
  await requireRole('VENDOR');
  const application = await fetchApplication();
  if (application.status !== 'APPROVED') return <NotApprovedYet title="Packages" />;
  const { items } = await fetchPackages();

  return (
    <>
      <BackToApplication />
      <PageHeading title="Packages">
        Clients book a package, never a bare price. Say exactly what each one includes.
      </PageHeading>
      <Link href="/vendor/packages/new" className={buttonVariants()}>
        New package
      </Link>
      {items.length === 0 ? (
        <p className="text-lg text-ink-soft">
          You have no packages yet. Start with the one clients ask for most.
        </p>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {items.map((item) => {
            const pill = statusPill[item.status];
            return (
              <li key={item.id} className="panel flex flex-col gap-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink-soft">
                    {item.category.name}: {item.service.name}
                  </p>
                  <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
                </div>
                <h2 className="text-3xl break-words">{item.title}</h2>
                <p className="font-display text-4xl font-bold text-sapphire">
                  {formatRupees(item.priceCents)}
                </p>
                <p className="text-sm text-ink-soft">Deposit {formatRupees(item.depositCents)}</p>
                <div className="mt-auto flex flex-wrap items-start gap-3 border-t-2 border-dashed border-line pt-4">
                  <Link
                    href={`/vendor/packages/${item.id}`}
                    className={buttonVariants({ variant: 'quiet' })}
                  >
                    Edit
                  </Link>
                  {item.status === 'PUBLISHED' ? (
                    <ActionButton
                      action={archivePackage.bind(null, item.id)}
                      label="Archive"
                      pendingLabel="Archiving"
                    />
                  ) : (
                    <ActionButton
                      action={publishPackage.bind(null, item.id)}
                      label="Publish"
                      pendingLabel="Publishing"
                      variant="primary"
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
