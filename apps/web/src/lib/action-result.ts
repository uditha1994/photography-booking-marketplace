import { ApiError } from '@pbm/shared';
import { z } from 'zod';

export type ActionResult = { ok: true } | { ok: false; message: string; details: string[] };

const FlattenedError = z.object({
  formErrors: z.array(z.string()),
  fieldErrors: z.record(z.string(), z.array(z.string()).optional()),
});

function listMessages(error: z.infer<typeof FlattenedError>): string[] {
  return [...error.formErrors, ...Object.values(error.fieldErrors).flatMap((list) => list ?? [])];
}

export function invalid(error: z.ZodError): ActionResult {
  return {
    ok: false,
    message: 'Check these and try again',
    details: listMessages(z.flattenError(error)),
  };
}

/** Turns an API response into what a form shows. */
export async function toResult(response: Response): Promise<ActionResult> {
  if (response.ok) return { ok: true };
  if (response.status === 413) {
    return { ok: false, message: 'Choose an image smaller than 10 MB', details: [] };
  }
  const body = ApiError.safeParse(await response.json().catch(() => null));
  if (!body.success || response.status >= 500) {
    return {
      ok: false,
      message: 'The service did not respond. Try again in a minute',
      details: [],
    };
  }
  const details = FlattenedError.safeParse(body.data.error.details);
  return {
    ok: false,
    message: body.data.error.message,
    details: details.success ? listMessages(details.data) : [],
  };
}
