import { redirect } from 'next/navigation';
import { getCurrentUser, homeFor } from '@/lib/session';

/** Sends a signed-in user to the dashboard of their role. */
export default async function DashboardPage() {
  const user = await getCurrentUser();
  redirect(user ? homeFor(user.role) : '/sign-in');
}
