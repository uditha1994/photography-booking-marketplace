'use client';

import { PASSWORD_MIN_LENGTH } from '@pbm/shared';
import { Input } from '@pbm/ui';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { ActionForm } from '@/components/action-form';
import { Field } from '@/components/field';
import type { ActionResult } from '@/lib/action-result';
import { registerVendor } from './actions';

export function JoinForm() {
  const router = useRouter();

  async function join(form: FormData): Promise<ActionResult> {
    const result = await registerVendor(form);
    if (!result.ok) return result;
    const signedIn = await signIn('credentials', {
      email: form.get('email'),
      password: form.get('password'),
      redirect: false,
    });
    router.replace(signedIn?.ok ? '/vendor' : '/sign-in');
    router.refresh();
    return result;
  }

  return (
    <ActionForm action={join} submitLabel="Create account" pendingLabel="Creating account">
      <Field id="name" label="Your name">
        <Input id="name" name="name" autoComplete="name" minLength={2} maxLength={100} required />
      </Field>
      <Field id="email" label="Email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          required
        />
      </Field>
      <Field id="phone" label="Phone" hint="Clients do not see this until a booking is confirmed.">
        <Input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          aria-describedby="phone-hint"
          required
        />
      </Field>
      <Field
        id="new-password"
        label="Password"
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
      >
        <Input
          id="new-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={200}
          aria-describedby="new-password-hint"
          required
        />
      </Field>
    </ActionForm>
  );
}
