import { type EarningsMonth, formatRupees } from '@pbm/shared';
import { cn } from '@pbm/ui';

const monthLabel = (month: string, style: 'short' | 'long') =>
  new Intl.DateTimeFormat('en-GB', {
    month: style,
    ...(style === 'long' ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));

const describe = (item: EarningsMonth) =>
  item.bookings === 0
    ? 'No bookings'
    : `${item.bookings === 1 ? '1 booking' : `${item.bookings} bookings`}, ${formatRupees(item.bookedCents)}`;

/**
 * Booked work by event month, drawn as frames on a strip of film: six months back,
 * this month, and the months ahead. One series, so one colour and no legend.
 */
export function MonthBars({ months, current }: { months: EarningsMonth[]; current: string }) {
  const most = Math.max(...months.map((item) => item.bookedCents), 1);
  return (
    <figure className="space-y-3">
      <div className="on-stage film-edge rounded-hero px-3 pt-10 pb-12 sm:px-6">
        <ol className="flex h-48 items-end gap-0.5 border-b border-line sm:gap-2" role="list">
          {months.map((item) => {
            const height =
              item.bookedCents === 0 ? 0 : Math.max((item.bookedCents / most) * 100, 3);
            const isCurrent = item.month === current;
            return (
              <li
                key={item.month}
                className="group relative flex h-full flex-1 flex-col justify-end"
              >
                <span
                  tabIndex={0}
                  aria-label={`${monthLabel(item.month, 'long')}: ${describe(item)}`}
                  className="relative block h-full outline-none"
                >
                  <span
                    aria-hidden="true"
                    style={{ height: `${height}%` }}
                    className="absolute inset-x-[12%] bottom-0 rounded-t-[4px] bg-accent transition-[filter] group-hover:brightness-110"
                  />
                  {/* The tooltip, on hover and on keyboard focus. */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-max max-w-40 -translate-x-1/2 rounded-control bg-surface px-3 py-2 text-sm text-ink shadow-lift group-focus-within:block group-hover:block"
                  >
                    <span className="block font-semibold">{monthLabel(item.month, 'long')}</span>
                    {describe(item)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute top-full mt-2 w-full text-center text-xs',
                    isCurrent
                      ? 'font-semibold text-accent underline decoration-2 underline-offset-4'
                      : 'text-ink-soft',
                  )}
                >
                  {monthLabel(item.month, 'short')}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <figcaption className="text-sm text-ink-soft">
        Confirmed and completed bookings by the month of the event. This month is underlined. Move
        over or tab to a month for its figures.
      </figcaption>
      <details>
        <summary className="cursor-pointer font-semibold">See as a table</summary>
        <table className="mt-3 w-full text-left">
          <thead>
            <tr className="border-b border-line">
              <th className="py-2 font-semibold">Month</th>
              <th className="py-2 text-right font-semibold">Bookings</th>
              <th className="py-2 text-right font-semibold">Booked</th>
            </tr>
          </thead>
          <tbody>
            {months.map((item) => (
              <tr key={item.month} className="border-b border-line">
                <td className="py-2">{monthLabel(item.month, 'long')}</td>
                <td className="py-2 text-right tabular-nums">{item.bookings}</td>
                <td className="py-2 text-right tabular-nums">{formatRupees(item.bookedCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
