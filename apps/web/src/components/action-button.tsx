'use client';

import { Button } from '@pbm/ui';
import { useState, useTransition } from 'react';
import type { ActionResult } from '@/lib/action-result';

/** One button that runs a server action and says why it failed. */
export function ActionButton({
  action,
  label,
  pendingLabel,
  variant = 'quiet',
}: {
  action: () => Promise<ActionResult>;
  label: string;
  pendingLabel: string;
  variant?: 'primary' | 'quiet' | 'danger';
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        variant={variant}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await action();
            setError(result.ok ? null : result.message);
          })
        }
      >
        {pending ? pendingLabel : label}
      </Button>
      <span role="alert" className="text-sm text-alert empty:hidden">
        {error}
      </span>
    </span>
  );
}
