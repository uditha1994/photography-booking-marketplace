import 'server-only';
import type { VendorApplication } from '@pbm/shared';
import { redirect } from 'next/navigation';
import { apiUrl } from './api';
import { readAccessToken } from './session';

/** Calls the signed-in vendor's own application endpoints. */
export async function vendorRequest(path: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = await readAccessToken();
  if (!accessToken) redirect('/sign-in');
  const response = await fetch(apiUrl(`/v1/vendor/application${path}`), {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (response.status === 401) redirect('/sign-in');
  return response;
}

export async function fetchApplication(): Promise<VendorApplication> {
  const response = await vendorRequest('');
  if (!response.ok) throw new Error(`Application request failed with ${response.status}`);
  return (await response.json()) as VendorApplication;
}

export function canEditProfile({ status }: VendorApplication): boolean {
  return status === 'DRAFT' || status === 'REJECTED' || status === 'APPROVED';
}

export function canSubmit({ status }: VendorApplication): boolean {
  return status === 'DRAFT' || status === 'REJECTED';
}
