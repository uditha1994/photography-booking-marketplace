import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser, homeFor } from '@/lib/session';
import { JoinForm } from './join-form';

export const metadata: Metadata = { title: 'Join as a photographer' };

export default async function JoinPage() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return (
    <div className="mx-auto max-w-md space-y-6 py-10">
      <h1 className="text-4xl font-bold">Join as a photographer</h1>
      <p>
        Create an account, then add your profile, photos and ID. We review every application before
        a profile goes live.
      </p>
      <JoinForm />
      <p>
        Already have an account?{' '}
        <Link href="/sign-in" className="underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}
