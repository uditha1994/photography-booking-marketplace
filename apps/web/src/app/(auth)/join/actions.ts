'use server';

import { RegisterClientInput, RegisterVendorInput } from '@pbm/shared';
import { type ActionResult, invalid, toResult } from '@/lib/action-result';
import { requestRegistration } from '@/lib/api';

export async function registerVendor(form: FormData): Promise<ActionResult> {
  const input = RegisterVendorInput.safeParse(Object.fromEntries(form));
  if (!input.success) return invalid(input.error);
  return toResult(await requestRegistration(input.data, 'vendor'));
}

export async function registerClient(form: FormData): Promise<ActionResult> {
  const input = RegisterClientInput.safeParse(Object.fromEntries(form));
  if (!input.success) return invalid(input.error);
  return toResult(await requestRegistration(input.data, 'client'));
}
