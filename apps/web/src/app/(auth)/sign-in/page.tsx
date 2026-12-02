import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser, homeFor } from '@/lib/session';
import { SignInForm } from './sign-in-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignInPage() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return (
    <div className="mx-auto max-w-sm space-y-6 py-10">
      <h1 className="text-4xl font-bold">Sign in</h1>
      <SignInForm />
    </div>
  );
}
