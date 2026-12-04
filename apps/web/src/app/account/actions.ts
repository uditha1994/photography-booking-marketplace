'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { type ActionResult, toResult } from '@/lib/action-result';
import { clientApi } from '@/lib/client-api';
import { requireRole } from '@/lib/session';

const Slug = z.string().regex(/^[a-z0-9-]{1,80}$/);

/** Saves a photographer to the client's shortlist, or takes them off it. */
export async function setShortlisted(slug: string, saved: boolean): Promise<ActionResult> {
  await requireRole('CLIENT');
  const result = await toResult(
    await clientApi(`/shortlist/${Slug.parse(slug)}`, { method: saved ? 'PUT' : 'DELETE' }),
  );
  if (result.ok) {
    revalidatePath('/account');
    revalidatePath(`/photographers/${slug}`);
  }
  return result;
}
