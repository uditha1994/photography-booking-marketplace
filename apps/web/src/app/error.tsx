'use client';

import { Button } from '@pbm/ui';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="space-y-4 py-16">
      <h1 className="text-4xl font-bold">This page could not load</h1>
      <p>The service did not respond. Check your connection and try again.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
