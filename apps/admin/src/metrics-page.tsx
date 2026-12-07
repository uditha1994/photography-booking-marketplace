import type { AdminMetrics, Rate } from '@pbm/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { fetchMetrics } from './api';
import { formatDate, formatRate } from './format';

type Week = AdminMetrics['requestsByWeek'][number];

const weekLabel = (week: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${week}T00:00:00Z`),
  );

const describeWeek = (week: Week) =>
  `${week.requests} ${week.requests === 1 ? 'request' : 'requests'}, ${week.confirmed} confirmed`;

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="panel space-y-1 p-5">
      <p className="text-ink-soft">{label}</p>
      <p className="font-display text-5xl leading-none">{value}</p>
      {note && <p className="text-sm text-ink-soft">{note}</p>}
    </div>
  );
}

function RateTile({ label, rate, of }: { label: string; rate: Rate; of: string }) {
  return (
    <Tile
      label={label}
      value={formatRate(rate.rateBps)}
      note={rate.whole === 0 ? `No ${of} yet.` : `${rate.part} of ${rate.whole} ${of}.`}
    />
  );
}

/**
 * Requests per week with the confirmed part drawn inside each bar. Confirmed is a
 * part of requests, so one hue for the part on a neutral whole, not two series.
 */
function WeeklyBars({ weeks }: { weeks: Week[] }) {
  const most = Math.max(...weeks.map((week) => week.requests), 1);
  const latest = weeks.at(-1);
  return (
    <figure className="space-y-3">
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-[3px] border border-line bg-sunk" />
          Requests
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-[3px] bg-accent-deep" />
          Of those, confirmed
        </span>
      </div>
      <div className="panel px-3 pt-10 pb-10 sm:px-6">
        <ol className="flex h-48 items-end gap-1 border-b border-line sm:gap-3" role="list">
          {weeks.map((week) => {
            const whole = (week.requests / most) * 100;
            const part = week.requests === 0 ? 0 : (week.confirmed / week.requests) * 100;
            return (
              <li
                key={week.week}
                className="group relative flex h-full flex-1 flex-col justify-end"
              >
                <span
                  tabIndex={0}
                  aria-label={`Week of ${formatDate(week.week)}: ${describeWeek(week)}`}
                  className="relative block h-full outline-none"
                >
                  <span
                    aria-hidden="true"
                    style={{ height: `${week.requests === 0 ? 0 : Math.max(whole, 2)}%` }}
                    className="absolute inset-x-[10%] bottom-0 flex flex-col justify-end overflow-hidden rounded-t-[4px] border border-b-0 border-line bg-sunk group-hover:brightness-95"
                  >
                    <span
                      style={{ height: `${part}%` }}
                      className="block border-t-2 border-surface bg-accent-deep"
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-max max-w-44 -translate-x-1/2 rounded-control bg-surface px-3 py-2 text-sm text-ink shadow-lift group-focus-within:block group-hover:block"
                  >
                    <span className="block font-semibold">Week of {weekLabel(week.week)}</span>
                    {describeWeek(week)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="absolute top-full mt-2 w-full text-center text-xs text-ink-soft"
                >
                  {weekLabel(week.week)}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <figcaption className="text-sm text-ink-soft">
        Booking requests by the week they were sent, Monday to Sunday, last eight weeks.
        {latest && ` This week so far: ${describeWeek(latest)}.`} Move over or tab to a week for its
        figures.
      </figcaption>
      <details>
        <summary className="cursor-pointer font-semibold">See as a table</summary>
        <table className="mt-3 w-full text-left">
          <thead>
            <tr className="border-b border-line">
              <th className="py-2 font-semibold">Week of</th>
              <th className="py-2 text-right font-semibold">Requests</th>
              <th className="py-2 text-right font-semibold">Confirmed</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.week} className="border-b border-line">
                <td className="py-2">{formatDate(week.week)}</td>
                <td className="py-2 text-right tabular-nums">{week.requests}</td>
                <td className="py-2 text-right tabular-nums">{week.confirmed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function MetricsPage() {
  const metrics = useQuery({ queryKey: ['metrics'], queryFn: fetchMetrics });

  return (
    <section className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-5xl">Metrics</h1>
        <p className="max-w-prose text-ink-soft">
          Read from the live tables each time this page opens. Nothing here is tracked in the
          browser.
        </p>
      </header>
      {metrics.isPending && <p>Loading</p>}
      {metrics.isError && <p role="alert">{metrics.error.message}</p>}
      {metrics.data && (
        <>
          <section aria-labelledby="supply" className="space-y-4">
            <h2 id="supply" className="text-3xl">
              Photographers
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Tile label="Approved" value={String(metrics.data.supply.approvedVendors)} />
              <Tile
                label="With a published package"
                value={String(metrics.data.supply.withPublishedPackage)}
                note="Only these can be booked."
              />
              <Tile
                label="Applications waiting"
                value={String(metrics.data.supply.pendingApplications)}
              />
            </div>
          </section>

          <section aria-labelledby="demand" className="space-y-4">
            <h2 id="demand" className="text-3xl">
              Requests
            </h2>
            <WeeklyBars weeks={metrics.data.requestsByWeek} />
          </section>

          <section aria-labelledby="health" className="space-y-4">
            <h2 id="health" className="text-3xl">
              How bookings go
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <RateTile
                label="Answered within a day, last 30 days"
                rate={metrics.data.answeredInTime}
                of="answered or expired requests"
              />
              <RateTile
                label="Reached confirmed, last 90 days"
                rate={metrics.data.reachedConfirmed}
                of="closed requests"
              />
              <RateTile
                label="Completed bookings with a review"
                rate={metrics.data.reviewed}
                of="completed bookings"
              />
              <RateTile
                label="Lost after trying to share contact details, last 90 days"
                rate={metrics.data.leftAfterContact}
                of="requests that never confirmed"
              />
            </div>
            <p>
              <Link to="/disputes">
                {metrics.data.openDisputes === 1
                  ? '1 open dispute'
                  : `${metrics.data.openDisputes} open disputes`}
              </Link>
            </p>
          </section>
        </>
      )}
    </section>
  );
}
