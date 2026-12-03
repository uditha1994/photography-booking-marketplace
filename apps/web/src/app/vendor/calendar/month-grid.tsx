'use client';

import type { UnavailableDay } from '@pbm/shared';
import { useOptimistic, useState, useTransition } from 'react';
import { setDayBlocked } from './actions';
import { dayName, daysOfMonth } from './month';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type Reason = UnavailableDay['reason'];

/**
 * One month of days. A free day stands raised like a key; pressing it blocks the
 * day and it stays pressed in. Booked days are sapphire and cannot be changed.
 */
export function MonthGrid({
  month,
  today,
  lastBookable,
  unavailable,
}: {
  month: string;
  today: string;
  lastBookable: string;
  unavailable: UnavailableDay[];
}) {
  const [days, setOptimistic] = useOptimistic(
    new Map<string, Reason>(unavailable.map((day) => [day.date, day.reason])),
    (current, change: { date: string; blocked: boolean }) => {
      const next = new Map(current);
      if (change.blocked) next.set(change.date, 'BLOCKED');
      else next.delete(change.date);
      return next;
    },
  );
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggle(date: string) {
    const blocked = !days.has(date);
    setError(null);
    startTransition(async () => {
      setOptimistic({ date, blocked });
      const result = await setDayBlocked(date, blocked);
      if (!result.ok) setError(result.message);
    });
  }

  const all = daysOfMonth(month);
  const lead = all[0]?.weekday ?? 0;

  return (
    <div className="max-w-xl space-y-4">
      <div role="alert" className="text-alert empty:hidden">
        {error}
      </div>
      <div aria-hidden="true" className="grid grid-cols-7 gap-2 text-center text-sm text-ink-soft">
        {weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1.5 sm:gap-2" style={{ perspective: '900px' }}>
        {all.map(({ date }, index) => {
          const reason = days.get(date);
          const outside = date < today || date > lastBookable;
          const label = dayName(date);
          return (
            <li key={date} style={index === 0 ? { gridColumnStart: lead + 1 } : undefined}>
              {reason === 'BOOKED' ? (
                <span
                  className="chaya-day chaya-day-booked"
                  aria-label={`${label}, booked`}
                  title="Booked"
                >
                  {Number(date.slice(8))}
                </span>
              ) : (
                <button
                  type="button"
                  className="chaya-day"
                  aria-pressed={reason === 'BLOCKED'}
                  aria-label={`${label}, ${reason === 'BLOCKED' ? 'blocked' : 'free'}`}
                  aria-current={date === today ? 'date' : undefined}
                  disabled={outside}
                  onClick={() => toggle(date)}
                >
                  {Number(date.slice(8))}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
