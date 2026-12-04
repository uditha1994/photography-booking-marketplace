'use client';

import { MESSAGE_MAX_LENGTH, maskContactDetails } from '@pbm/shared';
import { Button, Textarea } from '@pbm/ui';
import { useRouter } from 'next/navigation';
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';
import type { ActionResult } from '@/lib/action-result';
import { MaskedText } from './masked-text';

const REFRESH_MS = 20_000;

/**
 * Writes a message. While contact details are hidden, it shows as you type exactly
 * what the other side will read, so nobody is surprised by the mask.
 */
export function MessageComposer({
  action,
  otherName,
  contactsHidden,
}: {
  action: (form: FormData) => Promise<ActionResult>;
  otherName: string;
  contactsHidden: boolean;
}) {
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);

  // New messages arrive by reloading the thread while the page is in view. No socket
  // or queue: the API is read again, which also marks what is on screen as read.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [router]);

  const preview = contactsHidden ? maskContactDetails(body) : null;
  const left = MESSAGE_MAX_LENGTH - body.length;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (body.trim() === '') return;
    const data = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await action(data);
      if (result.ok) setBody('');
      else setError([result.message, ...result.details].join('. '));
    });
  }

  function sendOnShortcut(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      form.current?.requestSubmit();
    }
  }

  return (
    <form ref={form} method="post" onSubmit={submit} className="space-y-3">
      <label htmlFor="message" className="block font-semibold">
        Message to {otherName}
      </label>
      <Textarea
        id="message"
        name="body"
        rows={3}
        maxLength={MESSAGE_MAX_LENGTH}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={sendOnShortcut}
        aria-describedby="message-hint"
        className="[field-sizing:content] max-h-72 min-h-24"
        required
      />
      {preview?.masked && (
        <div role="status" className="rounded-control border-l-4 border-accent bg-accent-soft p-3">
          <p className="text-sm font-semibold">
            {otherName} will see this until the booking is confirmed:
          </p>
          <p className="whitespace-pre-line break-words">
            <MaskedText text={preview.text} />
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p id="message-hint" className="text-sm text-ink-soft">
          {left < 200 ? `${left} characters left. ` : ''}Ctrl or ⌘ and Enter sends.
        </p>
        <Button type="submit" disabled={pending || body.trim() === ''}>
          {pending ? 'Sending' : 'Send message'}
        </Button>
      </div>
      <p role="alert" className="font-semibold text-alert empty:hidden">
        {error}
      </p>
    </form>
  );
}
