'use server';

import { IsoDate } from '@pbm/shared';
import { revalidatePath } from 'next/cache';
import { type ActionResult, toResult } from '@/lib/action-result';
import { requireRole } from '@/lib/session';
import { vendorApi } from '@/lib/vendor-api';

/** Blocks a free day, or frees a day the vendor blocked. */
export async function setDayBlocked(date: string, blocked: boolean): Promise<ActionResult> {
  await requireRole('VENDOR');
  const day = IsoDate.parse(date);
  const result = await toResult(
    await vendorApi(`/availability/${day}`, {
      method: blocked ? 'PUT' : 'DELETE',
      ...(blocked ? { headers: { 'Content-Type': 'application/json' }, body: '{}' } : {}),
    }),
  );
  if (result.ok) revalidatePath('/vendor/calendar');
  return result;
}
