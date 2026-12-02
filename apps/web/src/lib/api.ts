import 'server-only';
import type { CategoryList, SessionUser } from '@pbm/shared';

function apiUrl(path: string): string {
  const base = process.env.API_URL;
  if (!base) throw new Error('API_URL is not set');
  return new URL(path, base).toString();
}

export async function fetchCategories(): Promise<CategoryList> {
  const response = await fetch(apiUrl('/v1/vendor-types/PHOTOGRAPHER/categories'));
  if (!response.ok) throw new Error(`Categories request failed with ${response.status}`);
  return (await response.json()) as CategoryList;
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

export function requestLogin(input: { email: string; password: string }): Promise<Response> {
  return fetch(apiUrl('/v1/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    cache: 'no-store',
  });
}
