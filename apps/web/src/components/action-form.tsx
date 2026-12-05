'use client';

import { MAX_UPLOAD_BYTES } from '@pbm/shared';
import { Button } from '@pbm/ui';
import { type FormEvent, type ReactNode, useState, useTransition } from 'react';
import type { ActionResult } from '@/lib/action-result';

interface ActionFormProps {
  action: (form: FormData) => Promise<ActionResult>;
  submitLabel: string;
  pendingLabel: string;
  /** Shown after success, for a form that stays on the page. */
  successMessage?: string;
  resetOnSuccess?: boolean;
  submitVariant?: 'primary' | 'quiet' | 'danger';
  children?: ReactNode;
}

/** Runs a server action and keeps what the person typed when it fails. */
export function ActionForm({
  action,
  submitLabel,
  pendingLabel,
  successMessage,
  resetOnSuccess = false,
  submitVariant = 'primary',
  children,
}: ActionFormProps) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);

    const tooLarge = [...form.values()].some(
      (value) => value instanceof File && value.size > MAX_UPLOAD_BYTES,
    );
    if (tooLarge) {
      setResult({ ok: false, message: 'Choose an image smaller than 10 MB', details: [] });
      return;
    }

    setResult(null);
    startTransition(async () => {
      const next = await action(form);
      setResult(next);
      if (next.ok && resetOnSuccess) element.reset();
    });
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-5">
      {children}
      <div role="alert" className="text-alert empty:hidden">
        {result && !result.ok && (
          <>
            <p className="font-semibold">{result.message}</p>
            <ul className="list-disc pl-5">
              {result.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      <p role="status" className="empty:hidden">
        {result?.ok && successMessage}
      </p>
      <Button type="submit" variant={submitVariant} disabled={pending}>
        {pending ? pendingLabel : submitLabel}
      </Button>
    </form>
  );
}
