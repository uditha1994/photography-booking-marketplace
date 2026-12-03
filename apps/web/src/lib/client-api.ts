import 'server-only';
import type { Shortlist } from '@pbm/shared';
import { redirect } from 'next/navigation';
import { apiUrl } from './api';
import { readAccessToken } from './session';

/** Calls the API as the signed-in client. */
export async function clientApi(path: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = await readAccessToken();
  if (!accessToken) redirect('/sign-in');
  const response = await fetch(apiUrl(`/v1${path}`), {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (response.status === 401) redirect('/sign-in');
  return response;
}

export async function fetchShortlist(): Promise<Shortlist> {
  const response = await clientApi('/shortlist');
  if (!response.ok) throw new Error(`Shortlist request failed with ${response.status}`);
  return (await response.json()) as Shortlist;
}
