import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthFrame } from '@/components/auth-frame';
import { safeNextPath } from '@/lib/next-path';
import { getCurrentUser, homeFor } from '@/lib/session';
import { SignInForm } from './sign-in-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = safeNextPath((await searchParams).next);
  const user = await getCurrentUser();
  if (user) redirect(next ?? homeFor(user.role));
  const signUp = next ? `/sign-up?next=${encodeURIComponent(next)}` : '/sign-up';
  return (
    <AuthFrame title="Sign in" intro="Your bookings, your studio and your messages.">
      <SignInForm next={next} />
      <p>
        New here? <Link href={signUp}>Create an account</Link>
      </p>
      <p>
        A photographer? <Link href="/join">Join as a photographer</Link>
      </p>
    </AuthFrame>
  );
}
