import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeading } from '@/components/page-heading';
import { requireRole } from '@/lib/session';
import { fetchApplication, fetchPackageOptions } from '@/lib/vendor-api';
import { NotApprovedYet } from '../../not-approved-yet';
import { savePackage } from '../actions';
import { PackageBuilder } from '../package-builder';

export const metadata: Metadata = { title: 'New package' };

export default async function NewPackagePage() {
  await requireRole('VENDOR');
  const application = await fetchApplication();
  if (application.status !== 'APPROVED') return <NotApprovedYet title="New package" />;
  const options = await fetchPackageOptions();
  return (
    <>
      <p>
        <Link href="/vendor/packages">Back to packages</Link>
      </p>
      <PageHeading title="New package">
        It is saved as a draft. Publish it from your packages when it is ready.
      </PageHeading>
      <PackageBuilder options={options} initial={null} action={savePackage.bind(null, null)} />
    </>
  );
}
