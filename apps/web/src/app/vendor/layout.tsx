import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { robots: { index: false } };

export default async function VendorLayout({ children }: { children: ReactNode }) {
  await requireRole('VENDOR');
  return <div className="max-w-5xl space-y-8 py-10">{children}</div>;
}
