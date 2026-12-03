import type { Metadata } from 'next';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Your bookings', robots: { index: false } };

export default async function AccountPage() {
  await requireRole('CLIENT');
  return (
    <div className="space-y-4 py-10">
      <h1 className="text-5xl sm:text-6xl">Your bookings</h1>
      <p className="text-ink-soft">You have no bookings yet.</p>
    </div>
  );
}
