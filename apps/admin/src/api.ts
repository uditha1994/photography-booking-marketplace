import { ApiError, FeatureFlagList, type LoginInput, SessionUser } from '@pbm/shared';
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

async function send(path: string, init?: RequestInit): Promise<Response> {
  if (typeof BASE_URL !== 'string') throw new Error('VITE_API_URL is not set');
  const response = await fetch(new URL(path, BASE_URL), { ...init, credentials: 'include' });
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
  return read(SessionUser, '/v1/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function signOut() {
  return send('/v1/auth/admin/logout', { method: 'POST' });
}

export function fetchFeatureFlags() {
  return read(FeatureFlagList, '/v1/admin/feature-flags');
}
