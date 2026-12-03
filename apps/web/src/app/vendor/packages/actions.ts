'use server';

import { attributeFields, PackageInput } from '@pbm/shared';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { type ActionResult, invalid, toResult } from '@/lib/action-result';
import { requireRole } from '@/lib/session';
import { vendorApi } from '@/lib/vendor-api';

/** Rupees as typed, to whole cents. Empty stays empty so the schema can say so. */
function toCents(value: FormDataEntryValue | null): number {
  const text = typeof value === 'string' ? value.replaceAll(',', '').trim() : '';
  return text === '' ? Number.NaN : Math.round(Number(text) * 100);
}

function readPackage(form: FormData) {
  const attributes: Record<string, number | boolean> = {};
  for (const [key, field] of Object.entries(attributeFields.photography)) {
    if (field.kind === 'boolean') {
      attributes[key] = form.has(key);
    } else {
      const value = form.get(key);
      if (typeof value === 'string' && value.trim() !== '') attributes[key] = Number(value);
    }
  }
  return PackageInput.safeParse({
    service: form.get('service'),
    title: form.get('title'),
    description: form.get('description') || undefined,
    priceCents: toCents(form.get('price')),
    depositCents: toCents(form.get('deposit')),
    attributes,
  });
}

async function send(path: string, init: RequestInit): Promise<ActionResult> {
  await requireRole('VENDOR');
  const result = await toResult(await vendorApi(path, init));
  if (result.ok) revalidatePath('/vendor/packages');
  return result;
}

/** Saves a new package, or changes the one with this id. */
export async function savePackage(id: string | null, form: FormData): Promise<ActionResult> {
  const input = readPackage(form);
  if (!input.success) return invalid(input.error);
  const result = await send(id ? `/packages/${z.uuid().parse(id)}` : '/packages', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input.data),
  });
  if (result.ok) redirect('/vendor/packages');
  return result;
}

export async function publishPackage(id: string): Promise<ActionResult> {
  return send(`/packages/${z.uuid().parse(id)}/publish`, { method: 'POST' });
}

export async function archivePackage(id: string): Promise<ActionResult> {
  return send(`/packages/${z.uuid().parse(id)}/archive`, { method: 'POST' });
}
