'use client';

import { Button } from '@pbm/ui';
import { useOptimistic, useState, useTransition } from 'react';
import { setShortlisted } from '@/app/account/actions';

/** Adds a photographer to the shortlist or takes them off, at once. */
export function ShortlistButton({ slug, saved }: { slug: string; saved: boolean }) {
  const [shown, setShown] = useOptimistic(saved);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        variant="light"
        aria-pressed={shown}
        onClick={() =>
          startTransition(async () => {
            setShown(!shown);
            const result = await setShortlisted(slug, !shown);
            setError(result.ok ? null : result.message);
          })
        }
      >
        {shown ? 'On your shortlist' : 'Add to shortlist'}
      </Button>
      <span role="alert" className="text-sm text-lotus empty:hidden">
        {error}
      </span>
    </span>
  );
}
