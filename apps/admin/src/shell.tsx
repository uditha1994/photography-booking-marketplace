import { BRAND } from '@pbm/shared';
import { Button, Logo, ThemeSwitch } from '@pbm/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { NavLink, Outlet } from 'react-router';
import { fetchMe, signOut } from './api';
import { SignInPage } from './sign-in-page';

const sections = [
  { to: '/', label: 'Vendor applications' },
  { to: '/disputes', label: 'Disputes' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/vendors', label: 'Vendors' },
  { to: '/metrics', label: 'Metrics' },
  { to: '/categories', label: 'Categories' },
  { to: '/feature-flags', label: 'Feature flags' },
];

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
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="on-stage flex flex-col gap-6 p-4 lg:sticky lg:top-0 lg:h-dvh lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 lg:block">
          <p className="flex items-baseline gap-2">
            <Logo name={BRAND.name} />
            <span className="text-ink-soft">Admin</span>
          </p>
          <ThemeSwitch className="lg:mt-4" />
        </div>
        <nav aria-label="Sections">
          <ul className="flex flex-wrap gap-1 lg:flex-col">
            {sections.map(({ to, label }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  className="block rounded-control px-3 py-2 text-ink-soft no-underline hover:bg-sunk hover:text-ink aria-[current=page]:bg-accent aria-[current=page]:font-semibold aria-[current=page]:text-accent-ink"
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto hidden space-y-3 lg:block">
          <p className="text-ink-soft">{me.data.name}</p>
          <Button variant="quiet" disabled={leave.isPending} onClick={() => leave.mutate()}>
            Sign out
          </Button>
        </div>
      </aside>
      <div>
        <div className="flex items-center justify-end gap-4 border-b border-line px-4 py-2 lg:hidden">
          <span>{me.data.name}</span>
          <Button variant="quiet" disabled={leave.isPending} onClick={() => leave.mutate()}>
            Sign out
          </Button>
        </div>
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8 lg:py-12">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
