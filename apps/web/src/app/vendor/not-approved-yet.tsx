import Link from 'next/link';
import { PageHeading } from '@/components/page-heading';

export function NotApprovedYet({ title }: { title: string }) {
  return (
    <>
      <PageHeading title={title}>This opens once your application is approved.</PageHeading>
      <p>
        <Link href="/vendor">See your application</Link>
      </p>
    </>
  );
}
