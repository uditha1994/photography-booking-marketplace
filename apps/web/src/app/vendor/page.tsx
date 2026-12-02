import type { Metadata } from 'next';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Booking requests', robots: { index: false } };

export default async function VendorPage() {
  await requireRole('VENDOR');
  return (
    <div className="space-y-4 py-10">
      <h1 className="text-4xl font-bold">Booking requests</h1>
      <p className="text-ink-soft">You have no booking requests yet.</p>
    </div>
  );
}
