import { formatRupees, todayInSriLanka } from '@pbm/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BackToApplication } from '@/components/back-to-application';
import { PageHeading } from '@/components/page-heading';
import { requireRole } from '@/lib/session';
import { fetchApplication, fetchEarnings } from '@/lib/vendor-api';
import { NotApprovedYet } from '../not-approved-yet';
import { MonthBars } from './month-bars';

export const metadata: Metadata = { title: 'Earnings' };

function duration(minutes: number): string {
  if (minutes < 60) return minutes <= 1 ? 'a minute' : `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hourText = hours === 1 ? '1 hour' : `${hours} hours`;
  return rest === 0 ? hourText : `${hourText} ${rest} minutes`;
}

const count = (value: number, one: string, many: string) =>
  value === 1 ? `1 ${one}` : `${value} ${many}`;

export default async function EarningsPage() {
  await requireRole('VENDOR');
  const application = await fetchApplication();
  if (application.status !== 'APPROVED') return <NotApprovedYet title="Earnings" />;
  const { upcoming, completed, months, requests } = await fetchEarnings();
  const receivedShare =
    upcoming.totalCents === 0 ? 0 : upcoming.depositsReceivedCents / upcoming.totalCents;

  return (
    <>
      <BackToApplication />
      <PageHeading title="Earnings">
        What you have booked through Shotbook. Clients pay deposits to you directly and the rest on
        the day, so these are figures to plan with, not a balance held for you.
      </PageHeading>

      <section aria-labelledby="coming-up" className="panel space-y-5 p-5 sm:p-7">
        <h2 id="coming-up" className="text-3xl">
          Coming up
        </h2>
        {upcoming.bookings === 0 ? (
          <p className="text-ink-soft">
            No confirmed bookings ahead yet. They appear here once you confirm a deposit.{' '}
            <Link href="/vendor/bookings">See your bookings</Link>
          </p>
        ) : (
          <>
            <p className="max-w-prose text-lg">
              {count(upcoming.bookings, 'confirmed booking', 'confirmed bookings')} worth{' '}
              <strong>{formatRupees(upcoming.totalCents)}</strong>. You have received{' '}
              <strong>{formatRupees(upcoming.depositsReceivedCents)}</strong> in deposits, and{' '}
              <strong>{formatRupees(upcoming.balanceDueCents)}</strong> is due on the days.
            </p>
            <div
              role="img"
              aria-label={`${Math.round(receivedShare * 100)} percent received as deposits`}
              className="flex h-4 gap-0.5 overflow-hidden rounded-full border border-line bg-sunk"
            >
              <span className="bg-accent" style={{ flexGrow: receivedShare }} />
              <span style={{ flexGrow: 1 - receivedShare }} />
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="size-3 rounded-full bg-accent" /> Deposits
                received
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-3 rounded-full border border-ink-soft bg-sunk"
                />{' '}
                Due on the day
              </span>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="by-month" className="space-y-4">
        <h2 id="by-month" className="text-3xl">
          By month
        </h2>
        <MonthBars months={months} current={todayInSriLanka().slice(0, 7)} />
        <p className="text-ink-soft">
          Completed so far: {count(completed.bookings, 'booking', 'bookings')},{' '}
          {formatRupees(completed.totalCents)}.
        </p>
      </section>

      <section aria-labelledby="answers" className="space-y-3">
        <h2 id="answers" className="text-3xl">
          How you answer requests
        </h2>
        {requests.responseRateBps === null ? (
          <p className="text-ink-soft">
            Nothing to show yet. Over the last 90 days, this counts how many requests you answered
            before they expired.
          </p>
        ) : (
          <>
            <p className="max-w-prose text-lg">
              In the last 90 days you answered {requests.answered} of{' '}
              {requests.answered + requests.expired} requests in time:{' '}
              <strong>{Math.round(requests.responseRateBps / 100)}%</strong>
              {requests.medianResponseMinutes !== null &&
                `, usually within ${duration(requests.medianResponseMinutes)}`}
              .
            </p>
            {requests.expired > 0 && (
              <p className="max-w-prose text-ink-soft">
                {count(requests.expired, 'request', 'requests')} expired without an answer. Clients
                wait a day at most, so answering quickly wins bookings.
              </p>
            )}
          </>
        )}
      </section>
    </>
  );
}
