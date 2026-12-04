import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthFrame } from '@/components/auth-frame';
import { getCurrentUser, homeFor } from '@/lib/session';
import { SignInForm } from './sign-in-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignInPage() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return (
    <AuthFrame title="Sign in" intro="Your bookings, your studio and your messages.">
      <SignInForm />
      <p>
        New photographer? <Link href="/join">Join as a photographer</Link>
      </p>
    </AuthFrame>
  );
}
