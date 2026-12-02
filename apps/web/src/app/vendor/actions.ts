'use server';

import {
  PortfolioItemInput,
  VendorProfileInput,
  VerificationFileInput,
  type VerificationFileKind,
} from '@pbm/shared';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { type ActionResult, invalid, toResult } from '@/lib/action-result';
import { requireRole } from '@/lib/session';
import { vendorRequest } from '@/lib/vendor-api';

async function send(path: string, init: RequestInit): Promise<ActionResult> {
  await requireRole('VENDOR');
  const result = await toResult(await vendorRequest(path, init));
  if (result.ok) revalidatePath('/vendor', 'layout');
  return result;
}

export async function saveProfile(form: FormData): Promise<ActionResult> {
  const input = VendorProfileInput.safeParse({
    vendorType: 'PHOTOGRAPHER',
    displayName: form.get('displayName'),
    bio: form.get('bio'),
    baseDistrict: form.get('baseDistrict'),
    serviceDistricts: form.getAll('serviceDistricts'),
    travelRadiusKm: Number(form.get('travelRadiusKm')),
    languages: form.getAll('languages'),
    teamSize: Number(form.get('teamSize')),
    femaleLed: form.has('femaleLed'),
    attributes: { droneLicensed: form.has('droneLicensed') },
  });
  if (!input.success) return invalid(input.error);
  return send('/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input.data),
  });
}

export async function addPhoto(form: FormData): Promise<ActionResult> {
  const input = PortfolioItemInput.safeParse(Object.fromEntries(form));
  if (!input.success) return invalid(input.error);
  return send('/portfolio', { method: 'POST', body: upload(form, input.data) });
}

export async function removePhoto(id: string): Promise<ActionResult> {
  return send(`/portfolio/${z.uuid().parse(id)}`, { method: 'DELETE' });
}

export async function addDocument(kind: VerificationFileKind, form: FormData) {
  const input = VerificationFileInput.parse({ kind });
  return send('/documents', { method: 'POST', body: upload(form, input) });
}

export async function submitApplication(): Promise<ActionResult> {
  return send('/submit', { method: 'POST' });
}

/** Passes on the file and the checked fields, and nothing else the browser sent. */
function upload(form: FormData, fields: Record<string, string>): FormData {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  const file = form.get('file');
  if (file instanceof File) body.set('file', file);
  return body;
}
