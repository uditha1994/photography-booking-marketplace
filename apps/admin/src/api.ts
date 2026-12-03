import {
  AdminCategoryList,
  ApiError,
  type CategoryUpdate,
  type ApplicationDecision,
  ApplicationDetail,
  ApplicationList,
  FeatureFlagList,
  type LoginInput,
  SessionUser,
} from '@pbm/shared';
import type { z } from 'zod';

const BASE_URL: unknown = import.meta.env.VITE_API_URL;

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function apiUrl(path: string): string {
  if (typeof BASE_URL !== 'string') throw new Error('VITE_API_URL is not set');
  return new URL(path, BASE_URL).toString();
}

function postJson(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(apiUrl(path), { ...init, credentials: 'include' });
  if (response.ok) return response;
  const body = ApiError.safeParse(await response.json().catch(() => null));
  throw new RequestError(
    response.status,
    body.success ? body.data.error.message : 'The service did not respond as expected',
  );
}

async function read<T extends z.ZodType>(
  schema: T,
  path: string,
  init?: RequestInit,
): Promise<z.output<T>> {
  return schema.parse(await (await send(path, init)).json());
}

/** The signed-in admin, or null when nobody is signed in. */
export async function fetchMe(): Promise<SessionUser | null> {
  try {
    return await read(SessionUser, '/v1/auth/me');
  } catch (error) {
    if (error instanceof RequestError && error.status === 401) return null;
    throw error;
  }
}

export function signIn(input: LoginInput) {
  return read(SessionUser, '/v1/auth/admin/login', postJson(input));
}

export function signOut() {
  return send('/v1/auth/admin/logout', { method: 'POST' });
}

export function fetchFeatureFlags() {
  return read(FeatureFlagList, '/v1/admin/feature-flags');
}

export function fetchApplications(cursor: string | null) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
  return read(ApplicationList, `/v1/admin/vendor-applications${query}`);
}

export function fetchApplication(vendorId: string) {
  return read(ApplicationDetail, `/v1/admin/vendor-applications/${encodeURIComponent(vendorId)}`);
}

export function decideApplication(vendorId: string, decision: ApplicationDecision) {
  return read(
    ApplicationDetail,
    `/v1/admin/vendor-applications/${encodeURIComponent(vendorId)}/decision`,
    postJson(decision),
  );
}

/** Works only with the admin cookie, which the browser sends to the API by itself. */
export function documentUrl(fileId: string): string {
  return apiUrl(`/v1/admin/documents/${encodeURIComponent(fileId)}`);
}

export function fetchCategories() {
  return read(AdminCategoryList, '/v1/admin/categories');
}

export function updateCategory(id: string, update: CategoryUpdate) {
  return read(AdminCategoryList, `/v1/admin/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(update),
  });
}
