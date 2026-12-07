import 'server-only';
import type {
  CategoryList,
  DateCheck,
  DistrictList,
  ListingPage,
  PublicFlags,
  PublicPackageDetail,
  PublicVendor,
  RegisterVendorInput,
  SessionUser,
  SitemapVendors,
} from '@pbm/shared';

export function apiUrl(path: string): string {
  const base = process.env.API_URL;
  if (!base) throw new Error('API_URL is not set');
  return new URL(path, base).toString();
}

export async function fetchCategories(): Promise<CategoryList> {
  const response = await fetch(apiUrl('/v1/vendor-types/PHOTOGRAPHER/categories'));
  if (!response.ok) throw new Error(`Categories request failed with ${response.status}`);
  return (await response.json()) as CategoryList;
}

export async function fetchDistricts(): Promise<DistrictList> {
  const response = await fetch(apiUrl('/v1/districts'));
  if (!response.ok) throw new Error(`Districts request failed with ${response.status}`);
  return (await response.json()) as DistrictList;
}

/** The user a token belongs to, or null when the API no longer accepts it. */
export async function fetchMe(accessToken: string): Promise<SessionUser | null> {
  const response = await fetch(apiUrl('/v1/auth/me'), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Account request failed with ${response.status}`);
  return (await response.json()) as SessionUser;
}

/**
 * Passes on the chain of addresses this server was told, so the API's per-address
 * limits count the visitor rather than this server. The API trusts it only from
 * the proxies named in its TRUST_PROXY.
 */
function forwarded(chain: string | null | undefined): Record<string, string> {
  return chain ? { 'X-Forwarded-For': chain } : {};
}

export function requestLogin(
  input: { email: string; password: string },
  forwardedFor?: string | null,
): Promise<Response> {
  return fetch(apiUrl('/v1/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...forwarded(forwardedFor) },
    body: JSON.stringify(input),
    cache: 'no-store',
  });
}

export function requestRegistration(
  input: RegisterVendorInput,
  role: 'vendor' | 'client',
  forwardedFor?: string | null,
): Promise<Response> {
  return fetch(apiUrl(`/v1/auth/register/${role}`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...forwarded(forwardedFor) },
    body: JSON.stringify(input),
    cache: 'no-store',
  });
}

/** A public read. Answers null on 404 so the page can show its own not-found. */
async function readPublic<T>(path: string): Promise<T | null> {
  const response = await fetch(apiUrl(path), { cache: 'no-store' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Request for ${path} failed with ${response.status}`);
  return (await response.json()) as T;
}

export function fetchListing(category: string, query: URLSearchParams) {
  const search = query.size > 0 ? `?${query.toString()}` : '';
  return readPublic<ListingPage>(
    `/v1/marketplace/categories/${encodeURIComponent(category)}/vendors${search}`,
  );
}

export function fetchPublicVendor(slug: string) {
  return readPublic<PublicVendor>(`/v1/marketplace/vendors/${encodeURIComponent(slug)}`);
}

export function fetchPublicPackage(slug: string, id: string) {
  return readPublic<PublicPackageDetail>(
    `/v1/marketplace/vendors/${encodeURIComponent(slug)}/packages/${encodeURIComponent(id)}`,
  );
}

export function checkDate(slug: string, date: string) {
  return readPublic<DateCheck>(
    `/v1/marketplace/vendors/${encodeURIComponent(slug)}/dates/${encodeURIComponent(date)}`,
  );
}

/** Switches the public site reads. A failure counts as everything off. */
export async function fetchFlags(): Promise<PublicFlags> {
  const response = await fetch(apiUrl('/v1/flags'), { cache: 'no-store' }).catch(() => null);
  if (!response?.ok) return { clientBookingsOpen: false };
  return (await response.json()) as PublicFlags;
}

export async function fetchSitemapVendors(): Promise<SitemapVendors> {
  const response = await fetch(apiUrl('/v1/marketplace/sitemap'), { next: { revalidate: 3600 } });
  if (!response.ok) throw new Error(`Sitemap request failed with ${response.status}`);
  return (await response.json()) as SitemapVendors;
}
