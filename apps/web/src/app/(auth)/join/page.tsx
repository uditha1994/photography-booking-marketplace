import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthFrame } from '@/components/auth-frame';
import { getCurrentUser, homeFor } from '@/lib/session';
import { SignUpForm } from '@/components/sign-up-form';
import { registerVendor } from './actions';

export const metadata: Metadata = { title: 'Join as a photographer' };

export default async function JoinPage() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return (
    <AuthFrame
      title="Join as a photographer"
      intro="Create an account, then add your profile, photos and ID. We review every application before a profile goes live."
    >
      <SignUpForm
        register={registerVendor}
        destination="/vendor"
        phoneHint="Clients do not see this until a booking is confirmed."
      />
      <p>
        Already have an account? <Link href="/sign-in">Sign in</Link>
      </p>
    </AuthFrame>
  );
}
