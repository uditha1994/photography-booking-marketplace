import 'server-only';
import type { SessionUser, UserRole } from '@pbm/shared';
import { getToken } from 'next-auth/jwt';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { fetchMe } from './api';

export async function readAccessToken(): Promise<string | null> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const req = {
    cookies: Object.fromEntries(cookieStore.getAll().map(({ name, value }) => [name, value])),
    headers: Object.fromEntries(headerStore),
  } as unknown as Parameters<typeof getToken>[0]['req'];
  const token = await getToken({ req });
  return token?.accessToken ?? null;
}

/** Asks the API, once per request, so a suspended account is signed out at once. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const accessToken = await readAccessToken();
  return accessToken ? fetchMe(accessToken) : null;
});

export function homeFor(role: UserRole): string {
  return role === 'VENDOR' ? '/vendor' : '/account';
}

/** For pages of one role. Sends everyone else where they belong. */
export async function requireRole(role: UserRole): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  if (user.role !== role) redirect(homeFor(user.role));
  return user;
}
