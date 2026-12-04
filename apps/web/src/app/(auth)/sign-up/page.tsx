import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthFrame } from '@/components/auth-frame';
import { SignUpForm } from '@/components/sign-up-form';
import { safeNextPath } from '@/lib/next-path';
import { getCurrentUser, homeFor } from '@/lib/session';
import { registerClient } from '../join/actions';

export const metadata: Metadata = { title: 'Create an account' };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = safeNextPath((await searchParams).next);
  const user = await getCurrentUser();
  if (user) redirect(next ?? homeFor(user.role));
  const signIn = next ? `/sign-in?next=${encodeURIComponent(next)}` : '/sign-in';
  return (
    <AuthFrame
      title="Create an account"
      intro="Send booking requests, keep a shortlist and see every booking in one place."
    >
      <SignUpForm
        register={registerClient}
        destination={next ?? '/account'}
        phoneHint="Your photographer sees this only once your booking is confirmed."
      />
      <p>
        Already have an account? <Link href={signIn}>Sign in</Link>
      </p>
      <p>
        A photographer? <Link href="/join">Join as a photographer</Link>
      </p>
    </AuthFrame>
  );
}
