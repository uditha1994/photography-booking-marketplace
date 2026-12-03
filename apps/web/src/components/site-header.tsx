import Link from 'next/link';
import { getCurrentUser, homeFor } from '@/lib/session';
import { SignOutButton } from './sign-out-button';

export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="font-display text-2xl font-bold">
          Photography booking
        </Link>
        <nav aria-label="Account" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {user ? (
            <>
              <Link href={homeFor(user.role)} className="underline underline-offset-4">
                {user.name}
              </Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href="/join" className="underline underline-offset-4">
                Join as a photographer
              </Link>
              <Link href="/sign-in" className="underline underline-offset-4">
                Sign in
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
