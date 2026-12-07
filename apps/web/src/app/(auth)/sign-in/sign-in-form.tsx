'use client';

import { Button, SignInFields } from '@pbm/ui';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';

export function SignInForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const result = await signIn('credentials', {
        email: form.get('email'),
        password: form.get('password'),
        redirect: false,
      });
      if (result?.ok) {
        router.replace(next ?? '/dashboard');
        router.refresh();
        return;
      }
      setError(
        result?.error === 'CredentialsSignin'
          ? 'The email or password is not correct.'
          : result?.error === 'RATE_LIMITED'
            ? 'Too many sign-in attempts. Wait 15 minutes, then try again.'
            : 'Sign in is not available right now. Try again in a minute.',
      );
    } catch {
      setError('Sign in is not available right now. Check your connection and try again.');
    }
    setPending(false);
  }

  // method="post" keeps the password out of the address bar if script has not loaded.
  return (
    <form method="post" onSubmit={submit} className="space-y-4">
      <SignInFields />
      <p role="alert" className="text-alert empty:hidden">
        {error}
      </p>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? 'Signing in' : 'Sign in'}
      </Button>
    </form>
  );
}
