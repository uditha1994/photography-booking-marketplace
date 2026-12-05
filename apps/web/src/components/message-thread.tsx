import type { MessageThread as Thread } from '@pbm/shared';
import { cn } from '@pbm/ui';
import { sendMessage } from '@/app/bookings/actions';
import { moment } from '@/lib/dates';
import { MaskedText } from './masked-text';
import { MessageComposer } from './message-composer';

/**
 * The conversation on a booking. Before confirmation the API has already hidden phone
 * numbers, emails and links on both sides; this only draws what it was given.
 */
export function MessageThread({
  reference,
  thread,
  otherName,
}: {
  reference: string;
  thread: Thread;
  otherName: string;
}) {
  const lastMine = thread.items.findLast((item) => item.mine);
  return (
    <section aria-labelledby="messages" className="space-y-4">
      <h2 id="messages" className="text-3xl">
        Messages
      </h2>
      {thread.contactsHidden && (
        <p className="max-w-prose text-ink-soft">
          Phone numbers, email addresses and links are hidden from both of you until the booking is
          confirmed. Agree the details here.
        </p>
      )}
      {thread.items.length === 0 ? (
        <p className="text-ink-soft">
          No messages yet. Ask about timings, the venue, or anything the package does not say.
        </p>
      ) : (
        <ol className="space-y-3" aria-label={`Messages with ${otherName}`}>
          {thread.items.map((item) => (
            <li
              key={item.id}
              className={cn('flex flex-col gap-1', item.mine ? 'items-end' : 'items-start')}
            >
              <div
                className={cn(
                  'max-w-[85%] rounded-panel px-4 py-3 break-words whitespace-pre-line sm:max-w-[75%]',
                  item.mine
                    ? 'rounded-br-[3px] bg-accent-soft'
                    : 'rounded-bl-[3px] border border-line bg-surface',
                )}
              >
                <span className="sr-only">{item.mine ? 'You' : otherName}: </span>
                <MaskedText text={item.body} />
              </div>
              <p className="text-xs text-ink-soft">
                {moment(item.at)}
                {item === lastMine &&
                  (item.readAt ? `. Seen ${moment(item.readAt)}` : '. Not seen yet')}
              </p>
            </li>
          ))}
        </ol>
      )}
      {thread.canSend ? (
        <MessageComposer
          action={sendMessage.bind(null, reference)}
          otherName={otherName}
          contactsHidden={thread.contactsHidden}
        />
      ) : (
        <p className="text-ink-soft">This booking is closed, so the conversation is too.</p>
      )}
    </section>
  );
}
