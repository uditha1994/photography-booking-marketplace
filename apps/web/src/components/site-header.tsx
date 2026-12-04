import { BRAND } from '@pbm/shared';
import { Logo, ThemeSwitch } from '@pbm/ui';
import Link from 'next/link';
import { getCurrentUser, homeFor } from '@/lib/session';
import { SignOutButton } from './sign-out-button';

export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" aria-label={`${BRAND.name} home`} className="no-underline">
          <Logo name={BRAND.name} />
        </Link>
        <nav aria-label="Account" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {user ? (
            <>
              <Link href={homeFor(user.role)} className="font-semibold">
                {user.role === 'VENDOR' ? 'Your studio' : 'Your bookings'}
              </Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href="/join">Join as a photographer</Link>
              <Link href="/sign-in" className="font-semibold">
                Sign in
              </Link>
            </>
          )}
          <ThemeSwitch />
        </nav>
      </div>
    </header>
  );
}
