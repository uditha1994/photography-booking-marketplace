import { BRAND, LoginInput } from '@pbm/shared';
import { ApertureMark, Button, SignInFields } from '@pbm/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { signIn } from './api';

export function SignInPage() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (form: FormData) =>
      signIn(LoginInput.parse({ email: form.get('email'), password: form.get('password') })),
    onSuccess: (user) => queryClient.setQueryData(['me'], user),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate(new FormData(event.currentTarget));
  }

  return (
    <div className="on-night night-glow grid min-h-dvh place-items-center px-4 py-12">
      <main className="w-full max-w-sm space-y-6">
        <div className="space-y-3 text-center">
          <ApertureMark className="mx-auto size-16" />
          <h1 className="text-5xl">{BRAND.name} admin</h1>
        </div>
        <form
          method="post"
          onSubmit={submit}
          className="panel space-y-4 p-6 text-ink [--focus:var(--color-sapphire)]"
        >
          <SignInFields />
          <p role="alert" className="text-alert empty:hidden">
            {mutation.error?.message}
          </p>
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? 'Signing in' : 'Sign in'}
          </Button>
        </form>
      </main>
    </div>
  );
}
