'use server';

import { RegisterVendorInput } from '@pbm/shared';
import { type ActionResult, invalid, toResult } from '@/lib/action-result';
import { requestVendorRegistration } from '@/lib/api';

export async function registerVendor(form: FormData): Promise<ActionResult> {
  const input = RegisterVendorInput.safeParse(Object.fromEntries(form));
  if (!input.success) return invalid(input.error);
  return toResult(await requestVendorRegistration(input.data));
}
