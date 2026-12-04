import 'server-only';
import type {
  AvailabilityList,
  EarningsSummary,
  PackageOptions,
  VendorApplication,
  VendorPackage,
  VendorPackageList,
} from '@pbm/shared';
import { notFound } from 'next/navigation';
import { redirect } from 'next/navigation';
import { apiUrl } from './api';
import { readAccessToken } from './session';

/** Calls the signed-in vendor's own application endpoints. */
export function vendorRequest(path: string, init: RequestInit = {}): Promise<Response> {
  return vendorApi(`/application${path}`, init);
}

/** Calls any of the signed-in vendor's own endpoints, under /v1/vendor. */
export async function vendorApi(path: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = await readAccessToken();
  if (!accessToken) redirect('/sign-in');
  const response = await fetch(apiUrl(`/v1/vendor${path}`), {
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

async function readJson<T>(path: string): Promise<T> {
  const response = await vendorApi(path);
  if (!response.ok) throw new Error(`Request for ${path} failed with ${response.status}`);
  return (await response.json()) as T;
}

export function fetchPackages(): Promise<VendorPackageList> {
  return readJson('/packages');
}

export function fetchPackageOptions(): Promise<PackageOptions> {
  return readJson('/package-options');
}

export async function fetchPackage(id: string): Promise<VendorPackage> {
  const { items } = await fetchPackages();
  return items.find((item) => item.id === id) ?? notFound();
}

export function fetchAvailability(from: string, to: string): Promise<AvailabilityList> {
  return readJson(`/availability?from=${from}&to=${to}`);
}

export async function fetchEarnings(): Promise<EarningsSummary> {
  const response = await vendorApi('/earnings');
  if (!response.ok) throw new Error(`Earnings request failed with ${response.status}`);
  return (await response.json()) as EarningsSummary;
}
