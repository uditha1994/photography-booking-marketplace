import { Button } from '@pbm/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Outlet } from 'react-router';
import { fetchMe, signOut } from './api';
import { SignInPage } from './sign-in-page';

/** Shows the console to a signed-in admin and the sign-in form to anyone else. */
export function Shell() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe });
  const leave = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(['me'], null);
    },
  });

  if (me.isPending) return <p className="p-6">Loading</p>;
  if (me.isError) {
    return (
      <div role="alert" className="space-y-4 p-6">
        <p>The service did not respond. Check that the API is running and try again.</p>
        <Button onClick={() => me.refetch()}>Try again</Button>
      </div>
    );
  }
  if (!me.data) return <SignInPage />;

  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <span className="font-display text-2xl font-bold">Admin console</span>
          <div className="flex items-center gap-4">
            <span>{me.data.name}</span>
            <Button variant="quiet" disabled={leave.isPending} onClick={() => leave.mutate()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </>
  );
}
