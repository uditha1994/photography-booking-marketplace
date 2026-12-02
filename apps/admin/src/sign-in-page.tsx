import { LoginInput } from '@pbm/shared';
import { Button, SignInFields } from '@pbm/ui';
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
    <main className="mx-auto max-w-sm space-y-6 px-4 py-12">
      <h1 className="text-4xl font-bold">Admin sign in</h1>
      <form method="post" onSubmit={submit} className="space-y-4">
        <SignInFields />
        <p role="alert" className="text-alert empty:hidden">
          {mutation.error?.message}
        </p>
        <Button type="submit" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Signing in' : 'Sign in'}
        </Button>
      </form>
    </main>
  );
}
