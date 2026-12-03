import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { PageHeading } from '@/components/page-heading';
import { requireRole } from '@/lib/session';
import { fetchApplication, fetchPackage, fetchPackageOptions } from '@/lib/vendor-api';
import { NotApprovedYet } from '../../not-approved-yet';
import { savePackage } from '../actions';
import { PackageBuilder } from '../package-builder';

export const metadata: Metadata = { title: 'Edit package' };

export default async function EditPackagePage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole('VENDOR');
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const application = await fetchApplication();
  if (application.status !== 'APPROVED') return <NotApprovedYet title="Edit package" />;
  const [options, initial] = await Promise.all([fetchPackageOptions(), fetchPackage(id.data)]);
  return (
    <>
      <p>
        <Link href="/vendor/packages">Back to packages</Link>
      </p>
      <PageHeading title="Edit package" />
      <PackageBuilder
        options={options}
        initial={initial}
        action={savePackage.bind(null, initial.id)}
      />
    </>
  );
}
